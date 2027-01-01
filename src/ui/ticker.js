// @ts-check
// Quick 270101-rt8 Plan 02: Number Ticker (Effekt 3). Nur die sichtbare, aria-hidden Zahl zählt; der versteckte Satz bleibt.
import { easeOut, tickText } from './ticker-logic.js';

/** Letzter Textknoten des Elements (Icons davor bleiben unberührt). @param {Element} el */
const lastText = (el) => [...el.childNodes].reverse().find((n) => n.nodeType === Node.TEXT_NODE) ?? null;

/**
 * Zählt die Zahlen der Elemente einmal von 0 auf ihren Endwert; die Breite bleibt während des Zählens fest.
 * @param {Element[]} els
 * @param {{ duration?: number }} [opts]
 */
export function tickNumbers(els, { duration = 800 } = {}) {
  const fmt = new Intl.NumberFormat(document.documentElement.lang || undefined).format;
  // Erst alles lesen, dann schreiben (kein Layout-Thrashing).
  const items = els.map((el) => ({ el: /** @type {HTMLElement} */ (el), node: lastText(el), width: el.getBoundingClientRect().width }))
    .filter((i) => i.node && /\d/.test(i.node.data))
    .map((i) => ({ ...i, final: /** @type {Text} */ (i.node).data }));
  if (!items.length) return;
  for (const { el, node, width, final } of items) {
    el.style.minInlineSize = `${width}px`;
    /** @type {Text} */ (node).data = tickText(final, 0, fmt);
  }
  const start = performance.now();
  /** @param {number} now */
  const frame = (now) => {
    const p = Math.min(1, (now - start) / duration);
    for (const { el, node, final } of items) {
      if (!el.isConnected) continue;
      /** @type {Text} */ (node).data = tickText(final, easeOut(p), fmt);
      if (p >= 1) el.style.removeProperty('min-inline-size');
    }
    if (p < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
