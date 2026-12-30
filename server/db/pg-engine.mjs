// PgEngine: Postgres als Speicher hinter dem unveränderten Repository.
// Gleicher Vertrag wie MemoryEngine (tx, close, StoreApi je Store), siehe src/data/memory-engine.js.
import { STORE_DEFS, isUuid } from '../../src/data/schema.js';
import { ValidationError } from '../../src/data/errors.js';
import { COLUMNS, RESERVED_META_KEYS, findIllFormedField, fromRow, toRow } from './mappers.mjs';
import { mapPgError } from './pg-errors.mjs';

// Eigener Advisory-Lock-Key für Schreib-Transaktionen. Bewusst verschieden vom
// Schlüssel des Migrationsrunners (1246710094), sonst blockieren sich beide gegenseitig.
export const WRITE_LOCK = 1246710095n;

// Feste Zuordnung Store -> Tabelle; Identifier stammen nie aus Eingaben.
const TABLES = Object.freeze({
  tasks: 'tasks',
  columns: 'columns',
  labels: 'labels',
  contacts: 'contacts',
  attachments: 'attachments',
  meta: 'meta',
});

const TASK_PLAIN_COLS = COLUMNS.tasks.filter((c) => c !== 'due_date');

/**
 * Liest Zeilen eines Stores in IDB-Sortierung.
 * @param {any} tx postgres.js-Transaktion
 * @param {string} store
 * @param {{ byId?: boolean, id?: any, index?: string, eq?: any, all?: boolean }} q
 */
async function select(tx, store, q) {
  // Primärschlüssel-Zugriff nur explizit, nie aus "id fehlt" abgeleitet (CR-01).
  const hasId = q.byId === true;
  const hasEq = q.eq !== undefined;
  switch (store) {
    case 'tasks': {
      const base = tx`select ${tx(TASK_PLAIN_COLS)}, to_char(due_date, 'YYYY-MM-DD') as due_date from tasks`;
      if (hasId) return tx`${base} where id = ${q.id}`;
      if (q.index === 'byColumn') {
        return hasEq
          ? tx`${base} where column_id = ${q.eq} order by sort_key, id`
          : tx`${base} order by column_id, sort_key, id`;
      }
      return tx`${base} order by id`;
    }
    case 'attachments': {
      const base = tx`select a.id, a.task_id, a.name, a.type, a.size, a.version, a.created_at, a.updated_at, b.data
        from attachments a join attachment_blobs b on b.attachment_id = a.id`;
      if (hasId) return tx`${base} where a.id = ${q.id}`;
      if (q.index === 'byTask') {
        return hasEq
          ? tx`${base} where a.task_id = ${q.eq} order by a.id`
          : tx`${base} order by a.task_id, a.id`;
      }
      return tx`${base} order by a.id`;
    }
    case 'columns': {
      const base = tx`select ${tx(COLUMNS.columns)} from columns`;
      if (hasId) return tx`${base} where id = ${q.id}`;
      if (q.index === 'byOrder') {
        return hasEq ? tx`${base} where sort_key = ${q.eq} order by sort_key, id` : tx`${base} order by sort_key, id`;
      }
      return tx`${base} order by id`;
    }
    case 'meta': {
      const base = tx`select key, value from meta where key <> all(${RESERVED_META_KEYS})`;
      if (hasId) return tx`${base} and key = ${q.id}`;
      // Bytesortierung wie sort_key, unabhängig von der Datenbank-Locale (WR-04).
      return tx`${base} order by key collate "C"`;
    }
    default: {
      // labels und contacts: nur Primärschlüssel-Zugriff
      const base = tx`select ${tx(COLUMNS[store])} from ${tx(TABLES[store])}`;
      if (hasId) return tx`${base} where id = ${q.id}`;
      return tx`${base} order by id`;
    }
  }
}

/** Lehnt Text ab, den Postgres nicht unverändert speichern kann. @param {any} record */
function assertWellFormed(record) {
  const badField = findIllFormedField(record);
  if (badField !== null) throw new ValidationError([{ field: badField, code: 'invalid' }]);
}

