// @ts-check
import { LABEL_COLORS } from '../data/schema.js';

/**
 * Legt Standard-Labels genau einmal an (D-08). Bestehende Labels (Demo) bleiben unverändert.
 * @param {any} repo
 * @param {string[]} names
 */
export async function ensureDefaultLabels(repo, names) {
  if (await repo.meta.get('labelsSeeded')) return;
  if ((await repo.labels.list()).length > 0) {
    await repo.meta.set('labelsSeeded', true);
    return;
  }
  for (const [i, name] of names.entries()) {
    await repo.labels.create({ name, color: LABEL_COLORS[i % LABEL_COLORS.length] });
  }
  await repo.meta.set('labelsSeeded', true);
}
