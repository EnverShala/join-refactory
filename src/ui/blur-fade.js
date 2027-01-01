// @ts-check
// Quick 270101-rt8 Plan 02: Blur Fade (Effekt 5). Nur opacity, filter und translate, nie ab opacity 0 (LCP).

/**
 * Blendet die Elemente gestaffelt weich ein (höchstens 8, Gesamtende unter 1 s).
 * @param {Element[]} els
 * @param {{ step?: number, duration?: number }} [opts]
 * @returns {Animation[]}
 */
export function blurFade(els, { step = 60, duration = 400 } = {}) {
  return els.slice(0, 8).map((el, i) => el.animate(
    [{ opacity: 0.2, filter: 'blur(6px)', translate: '0 8px' }, { opacity: 1, filter: 'blur(0)', translate: '0 0' }],
    { duration, delay: i * step, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'backwards' },
  ));
}
