// Reine Row <-> Record-Abbildung der PgEngine (ohne Treiber, ohne DB testbar).
// Records tragen exakt die Felder aus src/data/schema.js, keine Zusatzfelder.

/** Datenbankspalten je Store in Tabellenreihenfolge (attachments ohne Blob-Daten). */
export const COLUMNS = Object.freeze({
  columns: Object.freeze(['id', 'title', 'sort_key', 'is_done', 'wip_limit', 'version', 'created_at', 'updated_at']),
  labels: Object.freeze(['id', 'name', 'color', 'version', 'created_at', 'updated_at']),
  contacts: Object.freeze(['id', 'name', 'email', 'phone', 'version', 'created_at', 'updated_at']),
  tasks: Object.freeze([
    'id', 'title', 'description', 'column_id', 'sort_key', 'priority', 'due_date', 'archived',
    'label_ids', 'assignee_ids', 'subtasks', 'version', 'created_at', 'updated_at',
  ]),
  attachments: Object.freeze(['id', 'task_id', 'name', 'type', 'size', 'version', 'created_at', 'updated_at']),
  meta: Object.freeze(['key', 'value']),
});

/** Infrastruktur-Schlüssel in meta, die die Engine nach außen ausblendet. */
export const RESERVED_META_KEYS = Object.freeze(['schema_origin']);

/** @param {string | Date} v */
const iso = (v) => (v instanceof Date ? v.toISOString() : v);

/** true, wenn v (rekursiv in Arrays und Objekten, inkl. Objektschlüsseln) einen ungepaarten Surrogat enthält. */
function hasLoneSurrogate(v) {
  if (typeof v === 'string') return !v.isWellFormed();
  if (Array.isArray(v)) return v.some(hasLoneSurrogate);
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) {
    return Object.entries(v).some(([k, x]) => !k.isWellFormed() || hasLoneSurrogate(x));
  }
  return false;
}

/**
 * Lehnt Strings mit ungepaarten UTF-16-Surrogaten ab (WR-05). Postgres speichert UTF-8:
 * in text-Spalten würde Node sie still durch U+FFFD ersetzen (veränderter Round-Trip),
 * in jsonb lehnt Postgres sie ab. So gilt für jede Spalte dieselbe Regel: VALIDATION.
 * Blobs und Nicht-Plain-Objekte werden nicht durchsucht.
 * @param {any} record
 * @returns {string | null} erstes betroffenes Feld oder null
 */
export function findIllFormedField(record) {
  if (!record || typeof record !== 'object') return null;
  for (const [field, v] of Object.entries(record)) {
    if (!field.isWellFormed() || hasLoneSurrogate(v)) return field;
  }
  return null;
}

/**
 * Record -> Zeile mit snake_case-Spalten. `subtasks` bleibt ein JS-Array (die Engine umhüllt es mit tx.json).
 * @param {string} store
 * @param {any} r
 */
export function toRow(store, r) {
  switch (store) {
    case 'columns':
      return {
        id: r.id, title: r.title, sort_key: r.order, is_done: r.isDone, wip_limit: r.wipLimit,
        version: r.version, created_at: iso(r.createdAt), updated_at: iso(r.updatedAt),
      };
    case 'labels':
      return { id: r.id, name: r.name, color: r.color, version: r.version, created_at: iso(r.createdAt), updated_at: iso(r.updatedAt) };
    case 'contacts':
      return {
        id: r.id, name: r.name, email: r.email, phone: r.phone,
        version: r.version, created_at: iso(r.createdAt), updated_at: iso(r.updatedAt),
      };
    case 'tasks':
      return {
        id: r.id, title: r.title, description: r.description, column_id: r.columnId, sort_key: r.order,
        priority: r.priority, due_date: r.dueDate ?? null, archived: r.archived,
        label_ids: r.labelIds, assignee_ids: r.assigneeIds, subtasks: r.subtasks,
        version: r.version, created_at: iso(r.createdAt), updated_at: iso(r.updatedAt),
      };
    case 'attachments':
      return {
        id: r.id, task_id: r.taskId, name: r.name, type: r.type, size: r.size,
        version: r.version, created_at: iso(r.createdAt), updated_at: iso(r.updatedAt),
      };
    case 'meta':
      return { key: r.key, value: r.value };
    default:
      throw new Error(`unknown store ${store}`);
  }
}

/**
 * Zeile -> Record. `due_date` wird als Text erwartet (to_char), attachments liefern `row.data`.
 * @param {string} store
 * @param {any} row
 */
export function fromRow(store, row) {
  switch (store) {
    case 'columns':
      return {
        id: row.id, title: row.title, order: row.sort_key, isDone: row.is_done,
        wipLimit: row.wip_limit === null ? null : Number(row.wip_limit),
        version: Number(row.version), createdAt: iso(row.created_at), updatedAt: iso(row.updated_at),
      };
    case 'labels':
      return { id: row.id, name: row.name, color: row.color, version: Number(row.version), createdAt: iso(row.created_at), updatedAt: iso(row.updated_at) };
    case 'contacts':
      return {
        id: row.id, name: row.name, email: row.email, phone: row.phone,
        version: Number(row.version), createdAt: iso(row.created_at), updatedAt: iso(row.updated_at),
      };
    case 'tasks':
      return {
        id: row.id, title: row.title, description: row.description, columnId: row.column_id, order: row.sort_key,
        priority: row.priority, dueDate: row.due_date ?? null, archived: row.archived,
        labelIds: row.label_ids, assigneeIds: row.assignee_ids, subtasks: row.subtasks,
        version: Number(row.version), createdAt: iso(row.created_at), updatedAt: iso(row.updated_at),
      };
    case 'attachments':
      return {
        id: row.id, taskId: row.task_id, name: row.name, type: row.type, size: Number(row.size),
        blob: new Blob([row.data], { type: row.type }),
        version: Number(row.version), createdAt: iso(row.created_at), updatedAt: iso(row.updated_at),
      };
    case 'meta':
      return { key: row.key, value: row.value };
    default:
      throw new Error(`unknown store ${store}`);
  }
}
