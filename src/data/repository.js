// @ts-check
// Zentrale Repository-Logik (Validierung, Versionen, Order, Ereignisse) über einer Engine-Schnittstelle.
// Kein Zugriff auf Browser-Globals; Engines (Memory, IndexedDB) sind austauschbar.
import { ConflictError, NotFoundError, StorageUnavailableError, ValidationError } from './errors.js';
import { keyBetween, keysBetween } from './fractional-index.js';
import { LIMITS, createId, isUuid, normalizeCreate, normalizePatch, validateRecord } from './schema.js';

/**
 * @typedef {object} StoreApi
 * @property {(key: string) => Promise<any>} get
 * @property {(record: any) => Promise<void>} put
 * @property {(key: string) => Promise<void>} delete
 * @property {() => Promise<void>} clear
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
/**
 * Ergebnis von `delete`: alles, was `restoreDeleted` für ein vollständiges Undo braucht.
 * `attachments`: mitgelöschte Anhänge samt Blob (nur tasks). `tasks`: Task-Stände vor der Kaskade
 * (contacts/labels: Zuweisung entfernt; columns: nach `moveTasksTo` verschoben).
 * @typedef {{ entity: string, record: any, attachments: Attachment[], tasks: Task[], moveTasksTo: string | null }} DeleteSnapshot
 */

/** Entitäten mit Fractional-Index-Schlüssel `order`. */
const ORDERED = ['tasks', 'columns'];
/** Längere Fractional-Index-Schlüssel lösen eine Neu-Nummerierung aus. */
const MAX_ORDER_LEN = 48;

/**
 * Ungültige IDs nie an die Engine geben (IDB wirft sonst eine rohe DataError): Ein Datensatz mit
 * solcher ID kann nicht existieren, also NOT_FOUND, identisch in beiden Engines.
 * @param {string} entity @param {unknown} id
 */
function assertId(entity, id) {
  if (!isUuid(id)) throw new NotFoundError(entity, String(id));
}

/** Referenzlisten eines Tasks und ihr Ziel-Store. */
const TASK_REFS = /** @type {const} */ ([['labelIds', 'labels'], ['assigneeIds', 'contacts']]);
/** Stores, die ein Task-Schreibvorgang mit Referenzprüfung braucht. */
const TASK_WRITE_STORES = ['tasks', 'columns', 'labels', 'contacts'];

/**
 * Lehnt unbekannte Label-/Kontakt-IDs mit NOT_FOUND ab (wie bei columnId). Läuft im Tx.
 * @param {Record<string, any>} rec Datensatz oder Patch @param {Record<string, StoreApi>} s
 */
