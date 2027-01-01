// @ts-check
// DOM-freie Karten-Ableitungen (BRD-02, D-05).

/**
 * @param {{ subtasks?: Array<{ done?: boolean }> }} task
 * @returns {{ done: number, total: number }}
 */
export function subtaskProgress(task) {
  const list = Array.isArray(task?.subtasks) ? task.subtasks : [];
  return { done: list.filter((s) => s?.done).length, total: list.length };
}

/**
 * @template T
 * @param {T[]} items
 * @param {number} [max]
 * @returns {{ visible: T[], rest: number }}
 */
function overflow(items, max = 3) {
  const list = Array.isArray(items) ? items : [];
  return { visible: list.slice(0, max), rest: Math.max(0, list.length - max) };
}

/** @param {string[]} ids @param {number} [max] */
export function avatarOverflow(ids, max = 3) { return overflow(ids, max); }

/** @param {string[]} ids @param {number} [max] */
export function labelOverflow(ids, max = 3) { return overflow(ids, max); }

/** @type {Map<string, Intl.ListFormat>} Formatter je Locale (viele Karten, INP). */
const LISTS = new Map();

/**
 * Zugänglicher Name des Avatar-Stapels: sichtbare Namen plus „N weitere“ (270101-kiq).
 * @param {string[]} names
 * @param {string} locale
 * @param {(n: number) => string} more Text für den Rest, vom Aufrufer übersetzt
 * @param {number} [max]
 * @returns {string}
 */
export function assigneeNames(names, locale, more, max = 3) {
  const valid = Array.isArray(names) ? names.filter((n) => typeof n === 'string' && n.trim()) : [];
  const { visible, rest } = overflow(valid, max);
  let list = LISTS.get(locale);
  if (!list) LISTS.set(locale, (list = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' })));
  return list.format(rest ? [...visible, more(rest)] : visible);
}
