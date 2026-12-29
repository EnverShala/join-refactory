// @ts-check
// Server-Board: dieselbe Oberfläche wie Repository, aber über die REST-API. Bewusst ohne Vererbung.
// DOM-frei beim Import. Netzfehler bleiben Fehler; es gibt keinen Rückfall auf IndexedDB.
import { NotFoundError, StorageUnavailableError, ValidationError } from './errors.js';
import { createHttpClient } from './http-client.js';
import { createId, isUuid, normalizeCreate } from './schema.js';
import { UnauthenticatedError } from './wire.js';

/** So viele Anhänge lädt der Export höchstens gleichzeitig. */
const EXPORT_PARALLEL = 4;
/** Ein Import überträgt bis zu 50 MiB und schreibt alles in einer Transaktion. */
const IMPORT_TIMEOUT_MS = 300_000;

/** @typedef {import('./repository.js').DeleteSnapshot & { undoId?: string }} RemoteDeleteSnapshot */
/**
 * @typedef {object} EntityApi
 * @property {(filter?: Record<string, any>) => Promise<any[]>} list
 * @property {(id: string) => Promise<any>} get
 * @property {(input: Record<string, any>) => Promise<any>} create
 * @property {(id: string, patch: Record<string, any>) => Promise<any>} update
 * @property {(id: string, opts?: { version?: number, moveTasksTo?: string }) => Promise<any>} delete
 * @property {(snapshot: any) => Promise<any>} restoreDeleted
 * @property {(record: Record<string, any>) => Promise<any>} restore
 */
/**
 * Gemeinsame Oberfläche von Repository und HttpRepository (Dokumentation).
 * @typedef {EventTarget & {
 *   tasks: EntityApi, columns: EntityApi, labels: EntityApi, contacts: EntityApi, attachments: EntityApi,
 *   meta: { get: (key: string) => Promise<any>, set: (key: string, value: any) => Promise<void> },
 *   seedColumns: (specs: Array<{ title: string, isDone: boolean }>) => Promise<any[]>,
 *   moveTask: (id: string, opts: { columnId: string, beforeId?: string, afterId?: string, version?: number }) => Promise<any>,
 *   moveColumn: (id: string, opts?: { beforeId?: string, afterId?: string, version?: number }) => Promise<any>,
 *   setDoneColumn: (id: string | null) => Promise<any[]>,
 *   exportSnapshot: () => Promise<any>,
 *   replaceAll: (parsed: any, opts?: any) => Promise<void>,
 *   clearAll: (seed?: any) => Promise<void>,
 *   close: () => void, markClosed: (reason: string) => void,
 *   readonly closed: boolean, instanceId: string, remote?: boolean,
 *   changes?: (since?: number, opts?: { signal?: AbortSignal }) => Promise<any>,
 * }} RepositoryApi
 */

/** Wie im Repository: ungültige IDs sind NOT_FOUND und gelangen nie in eine URL. @param {string} entity @param {unknown} id */
function assertId(entity, id) {
  if (!isUuid(id)) throw new NotFoundError(entity, String(id));
}

/** Vorgänge, die es nur für den lokalen Speicher gibt. */
function unsupported() {
  return Promise.reject(Object.assign(new ValidationError([{ field: '_', code: 'unsupported' }]), { reason: 'unsupported' }));
}

export class HttpRepository extends EventTarget {
  /** Kennzeichnet das Server-Board. */
  remote = true;
  #client;
  #uuid;
  #hasHandler;
  #closed = false;
  #closedReason = '';

