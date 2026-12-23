// @ts-check
// In-Memory-Engine hinter derselben Schnittstelle wie IndexedDB: Snapshot-Rollback,
// serialisierte Transaktionen, Klonen ein/aus, IDB-gleiche Index-Sortierung.
import { STORE_DEFS } from './schema.js';

/** Typrang der IDB-Schlüsselordnung: Zahl < String < Array. @param {unknown} k */
function rank(k) {
  if (typeof k === 'number') return 0;
  if (typeof k === 'string') return 1;
  if (Array.isArray(k)) return 2;
  throw new TypeError('invalid key');
}

/**
 * IDB-Schlüsselordnung für Zahlen, Strings (UTF-16-Code-Units) und Arrays. Nie localeCompare.
 * @param {any} a @param {any} b @returns {number}
 */
export function compareKeys(a, b) {
  const ra = rank(a);
  const rb = rank(b);
  if (ra !== rb) return ra < rb ? -1 : 1;
  if (ra === 2) {
    const n = Math.min(a.length, b.length);
    for (let i = 0; i < n; i++) {
      const c = compareKeys(a[i], b[i]);
      if (c !== 0) return c;
    }
    return a.length === b.length ? 0 : a.length < b.length ? -1 : 1;
  }
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Index-Schlüssel eines Datensatzes oder undefined, wenn eine Komponente fehlt. */
function indexKey(record, keyPath) {
  if (Array.isArray(keyPath)) {
    const parts = keyPath.map((p) => record[p]);
    return parts.some((v) => v === undefined || v === null) ? undefined : parts;
  }
  const v = record[keyPath];
  return v === undefined || v === null ? undefined : v;
}

/**
 * @param {Record<string, Map<any, any>>} work
 * @param {string[]} storeNames
 * @param {'readonly'|'readwrite'} mode
 * @param {typeof STORE_DEFS} defs
 */
function makeStores(work, storeNames, mode, defs) {
  const writable = mode === 'readwrite';
  /** @type {Record<string, any>} */
  const stores = {};
  for (const name of storeNames) {
    const def = defs[/** @type {keyof typeof defs} */ (name)];
    if (!def) throw new Error(`unknown store ${name}`);
    const map = work[name];
    const byPk = (a, b) => compareKeys(a[def.keyPath], b[def.keyPath]);
    stores[name] = {
      async get(key) {
        const r = map.get(key);
        return r === undefined ? undefined : structuredClone(r);
      },
      async put(record) {
        if (!writable) throw new Error('readonly transaction');
        const copy = structuredClone(record);
        const key = copy?.[def.keyPath];
        if (key === undefined || key === null) throw new Error('missing key');
        map.set(key, copy);
      },
      async delete(key) {
        if (!writable) throw new Error('readonly transaction');
        map.delete(key);
      },
      async clear() {
        if (!writable) throw new Error('readonly transaction');
        map.clear();
      },
      async getAll() {
        return [...map.values()].sort(byPk).map((r) => structuredClone(r));
      },
      async getAllByIndex(indexName, eq) {
        const idx = def.indexes.find((i) => i.name === indexName);
        if (!idx) throw new Error(`unknown index ${indexName}`);
        const rows = [];
        for (const r of map.values()) {
          const k = indexKey(r, idx.keyPath);
          if (k === undefined) continue;
          if (eq !== undefined && (Array.isArray(k) ? k[0] : k) !== eq) continue;
          rows.push({ k, r });
        }
        rows.sort((x, y) => compareKeys(x.k, y.k) || byPk(x.r, y.r));
        return rows.map((x) => structuredClone(x.r));
      },
    };
  }
  // Zugriff auf Stores außerhalb von storeNames wirft (wie IDB NotFoundError).
  return new Proxy(stores, {
    get(target, prop) {
      if (typeof prop === 'string' && !(prop in target)) throw new Error(`store ${prop} not in transaction`);
      return Reflect.get(target, prop);
    },
  });
}

export class MemoryEngine {
  /** @type {Record<string, Map<any, any>>} */
  #data = {};
  #queue = Promise.resolve();
  #closed = false;
  #defs;

  /** @param {typeof STORE_DEFS} [defs] */
  constructor(defs = STORE_DEFS) {
    this.#defs = defs;
    for (const name of Object.keys(defs)) this.#data[name] = new Map();
  }

  /**
   * @template T
   * @param {string[]} storeNames
   * @param {'readonly'|'readwrite'} mode
   * @param {(stores: Record<string, any>) => Promise<T>} fn
   * @returns {Promise<T>}
   */
  tx(storeNames, mode, fn) {
    if (this.#closed) return Promise.reject(new Error('engine closed'));
    const run = async () => {
      const write = mode === 'readwrite';
      const work = write ? structuredClone(this.#data) : this.#data; // Klon = Rollback-Puffer
      const result = await fn(makeStores(work, storeNames, mode, this.#defs));
      if (write) this.#data = work; // Commit
      return result;
    };
    const p = this.#queue.then(run, run);
    this.#queue = p.catch(() => {}); // Kette bleibt nach Fehlern intakt
    return p;
  }

  close() {
    this.#closed = true;
  }
}
