// @ts-check
// Schema-Migrationen für IndexedDB. Version = Anzahl der Schritte.
// Regel: Neue Schritte werden nur angehängt, nie verändert. Sie laufen synchron im
// versionchange-Tx (kein await auf Nicht-IDB-Dinge) und transformieren Daten per Cursor
// mit onsuccess. Kein Seed von Standardspalten im Upgrade.

/**
 * Eingefrorene Store-Definition von Version 1. Bewusst NICHT aus STORE_DEFS gelesen: Ein späterer
 * Ausbau von STORE_DEFS (neuer Index/Store) gehört in einen neuen Schritt, sonst würde er v1
 * rückwirkend verändern und neue und bestehende Datenbanken liefen auseinander.
 * Ein Unit-Test prüft, dass alle Schritte zusammen STORE_DEFS ergeben.
 */
const V1_STORES = Object.freeze({
  tasks: { keyPath: 'id', indexes: [{ name: 'byColumn', keyPath: ['columnId', 'order'] }] },
  columns: { keyPath: 'id', indexes: [{ name: 'byOrder', keyPath: 'order' }] },
  labels: { keyPath: 'id', indexes: [] },
  contacts: { keyPath: 'id', indexes: [] },
  attachments: { keyPath: 'id', indexes: [{ name: 'byTask', keyPath: 'taskId' }] },
  meta: { keyPath: 'key', indexes: [] },
});

/** v1: alle Stores samt Indizes anlegen (läuft nur bei oldVersion 0, also auf leerer DB). @param {IDBDatabase} db */
function v1(db) {
  for (const [name, def] of Object.entries(V1_STORES)) {
    const store = db.createObjectStore(name, { keyPath: def.keyPath });
    for (const index of def.indexes) {
      store.createIndex(index.name, index.keyPath, { unique: false });
    }
  }
}

/** @type {Array<(db: IDBDatabase, tx: IDBTransaction) => void>} */
export const MIGRATIONS = [v1];

export const VERSION = MIGRATIONS.length;
