// @ts-check
// Ein Meldungskanal (UI-SPEC §1): Toast, bei offenem modalem Dialog ein Hinweis im obersten Dialog,
// weil #toasts dort inert ist. Kein Top-Level-Zugriff auf DOM-Globals.
import { h } from './dom.js';
import { toast } from './toast.js';
import { modalDialogs } from './modal.js';
import { guard } from './busy.js';

const NOTICE = '[data-notice="server"]';

/** @type {WeakSet<Element>} */
const watched = new WeakSet();

/**
 * @typedef {object} NoticeOptions
 * @property {string} [title] Überschrift eines Konflikthinweises
 * @property {Array<{ label: string, onSelect: () => (void | Promise<void>) }>} [actions]
 * @property {'alert' | 'status'} [role] Standard: 'alert' mit Titel, sonst 'status'
 * @property {boolean} [focus] Fokus auf den Titel; Standard: true mit Titel
 */

/**
 * @template T
 * @param {T[]} openDialogs offene modale Dialoge, der oberste zuletzt
 * @returns {{ kind: 'toast' } | { kind: 'dialog', dialog: T }}
 */
export function pickChannel(openDialogs) {
  const dialog = openDialogs.at(-1);
  return dialog === undefined ? { kind: 'toast' } : { kind: 'dialog', dialog };
}

/** @param {Element} dialog */
export function clearDialogNotice(dialog) {
  dialog.querySelector(NOTICE)?.remove();
  /** @type {HTMLElement} */ (dialog).style?.removeProperty('--notice-h');
}

/**
 * Ergänzt einen stehenden Hinweis einmalig um einen Satz, ohne ihn neu einzusetzen.
 * @param {Element} notice
 * @param {string} text
 */
export function appendNoticeText(notice, text) {
  if (notice.querySelector('[data-extra]')) return;
  const extra = h('p', { 'data-extra': true }, text);
  const actions = notice.querySelector('.notice-actions');
  if (actions) actions.before(extra);
  else notice.append(extra);
}

/** Der Hinweis steht direkt unter dem Dialogkopf, nie vor Titel und Schließen-Button (D-11). */
function insertNotice(/** @type {Element} */ dialog, /** @type {Element} */ box) {
  const header = dialog.querySelector('.dialog-header');
  if (header) { header.after(box); return; }
  (dialog.querySelector('.dialog-body') ?? dialog.querySelector('form') ?? dialog).prepend(box);
}

/**
 * @param {HTMLElement} dialog
 * @param {HTMLElement} box
 * @param {string} message
 * @param {NoticeOptions} options
 */
function fillNotice(dialog, box, message, { title, actions = [], focus = Boolean(title) }) {
  const heading = title ? h('h3', { class: 'notice-title', tabindex: '-1' }, title) : null;
  const buttons = actions.map(({ label }) => h('button', { class: 'btn', 'data-variant': 'secondary', type: 'button' }, label));
  buttons.forEach((button, i) => button.addEventListener('click', () => {
    guard(buttons, async () => {
      await actions[i].onSelect();
      // Hat die Aktion selbst einen neuen Hinweis gesetzt, bleibt dieser stehen.
      if (box.isConnected && dialog.querySelector(NOTICE) === box) clearDialogNotice(dialog);
    });
  }));
  // prepend, damit ein vorab ergänzter Zusatzsatz hinter der Meldung bleibt.
  box.prepend(...[heading, h('p', {}, message)].filter((node) => node !== null));
  if (buttons.length) box.append(h('div', { class: 'notice-actions' }, buttons));
  box.scrollIntoView({ block: 'nearest' });
  // Höhe für scroll-padding, damit der Hinweis kein fokussiertes Feld verdeckt (D-12).
  dialog.style.setProperty('--notice-h', `${box.offsetHeight}px`);
  if (focus) heading?.focus();
}

/**
 * @param {HTMLElement} dialog
 * @param {string} message
 * @param {NoticeOptions} options
 */
function showInDialog(dialog, message, options) {
  // Auch bei gleichem Text neu einsetzen: nur so wird er wieder angesagt (D-15).
  clearDialogNotice(dialog);
  // Erst den leeren Container einsetzen, dann den Inhalt: so sagen Screenreader ihn an.
  const role = options.role ?? (options.title ? 'alert' : 'status');
  const box = h('div', { class: 'inline-notice dialog-notice', role, 'data-notice': 'server' });
  insertNotice(dialog, box);
  setTimeout(() => { if (box.isConnected) fillNotice(dialog, box, message, options); }, 50);
  if (!watched.has(dialog)) {
    watched.add(dialog);
    dialog.addEventListener('close', () => clearDialogNotice(dialog));
  }
  return box;
}

/**
 * Gibt eine Meldung genau einmal aus. Nur Texte aus t() übergeben, nie Servertexte (auch in title und actions).
 * @param {string} message
 * @param {NoticeOptions & { doc?: Document }} [options]
 * @returns {HTMLElement | null} der Hinweis im Dialog, beim Toast-Kanal null
 */
export function notify(message, { doc = globalThis.document, ...options } = {}) {
  const channel = pickChannel(modalDialogs(doc));
  if (channel.kind === 'dialog') return showInDialog(channel.dialog, message, options);
  const shown = [...(doc.getElementById('toasts')?.querySelectorAll('.toast p') ?? [])];
  if (!shown.some((p) => p.textContent === message)) toast(message);
  return null;
}
