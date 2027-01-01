// @ts-check
// Effekte der Übersicht (270101-rt8): Blur Fade, Number Ticker, Spotlight. Per modulepreload nur bei fxOk-Media geholt (E-45).

/** Zahl mit Tausender-/Dezimaltrennern (Punkt, Komma, geschützte Leerzeichen). */
const NUM = /\d(?:[\d.,\u00a0\u202f]*\d)?/g;

/** Kubisches Ease-out, p in [0, 1]. @param {number} p */
export const easeOut = (p) => 1 - (1 - p) ** 3;

/**
 * Ersetzt jede Zahl im Text durch ihren Zwischenwert bei p; p >= 1 liefert exakt den Endtext.
 * @param {string} text @param {number} p @param {(n: number) => string} format
 */
export function tickText(text, p, format) {
  if (p >= 1) return text;
  const q = Math.max(0, p);
  return text.replace(NUM, (m) => format(Math.round(Number(m.replace(/\D/g, '')) * q)));
}

/** Zählt die sichtbare, aria-hidden Zahl (letzter Textknoten) einmal hoch; Breite bleibt fest, der versteckte Satz unberührt. @param {Element[]} els */
function tickNumbers(els, duration = 800) {
  const fmt = new Intl.NumberFormat(document.documentElement.lang || undefined).format;
  // Erst alles lesen, dann schreiben (kein Layout-Thrashing).
  const items = els.map((el) => ({
    el: /** @type {HTMLElement} */ (el),
    node: /** @type {Text | undefined} */ ([...el.childNodes].reverse().find((n) => n.nodeType === Node.TEXT_NODE)),
    width: el.getBoundingClientRect().width,
  })).filter((i) => i.node && /\d/.test(i.node.data)).map((i) => ({ ...i, final: /** @type {Text} */ (i.node).data }));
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

/**
 * Erster Aufbau: nur Blattelemente gestaffelt einblenden (Wrapper nie, sonst fällt das Glas der Kacheln weg;
 * höchstens 8, nie ab opacity 0 wegen LCP), Zahlen zählen.
 * @param {HTMLElement} stats
 */
export function firstPaint(stats) {
  [...stats.querySelectorAll('.next-up, .stat-tile, .dash-progress, .empty-state')].slice(0, 8).forEach((el, i) => el.animate(
    [{ opacity: 0.2, filter: 'blur(6px)', translate: '0 8px' }, { opacity: 1, filter: 'blur(0)', translate: '0 0' }],
    { duration: 400, delay: i * 60, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'backwards' },
  ));
  tickNumbers([...stats.querySelectorAll('.stat-value')]);
}

/** Lichtkegel nur mit Maus: ein passiver Listener am Container (überlebt Neurender), höchstens ein Schreibvorgang pro Frame. @param {HTMLElement} stats */
export function hover(stats) {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  /** @type {HTMLElement | null} */
  let target = null;
  let x = 0;
  let y = 0;
  let queued = false;
  const write = () => {
    queued = false;
    if (!target?.isConnected) return;
    const r = target.getBoundingClientRect();
    target.style.setProperty('--mx', `${Math.round(x - r.left)}px`);
    target.style.setProperty('--my', `${Math.round(y - r.top)}px`);
  };
  stats.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    target = /** @type {Element} */ (e.target).closest?.('.stat-tile') ?? null;
    if (!target) return;
    x = e.clientX;
    y = e.clientY;
    if (!queued) {
      queued = true;
      requestAnimationFrame(write);
    }
  }, { passive: true });
}
