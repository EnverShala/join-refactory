// @ts-check
import { LABEL_COLORS } from '../data/schema.js';

/** Feste IDs je Standard-Label: Zwei gleichzeitige Erststarts können so keine Doppel erzeugen. */
export const DEFAULT_LABEL_IDS = Object.freeze([
  'd7f0f480-11b9-4f55-b33a-0939e7e8678c',
  '85e39e36-6c5d-4d3e-bec3-41b807e2a659',
  '174803da-3c8c-4fc7-a11d-838c96635d48',
  '9f27d887-5681-4a41-af61-abf49ca6c5fb',
]);

/** Ein anderer Start war schneller (CONFLICT); alles andere bleibt ein Fehler. @param {unknown} error */
function ignoreConflict(error) {
  if (/** @type {any} */ (error)?.code !== 'CONFLICT') throw error;
}

/**
 * Legt Standard-Labels genau einmal an (D-08). Bestehende Labels (Demo) bleiben unverändert.
 * @param {any} repo
 * @param {string[]} names
 */
export async function ensureDefaultLabels(repo, names) {
  if (await repo.meta.get('labelsSeeded')) return;
  if ((await repo.labels.list()).length === 0) {
    for (const [i, name] of names.entries()) {
      await repo.labels.create({ id: DEFAULT_LABEL_IDS[i], name, color: LABEL_COLORS[i % LABEL_COLORS.length] }).catch(ignoreConflict);
    }
  }
  await repo.meta.set('labelsSeeded', true).catch(ignoreConflict);
}
