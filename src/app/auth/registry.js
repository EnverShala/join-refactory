// @ts-check
// Konto-Registry (DB join-accounts). Eindeutigkeit der E-Mail im selben readwrite-Tx plus unique-Index.
import { IdbEngine, openIdb } from '../../data/idb-engine.js';
import { MemoryEngine } from '../../data/memory-engine.js';
import { AUTH_CODES, AuthError } from './gateway.js';

export const ACCOUNT_DEFS = {
  accounts: { keyPath: 'id', indexes: [{ name: 'byEmail', keyPath: 'emailNorm' }] },
};

/** @param {IDBDatabase} db */
function v1(db) {
  const store = db.createObjectStore('accounts', { keyPath: 'id' });
  store.createIndex('byEmail', 'emailNorm', { unique: true });
}

/**
 * @typedef {{ id: string, name: string, email: string, emailNorm: string, salt: Uint8Array, hash: Uint8Array, iterations: number, kdf: string, createdAt: string, deleting?: boolean }} AccountRecord
 */

export class Registry {
  #engine;
  /** @param {any} engine */
  constructor(engine) {
    this.#engine = engine;
  }

  /** @param {AccountRecord} record */
  async create(record) {
    try {
      await this.#engine.tx(['accounts'], 'readwrite', async (s) => {
        if ((await s.accounts.getAllByIndex('byEmail', record.emailNorm)).length) throw new AuthError(AUTH_CODES.EMAIL_TAKEN);
        await s.accounts.put(record);
      });
    } catch (e) {
      if (e instanceof AuthError) throw e;
      // unique-Index-Verletzung im IDB-Tx
      if (/** @type {any} */ (e)?.name === 'ConstraintError' || /** @type {any} */ (e)?.cause?.name === 'ConstraintError') throw new AuthError(AUTH_CODES.EMAIL_TAKEN, { cause: e });
      throw e;
    }
  }

  /** @param {string} emailNorm @returns {Promise<AccountRecord | undefined>} */
  async findByEmail(emailNorm) {
    return (await this.#engine.tx(['accounts'], 'readonly', (s) => s.accounts.getAllByIndex('byEmail', emailNorm)))[0];
  }

  /** @param {string} id @returns {Promise<AccountRecord | undefined>} */
  get(id) {
    return this.#engine.tx(['accounts'], 'readonly', (s) => s.accounts.get(id));
  }

  /** @param {string} id @param {string} name */
  async rename(id, name) {
    return this.#engine.tx(['accounts'], 'readwrite', async (s) => {
      const r = await s.accounts.get(id);
      if (!r) return undefined;
      const next = { ...r, name };
      await s.accounts.put(next);
      return next;
    });
  }

  /**
   * Tombstone fürs Konto-Löschen (WR-03): ein markiertes Konto gilt überall als nicht vorhanden.
   * @param {string} id @param {boolean} on
   */
  setDeleting(id, on) {
    return this.#engine.tx(['accounts'], 'readwrite', async (s) => {
      const r = await s.accounts.get(id);
      if (!r) return;
      const next = { ...r };
      if (on) next.deleting = true;
      else delete next.deleting;
      await s.accounts.put(next);
    });
  }

  /** Kompensation bei fehlgeschlagenem Signup (WR-01). @param {string} id */
  remove(id) {
    return this.#engine.tx(['accounts'], 'readwrite', (s) => s.accounts.delete(id));
  }

  close() {
    this.#engine.close();
  }
}

export function createMemoryRegistry() {
  return new Registry(new MemoryEngine(/** @type {any} */ (ACCOUNT_DEFS)));
}

export async function openRegistry() {
  const db = await openIdb('join-accounts', { migrations: [v1] });
  return new Registry(new IdbEngine(db, { defs: /** @type {any} */ (ACCOUNT_DEFS) }));
}