  /**
   * @param {{ fetchImpl?: (url: string, init: any) => any, onUnauthenticated?: () => void, uuid?: () => string }} [options]
   */
  constructor({ fetchImpl, onUnauthenticated, uuid = createId } = {}) {
    super();
    this.#uuid = uuid;
    this.#hasHandler = Boolean(onUnauthenticated);
    /** @type {string} */
    this.instanceId = uuid();
    this.#client = createHttpClient({
      fetchImpl, instanceId: this.instanceId, onUnauthenticated, onClosed: (reason) => this.markClosed(reason),
    });
    this.tasks = this.#entityApi('tasks');
    this.columns = this.#entityApi('columns');
    this.labels = this.#entityApi('labels');
    this.contacts = this.#entityApi('contacts');
    this.attachments = this.#attachmentApi();
    this.meta = {
      get: (/** @type {string} */ key) => this.#run(async () => (await this.#read(`/api/meta/${encodeURIComponent(key)}`)).value),
      set: (/** @type {string} */ key, /** @type {any} */ value) => this.#run(async () => {
        await this.#write('PUT', `/api/meta/${encodeURIComponent(key)}`, { body: { value } });
      }),
    };
  }

  get closed() {
    return this.#closed;
  }

  close() {
    if (this.#closed) return;
    this.#closed = true;
    this.#closedReason = 'closed';
  }

  /** @param {string} reason */
  markClosed(reason) {
    if (this.#closed) return;
    this.#closed = true;
    this.#closedReason = reason;
    this.dispatchEvent(new CustomEvent('closed', { detail: { reason } }));
  }

  /**
   * Gemeinsames Tor aller Aufrufe. `fn` läuft ohne vorheriges await, damit fetch synchron startet.
   * Nach Sitzungsablauf gibt es keine Speicher-Meldung: mit Handler bleibt der Aufruf offen.
   * @param {() => any} fn @returns {Promise<any>}
   */
  async #run(fn) {
    if (!this.#closed) return fn();
    if (this.#closedReason !== 'unauthenticated') throw new StorageUnavailableError('closed');
    if (this.#hasHandler) return new Promise(() => {});
    throw Object.assign(new UnauthenticatedError(), { remote: true });
  }

  /** @param {string} path @param {import('./http-client.js').RequestOptions} [options] */
  #read(path, options) {
    return this.#client.request('GET', path, options);
  }

  /**
   * Schreibzugriff: Ereignisse der Antwort { data, events } melden, dann data liefern.
   * @param {string} method @param {string} path @param {import('./http-client.js').RequestOptions} [options]
   */
  async #write(method, path, options) {
    const res = await this.#client.request(method, path, options);
    for (const { entity, op, id } of res?.events ?? []) {
      this.dispatchEvent(new CustomEvent('change', { detail: { entity, op, id, remote: false } }));
    }
    return res?.data;
  }

  /**
   * Änderungs-Feed seit `since`; ohne `since` nur der aktuelle Cursor. Nur das Server-Board bietet ihn an.
   * @param {number} [since]
   * @param {{ signal?: AbortSignal }} [options]
   * @returns {Promise<{ cursor: number, changes: Array<{ entity: string, id: string, op: string }>, reset?: true }>}
   */
  changes(since, { signal } = {}) {
    return this.#run(() => this.#read('/api/changes', { query: { since }, signal }));
  }

  /** @param {Array<{ title: string, isDone: boolean }>} specs */
  seedColumns(specs) {
    return this.#run(() => this.#write('POST', '/api/columns/seed', { body: { specs } }));
  }

  /** @param {string} id @param {{ columnId: string, beforeId?: string, afterId?: string, version?: number }} opts */
  moveTask(id, { columnId, beforeId, afterId, version } = /** @type {any} */ ({})) {
    return this.#run(() => {
      assertId('tasks', id);
      return this.#write('POST', `/api/tasks/${id}/move`, { body: { columnId, beforeId, afterId, version } });
    });
  }

  /** @param {string} id @param {{ beforeId?: string, afterId?: string, version?: number }} [opts] */
  moveColumn(id, { beforeId, afterId, version } = {}) {
    return this.#run(() => {
      assertId('columns', id);
      return this.#write('POST', `/api/columns/${id}/move`, { body: { beforeId, afterId, version } });
    });
  }

  /** @param {string | null} id */
  setDoneColumn(id) {
    return this.#run(() => {
      if (id !== null) assertId('columns', id);
      return this.#write('PUT', '/api/columns/done-column', { body: { id } });
    });
  }

  /**
   * Gesamtstand ohne Anhangs-Bytes, etwa für die Import-Vorschau.
   * @returns {Promise<{ tasks: any[], columns: any[], labels: any[], contacts: any[], attachments: any[], meta: Record<string, any>, cursor: number }>}
   */
  snapshot() {
    return this.#run(() => this.#read('/api/snapshot'));
  }

  /**
   * Gesamtstand samt Anhangs-Bytes für den Export. Alles oder nichts: Jeder Fehler, auch 404, bricht ab.
   * @returns {ReturnType<HttpRepository['snapshot']>}
   */
  async exportSnapshot() {
    const snapshot = await this.snapshot();
    const records = snapshot.attachments;
    const attachments = new Array(records.length);
    let next = 0;
    let failed = false;
    const worker = async () => {
      while (!failed && next < records.length) {
        const index = next++;
        const record = records[index];
        try {
          const blob = await this.#run(() => this.#content(record.id));
          attachments[index] = { ...record, blob: blob.type === record.type ? blob : new Blob([blob], { type: record.type }) };
        } catch (error) {
          failed = true;
          throw error;
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(EXPORT_PARALLEL, records.length) }, worker));
    return { ...snapshot, attachments };
  }

  /**
   * Datei ins Server-Board übernehmen (nur Hinzufügen). Der Rohtext geht unverändert an den Server, der selbst prüft.
   * @param {string} text @param {string} importId je Bestätigung neu; der Server wendet sie nur einmal an
   * @returns {Promise<{ tasks: number, contacts: number, columns: number, labels: number, attachments: number }>}
   */
  importMerge(text, importId) {
    return this.#run(() => this.#write('POST', '/api/import', {
      query: { importId }, raw: text, contentType: 'application/json', timeoutMs: IMPORT_TIMEOUT_MS,
    }));
  }

  /**
   * IDs der Kontakte, die zu einem Konto gehören und deshalb nicht löschbar sind.
   * @returns {Promise<string[]>}
   */
  linkedContactIds() {
    return this.#run(async () => (await this.#read('/api/contacts/linked')).ids);
  }

  // Ersetzen und Alles-Löschen gibt es im Server-Board nicht.

  replaceAll() {
    return this.#run(unsupported);
  }

  clearAll() {
    return this.#run(unsupported);
  }

  /** Aufrufe, die für alle Entitäten samt Anhängen gleich sind. @param {string} entity */
  #commonApi(entity) {
    const base = `/api/${entity}`;
    return {
      /** @param {string} id @param {Record<string, any>} patch */
      update: (id, patch) => this.#run(() => {
        assertId(entity, id);
        return this.#write('PATCH', `${base}/${id}`, { body: patch });
      }),
      /** @param {string} id @param {{ version?: number, moveTasksTo?: string }} [opts] */
      delete: (id, { version, moveTasksTo } = {}) => this.#run(() => {
        assertId(entity, id);
        return this.#write('DELETE', `${base}/${id}`, { query: { version, moveTasksTo } });
      }),
      /** Der Server kennt den Snapshot selbst; geschickt wird nur die undoId. @param {any} snapshot */
      restoreDeleted: (snapshot) => this.#run(() => {
        if (!snapshot || typeof snapshot !== 'object' || snapshot.entity !== entity || !isUuid(snapshot.record?.id)) {
          throw new ValidationError([{ field: '_', code: 'invalid' }]);
        }
        return this.#write('POST', `${base}/${snapshot.record.id}/restore`, { body: { undoId: snapshot.undoId } });
      }),
    };
  }

  /** @param {'tasks'|'columns'|'labels'|'contacts'} entity @returns {EntityApi} */
  #entityApi(entity) {
    const base = `/api/${entity}`;
    return {
      ...this.#commonApi(entity),
      list: (filter = {}) => this.#run(() => {
        const columnId = entity === 'tasks' ? filter?.columnId : undefined;
        if (columnId !== undefined && !isUuid(columnId)) throw new ValidationError([{ field: 'columnId', code: 'invalid' }]);
        return this.#read(base, { query: { columnId } });
      }),
      get: (id) => this.#run(() => {
        assertId(entity, id);
        return this.#read(`${base}/${id}`);
      }),
      create: (input) => this.#run(() => this.#write('POST', base, { body: input })),
      restore: (record) => this.#run(() => this.#write('POST', `${base}/restore-record`, { body: record })),
    };
  }

  /** @param {string} id @returns {Promise<Blob>} */
  #content(id) {
    return this.#read(`/api/attachments/${id}/content`, { blob: true });
  }

  /** Anhänge: Metadaten und Bytes liegen auf getrennten Routen. @returns {EntityApi} */
  #attachmentApi() {
    return {
      ...this.#commonApi('attachments'),
      /** Nur je Task: Der Server listet nie alle Anhänge. */
      list: (filter = {}) => this.#run(async () => {
        const taskId = filter?.taskId;
        if (taskId !== undefined && !isUuid(taskId)) throw new ValidationError([{ field: 'taskId', code: 'invalid' }]);
        const records = await this.#read('/api/attachments', { query: { taskId } });
        const withBlobs = await Promise.all(records.map(async (/** @type {any} */ r) => {
          try {
            return { ...r, blob: await this.#content(r.id) };
          } catch (error) {
            // Zwischen Liste und Abruf gelöscht: Eintrag auslassen.
            if (/** @type {any} */ (error)?.code === 'NOT_FOUND') return null;
            throw error;
          }
        }));
        return withBlobs.filter(Boolean);
      }),
      get: (id) => this.#run(async () => {
        assertId('attachments', id);
        const [record, blob] = await Promise.all([this.#read(`/api/attachments/${id}`), this.#content(id)]);
        return { ...record, blob };
      }),
      create: (input) => this.#run(async () => {
        const rec = normalizeCreate('attachments', input, { uuid: this.#uuid });
        const id = rec.id ?? this.#uuid();
        const data = await this.#write('POST', '/api/attachments', {
          query: { taskId: rec.taskId, name: rec.name, id }, raw: rec.blob, contentType: rec.blob.type,
        });
        return { ...data, blob: rec.blob };
      }),
      restore: () => this.#run(unsupported),
    };
  }
}

/** @param {ConstructorParameters<typeof HttpRepository>[0]} [options] */
export function createHttpRepository(options) {
  return new HttpRepository(options);
}
