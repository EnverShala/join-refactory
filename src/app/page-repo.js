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