/** Geprüfte Zeile für das Schreiben; subtasks gehen als jsonb an den Treiber. */
function writableRow(tx, store, record) {
  const row = toRow(store, record);
  if (store === 'tasks') row.subtasks = tx.json(row.subtasks);
  return row;
}

/** Zeilen je Mehrzeilen-Insert; bei 14 Spalten (tasks) weit unter 65534 Parametern. */
const ROW_CHUNK = 1000;
/** Anhänge je Insert; klein, damit nicht zu viele Bytes zugleich im Speicher liegen. */
const BLOB_CHUNK = 10;

/**
 * Sammel-Insert ausschließlich neuer IDs (kein Upsert), je Datensatz geprüft wie in upsert.
 * Die Row-Trigger (change_log) feuern unverändert für jede Zeile.
 * @param {any} tx @param {string} store @param {any[]} records
 */
async function insertRows(tx, store, records) {
  records.forEach(assertWellFormed);
  const rows = records.map((r) => writableRow(tx, store, r));
  for (let i = 0; i < rows.length; i += ROW_CHUNK) {
    await tx`insert into ${tx(TABLES[store])} ${tx(rows.slice(i, i + ROW_CHUNK), ...COLUMNS[store])}`;
  }
  if (store !== 'attachments') return;
  for (let i = 0; i < records.length; i += BLOB_CHUNK) {
    const blobs = await Promise.all(records.slice(i, i + BLOB_CHUNK)
      .map(async (r) => ({ attachment_id: r.id, data: await blobBytes(r) })));
    await tx`insert into attachment_blobs ${tx(blobs, 'attachment_id', 'data')}`;
  }
}

/** meta-Eintrag als Schlüssel und jsonb-Text; reservierte Schlüssel sind gesperrt. @param {any} record */
function metaValues(record) {
  assertWellFormed(record);
  if (RESERVED_META_KEYS.includes(record.key)) throw new Error('reserved meta key');
  return { key: record.key, value: JSON.stringify(record.value ?? null) };
}

/** @param {any} tx @param {any} record */
async function insertMeta(tx, record) {
  const { key, value } = metaValues(record);
  await tx`insert into meta (key, value) values (${key}, ${value}::text::jsonb)`;
}

/** Upsert einer Zeile; Spalten und Tabelle stammen aus fester Zuordnung. */
async function upsert(tx, store, record) {
  if (store === 'meta') {
    const { key, value } = metaValues(record);
    await tx`insert into meta (key, value) values (${key}, ${value}::text::jsonb)
      on conflict (key) do update set value = excluded.value`;
    return;
  }
  assertWellFormed(record);
  // Blob-Bytes vor dem ersten Insert lesen und an size binden (WR-02, Iteration 2):
  // Der CHECK attachments_size_max prüft nur die Spalte size, die Bytes begrenzt
  // attachment_blobs_size_max (0004). Gleichheit über zwei Tabellen prüft die Engine.
  // Der Blob-Typ wird bewusst verworfen, fromRow baut den Blob mit row.type neu.
  const data = store === 'attachments' ? await blobBytes(record) : null;
  const row = writableRow(tx, store, record);
  const cols = COLUMNS[store];
  const updateCols = cols.filter((c) => c !== 'id');
  await tx`insert into ${tx(TABLES[store])} ${tx(row, ...cols)}
    on conflict (id) do update set ${tx(row, ...updateCols)}`;
  if (data !== null) {
    await tx`insert into attachment_blobs (attachment_id, data) values (${record.id}, ${data})
      on conflict (attachment_id) do update set data = excluded.data`;
  }
}

/**
 * Bytes eines Anhangs; fehlender Blob oder abweichende Größe ergibt VALIDATION.
 * @param {{ blob?: unknown, size?: unknown }} record
 */
async function blobBytes(record) {
  const blob = record.blob;
  if (!(blob instanceof Blob)) throw new ValidationError([{ field: 'blob', code: 'invalid' }]);
  const data = Buffer.from(await blob.arrayBuffer());
  if (data.length !== record.size) throw new ValidationError([{ field: 'blob', code: 'invalid' }]);
  return data;
}

