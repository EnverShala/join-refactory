// @ts-check
// Schema-Migrationen für IndexedDB. Version = Anzahl der Schritte.
// Regel: Neue Schritte werden nur angehängt, nie verändert. Sie laufen synchron im
// versionchange-Tx (kein await auf Nicht-IDB-Dinge) und transformieren Daten per Cursor
// mit onsuccess. Kein Seed von Standardspalten im Upgrade.
import { STORE_DEFS } from './schema.js';

/** v1: alle Stores samt Indizes anlegen (idempotent). @param {IDBDatabase} db */
function v1(db) {
  for (const [name, def] of Object.entries(STORE_DEFS)) {
    if (db.objectStoreNames.contains(name)) continue;
    const store = db.createObjectStore(name, { keyPath: def.keyPath });
    for (const index of def.indexes) {
      store.createIndex(index.name, index.keyPath, { unique: false });
    }
  }
}

/** @type {Array<(db: IDBDatabase, tx: IDBTransaction) => void>} */
export const MIGRATIONS = [v1];

export const VERSION = MIGRATIONS.length;
