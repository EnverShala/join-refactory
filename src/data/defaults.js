// @ts-check
import { ValidationError } from './errors.js';

/** @type {WeakMap<object, Promise<any[]>>} */
const running = new WeakMap();

/**
 * Legt die vier Standardspalten idempotent an (meta.seeded). Die Titel liefert der Aufrufer per i18n,
 * Phase 3 ruft mit t('column.default.*') auf. Die letzte Spalte ist die Erledigt-Spalte.
 * @param {any} repo
 * @param {string[]} titles
 */
export function seedDefaultColumns(repo, titles) {
  if (!Array.isArray(titles) || titles.length !== 4 || titles.some((x) => typeof x !== 'string' || !x.trim())) {
    return Promise.reject(new ValidationError([{ field: 'titles', code: 'invalid' }]));
  }
  const existing = running.get(repo);
  if (existing) return existing.then(() => []);
  const p = (async () => {
    if (await repo.meta.get('seeded')) return [];
    if ((await repo.columns.list()).length > 0) {
      await repo.meta.set('seeded', { at: new Date().toISOString(), skipped: true });
      return [];
    }
    const created = [];
    for (const [i, title] of titles.entries()) created.push(await repo.columns.create({ title, isDone: i === 3 }));
    await repo.meta.set('seeded', { at: new Date().toISOString() });
    return created;
  })();
  running.set(repo, p);
  const clear = () => running.delete(repo);
  p.then(clear, clear);
  return p;
}
