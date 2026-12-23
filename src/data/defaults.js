// @ts-check
import { ValidationError } from './errors.js';

/**
 * Legt die vier Standardspalten idempotent an (meta.seeded). Die Titel liefert der Aufrufer per i18n,
 * Phase 3 ruft mit t('column.default.*') auf. Die letzte Spalte ist die Erledigt-Spalte.
 * Der Seed läuft atomar in einem Tx (Repository#seedColumns): kein Teil-Seed bei Abbruch,
 * keine doppelten Spalten, wenn zwei Tabs gleichzeitig ein neues Konto öffnen.
 * @param {any} repo
 * @param {string[]} titles
 */
export function seedDefaultColumns(repo, titles) {
  try {
    return repo.seedColumns(defaultColumnSpecs(titles));
  } catch (e) {
    return Promise.reject(e);
  }
}

/**
 * Prüft die vier Titel und liefert die Spalten-Specs (letzte = Erledigt-Spalte).
 * @param {string[]} titles
 * @returns {Array<{ title: string, isDone: boolean }>}
 */
export function defaultColumnSpecs(titles) {
  if (!Array.isArray(titles) || titles.length !== 4 || titles.some((x) => typeof x !== 'string' || !x.trim())) {
    throw new ValidationError([{ field: 'titles', code: 'invalid' }]);
  }
  return titles.map((title, i) => ({ title, isDone: i === 3 }));
}
