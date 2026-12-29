// @ts-check
// Einzige Weiche zwischen lokalem Board und Server-Board. Entschieden wird allein am Konto-Objekt,
// das das Gateway geliefert hat. Fehler bleiben Fehler; das Server-Board hat keinen lokalen Ersatz.
import { seedDefaultColumns } from './defaults.js';
import { openRepository } from './index.js';

/**
 * @param {{ id: string, mode?: string }} account
 * @param {{
 *   titles?: () => string[],
 *   onUnauthenticated?: () => void,
 *   openLocal?: (id: string) => Promise<any>,
 *   loadHttp?: () => Promise<{ createHttpRepository: (options: { onUnauthenticated?: () => void }) => any }>,
 * }} [options] `titles` ist im Servermodus Pflicht (Standardspalten).
 */
export async function openRepositoryFor(account, { titles, onUnauthenticated, openLocal = openRepository, loadHttp = () => import('./http-repository.js') } = {}) {
  if (account?.mode !== 'server') return openLocal(account.id);
  // Dynamisch geladen: Gäste und lokale Konten holen den HTTP-Code nie.
  const repo = (await loadHttp()).createHttpRepository({ onUnauthenticated });
  if (!(await repo.meta.get('seeded'))) await seedDefaultColumns(repo, /** @type {() => string[]} */ (titles)());
  return repo;
}
