// @ts-check
// Quick 270101-rt8 Plan 02: DOM-freie Zwischenwerte des Number Tickers (Effekt 3).

/** Eine Zahl mit optionalen Tausender- und Dezimaltrennern (Punkt, Komma, geschützte Leerzeichen). */
const NUM = /\d(?:[\d.,\u00a0\u202f]*\d)?/g;

/**
 * Kubisches Ease-out, p in [0, 1].
 * @param {number} p
 * @returns {number}
 */
export function easeOut(p) {
  return 1 - (1 - p) ** 3;
}

/**
 * Ersetzt jede Zahl im Text durch ihren Zwischenwert bei Fortschritt p; p >= 1 liefert exakt den Endtext.
 * @param {string} finalText
 * @param {number} p
 * @param {(n: number) => string} format
 * @returns {string}
 */
export function tickText(finalText, p, format) {
  if (p >= 1) return finalText;
  const q = Math.max(0, p);
  return finalText.replace(NUM, (m) => format(Math.round(Number(m.replace(/\D/g, '')) * q)));
}
