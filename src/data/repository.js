// @ts-check
// Zentrale Repository-Logik (Validierung, Versionen, Order, Ereignisse) über einer Engine-Schnittstelle.
// Kein Zugriff auf Browser-Globals; Engines (Memory, IndexedDB) sind austauschbar.
import { ConflictError, NotFoundError, StorageUnavailableError } from './errors.js';
import { keyBetween } from './fractional-index.js';
import { createId, normalizeCreate, normalizePatch, validateRecord } from './schema.js';

/**
 * @typedef {object} StoreApi
 * @property {(key: string) => Promise<any>} get
 * @property {(record: any) => Promise<void>} put
 * @property {(key: string) => Promise<void>} delete
 * @property {() => Promise<any[]>} getAll
 * @property {(indexName: string, eq?: any) => Promise<any[]>} getAllByIndex
 */
/**
 * @typedef {object} Engine
 * @property {<T>(storeNames: string[], mode: 'readonly'|'readwrite', fn: (stores: Record<string, StoreApi>) => Promise<T>) => Promise<T>} tx
 * @property {() => void} close
 */
/**
 * @typedef {object} ChangeDetail
 * @property {string} entity
 * @property {'create'|'update'|'delete'|'move'|'restore'} op
 * @property {string} id
 * @property {boolean} remote
 */
/** @typedef {{ id: string, version: number, createdAt: string, updatedAt: string }} Meta */
/** @typedef {Meta & { title: string, description: string, columnId: string, order: string, priority: 'urgent'|'medium'|'low', dueDate: string|null, labelIds: string[], assigneeIds: string[], subtasks: Array<{ id: string, title: string, done: boolean }>, archived: boolean }} Task */
/** @typedef {Meta & { title: string, order: string, isDone: boolean, wipLimit: number|null }} Column */
/** @typedef {Meta & { name: string, color: string }} Label */
/** @typedef {Meta & { name: string, email: string, phone: string }} Contact */
/** @typedef {Meta & { taskId: string, name: string, blob: Blob, type: string, size: number }} Attachment */

/** Entitäten mit Fractional-Index-Schlüssel `order`. */
const ORDERED = ['tasks', 'columns'];

export class Repository extends EventTarget {
  #engine;
  #channel;
  #now;
  #uuid;
  #closed = false;
  /** @type {string} */
  instanceId;

