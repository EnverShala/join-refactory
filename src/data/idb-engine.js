// @ts-check
// IndexedDB-Engine hinter derselben Schnittstelle wie die MemoryEngine.
// Kein Top-Level-Zugriff auf indexedDB, IDBKeyRange oder navigator (Node-importierbar).
import { ConflictError, QuotaError, RepositoryError, StorageUnavailableError, ValidationError } from './errors.js';
import { MIGRATIONS } from './migrations.js';
import { STORE_DEFS } from './schema.js';

/** Browser-Fehler auf typisierte Repository-Fehler abbilden. @param {any} e */
export function mapError(e) {
  if (e instanceof RepositoryError) return e;
  const name = e?.name;
  if (name === 'QuotaExceededError' || e?.code === 22) return new QuotaError({ cause: e });
  if (name === 'ConstraintError') {
    return Object.assign(new ConflictError('constraint', '', { reason: 'constraint' }), { cause: e });
  }
  // Netz hinter der ID-Prüfung im Repository: ungültige Schlüssel/nicht klonbare Werte nie roh weitergeben.
  if (name === 'DataError' || name === 'DataCloneError') {
    return Object.assign(new ValidationError([{ field: '_', code: 'invalid' }]), { cause: e });
  }
  if (name === 'VersionError') return new StorageUnavailableError('version-downgrade', { cause: e });
  if (name === 'UnknownError' && /preparing blob/i.test(String(e?.message))) {
    return new StorageUnavailableError('blob-unsupported', { cause: e });
  }
  if (name === 'SecurityError' || name === 'InvalidStateError' || name === 'UnknownError' || name === 'AbortError') {
    return new StorageUnavailableError('unavailable', { cause: e });
  }
  return e;
}

/** Promise um einen IDBRequest, nur innerhalb eines Tx. @param {IDBRequest} r */
const req = (r) => new Promise((ok, fail) => {
  r.onsuccess = () => ok(r.result);
  r.onerror = () => fail(r.error);
});

/**
 * Ein Tx. fn darf nur auf req()-Promises warten. Auflösung erst bei complete.
 * @template T
 * @param {IDBDatabase} db @param {string[]} storeNames @param {IDBTransactionMode} mode
 * @param {(tx: IDBTransaction) => Promise<T>} fn @returns {Promise<T>}
 */
export function runTx(db, storeNames, mode, fn) {
  return new Promise((resolve, reject) => {
    let tx;
    let result;
    let failure;
    try {
      tx = db.transaction(storeNames, mode);
    } catch (e) {
      reject(mapError(e));
      return;
    }
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(mapError(failure ?? tx.error));
    let p;
    try {
      p = Promise.resolve(fn(tx));
    } catch (e) {
      p = Promise.reject(e);
    }
    p.then((r) => { result = r; }, (e) => {
      failure = e;
      try { tx.abort(); } catch { /* bereits beendet */ }
    });
  });
}

/**
 * @param {string} name
 * @param {{ migrations?: typeof MIGRATIONS, onBlocked?: () => void, onClosed?: (reason: string) => void }} [options]
 * @returns {Promise<IDBDatabase>}
 */
export function openIdb(name, { migrations = MIGRATIONS, onBlocked, onClosed } = {}) {
  return new Promise((resolve, reject) => {
    let idb;
    try { idb = globalThis.indexedDB; } catch { idb = undefined; }
    if (!idb) {
      reject(new StorageUnavailableError('unavailable'));
      return;
    }
    let open;
    try {
      open = idb.open(name, migrations.length);
    } catch (e) {
      reject(mapError(e));
      return;
    }
    open.onupgradeneeded = (ev) => {
      const tx = /** @type {IDBTransaction} */ (open.transaction);
      try {
        for (let v = ev.oldVersion; v < migrations.length; v++) migrations[v](open.result, tx);
      } catch (e) {
        try { tx.abort(); } catch { /* bereits beendet */ }
        reject(mapError(e));
      }
    };
    open.onblocked = () => onBlocked?.();
    open.onerror = () => reject(mapError(open.error));
    open.onsuccess = () => {
      const db = open.result;
      db.onversionchange = () => { db.close(); onClosed?.('versionchange'); };
      db.onclose = () => onClosed?.('close');
      resolve(db);
    };
  });
}

/** @param {IDBTransaction} tx @param {string[]} storeNames @param {typeof STORE_DEFS} defs */
function makeStores(tx, storeNames, defs) {
  /** @type {Record<string, any>} */
  const stores = {};
  for (const name of storeNames) {
    const def = defs[/** @type {keyof typeof defs} */ (name)];
    if (!def) throw new Error(`unknown store ${name}`);
    const store = tx.objectStore(name);
    stores[name] = {
      get: (/** @type {any} */ key) => req(store.get(key)),
      put: async (/** @type {any} */ record) => { await req(store.put(record)); },
      delete: async (/** @type {any} */ key) => { await req(store.delete(key)); },
      clear: async () => { await req(store.clear()); },
      getAll: () => req(store.getAll()),
      getAllByIndex: (/** @type {string} */ indexName, /** @type {any} */ eq) => {
        const index = store.index(indexName);
        if (eq === undefined) return req(index.getAll());
        const range = Array.isArray(index.keyPath)
          ? IDBKeyRange.bound([eq], [eq, []])
          : IDBKeyRange.only(eq);
        return req(index.getAll(range));
      },
    };
  }
  return stores;
}

export class IdbEngine {
  /** @param {IDBDatabase} db @param {{ defs?: typeof STORE_DEFS }} [options] */
  constructor(db, { defs = STORE_DEFS } = {}) {
    this.db = db;
    this.defs = defs;
  }

  /**
   * @template T
   * @param {string[]} storeNames @param {'readonly'|'readwrite'} mode
   * @param {(stores: Record<string, any>) => Promise<T>} fn @returns {Promise<T>}
   */
  tx(storeNames, mode, fn) {
    return runTx(this.db, storeNames, mode, (tx) => fn(makeStores(tx, storeNames, this.defs)));
  }

  close() { this.db.close(); }
}
