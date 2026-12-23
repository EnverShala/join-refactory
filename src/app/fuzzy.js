// @ts-check
// Kleines Fuzzy-Matching für die Command Palette (CMD-02). Keine Regex aus Nutzereingaben.
import { normalizeText } from '../board/filter.js';

/**
 * 3 Präfix, 2 Wortanfang, 1 Teilsequenz, 0 kein Treffer.
 * @param {string} query
 * @param {string} text
 * @returns {number}
 */
export function fuzzyScore(query, text) {
  const q = normalizeText(query);
  const t = normalizeText(text);
  if (!q) return 1;
  if (t.startsWith(q)) return 3;
  if (t.split(/[\s\-_/.,]+/).some((w) => w.startsWith(q))) return 2;
  let i = 0;
  for (const ch of t) {
    if (ch === q[i]) i += 1;
    if (i === q.length) return 1;
  }
  return 0;
}

/**
 * @template T
 * @param {T[]} items
 * @param {string} query
 * @param {(item: T) => string} getText
 * @returns {T[]}
 */
export function fuzzyFilter(items, query, getText) {
  if (!normalizeText(query)) return [...items];
  return items
    .map((item, index) => ({ item, index, text: getText(item), score: fuzzyScore(query, getText(item)) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.text.length - b.text.length || a.index - b.index)
    .map((r) => r.item);
}