  /**
   * @param {Engine} engine
   * @param {{ channel?: any, now?: () => string, uuid?: () => string }} [options]
   */
  constructor(engine, { channel = null, now = () => new Date().toISOString(), uuid = createId } = {}) {
    super();
    this.#engine = engine;
    this.#channel = channel;
    this.#now = now;
    this.#uuid = uuid;
    this.instanceId = uuid();
    if (channel) {
      // Nachricht trägt nur {entity, op, id, by}; Daten kommen immer aus dem eigenen Speicher.
      channel.onmessage = (/** @type {MessageEvent} */ ev) => {
        const m = ev?.data;
        if (!m || typeof m !== 'object' || m.by === this.instanceId) return;
        if (typeof m.entity !== 'string' || typeof m.op !== 'string' || typeof m.id !== 'string') return;
        this.dispatchEvent(new CustomEvent('change', { detail: { entity: m.entity, op: m.op, id: m.id, remote: true } }));
      };
    }
    this.tasks = this.#entityApi('tasks');
    this.columns = this.#entityApi('columns');
    this.labels = this.#entityApi('labels');
    this.contacts = this.#entityApi('contacts');
    this.attachments = this.#entityApi('attachments');
    this.meta = {
      get: async (/** @type {string} */ key) => (await this.#read(['meta'], (s) => s.meta.get(key)))?.value,
      set: (/** @type {string} */ key, /** @type {any} */ value) =>
        this.#write(['meta'], async (s) => { await s.meta.put({ key, value }); }, () => []),
    };
  }

  get closed() {
    return this.#closed;
  }

  close() {
    if (this.#closed) return;
    this.#closed = true;
    try { this.#channel?.close(); } catch { /* bereits geschlossen */ }
    this.#engine.close();
  }

  /** Engine ist von außen weggefallen (versionchange, close): Zustand setzen und melden. @param {string} reason */
  markClosed(reason) {
    this.#closed = true;
    this.dispatchEvent(new CustomEvent('closed', { detail: { reason } }));
  }

  /** Interne Hilfen für Erweiterungen (Plan 03). */
  get now() { return this.#now; }
  get uuid() { return this.#uuid; }

  /**
   * @template T
   * @param {string[]} storeNames @param {(s: Record<string, StoreApi>) => Promise<T>} fn
   */
  async #read(storeNames, fn) {
    if (this.#closed) throw new StorageUnavailableError('closed');
    return this.#engine.tx(storeNames, 'readonly', fn);
  }

  /**
   * Ein Aufruf = ein readwrite-Tx. Ereignisse erst nach erfolgreichem Commit.
   * @template T
   * @param {string[]} storeNames
   * @param {(s: Record<string, StoreApi>) => Promise<T>} fn
   * @param {(result: T) => Array<{ entity: string, op: ChangeDetail['op'], id: string }>} toEvents
   * @returns {Promise<T>}
   */
  async write(storeNames, fn, toEvents) {
    if (this.#closed) throw new StorageUnavailableError('closed');
    const result = await this.#engine.tx(storeNames, 'readwrite', fn);
    for (const e of toEvents(result)) {
      this.dispatchEvent(new CustomEvent('change', { detail: { ...e, remote: false } }));
      try { this.#channel?.postMessage({ ...e, by: this.instanceId }); } catch { /* Channel zu: lokal unkritisch */ }
    }
    return result;
  }

  /** @template T @param {string[]} n @param {(s: Record<string, StoreApi>) => Promise<T>} fn @param {any} ev */
  #write(n, fn, ev) { return this.write(n, fn, ev); }

  /**
   * Prüft Referenzen und vergibt `order` am Ende. Läuft innerhalb des Tx.
   * @param {string} entity @param {Record<string, any>} rec @param {Record<string, StoreApi>} s
   * @param {boolean} assignOrder
   */
  async #prepare(entity, rec, s, assignOrder) {
    if (entity === 'tasks') {
      if (!(await s.columns.get(rec.columnId))) throw new NotFoundError('columns', rec.columnId);
      if (assignOrder) rec.order = keyBetween((await s.tasks.getAllByIndex('byColumn', rec.columnId)).at(-1)?.order ?? null, null);
    } else if (entity === 'columns') {
      if (assignOrder) rec.order = keyBetween((await s.columns.getAllByIndex('byOrder')).at(-1)?.order ?? null, null);
    } else if (entity === 'attachments') {
      if (!(await s.tasks.get(rec.taskId))) throw new NotFoundError('tasks', rec.taskId);
    }
  }

  /** @param {string} entity */
  #entityApi(entity) {
    const ev = (/** @type {ChangeDetail['op']} */ op) => (/** @type {any} */ r) => [{ entity, op, id: r.id }];
    return {
      /** @param {Record<string, any>} [filter] */
      list: (filter = {}) => this.#read(['tasks', 'columns', 'labels', 'contacts', 'attachments'].filter((n) => n === entity), async (s) => {
        const st = s[entity];
        if (entity === 'tasks' && filter.columnId !== undefined) return st.getAllByIndex('byColumn', filter.columnId);
        if (entity === 'columns') return st.getAllByIndex('byOrder');
        if (entity === 'attachments' && filter.taskId !== undefined) return st.getAllByIndex('byTask', filter.taskId);
        return st.getAll();
      }),
      /** @param {string} id */
      get: (id) => this.#read([entity], async (s) => {
        const r = await s[entity].get(id);
        if (!r) throw new NotFoundError(entity, id);
        return r;
      }),
      /** @param {Record<string, any>} input */
      create: async (input) => {
        const rec = normalizeCreate(entity, input, { uuid: this.#uuid });
        rec.id ??= this.#uuid();
        const ts = this.#now();
        Object.assign(rec, { version: 1, createdAt: ts, updatedAt: ts });
        return this.write(entity === 'tasks' ? ['tasks', 'columns'] : entity === 'attachments' ? ['attachments', 'tasks'] : entity === 'columns' ? ['columns'] : [entity], async (s) => {
          if (await s[entity].get(rec.id)) throw new ConflictError(entity, rec.id, { reason: 'exists' });
          await this.#prepare(entity, rec, s, ORDERED.includes(entity));
          await s[entity].put(rec);
          return rec;
        }, ev('create'));
      },
      /** @param {string} id @param {Record<string, any>} patch */
      update: async (id, patch) => {
        const { version, changes } = normalizePatch(entity, patch);
        return this.write([entity], async (s) => {
          const cur = await s[entity].get(id);
          if (!cur) throw new NotFoundError(entity, id);
          if (cur.version !== version) throw new ConflictError(entity, id, { currentVersion: cur.version });
          const next = { ...cur, ...changes, version: cur.version + 1, updatedAt: this.#now() };
          await s[entity].put(next);
          return next;
        }, ev('update'));
      },
      /** @param {string} id @param {{ version?: number }} [opts] */
      delete: async (id, { version } = {}) => this.write([entity], async (s) => {
        const cur = await s[entity].get(id);
        if (!cur) throw new NotFoundError(entity, id);
        if (version !== undefined && version !== cur.version) throw new ConflictError(entity, id, { currentVersion: cur.version });
        await s[entity].delete(id);
        return cur;
      }, ev('delete')),
      /** @param {Record<string, any>} record */
      restore: async (record) => {
        const rec = validateRecord(entity, record);
        return this.write(entity === 'tasks' ? ['tasks', 'columns'] : entity === 'attachments' ? ['attachments', 'tasks'] : [entity], async (s) => {
          if (await s[entity].get(rec.id)) throw new ConflictError(entity, rec.id, { reason: 'exists' });
          await this.#prepare(entity, rec, s, false);
          await s[entity].put(rec);
          return rec;
        }, ev('restore'));
      },
    };
  }
}
