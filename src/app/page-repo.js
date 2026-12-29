// @ts-check
// Repository einer geschützten Seite: lokal oder Server nach Konto-Objekt, mit Spaltentiteln in der
// aktuellen Sprache und dem zentralen Sitzungsablauf.
import { openRepositoryFor } from '../data/open-for-account.js';
import { t } from './i18n.js';
import { expireSession } from './session-expiry.js';

const COLUMN_KEYS = ['column.default.todo', 'column.default.inProgress', 'column.default.awaitFeedback', 'column.default.done'];

/** @param {{ id: string, mode?: string }} account */
export function openPageRepository(account) {
  return openRepositoryFor(account, {
    titles: () => COLUMN_KEYS.map((k) => t(k)),
    onUnauthenticated: () => expireSession(),
  });
}

/**
 * Synchronisierung der Seite, nur im Servermodus: Der Start-Cursor wird vor dem ersten Laden geholt.
 * @param {any} repo @param {'board' | 'contacts' | 'dashboard'} scope
 */
export async function primeSync(repo, scope) {
  if (!repo?.remote) return null;
  try {
    const { createSync } = await import('./sync.js');
    const sync = createSync({ repo, scope });
    await sync.prime();
    return sync;
  } catch (error) {
    console.error(error);
    return null;
  }
}
