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

/**
 * Doppelter Spaltenname? Gleiche Normalisierung wie bei Labels (eindeutige Ziele im Verschieben-Menü).
 * @param {string} name
 * @param {{ id: string, title: string }[]} columns
 * @param {string} [exceptId]
 */
export function isDuplicateColumn(name, columns, exceptId) {
  const n = normalizeText(name);
  if (!n) return false;
  return columns.some((c) => c.id !== exceptId && normalizeText(c.title) === n);
}
