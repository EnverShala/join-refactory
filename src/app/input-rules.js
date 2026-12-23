// @ts-check
// DOM-freie Zeichenregeln für Felder mit geschlossenem Zeichensatz (nur UX, Schema bleibt maßgeblich).
// Die phone-Regel entspricht der Zeichenklasse von PHONE_RE (WR-04); ein Unit-Test sichert die Gleichheit.

export const INPUT_RULES = Object.freeze({
  phone: /^[+0-9 ()/-]$/,
  digits: /^[0-9]$/,
});

/** @param {string} rule */
function ruleOf(rule) {
  const re = /** @type {Record<string, RegExp>} */ (INPUT_RULES)[rule];
  if (!re) throw new TypeError(`Unbekannte Eingaberegel: ${rule}`);
  return re;
}

/**
 * Behält nur erlaubte Zeichen (je Codepoint).
 * @param {string} text @param {keyof typeof INPUT_RULES} rule
 * @returns {{ value: string, rejected: boolean }}
 */
export function filterText(text, rule) {
  const re = ruleOf(rule);
  const chars = [...String(text ?? '')];
  const kept = chars.filter((c) => re.test(c));
  return { value: kept.join(''), rejected: kept.length !== chars.length };
}

/** @param {string} text @param {keyof typeof INPUT_RULES} rule */
export function isAllowedText(text, rule) {
  return !filterText(text, rule).rejected;
}
