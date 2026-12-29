// @ts-check
// Stapel der modalen Dialoge, ohne Abhängigkeiten (notify und toast nutzen ihn ohne Importzyklus).
// Kein Top-Level-Zugriff auf DOM-Globals.

/**
 * @template T
 * @param {T[]} list
 * @param {T | null | undefined} focused Dialog, der den Fokus enthält
 * @returns {T[]} Liste mit dem fokussierten Dialog am Ende
 */
export function orderModal(list, focused) {
  if (!focused || !list.includes(focused)) return list;
  return [...list.filter((d) => d !== focused), focused];
}

/**
 * Die Dokumentreihenfolge sagt nichts über den Stapel im Top Layer. Der Fokus liegt aber immer im
 * obersten modalen Dialog (alles darunter ist inert), deshalb rückt dieser ans Ende.
 * @param {Document} doc
 * @returns {HTMLDialogElement[]}
 */
export function modalDialogs(doc) {
  /** @type {HTMLDialogElement[]} */
  let list;
  try {
    list = /** @type {HTMLDialogElement[]} */ ([...doc.querySelectorAll('dialog:modal')]);
  } catch {
    list = [...doc.querySelectorAll('dialog[open]')].map((d) => /** @type {HTMLDialogElement} */ (d));
  }
  return orderModal(list, /** @type {HTMLDialogElement | null | undefined} */ (doc.activeElement?.closest('dialog')));
}

/** @param {Document} doc @returns {HTMLDialogElement | null} */
export function topModalDialog(doc) {
  return modalDialogs(doc).at(-1) ?? null;
}
