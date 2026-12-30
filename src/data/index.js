// @ts-check
// Einstieg in die Datenschicht. Kein Top-Level-Zugriff auf Browser-Globals (Node-importierbar).
import { ValidationError } from './errors.js';
import { IdbEngine, openIdb } from './idb-engine.js';
import { Repository } from './repository.js';
import { attachPersistence } from './storage.js';

export { storageStatus } from './storage.js';
export { seedDefaultColumns, defaultColumnSpecs } from './defaults.js';

const ACCOUNT_ID_RE = /^[a-z0-9-]{1,64}$/;

/**
 * Datenbankname eines Kontos. Gast: 'guest' ergibt 'join-guest'.
 * @param {string} accountId
 */
export function dbName(accountId) {
  if (typeof accountId !== 'string' || !ACCOUNT_ID_RE.test(accountId)) {
    throw new ValidationError([{ field: 'accountId', code: 'invalid' }]);
  }
  return `join-${accountId}`;
}

/**
 * Einzige Fabrik für IndexedDB-Repositories (eine DB pro Konto).
 * Die Konto-Registry `join-accounts` folgt in Phase 3; das Löschen eines Kontos geschieht
 * nach `repo.close()` per `indexedDB.deleteDatabase(dbName(id))` in Phase 7.
 * @param {string} accountId
 * @param {{ migrations?: any, onBlocked?: () => void, channel?: boolean, requestPersistence?: boolean }} [options]
 */
export async function openRepository(accountId, { migrations, onBlocked, channel = true, requestPersistence = true } = {}) {
  const name = dbName(accountId);
  /** @type {Repository | null} */
  let repo = null;
  const db = await openIdb(name, { migrations, onBlocked, onClosed: (reason) => repo?.markClosed(reason) });
  // Channel erst nach erfolgreichem Öffnen, damit bei Fehlern nichts offen bleibt.
  const bc = channel && typeof BroadcastChannel === 'function' ? new BroadcastChannel(name) : null;
  repo = new Repository(new IdbEngine(db), { channel: bc });
  if (requestPersistence) attachPersistence(repo);
  return repo;
}
