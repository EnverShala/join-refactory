// @ts-check
// Ein Meldungskanal (UI-SPEC §1): Toast, bei offenem modalem Dialog ein Hinweis im obersten Dialog,
// weil #toasts dort inert ist. Kein Top-Level-Zugriff auf DOM-Globals.
import { h } from './dom.js';
import { toast, visibleToastTexts } from './toast.js';
import { modalDialogs } from './modal.js';
import { guard } from './busy.js';

const NOTICE = '[data-notice="server"]';

/** @type {WeakSet<Element>} */
const watched = new WeakSet();

/**
 * @typedef {object} NoticeOptions
 * @property {string} [title] Überschrift eines Konflikthinweises
 * @property {Array<{ label: string, onSelect: () => (void | Promise<void>), tone?: 'danger' }>} [actions]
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

/**
 * Gleicht die Verschiebung eines fokussierten Feldes durch den Hinweis aus (D-22): zuerst über scrollTop,
 * den Rest als Versatz. Sichtbarkeit unter einem sticky Hinweis geht vor Positionstreue, und der Versatz
 * schiebt den Dialog nie über den Viewport-Rand (Kopf und Schließen-Button bleiben sichtbar, WCAG 2.4.11).
 * @param {{ before: number, after: number, scrollTop: number, maxScroll: number, noticeBottom: number,
 *   top?: number, bottom?: number, viewport?: number }} m
 *   before/after: Oberkante des Feldes am Bildschirm; noticeBottom: Unterkante eines sticky Hinweises, sonst 0;
 *   top/bottom: Dialogkanten ohne Versatz, viewport: Viewport-Höhe (ohne Angabe keine Begrenzung)
 * @returns {{ scrollTop: number, shift: number }}
 */
export function computeNoticeShift({ before, after, scrollTop, maxScroll, noticeBottom, top = Infinity, bottom = 0, viewport = Infinity }) {
  const delta = after - (noticeBottom > 0 ? Math.max(before, noticeBottom) : before);
  const next = Math.min(Math.max(scrollTop + delta, 0), maxScroll);
  const shift = Math.min(Math.max(next - scrollTop - delta, Math.min(0, 8 - top)), Math.max(0, viewport - 8 - bottom));
  return { scrollTop: next, shift: shift || 0 };
}

/**
 * @param {HTMLElement} dialog
 * @param {Element} el fokussiertes Feld
 * @param {number} before
 * @param {HTMLElement | null} box stehender Hinweis
 */
function keepInPlace(dialog, el, before, box) {
  dialog.style.removeProperty('--notice-shift');
  const maxScroll = Math.max(0, dialog.scrollHeight - dialog.clientHeight);
  let noticeBottom = 0;
  // Ohne Scrollweg kann ein sticky Hinweis nichts verdecken.
  const css = box && maxScroll ? getComputedStyle(box) : null;
  if (box && css?.position === 'sticky') {
    noticeBottom = dialog.getBoundingClientRect().top + dialog.clientTop + (parseFloat(css.top) || 0) + box.offsetHeight;
  }
  const { top, bottom } = dialog.getBoundingClientRect();
  const next = computeNoticeShift({
    before, after: el.getBoundingClientRect().top, scrollTop: dialog.scrollTop, maxScroll, noticeBottom,
    top, bottom, viewport: dialog.ownerDocument.documentElement.clientHeight,
  });
  dialog.scrollTop = next.scrollTop;
  if (next.shift) dialog.style.setProperty('--notice-shift', `${next.shift}px`);
}

/**
 * Führt eine Änderung am Hinweis aus und hält ein fokussiertes Feld darunter an seiner Position.
 * @param {HTMLElement} dialog
 * @param {HTMLElement} box
 * @param {() => void} change
 * @returns {boolean} false, wenn kein fokussiertes Feld unter dem Hinweis steht
 */
function holdPosition(dialog, box, change) {
  const el = dialog.ownerDocument.activeElement;
  if (!el || !dialog.contains(el)) { change(); return false; }
  const before = el.getBoundingClientRect().top;
  const below = () => box.isConnected && !box.contains(el) && Boolean(box.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
  const wasBelow = below();
  change();
  if (!el.isConnected || !(wasBelow || below())) return false;
  keepInPlace(dialog, el, before, box.isConnected ? box : null);
  return true;
}

/** @param {Element} dialog */
export function clearDialogNotice(dialog) {
  const target = /** @type {HTMLDialogElement} */ (dialog);
  const box = /** @type {HTMLElement | null} */ (target.querySelector(NOTICE));
  target.style?.removeProperty('--notice-h');
  const kept = box && target.open ? holdPosition(target, box, () => box.remove()) : false;
  box?.remove();
  if (!kept && (box || !target.open)) target.style?.removeProperty('--notice-shift');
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
  const buttons = actions.map(({ label, tone }) => h('button', { class: 'btn', 'data-variant': 'secondary', 'data-tone': tone, type: 'button' }, label));
  buttons.forEach((button, i) => button.addEventListener('click', () => {
    guard(buttons, async () => {
      await actions[i].onSelect();
      // Hat die Aktion selbst einen neuen Hinweis gesetzt, bleibt dieser stehen.
      if (box.isConnected && dialog.querySelector(NOTICE) === box) clearDialogNotice(dialog);
    });
  }));
  const fill = () => {
    box.append(...[heading, h('p', {}, message)].filter((node) => node !== null));
    if (buttons.length) box.append(h('div', { class: 'notice-actions' }, buttons));
  };
  let kept = false;
  if (focus) fill();
  else kept = holdPosition(dialog, box, fill);
  // Ein fokussiertes Feld darunter bleibt stehen (D-22), sonst rückt der Hinweis ins Bild.
  if (!kept) box.scrollIntoView({ block: 'nearest' });
  // Die Höhe für scroll-padding (D-12) misst dialog-metrics.js; Ersatz ohne ResizeObserver.
  if (typeof ResizeObserver === 'undefined') dialog.style.setProperty('--notice-h', `${box.offsetHeight}px`);
  if (focus) heading?.focus();
}

/**
 * @param {HTMLElement} dialog
 * @param {string} message
 * @param {NoticeOptions} options
 */
function showInDialog(dialog, message, options) {
  // Erst den leeren Container einsetzen, dann den Inhalt: so sagen Screenreader ihn an.
  const role = options.role ?? (options.title ? 'alert' : 'status');
  const box = h('div', { class: 'inline-notice dialog-notice', role, 'data-notice': 'server' });
  // Auch bei gleichem Text neu einsetzen: nur so wird er wieder angesagt (D-15).
  const insert = () => {
    dialog.querySelector(NOTICE)?.remove();
    insertNotice(dialog, box);
  };
  const kept = !(options.focus ?? Boolean(options.title)) && holdPosition(dialog, box, insert);
  if (!box.isConnected) insert();
  if (!kept) dialog.style.removeProperty('--notice-shift');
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
  if (!visibleToastTexts(doc).includes(message)) toast(message);
  return null;
}
