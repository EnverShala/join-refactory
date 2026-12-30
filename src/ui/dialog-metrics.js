// @ts-check
// Hält --dialog-foot-h und --notice-h am offenen modalen Dialog aktuell (D-21, D-22), damit
// scroll-padding kein fokussiertes Feld hinter Fuß oder Hinweis lässt. Kein Top-Level-Zugriff auf DOM-Globals.
import { modalDialogs } from './modal.js';

const FOOTER = ':scope .dialog-footer, :scope .task-footer';
const NOTICE = '[data-notice="server"]';

/** @typedef {{ footer: HTMLElement | null, notice: HTMLElement | null, size: ResizeObserver, tree: MutationObserver, listeners: AbortController }} Watch */

/** @type {WeakMap<HTMLDialogElement, Watch>} nur offene Dialoge */
const watches = new WeakMap();
/** @type {WeakSet<Document>} */
const observedDocs = new WeakSet();

/**
 * Schreibt nur geänderte Werte.
 * @param {HTMLElement} dialog
 * @param {string} name
 * @param {string} value '' entfernt die Eigenschaft
 */
function setVar(dialog, name, value) {
  if (dialog.style.getPropertyValue(name) === value) return;
  if (value) dialog.style.setProperty(name, value);
  else dialog.style.removeProperty(name);
}

/** Nur ein klebender Fuß verdeckt Inhalt. @param {HTMLElement} dialog @param {HTMLElement | null} footer */
function measureFoot(dialog, footer) {
  const sticky = footer && getComputedStyle(footer).position === 'sticky';
  setVar(dialog, '--dialog-foot-h', sticky ? `${footer.offsetHeight}px` : '0px');
}

/** @param {HTMLDialogElement} dialog @param {Watch} watch */
function measure(dialog, { footer, notice }) {
  measureFoot(dialog, footer);
  setVar(dialog, '--notice-h', notice ? `${notice.offsetHeight}px` : '');
}

/**
 * Macht ein Element im Dialog sichtbar, ohne dass der klebende Fuß es verdeckt (WCAG 2.4.11, D-02).
 * Misst die Fußhöhe synchron, weil der ResizeObserver erst nach dem Scrollen melden würde.
 * Aufrufen, nachdem Text und Fokus gesetzt sind.
 * @param {Element} el
 */
export function revealInDialog(el) {
  const dialog = el.closest('dialog');
  if (dialog) measureFoot(dialog, /** @type {HTMLElement | null} */ (dialog.querySelector(FOOTER)));
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/** Beobachtet den aktuellen Fuß und Hinweis, auch nach replaceChildren(). */
function connect(/** @type {HTMLDialogElement} */ dialog, /** @type {Watch} */ watch) {
  const footer = /** @type {HTMLElement | null} */ (dialog.querySelector(FOOTER));
  const notice = /** @type {HTMLElement | null} */ (dialog.querySelector(NOTICE));
  if (footer === watch.footer && notice === watch.notice) return;
  for (const old of [watch.footer, watch.notice]) if (old) watch.size.unobserve(old);
  Object.assign(watch, { footer, notice });
  for (const el of [footer, notice]) if (el) watch.size.observe(el);
  measure(dialog, watch);
}

/** @param {HTMLDialogElement} dialog */
function observe(dialog) {
  if (watches.has(dialog)) return;
  /** @type {Watch} */
  const watch = {
    footer: null,
    notice: null,
    size: new ResizeObserver(() => measure(dialog, watch)),
    tree: new MutationObserver(() => connect(dialog, watch)),
    listeners: new AbortController(),
  };
  watches.set(dialog, watch);
  // Der Dialog selbst: eine andere Fensterhöhe kann den Fuß von sticky auf statisch stellen.
  watch.size.observe(dialog);
  watch.tree.observe(dialog, { childList: true, subtree: true });
  dialog.addEventListener('close', () => {
    // Das close-Ereignis kommt verzögert: inzwischen kann der Dialog wieder offen sein.
    if (dialog.open) return;
    watch.size.disconnect();
    watch.tree.disconnect();
    watch.listeners.abort();
    watches.delete(dialog);
  }, { signal: watch.listeners.signal });
  connect(dialog, watch);
  measure(dialog, watch);
}

/**
 * Verbindet die Messung eines offenen Dialogs sofort neu.
 * @param {HTMLDialogElement} dialog
 */
export function reattachDialogMetrics(dialog) {
  const watch = watches.get(dialog);
  if (watch) connect(dialog, watch);
}

/** @param {Document} [doc] */
export function installDialogMetrics(doc = document) {
  if (observedDocs.has(doc) || typeof MutationObserver === 'undefined' || typeof ResizeObserver === 'undefined') return;
  observedDocs.add(doc);
  new MutationObserver((records) => {
    for (const { target } of records) {
      const dialog = /** @type {HTMLDialogElement} */ (target);
      if (dialog.localName === 'dialog' && dialog.open && modalDialogs(doc).includes(dialog)) observe(dialog);
    }
  }).observe(doc.documentElement, { subtree: true, attributes: true, attributeFilter: ['open'] });
  // Wird lazy geladen: ein Deep-Link-Dialog kann schon offen sein.
  for (const dialog of modalDialogs(doc)) observe(/** @type {HTMLDialogElement} */ (dialog));
}