async function checkTaskRefs(rec, s) {
  for (const [field, store] of TASK_REFS) {
    for (const ref of rec[field] ?? []) {
      if (!(await s[store].get(ref))) throw new NotFoundError(store, ref);
    }
  }
}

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
        if (this.#closed || !m || typeof m !== 'object' || m.by === this.instanceId) return;
        // Gesamtersatz (Import/Löschen) in anderem Tab: Instanz schließen, Seite lädt neu. Keine ID-Suche.
        if (m.entity === '*') { this.markClosed('closed'); return; }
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
    if (this.#closed) return;
    this.#closed = true;
    // Channel hier schließen: close() ist danach ein No-op und käme sonst nie mehr dran.
    try { this.#channel?.close(); } catch { /* bereits geschlossen */ }
    this.dispatchEvent(new CustomEvent('closed', { detail: { reason } }));
  }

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
   * Bewusst privat: Jeder Schreibweg läuft über benannte Methoden mit Validierung (D-08);
   * Sonderfälle (z. B. der Seed) bekommen eine eigene Methode statt eines offenen Hooks.
   * @template T
   * @param {string[]} storeNames
   * @param {(s: Record<string, StoreApi>) => Promise<T>} fn
   * @param {(result: T) => Array<{ entity: string, op: ChangeDetail['op'], id: string }>} toEvents
   * @returns {Promise<T>}
   */
  async #write(storeNames, fn, toEvents) {
    if (this.#closed) throw new StorageUnavailableError('closed');
    const result = await this.#engine.tx(storeNames, 'readwrite', fn);
    for (const e of toEvents(result)) {
      this.dispatchEvent(new CustomEvent('change', { detail: { ...e, remote: false } }));
      try { this.#channel?.postMessage({ ...e, by: this.instanceId }); } catch { /* Channel zu: lokal unkritisch */ }
    }
    return result;
  }

  /**
   * Legt Standardspalten atomar an: Prüfung (meta.seeded, vorhandene Spalten) und Schreiben laufen
   * in EINEM readwrite-Tx über columns und meta. Bricht der Tx ab, bleibt nichts zurück; überlappende
   * Aufrufe (auch aus anderen Tabs) serialisiert die Engine, sodass nur einer anlegt.
   * Aufruf über seedDefaultColumns (defaults.js), das die Titel prüft.
   * @param {Array<{ title: string, isDone: boolean }>} specs
   * @returns {Promise<Column[]>}
   */
  seedColumns(specs) {
    const prepared = specs.map((sp) => normalizeCreate('columns', sp, { uuid: this.#uuid }));
    return this.#write(['columns', 'meta'], async (s) => {
      if (await s.meta.get('seeded')) return [];
      const at = this.#now();
      if ((await s.columns.getAllByIndex('byOrder')).length > 0) {
        await s.meta.put({ key: 'seeded', value: { at, skipped: true } });
        return [];
      }
      const keys = keysBetween(null, null, prepared.length);
      /** @type {Column[]} */
      const created = prepared.map((rec, i) => /** @type {Column} */ ({
        ...rec, id: this.#uuid(), order: keys[i], version: 1, createdAt: at, updatedAt: at,
      }));
      for (const c of created) await s.columns.put(c);
      await s.meta.put({ key: 'seeded', value: { at } });
      return created;
    }, (created) => created.map((c) => ({ entity: 'columns', op: /** @type {const} */ ('create'), id: c.id })));
  }

  /** Konsistenter Gesamtstand (ein readonly-Tx); meta ohne `persist`. */
  exportSnapshot() {
    return this.#read(['tasks', 'columns', 'labels', 'contacts', 'attachments', 'meta'], async (s) => {
      const rows = await s.meta.getAll();
      /** @type {Record<string, any>} */
      const meta = {};
      for (const r of rows) if (r.key !== 'persist') meta[r.key] = r.value;
      return {
        columns: await s.columns.getAllByIndex('byOrder'),
        labels: await s.labels.getAll(),
        contacts: await s.contacts.getAll(),
        tasks: await s.tasks.getAll(),
        attachments: await s.attachments.getAll(),
        meta,
      };
    });
  }

  /**
   * Ersetzt alle Daten atomar. Nur mit der Ausgabe von parseExport(...).data aufrufen,
   * keine eigene Validierung hier.
   * `opts.self` bindet den Import an das aktuelle Konto (WR-06): `{ name, email }` sucht den eigenen
   * Kontakt per E-Mail (sonst neu im selben Tx) und setzt selfContactId; `null` (Gast) entfernt
   * selfContactId und erzwingt demoSeeded, damit kein Demo-Seed die Importdaten vermischt.
   * Ohne `opts.self` werden die Meta-Daten der Datei unverändert übernommen.
   * @param {{ columns: any[], labels: any[], contacts: any[], tasks: any[], attachments: any[], meta?: Record<string, any> }} parsed
   * @param {{ self?: { name: string, email: string } | null }} [opts]
   */
  async replaceAll(parsed, opts = {}) {
    const meta = { ...(parsed.meta ?? {}) };
    /** @type {any} */
    let selfContact = null;
    if (opts.self === null) {
      delete meta.selfContactId;
      meta.demoSeeded = true;
    } else if (opts.self) {
      const norm = (/** @type {unknown} */ e) => (typeof e === 'string' ? e.trim().toLocaleLowerCase() : '');
      const want = norm(opts.self.email);
      const match = want ? parsed.contacts.find((c) => norm(c.email) === want) : undefined;
      if (match) meta.selfContactId = match.id;
      else {
        selfContact = this.#prepareCreate('contacts', { name: opts.self.name, email: opts.self.email });
        meta.selfContactId = selfContact.id;
      }
    }
    await this.#resetStores(async (s) => {
      for (const name of ['columns', 'labels', 'contacts', 'tasks', 'attachments']) {
        for (const rec of parsed[/** @type {'columns'} */ (name)]) await s[name].put(rec);
      }
      if (selfContact) await s.contacts.put(selfContact);
    }, meta);
  }

  /**
   * Fertiger Datensatz wie in create(), aber ohne eigenen Tx (für Sammel-Tx).
   * @param {string} entity @param {any} input
   */
  #prepareCreate(entity, input) {
    const rec = normalizeCreate(/** @type {any} */ (entity), input, { uuid: this.#uuid });
    rec.id ??= this.#uuid();
    const ts = this.#now();
    return Object.assign(rec, { version: 1, createdAt: ts, updatedAt: ts });
  }

  /**
   * Leert alle Entitäten atomar; `persist` und `demoSeeded` bleiben erhalten.
   * Optional legt derselbe Tx Standardspalten (`columns`, Specs wie seedColumns) und den
   * Self-Kontakt (`selfContact`) neu an (WR-10): kein Konto ohne Spalten/selfContactId bei Abbruch.
   * @param {{ columns?: Array<{ title: string, isDone: boolean }>, selfContact?: { name: string, email: string } }} [seed]
   */
  async clearAll({ columns, selfContact } = {}) {
    const preparedCols = (columns ?? []).map((sp) => normalizeCreate('columns', sp, { uuid: this.#uuid }));
    const contact = selfContact ? this.#prepareCreate('contacts', { name: selfContact.name, email: selfContact.email }) : null;
    await this.#resetStores(async (s) => {
      if (preparedCols.length) {
        const at = this.#now();
        const keys = keysBetween(null, null, preparedCols.length);
        for (const [i, rec] of preparedCols.entries()) {
          await s.columns.put({ ...rec, id: this.#uuid(), order: keys[i], version: 1, createdAt: at, updatedAt: at });
        }
        await s.meta.put({ key: 'seeded', value: { at } });
      }
      if (contact) {
        await s.contacts.put(contact);
        await s.meta.put({ key: 'selfContactId', value: contact.id });
      }
    }, null);
  }

  /**
   * @param {(s: Record<string, StoreApi>) => Promise<void>} fill
   * @param {Record<string, any> | null} newMeta null = clearAll (persist und demoSeeded behalten)
   */
  async #resetStores(fill, newMeta) {
    await this.#write(['tasks', 'columns', 'labels', 'contacts', 'attachments', 'meta'], async (s) => {
      const persist = await s.meta.get('persist');
      const demo = newMeta === null ? await s.meta.get('demoSeeded') : undefined;
      for (const name of ['tasks', 'columns', 'labels', 'contacts', 'attachments', 'meta']) await s[name].clear();
      await fill(s);
      if (persist) await s.meta.put(persist);
      if (demo) await s.meta.put(demo);
      for (const [key, value] of Object.entries(newMeta ?? {})) {
        if (key !== 'persist') await s.meta.put({ key, value });
      }
    }, () => []);
    this.dispatchEvent(new CustomEvent('reset'));
    try { this.#channel?.postMessage({ entity: '*', op: 'restore', id: '*', by: this.instanceId }); } catch { /* Channel zu */ }
  }

  /**
   * Prüft Referenzen und vergibt `order` am Ende. Läuft innerhalb des Tx.
   * @param {string} entity @param {Record<string, any>} rec @param {Record<string, StoreApi>} s
   * @param {boolean} assignOrder
   */
  async #prepare(entity, rec, s, assignOrder) {
    if (entity === 'tasks') {
      if (!(await s.columns.get(rec.columnId))) throw new NotFoundError('columns', rec.columnId);
      await checkTaskRefs(rec, s);
      if (assignOrder) rec.order = keyBetween((await s.tasks.getAllByIndex('byColumn', rec.columnId)).at(-1)?.order ?? null, null);
    } else if (entity === 'columns') {
      if (assignOrder) rec.order = keyBetween((await s.columns.getAllByIndex('byOrder')).at(-1)?.order ?? null, null);
    } else if (entity === 'attachments') {
      if (!(await s.tasks.get(rec.taskId))) throw new NotFoundError('tasks', rec.taskId);
    }
  }

  /**
   * Verschiebt eine Karte (Intent-API): Nachbarn rein, Fractional-Index-Schlüssel raus.
   * @param {string} id
   * @param {{ columnId: string, beforeId?: string, afterId?: string, version?: number }} opts
   * @returns {Promise<Task>}
   */
  async moveTask(id, { columnId, beforeId, afterId, version } = /** @type {any} */ ({})) {
    this.#checkMoveArgs({ beforeId, afterId, version });
    assertId('tasks', id);
    if (!isUuid(columnId)) throw new ValidationError([{ field: 'columnId', code: 'invalid' }]);
    /** @type {Array<{ entity: string, op: ChangeDetail['op'], id: string }>} */
    const extra = [];
    return this.#write(['tasks', 'columns'], async (s) => {
      const task = await s.tasks.get(id);
      if (!task) throw new NotFoundError('tasks', id);
      if (version !== undefined && version !== task.version) throw new ConflictError('tasks', id, { currentVersion: task.version });
      if (!(await s.columns.get(columnId))) throw new NotFoundError('columns', columnId);
      // Nachbarn ohne die bewegte Karte selbst (gleiche Spalte).
      const siblings = (await s.tasks.getAllByIndex('byColumn', columnId)).filter((/** @type {Task} */ t) => t.id !== id);
      const { order, renumbered } = this.#place('tasks', siblings, { beforeId, afterId });
      const ts = this.#now();
      for (const [sib, key] of renumbered) {
        await s.tasks.put({ ...sib, order: key, version: sib.version + 1, updatedAt: ts });
        extra.push({ entity: 'tasks', op: 'move', id: sib.id });
      }
      const next = { ...task, columnId, order, version: task.version + 1, updatedAt: ts };
      await s.tasks.put(next);
      return next;
    }, (r) => [{ entity: 'tasks', op: 'move', id: r.id }, ...extra]);
  }

  /**
   * Verschiebt eine Spalte (Intent-API).
   * @param {string} id
   * @param {{ beforeId?: string, afterId?: string, version?: number }} [opts]
   * @returns {Promise<Column>}
   */
  async moveColumn(id, { beforeId, afterId, version } = {}) {
    this.#checkMoveArgs({ beforeId, afterId, version });
    assertId('columns', id);
    /** @type {Array<{ entity: string, op: ChangeDetail['op'], id: string }>} */
    const extra = [];
    return this.#write(['columns'], async (s) => {
      const col = await s.columns.get(id);
      if (!col) throw new NotFoundError('columns', id);
      if (version !== undefined && version !== col.version) throw new ConflictError('columns', id, { currentVersion: col.version });
      const siblings = (await s.columns.getAllByIndex('byOrder')).filter((/** @type {Column} */ c) => c.id !== id);
      const { order, renumbered } = this.#place('columns', siblings, { beforeId, afterId });
      const ts = this.#now();
      for (const [sib, key] of renumbered) {
        await s.columns.put({ ...sib, order: key, version: sib.version + 1, updatedAt: ts });
        extra.push({ entity: 'columns', op: 'move', id: sib.id });
      }
      const next = { ...col, order, version: col.version + 1, updatedAt: ts };
      await s.columns.put(next);
      return next;
    }, (r) => [{ entity: 'columns', op: 'move', id: r.id }, ...extra]);
  }

  /**
   * Markiert genau eine Spalte als Erledigt-Spalte (oder keine bei null), atomar in einer Transaktion.
   * @param {string|null} id
   * @returns {Promise<Column[]>} geänderte Spalten
   */
  async setDoneColumn(id) {
    if (id !== null) assertId('columns', id);
    return this.#write(['columns'], async (s) => {
      const all = /** @type {Column[]} */ (await s.columns.getAllByIndex('byOrder'));
      if (id !== null && !all.some((c) => c.id === id)) throw new NotFoundError('columns', id);
      const ts = this.#now();
      /** @type {Column[]} */
      const changed = [];
      for (const c of all) {
        if (Boolean(c.isDone) === (c.id === id)) continue;
        const next = { ...c, isDone: c.id === id, version: c.version + 1, updatedAt: ts };
        await s.columns.put(next);
        changed.push(next);
      }
      return changed;
    }, (changed) => changed.map((c) => ({ entity: 'columns', op: 'update', id: c.id })));
  }

  /**
   * Erledigt-Invariante „höchstens eine Spalte“ (WR-04): setzt isDone aller anderen Spalten im
   * laufenden Tx zurück, damit auch create/update keine zweite Erledigt-Spalte erzeugen.
   * @param {Record<string, StoreApi>} s
   * @param {string} keepId
   * @param {Array<{ entity: string, op: ChangeDetail['op'], id: string }>} extra
   */
  async #clearOtherDone(s, keepId, extra) {
    const ts = this.#now();
    for (const c of /** @type {Column[]} */ (await s.columns.getAll())) {
      if (c.id === keepId || !c.isDone) continue;
      await s.columns.put({ ...c, isDone: false, version: c.version + 1, updatedAt: ts });
      extra.push({ entity: 'columns', op: 'update', id: c.id });
    }
  }

  /** @param {{ beforeId?: string, afterId?: string, version?: number }} a */
  #checkMoveArgs({ beforeId, afterId, version }) {
    if (beforeId !== undefined && afterId !== undefined) throw new ValidationError([{ field: 'afterId', code: 'invalid' }]);
    if (version !== undefined && !Number.isInteger(version)) throw new ValidationError([{ field: 'version', code: 'invalid' }]);
  }

  /**
   * Bestimmt den Schlüssel zwischen den Nachbarn; bei Gleichstand oder zu langem Schlüssel
   * wird die ganze Liste inklusive der bewegten Karte neu nummeriert.
   * @param {string} entity
   * @param {Array<any>} siblings Geschwister ohne die bewegte Karte, aufsteigend
   * @param {{ beforeId?: string, afterId?: string }} nb
   * @returns {{ order: string, renumbered: Array<[any, string]> }}
   */
  #place(entity, siblings, { beforeId, afterId }) {
    const refId = afterId ?? beforeId;
    let index = siblings.length;
    if (refId !== undefined) {
      const i = siblings.findIndex((x) => x.id === refId);
      if (i < 0) throw new ConflictError(entity, refId, { reason: 'neighbor' });
      index = afterId !== undefined ? i + 1 : i;
    }
    const lo = siblings[index - 1]?.order ?? null;
    const hi = siblings[index]?.order ?? null;
    try {
      const order = keyBetween(lo, hi);
      if (order.length <= MAX_ORDER_LEN) return { order, renumbered: [] };
    } catch { /* lo >= hi: Neu-Nummerierung */ }
    const keys = keysBetween(null, null, siblings.length + 1);
    /** @type {Array<[any, string]>} */
    const renumbered = [];
    for (let i = 0; i <= siblings.length; i++) {
      if (i === index) continue;
      const sib = siblings[i < index ? i : i - 1];
      if (sib.order !== keys[i]) renumbered.push([sib, keys[i]]);
    }
    return { order: keys[index], renumbered };
  }

  /** @param {string} entity */
  #entityApi(entity) {
    const ev = (/** @type {ChangeDetail['op']} */ op) => (/** @type {any} */ r) => [{ entity, op, id: r.id }];
    return {
      /** @param {Record<string, any>} [filter] */
      list: async (filter = {}) => {
        // Filterwerte vor der Engine prüfen (IDBKeyRange wirft sonst eine rohe DataError).
        const key = entity === 'tasks' ? 'columnId' : entity === 'attachments' ? 'taskId' : null;
        if (key && filter?.[key] !== undefined && !isUuid(filter[key])) throw new ValidationError([{ field: key, code: 'invalid' }]);
        return this.#read(['tasks', 'columns', 'labels', 'contacts', 'attachments'].filter((n) => n === entity), async (s) => {
          const st = s[entity];
          if (entity === 'tasks' && filter.columnId !== undefined) return st.getAllByIndex('byColumn', filter.columnId);
          if (entity === 'columns') return st.getAllByIndex('byOrder');
          if (entity === 'attachments' && filter.taskId !== undefined) return st.getAllByIndex('byTask', filter.taskId);
          return st.getAll();
        });
      },
      /** @param {string} id */
      get: async (id) => {
        assertId(entity, id);
        return this.#read([entity], async (s) => {
          const r = await s[entity].get(id);
          if (!r) throw new NotFoundError(entity, id);
          return r;
        });
      },
      /** @param {Record<string, any>} input */
      create: async (input) => {
        const rec = this.#prepareCreate(entity, input);
        /** @type {Array<{ entity: string, op: ChangeDetail['op'], id: string }>} */
        const extra = [];
        return this.#write(entity === 'tasks' ? TASK_WRITE_STORES : entity === 'attachments' ? ['attachments', 'tasks'] : [entity], async (s) => {
          if (await s[entity].get(rec.id)) throw new ConflictError(entity, rec.id, { reason: 'exists' });
          await this.#prepare(entity, rec, s, ORDERED.includes(entity));
          if (entity === 'columns' && rec.isDone) await this.#clearOtherDone(s, rec.id, extra);
          await s[entity].put(rec);
          return rec;
        }, (r) => [...ev('create')(r), ...extra]);
      },
      /** @param {string} id @param {Record<string, any>} patch */
      update: async (id, patch) => {
        assertId(entity, id);
        const { version, changes } = normalizePatch(entity, patch, { uuid: this.#uuid });
        /** @type {Array<{ entity: string, op: ChangeDetail['op'], id: string }>} */
        const extra = [];
        return this.#write(entity === 'tasks' ? TASK_WRITE_STORES : [entity], async (s) => {
          const cur = await s[entity].get(id);
          if (!cur) throw new NotFoundError(entity, id);
          if (cur.version !== version) throw new ConflictError(entity, id, { currentVersion: cur.version });
          if (entity === 'tasks') await checkTaskRefs(changes, s);
          if (entity === 'columns' && changes.isDone === true) await this.#clearOtherDone(s, id, extra);
          const next = { ...cur, ...changes, version: cur.version + 1, updatedAt: this.#now() };
          await s[entity].put(next);
          return next;
        }, (r) => [...ev('update')(r), ...extra]);
      },
      /** @param {string} id @param {{ version?: number, moveTasksTo?: string }} [opts] */
      delete: async (id, { version, moveTasksTo } = {}) => {
        assertId(entity, id);
        if (entity === 'columns' && moveTasksTo !== undefined && (!isUuid(moveTasksTo) || moveTasksTo === id)) {
          throw new ValidationError([{ field: 'moveTasksTo', code: 'invalid' }]);
        }
        /** @type {Array<{ entity: string, op: ChangeDetail['op'], id: string }>} */
        const extra = [];
        /** @type {DeleteSnapshot} */
        const snap = { entity, record: null, attachments: [], tasks: [], moveTasksTo: null };
        const stores = entity === 'tasks' ? ['tasks', 'attachments']
          : entity === 'contacts' || entity === 'labels' ? [entity, 'tasks']
            : entity === 'columns' ? ['columns', 'tasks'] : [entity];
        return this.#write(stores, async (s) => {
          const cur = await s[entity].get(id);
          if (!cur) throw new NotFoundError(entity, id);
          if (version !== undefined && version !== cur.version) throw new ConflictError(entity, id, { currentVersion: cur.version });
          if (entity === 'tasks') {
            for (const a of await s.attachments.getAllByIndex('byTask', id)) {
              snap.attachments.push(a);
              await s.attachments.delete(a.id);
              extra.push({ entity: 'attachments', op: 'delete', id: a.id });
            }
          } else if (entity === 'contacts' || entity === 'labels') {
            const field = entity === 'contacts' ? 'assigneeIds' : 'labelIds';
            for (const t of await s.tasks.getAll()) {
              if (!t[field].includes(id)) continue;
              snap.tasks.push(t);
              await s.tasks.put({ ...t, [field]: t[field].filter((/** @type {string} */ x) => x !== id), version: t.version + 1, updatedAt: this.#now() });
              extra.push({ entity: 'tasks', op: 'update', id: t.id });
            }
          } else if (entity === 'columns') {
            const tasks = await s.tasks.getAllByIndex('byColumn', id);
            if (tasks.length > 0) {
              if (moveTasksTo === undefined) throw new ConflictError('columns', id, { reason: 'not_empty' });
              if (!(await s.columns.get(moveTasksTo))) throw new NotFoundError('columns', moveTasksTo);
              const last = (await s.tasks.getAllByIndex('byColumn', moveTasksTo)).at(-1)?.order ?? null;
              const keys = keysBetween(last, null, tasks.length);
              snap.moveTasksTo = moveTasksTo;
              for (const [i, t] of tasks.entries()) {
                snap.tasks.push(t);
                await s.tasks.put({ ...t, columnId: moveTasksTo, order: keys[i], version: t.version + 1, updatedAt: this.#now() });
                extra.push({ entity: 'tasks', op: 'move', id: t.id });
              }
            }
          }
          await s[entity].delete(id);
          snap.record = cur;
          return snap;
        }, (r) => [{ entity, op: 'delete', id: r.record.id }, ...extra]);
      },
      /**
       * Undo zu `delete`: schreibt Datensatz, Anhänge und die Kaskade in EINEM Tx zurück.
       * Zuweisungen/Verschiebungen werden nur dort zurückgenommen, wo der Task noch existiert und
       * nicht inzwischen woanders hin verschoben wurde (keine fremden Änderungen überschreiben).
       * @param {DeleteSnapshot} snapshot
       */
      restoreDeleted: async (snapshot) => {
        const snapIn = /** @type {any} */ (snapshot);
        if (!snapIn || typeof snapIn !== 'object' || snapIn.entity !== entity) {
          throw new ValidationError([{ field: '_', code: 'invalid' }]);
        }
        const rec = validateRecord(entity, snapIn.record, { uuid: this.#uuid });
        const list = (/** @type {unknown} */ v) => (Array.isArray(v) ? v : []);
        const atts = entity === 'tasks' ? list(snapIn.attachments).map((a) => validateRecord('attachments', a, { uuid: this.#uuid })) : [];
        if (atts.some((a) => a.taskId !== rec.id)) throw new ValidationError([{ field: 'attachments', code: 'invalid' }]);
        const prior = ['contacts', 'labels', 'columns'].includes(entity) ? list(snapIn.tasks).map((t) => validateRecord('tasks', t, { uuid: this.#uuid })) : [];
        const moveTasksTo = snapIn.moveTasksTo ?? null;
        if (entity === 'columns' && prior.length > 0 && !isUuid(moveTasksTo)) {
          throw new ValidationError([{ field: 'moveTasksTo', code: 'invalid' }]);
        }
        /** @type {Array<{ entity: string, op: ChangeDetail['op'], id: string }>} */
        const extra = [];
        const stores = entity === 'tasks' ? [...TASK_WRITE_STORES, 'attachments']
          : entity === 'attachments' ? ['attachments', 'tasks']
            : entity === 'contacts' || entity === 'labels' || entity === 'columns' ? [entity, 'tasks'] : [entity];
        return this.#write(stores, async (s) => {
          if (await s[entity].get(rec.id)) throw new ConflictError(entity, rec.id, { reason: 'exists' });
          await this.#prepare(entity, rec, s, false);
          // Erledigt-Invariante (WR-04): Ist inzwischen eine andere Spalte erledigt, bleibt diese es.
          if (entity === 'columns' && rec.isDone && (await s.columns.getAll()).some((/** @type {any} */ c) => c.isDone)) rec.isDone = false;
          await s[entity].put(rec);
          const ts = this.#now();
          for (const a of atts) {
            if (await s.attachments.get(a.id)) throw new ConflictError('attachments', a.id, { reason: 'exists' });
            await s.attachments.put(a);
            extra.push({ entity: 'attachments', op: 'restore', id: a.id });
          }
          if (entity === 'contacts' || entity === 'labels') {
            const field = entity === 'contacts' ? 'assigneeIds' : 'labelIds';
            for (const t of prior) {
              const cur = await s.tasks.get(t.id);
              if (!cur || cur[field].includes(rec.id) || cur[field].length >= LIMITS.refIds) continue;
              const ids = [...cur[field]];
              ids.splice(Math.max(0, t[field].indexOf(rec.id)), 0, rec.id);
              await s.tasks.put({ ...cur, [field]: ids, version: cur.version + 1, updatedAt: ts });
              extra.push({ entity: 'tasks', op: 'update', id: t.id });
            }
          } else if (entity === 'columns') {
            for (const t of prior) {
              const cur = await s.tasks.get(t.id);
              if (!cur || cur.columnId !== moveTasksTo) continue;
              await s.tasks.put({ ...cur, columnId: rec.id, order: t.order, version: cur.version + 1, updatedAt: ts });
              extra.push({ entity: 'tasks', op: 'move', id: t.id });
            }
          }
          return rec;
        }, (r) => [{ entity, op: 'restore', id: r.id }, ...extra]);
      },
      /** @param {Record<string, any>} record */
      restore: async (record) => {
        const rec = validateRecord(entity, record, { uuid: this.#uuid });
        return this.#write(entity === 'tasks' ? TASK_WRITE_STORES : entity === 'attachments' ? ['attachments', 'tasks'] : [entity], async (s) => {
          if (await s[entity].get(rec.id)) throw new ConflictError(entity, rec.id, { reason: 'exists' });
          await this.#prepare(entity, rec, s, false);
          await s[entity].put(rec);
          return rec;
        }, ev('restore'));
      },
    };
  }
}
