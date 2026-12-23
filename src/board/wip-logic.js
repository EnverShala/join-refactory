// @ts-check
// DOM-freie WIP-Limit-Logik (CUS-03, weiches Limit).

/**
 * @param {number} count
 * @param {number | null | undefined} limit
 */
export function wipState(count, limit) {
  const limited = typeof limit === 'number' && limit > 0;
  return { limited, over: limited && count > /** @type {number} */ (limit), count, limit: limited ? limit : null };
}

/**
 * Flanke nicht-über zu über (Ansage nur einmal).
 * @param {boolean} prevOver
 * @param {boolean} nextOver
 */
export function wipCrossed(prevOver, nextOver) {
  return !prevOver && nextOver;
}
