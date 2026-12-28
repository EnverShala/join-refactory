// @ts-check
// Ein Meldungskanal (UI-SPEC §1): Toast, bei offenem modalem Dialog ein Hinweis im obersten Dialog,
// weil #toasts dort inert ist. Kein Top-Level-Zugriff auf DOM-Globals.
import { h } from './dom.js';
import { toast } from './toast.js';

const NOTICE = '[data-notice="server"]';

/** @type {WeakMap<Element, string>} Text je Hinweis, auch solange er noch nicht eingefügt ist */
const texts = new WeakMap();
/** @type {WeakSet<Element>} */
const watched = new WeakSet();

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
 * Die Dokumentreihenfolge sagt nichts über den Stapel im Top Layer. Der Fokus liegt aber immer im
 * obersten modalen Dialog (alles darunter ist inert), deshalb rückt dieser ans Ende.
 * @param {Document} doc
 * @returns {Element[]}
 */
function modalDialogs(doc) {
  let list;
  try {
    list = [...doc.querySelectorAll('dialog:modal')];
  } catch {
    list = [...doc.querySelectorAll('dialog[open]')];
  }
  const focused = doc.activeElement?.closest('dialog');
  if (!focused || !list.includes(focused)) return list;
  return [...list.filter((d) => d !== focused), focused];
}

/** @param {Element} dialog */
export function clearDialogNotice(dialog) {
  dialog.querySelector(NOTICE)?.remove();
}

/** @param {Element} dialog @param {string} message */
function showInDialog(dialog, message) {
  const current = dialog.querySelector(NOTICE);
  if (current && texts.get(current) === message) return;
  current?.remove();
  // Erst den leeren Container einsetzen, dann den Text: so sagen Screenreader ihn an.
  const box = h('div', { class: 'inline-notice', role: 'status', 'data-notice': 'server' });
  texts.set(box, message);
  (dialog.querySelector('form') ?? dialog).prepend(box);
  setTimeout(() => box.append(h('p', {}, message)), 50);
  if (watched.has(dialog)) return;
  watched.add(dialog);
  dialog.addEventListener('close', () => clearDialogNotice(dialog));
}

/**
 * Gibt eine Meldung genau einmal aus. Nur Texte aus t() übergeben, nie Servertexte.
 * @param {string} message
 * @param {{ doc?: Document }} [options]
 */
export function notify(message, { doc = globalThis.document } = {}) {
  const channel = pickChannel(modalDialogs(doc));
  if (channel.kind === 'dialog') {
    showInDialog(channel.dialog, message);
    return;
  }
  const shown = [...(doc.getElementById('toasts')?.querySelectorAll('.toast p') ?? [])];
  if (!shown.some((p) => p.textContent === message)) toast(message);
}
