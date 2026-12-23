// @ts-check
// DOM-freie Label-Logik (CUS-04).
import { normalizeText } from './filter.js';

/**
 * Doppelter Name? Case-insensitiv und diakritik-normalisiert; leerer Name zählt nicht.
 * @param {string} name
 * @param {{ id: string, name: string }[]} labels
 * @param {string} [exceptId] eigener Datensatz, wird ausgenommen
 */
export function isDuplicateLabel(name, labels, exceptId) {
  const n = normalizeText(name);
  if (!n) return false;
  return labels.some((l) => l.id !== exceptId && normalizeText(l.name) === n);
}
