// @ts-check
// Native <dialog>: showModal(), Esc, Fokusfalle und inert kommen vom Browser.

/** @type {WeakMap<HTMLDialogElement, HTMLElement>} */
const triggers = new WeakMap();
/** @type {WeakSet<HTMLDialogElement>} */
const bound = new WeakSet();

/** @param {HTMLDialogElement} dialog @param {HTMLElement} [trigger] */
export function openDialog(dialog, trigger) {
  if (trigger) triggers.set(dialog, trigger);
  bindClose(dialog);
  dialog.showModal();
}

/** @param {HTMLDialogElement} dialog */
function bindClose(dialog) {
  if (bound.has(dialog)) return;
  bound.add(dialog);
  dialog.addEventListener('close', () => {
    const trigger = triggers.get(dialog);
    if (trigger && trigger.isConnected) trigger.focus();
  });
}

/** @param {Document | HTMLElement} [root] */
export function initDialogs(root = document) {
  for (const d of root.querySelectorAll('dialog.dialog')) bindClose(/** @type {HTMLDialogElement} */ (d));
  root.addEventListener('click', (event) => {
    const target = /** @type {Element} */ (event.target);
    const opener = target.closest?.('button[data-dialog-open]');
    if (opener) {
      const dialog = document.getElementById(opener.getAttribute('data-dialog-open') ?? '');
      if (dialog instanceof HTMLDialogElement) openDialog(dialog, /** @type {HTMLElement} */ (opener));
      return;
    }
    const closer = target.closest?.('[data-dialog-close]');
    const dialog = closer?.closest('dialog');
    if (dialog) dialog.close();
  });
}