/**
 * Text, den Postgres unverändert speichern kann: wohlgeformt und ohne NUL.
 * Ein Lone Surrogate würde beim UTF-8-Kodieren still zu U+FFFD und träfe einen
 * fremden Datensatz; NUL meldet 22021 und bricht die Tx ab (WR-01, Iteration 2).
 * Ein solcher Schlüssel kann in Postgres keinen Datensatz treffen.
 * @param {unknown} v
 */
const validText = (v) => typeof v === 'string' && v.isWellFormed() && !v.includes('\0');

/**
 * Schlüssel, die in Memory/IDB überhaupt einen Datensatz treffen können (WR-03).
 * uuid-Spalten sonst: Nicht-UUID -> 22P02 bricht die Tx ab; Großschreibung würde
 * dank uuid-Gleichheit fremde (kleingeschriebene) IDs treffen.
 * @param {string} store @param {unknown} key
 */
const validKey = (store, key) => (store === 'meta' ? validText(key) : isUuid(key));

/** Index-Vergleichswert: byColumn/byTask gegen uuid, byOrder gegen Text. @param {string} index @param {unknown} eq */
const validIndexValue = (index, eq) => (index === 'byOrder' ? validText(eq) : isUuid(eq));

/**
 * @param {any} tx
 * @param {string[]} storeNames
 * @param {boolean} writable
 */
