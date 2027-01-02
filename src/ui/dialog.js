// @ts-check
// Native <dialog>: showModal(), Esc, Fokusfalle und inert kommen vom Browser.
import { topModalDialog } from './modal.js';

/** @type {WeakMap<HTMLDialogElement, HTMLElement>} */
const triggers = new WeakMap();
/** @type {WeakSet<HTMLDialogElement>} */
const bound = new WeakSet();
/** @type {WeakMap<HTMLDialogElement, () => void>} */
const dismissers = new WeakMap();
const TAP_SLOP = 10;
let listening = false;

/** Schließen wie mit Esc: cancel-Handler dürfen nachfragen oder sperren. @param {HTMLDialogElement} dialog */
export function requestDismiss(dialog) {
  if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close();
}

/**
 * Tipp oder Klick außerhalb des Panels ruft onDismiss; ein erneuter Aufruf ersetzt den Handler.
 * @param {HTMLDialogElement} dialog @param {() => void} [onDismiss]
 */
export function bindLightDismiss(dialog, onDismiss = () => requestDismiss(dialog)) {
  dismissers.set(dialog, onDismiss);
  if (!listening) listen(dialog.ownerDocument);
}

/**
 * Listener am document: iOS liefert für ::backdrop keinen click, deshalb zählt bei Touch touchend.
 * Kein closedby="any": WebKit schließt damit schon während der Geste und klickt nach unten durch.
 * @param {Document} doc
 */
function listen(doc) {
  listening = true;
  /** Oberster Dialog, falls der Punkt außerhalb seines Panels liegt. */
  const outside = (/** @type {{ clientX: number, clientY: number }} */ p, /** @type {any} */ target) => {
    const d = topModalDialog(doc);
    if (!d || !dismissers.has(d) || (target !== d && target.closest?.('dialog, [popover]'))) return null;
    const r = d.getBoundingClientRect();
    return p.clientX < r.left || p.clientX > r.right || p.clientY < r.top || p.clientY > r.bottom ? d : null;
  };
  const near = (/** @type {Touch} */ a, /** @type {Touch} */ b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) <= TAP_SLOP;
  /** @type {{ dialog: HTMLDialogElement, from: Touch } | null} */
  let tap = null;
  let mouseDown = false;
  /** @param {string} type @param {(ev: any) => void} fn */
  const on = (type, fn, passive = true) => doc.addEventListener(type, fn, { capture: true, passive });
  on('touchstart', (ev) => {
    const d = ev.touches.length === 1 ? outside(ev.touches[0], ev.target) : null;
    tap = d && { dialog: d, from: ev.touches[0] };
  });
  on('touchmove', (ev) => { if (tap && !near(tap.from, ev.touches[0])) tap = null; });
  on('touchcancel', () => { tap = null; });
  on('touchend', (ev) => {
    const end = ev.changedTouches[0];
    if (tap && !ev.touches.length && near(tap.from, end) && outside(end, ev.target) === tap.dialog) {
      // Unterdrückt Maus-Ereignisse und click: kein Durchklicken nach unten.
      ev.preventDefault();
      dismissers.get(tap.dialog)?.();
    }
    tap = null;
  }, false);
  on('pointerdown', (ev) => { mouseDown = ev.pointerType !== 'touch' && !!outside(ev, ev.target); });
  on('click', (ev) => {
    const d = mouseDown ? outside(ev, ev.target) : null;
    mouseDown = false;
    if (d) dismissers.get(d)?.();
  });
}

/** @param {HTMLDialogElement} dialog @param {HTMLElement} [trigger] */
export function openDialog(dialog, trigger) {
  if (trigger) triggers.set(dialog, trigger);
  bindClose(dialog);
  if (!dismissers.has(dialog)) bindLightDismiss(dialog);
  dialog.showModal();
}

/** @param {HTMLDialogElement} dialog */
function bindClose(dialog) {
  if (bound.has(dialog)) return;
  bound.add(dialog);
  dialog.addEventListener('close', () => {
    const trigger = triggers.get(dialog);
    const a = document.activeElement;
    if (trigger?.isConnected && (!a || a === document.body || dialog.contains(a))) trigger.focus();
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
