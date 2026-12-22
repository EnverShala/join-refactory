// @ts-check
// DOM-freie Gruppierung der Kontaktliste (D-09).

const collator = new Intl.Collator('de', { sensitivity: 'base' });

/** @param {string} name @returns {string} */
export function initialOf(name) {
  const first = [...String(name ?? '').trim().normalize('NFD')][0] ?? '';
  const base = first.replace(/\p{M}/gu, '').toLocaleUpperCase('de');
  return /^\p{L}$/u.test(base) ? base : '#';
}

/**
 * @template {{ name: string }} T
 * @param {T[]} list
 * @returns {Array<{ letter: string, items: T[] }>}
 */
export function groupContacts(list) {
  const sorted = [...list].sort((a, b) => collator.compare(a.name, b.name));
  /** @type {Map<string, T[]>} */
  const map = new Map();
  for (const c of sorted) {
    const l = initialOf(c.name);
    const arr = map.get(l);
    if (arr) arr.push(c); else map.set(l, [c]);
  }
  const groups = [...map].map(([letter, items]) => ({ letter, items }));
  groups.sort((a, b) => {
    if (a.letter === '#') return 1;
    if (b.letter === '#') return -1;
    return collator.compare(a.letter, b.letter);
  });
  return groups;
}