function makeStores(tx, storeNames, writable) {
  /** @type {Record<string, any>} */
  const stores = {};
  for (const name of storeNames) {
    const def = STORE_DEFS[/** @type {keyof typeof STORE_DEFS} */ (name)];
    if (!def) throw new Error(`unknown store ${name}`);
    const map = (rows) => rows.map((r) => fromRow(name, r));
    stores[name] = {
      async get(key) {
        // Fehlender oder ungültiger Schlüssel: undefined wie MemoryEngine, nie ein fremder
        // Datensatz (CR-01) und nie ein SQL-Fehler, der die Tx abbricht (WR-03).
        if (!validKey(name, key)) return undefined;
        const rows = await select(tx, name, { byId: true, id: key });
        return rows.length === 0 ? undefined : fromRow(name, rows[0]);
      },
      async put(record) {
        if (!writable) throw new Error('readonly transaction');
        const key = record?.[def.keyPath];
        if (key === undefined || key === null) throw new Error('missing key');
        await upsert(tx, name, record);
      },
      /** Fügt nur neue Datensätze ein; eine vorhandene ID ist ein Fehler. @param {any[]} records */
      async insertMany(records) {
        if (!writable) throw new Error('readonly transaction');
        if (records.some((r) => r?.[def.keyPath] === undefined || r[def.keyPath] === null)) {
          throw new Error('missing key');
        }
        if (name !== 'meta') return insertRows(tx, name, records);
        // meta hat eigene Regeln (reservierte Schlüssel, jsonb) und nur wenige Einträge.
        for (const record of records) await insertMeta(tx, record);
      },
      async delete(key) {
        if (!writable) throw new Error('readonly transaction');
        if (!validKey(name, key)) return;
        if (name === 'meta') {
          if (RESERVED_META_KEYS.includes(key)) throw new Error('reserved meta key');
          await tx`delete from meta where key = ${key}`;
          return;
        }
        await tx`delete from ${tx(TABLES[name])} where id = ${key}`;
      },
      async clear() {
        if (!writable) throw new Error('readonly transaction');
        // Zeilenweises Löschen, damit die Row-Trigger (change_log) feuern.
        if (name === 'meta') {
          await tx`delete from meta where key <> all(${RESERVED_META_KEYS})`;
          return;
        }
        await tx`delete from ${tx(TABLES[name])}`;
      },
      async getAll() {
        return map(await select(tx, name, { all: true }));
      },
      async getAllByIndex(indexName, eq) {
        const idx = def.indexes.find((i) => i.name === indexName);
        if (!idx) throw new Error(`unknown index ${indexName}`);
        if (eq !== undefined && !validIndexValue(indexName, eq)) return [];
        return map(await select(tx, name, { index: indexName, eq }));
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

/**
 * Transaktionslokale Timeouts der Schreib-Transaktion in Millisekunden (WR-01).
 * Ohne sie wartet pg_advisory_xact_lock unbegrenzt, ein hängender Schreiber
 * blockiert alle anderen und belegt nach und nach den ganzen Pool.
 */
export const WRITE_TIMEOUTS = Object.freeze({ lockMs: 5000, statementMs: 15000, idleInTxMs: 30000 });

/** Obergrenze der Postgres-GUCs für Timeouts (int4, Millisekunden). */
const MAX_TIMEOUT_MS = 2_147_483_647;

/**
 * Timeout-Option prüfen; ungültige Werte sind ein Konfigurationsfehler (IN-10).
 * Zu große Werte würden sonst jede Schreib-Tx mit 22023 als VALIDATION scheitern lassen.
 * @param {string} name @param {unknown} v @param {number} fallback
 */
const ms = (name, v, fallback) => {
  if (v === undefined) return String(fallback);
  if (!Number.isInteger(v) || /** @type {number} */ (v) <= 0 || /** @type {number} */ (v) > MAX_TIMEOUT_MS) {
    throw new RangeError(`${name} muss eine Ganzzahl von 1 bis ${MAX_TIMEOUT_MS} sein`);
  }
  return String(v);
};

export class PgEngine {
  #sql;
  #by;
  #timeouts;
  #inTx;

  /**
   * @param {any} sql postgres.js-Pool (gehört der App)
   * @param {{ by?: string | null, lockTimeoutMs?: number, statementTimeoutMs?: number, idleInTxTimeoutMs?: number,
   *   inTx?: (tx: any, result: any, mode: 'readwrite'|'readonly') => Promise<void> }} [opts]
   *   inTx läuft in derselben Transaktion nach fn und vor dem Commit; wirft er, wird zurückgerollt.
   */
  constructor(sql, { by = null, lockTimeoutMs, statementTimeoutMs, idleInTxTimeoutMs, inTx } = {}) {
    this.#sql = sql;
    this.#inTx = inTx;
    this.#by = typeof by === 'string' ? by.slice(0, 64) : null;
    this.#timeouts = {
      lock: ms('lockTimeoutMs', lockTimeoutMs, WRITE_TIMEOUTS.lockMs),
      statement: ms('statementTimeoutMs', statementTimeoutMs, WRITE_TIMEOUTS.statementMs),
      idle: ms('idleInTxTimeoutMs', idleInTxTimeoutMs, WRITE_TIMEOUTS.idleInTxMs),
    };
  }

  /**
   * @template T
   * @param {string[]} storeNames
   * @param {'readonly'|'readwrite'} mode
   * @param {(stores: Record<string, any>) => Promise<T>} fn
   * @returns {Promise<T>}
   */
  async tx(storeNames, mode, fn) {
    for (const name of storeNames) {
      if (!Object.hasOwn(STORE_DEFS, name)) throw new Error(`unknown store ${name}`);
    }
    try {
      if (mode === 'readwrite') {
        // READ COMMITTED: nach dem Lock werden aktuelle Zeilen gelesen.
        // Timeouts vor dem Lock setzen (is_local = true, gelten nur für diese Tx).
        // Den Lock nicht über fremde I/O halten: Blobs möglichst vor tx() materialisieren.
        const t = this.#timeouts;
        return await this.#sql.begin(async (tx) => {
          await tx`select set_config('lock_timeout', ${t.lock}, true),
            set_config('statement_timeout', ${t.statement}, true),
            set_config('idle_in_transaction_session_timeout', ${t.idle}, true),
            set_config('join.by', ${this.#by ?? ''}, true)`;
          await tx`select pg_advisory_xact_lock(${WRITE_LOCK}::bigint)`;
          const result = await fn(makeStores(tx, storeNames, true));
          await this.#inTx?.(tx, result, 'readwrite');
          return result;
        });
      }
      return await this.#sql.begin('isolation level repeatable read read only', async (tx) => {
        const result = await fn(makeStores(tx, storeNames, false));
        await this.#inTx?.(tx, result, 'readonly');
        return result;
      });
    } catch (e) {
      throw mapPgError(e);
    }
  }

  // Der Pool gehört der App; hier wird nie sql.end() gerufen.
  close() {}
}
