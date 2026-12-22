// @ts-check
// Deterministische Avatar-Farbe und Initialen (D-10).
import { initialOf } from './group.js';

/** FNV-1a 32 Bit, Ergebnis 1..6. @param {string} id @returns {number} */
export function hueFor(id) {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return ((h >>> 0) % 6) + 1;
}

/** Erstes und letztes Wort, max. 2 Zeichen. @param {string} name @returns {string} */
export function initials(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '#';
  if (words.length === 1) return initialOf(words[0]);
  return initialOf(words[0]) + initialOf(words[words.length - 1]);
}
