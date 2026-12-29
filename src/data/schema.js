// @ts-check
// Schema der Datenschicht: Enums, Limits, Store-Definitionen, IDs, synchrone Validierung/Normalisierung.
// Kein Top-Level-Zugriff auf crypto/indexedDB/document (Node-importierbar).
import { ValidationError } from './errors.js';
import { isValidKey } from './fractional-index.js';

export const ENTITIES = ['tasks', 'columns', 'labels', 'contacts', 'attachments'];
export const PRIORITIES = ['urgent', 'medium', 'low'];
export const LABEL_COLORS = ['cyan', 'teal', 'green', 'amber', 'orange', 'red', 'pink', 'violet', 'blue', 'slate'];
// Kein SVG/HTML: aktive Inhalte werden nie als Anhang gespeichert.
export const ATTACHMENT_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

export const LIMITS = Object.freeze({
  taskTitle: 120,
  description: 2000,
  subtasks: 50,
  subtaskTitle: 120,
  refIds: 50,
  columnTitle: 60,
  wipLimitMax: 99,
  labelName: 40,
  contactName: 80,
  email: 254,
  phone: 40,
  attachmentName: 200,
  attachmentBytes: 5 * 1024 * 1024,
  orderKey: 64,
  // Obergrenze mit Abstand zum int4-Maximum: version + 1 darf nie überlaufen
  version: 1_000_000_000,
});

/** Eine Definition für IDB-Migration und MemoryEngine. Keine Booleans als Indexschlüssel. */
export const STORE_DEFS = {
  tasks: { keyPath: 'id', indexes: [{ name: 'byColumn', keyPath: ['columnId', 'order'] }] },
  columns: { keyPath: 'id', indexes: [{ name: 'byOrder', keyPath: 'order' }] },
  labels: { keyPath: 'id', indexes: [] },
  contacts: { keyPath: 'id', indexes: [] },
  attachments: { keyPath: 'id', indexes: [{ name: 'byTask', keyPath: 'taskId' }] },
  meta: { keyPath: 'key', indexes: [] },
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Gemeinsame Telefonregel fuer Repository und Formular (WR-04). */
export const PHONE_RE = /^[+0-9 ()/-]*$/;
// Zeichensatz und Länge; die Struktur prüft isValidKey (dieselbe Regel wie keyBetween).
const ORDER_RE = /^[0-9A-Za-z]{1,64}$/;

/** @param {unknown} s */
export function isUuid(s) {
  return typeof s === 'string' && UUID_RE.test(s);
}

/** UUID v4; randomUUID nur im Secure Context, sonst getRandomValues-Fallback. */
export function createId() {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === 'function') return c.randomUUID();
  const b = c.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Erlaubte fachliche Felder pro Entität. */
const FIELDS = {
  tasks: ['title', 'description', 'columnId', 'priority', 'dueDate', 'labelIds', 'assigneeIds', 'subtasks', 'archived'],
  columns: ['title', 'isDone', 'wipLimit'],
  labels: ['name', 'color'],
  contacts: ['name', 'email', 'phone'],
  attachments: ['taskId', 'name', 'blob'],
};
/** Nur beim Anlegen setzbar, im Patch abgelehnt. */
const IMMUTABLE = { tasks: ['columnId'], attachments: ['taskId', 'blob'] };
const REQUIRED = {
  tasks: ['title', 'columnId'],
  columns: ['title'],
  labels: ['name'],
  contacts: ['name'],
  attachments: ['taskId', 'name', 'blob'],
};
const DEFAULTS = {
  tasks: () => ({ description: '', priority: 'medium', dueDate: null, labelIds: [], assigneeIds: [], subtasks: [], archived: false }),
  columns: () => ({ isDone: false, wipLimit: null }),
  labels: () => ({ color: 'cyan' }),
  contacts: () => ({ email: '', phone: '' }),
  attachments: () => ({}),
};

/** @param {unknown} x */
function isPlainObject(x) {
  if (typeof x !== 'object' || x === null) return false;
  const p = Object.getPrototypeOf(x);
  return p === Object.prototype || p === null;
}

/** @param {unknown} s */
/** Ganzzahlige version im zulässigen Bereich. @param {unknown} v */
const isVersion = (v) => Number.isInteger(v) && /** @type {number} */ (v) >= 1 && /** @type {number} */ (v) <= LIMITS.version;

function isIso(s) {
  if (typeof s !== 'string') return false;
  const d = new Date(s);
  return !Number.isNaN(d.getTime()) && d.toISOString() === s;
}

/** @param {unknown} v @param {number} max @param {boolean} required @returns {{ ok: true, value: string } | { ok: false, code: string }} */
function str(v, max, required) {
  if (typeof v !== 'string') return { ok: false, code: 'type' };
  const value = v.trim();
  if (required && value === '') return { ok: false, code: 'required' };
  if (value.length > max) return { ok: false, code: 'too_long' };
  return { ok: true, value };
}

/** @param {unknown} v @param {number} max */
function uuidList(v, max) {
  if (!Array.isArray(v)) return { ok: false, code: 'type' };
  if (v.length > max) return { ok: false, code: 'too_many' };
  if (!v.every(isUuid)) return { ok: false, code: 'invalid' };
  return { ok: true, value: [...new Set(v)] };
}

/** @param {unknown} v @param {() => string} uuid */
function subtaskList(v, uuid) {
  if (!Array.isArray(v)) return { ok: false, code: 'type' };
  if (v.length > LIMITS.subtasks) return { ok: false, code: 'too_many' };
  const out = [];
  /** @type {Set<string>} */
  const seen = new Set();
  for (const s of v) {
    if (!isPlainObject(s)) return { ok: false, code: 'type' };
    const o = /** @type {Record<string, unknown>} */ (s);
    if (Object.keys(o).some((k) => !['id', 'title', 'done'].includes(k))) return { ok: false, code: 'unknown_field' };
    const title = str(o.title, LIMITS.subtaskTitle, true);
    if (!title.ok) return { ok: false, code: title.code };
    if (o.id !== undefined && !isUuid(o.id)) return { ok: false, code: 'invalid' };
    if (o.done !== undefined && typeof o.done !== 'boolean') return { ok: false, code: 'type' };
    const id = /** @type {string} */ (o.id ?? uuid());
    // Doppelte IDs würden beim Umschalten/Rendern per id den falschen Eintrag treffen.
    if (seen.has(id)) return { ok: false, code: 'duplicate' };
    seen.add(id);
    out.push({ id, title: title.value, done: o.done ?? false });
  }
  return { ok: true, value: out };
}

/** @param {unknown} v */
function dueDate(v) {
  if (v === null) return { ok: true, value: null };
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return { ok: false, code: 'invalid' };
  const [y, m, d] = v.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return { ok: false, code: 'invalid' };
  return { ok: true, value: v };
}

/** @param {unknown} v */
function isBlob(v) {
  const b = /** @type {any} */ (v);
  return typeof b?.size === 'number' && typeof b?.type === 'string' && typeof b?.arrayBuffer === 'function';
}

/** @param {unknown} v @param {any[]} enumList */
function oneOf(v, enumList) {
  return enumList.includes(v) ? { ok: true, value: v } : { ok: false, code: 'enum' };
}

/** Prüft ein einzelnes Feld. @param {string} entity @param {string} key @param {unknown} v @param {() => string} uuid */
function checkField(entity, key, v, uuid) {
  switch (key) {
    case 'title':
      return str(v, entity === 'columns' ? LIMITS.columnTitle : LIMITS.taskTitle, true);
    case 'name':
      return str(v, entity === 'labels' ? LIMITS.labelName : entity === 'contacts' ? LIMITS.contactName : LIMITS.attachmentName, true);
    case 'description': return str(v, LIMITS.description, false);
    case 'columnId':
    case 'taskId': return isUuid(v) ? { ok: true, value: v } : { ok: false, code: v === undefined ? 'required' : 'invalid' };
    case 'priority': return oneOf(v, PRIORITIES);
    case 'color': return oneOf(v, LABEL_COLORS);
    case 'dueDate': return dueDate(v);
    case 'labelIds':
    case 'assigneeIds': return uuidList(v, LIMITS.refIds);
    case 'subtasks': return subtaskList(v, uuid);
    case 'archived':
    case 'isDone': return typeof v === 'boolean' ? { ok: true, value: v } : { ok: false, code: 'type' };
    case 'wipLimit':
      if (v === null) return { ok: true, value: null };
      return Number.isInteger(v) && /** @type {number} */ (v) >= 1 && /** @type {number} */ (v) <= LIMITS.wipLimitMax
        ? { ok: true, value: v } : { ok: false, code: 'invalid' };
    case 'email': {
      const r = str(v, LIMITS.email, false);
      return r.ok && r.value !== '' && !EMAIL_RE.test(r.value) ? { ok: false, code: 'invalid' } : r;
    }
    case 'phone': {
      const r = str(v, LIMITS.phone, false);
      return r.ok && !PHONE_RE.test(r.value) ? { ok: false, code: 'invalid' } : r;
    }
    case 'blob':
      return isBlob(v) ? { ok: true, value: v } : { ok: false, code: v === undefined ? 'required' : 'type' };
    default: return { ok: false, code: 'unknown_field' };
  }
}

/**
 * Gemeinsamer Kern für create/patch/record.
 * @param {string} entity
 * @param {unknown} input
 * @param {'create'|'patch'|'record'} mode
 * @param {() => string} uuid ID-Quelle für neue Subtasks (vom Repository injiziert)
 */
function run(entity, input, mode, uuid) {
  if (!ENTITIES.includes(entity)) throw new ValidationError([{ field: '_', code: 'invalid' }]);
  if (!isPlainObject(input)) throw new ValidationError([{ field: '_', code: 'type' }]);
  const src = /** @type {Record<string, unknown>} */ (input);
  /** @type {Array<{ field: string, code: string }>} */
  const errors = [];
  /** @type {Record<string, any>} */
  const out = {};
  const fields = /** @type {Record<string, string[]>} */ (FIELDS)[entity];
  const immutable = /** @type {Record<string, string[]>} */ (IMMUTABLE)[entity] ?? [];
  const meta = ['id', 'version', 'createdAt', 'updatedAt', 'order'];

  /** @type {Set<string>} */
  const allowed = new Set(fields);
  if (mode === 'create') allowed.add('id');
  if (mode === 'record') {
    meta.forEach((k) => allowed.add(k));
    if (entity === 'attachments') ['type', 'size'].forEach((k) => allowed.add(k));
  }
  if (mode === 'patch') {
    immutable.forEach((k) => allowed.delete(k));
    allowed.add('version');
  }

  for (const key of Object.keys(src)) {
    if (allowed.has(key)) continue;
    const isMeta = meta.includes(key) || immutable.includes(key);
    errors.push({ field: key, code: mode === 'patch' && isMeta ? 'invalid' : 'unknown_field' });
  }

  for (const key of fields) {
    if (!allowed.has(key) || !Object.hasOwn(src, key)) continue;
    const r = /** @type {any} */ (checkField(entity, key, src[key], uuid));
    if (r.ok) out[key] = r.value;
    else errors.push({ field: key, code: r.code });
  }

  if (mode === 'patch') {
    const v = src.version;
    if (!Object.hasOwn(src, 'version') || v === undefined) errors.push({ field: 'version', code: 'required' });
    else if (!isVersion(v)) errors.push({ field: 'version', code: 'invalid' });
  } else {
    for (const key of /** @type {Record<string, string[]>} */ (REQUIRED)[entity]) {
      if (!Object.hasOwn(src, key) || src[key] === undefined) errors.push({ field: key, code: 'required' });
    }
    for (const [k, dv] of Object.entries(DEFAULTS[/** @type {keyof typeof DEFAULTS} */ (entity)]())) {
      if (!(k in out)) out[k] = dv;
    }
    if (Object.hasOwn(src, 'id') && allowed.has('id') && src.id !== undefined) {
      if (isUuid(src.id)) out.id = src.id;
      else errors.push({ field: 'id', code: 'invalid' });
    }
  }

  if (entity === 'attachments' && mode !== 'patch' && isBlob(out.blob)) {
    if (!ATTACHMENT_TYPES.includes(out.blob.type)) errors.push({ field: 'blob', code: 'enum' });
    else if (out.blob.size > LIMITS.attachmentBytes) errors.push({ field: 'blob', code: 'too_long' });
    else {
      out.type = out.blob.type;
      out.size = out.blob.size;
      if (mode === 'record' && ((Object.hasOwn(src, 'type') && src.type !== out.type) || (Object.hasOwn(src, 'size') && src.size !== out.size))) {
        errors.push({ field: 'blob', code: 'invalid' });
      }
    }
  }

  if (mode === 'record') {
    if (!isUuid(src.id)) errors.push({ field: 'id', code: src.id === undefined ? 'required' : 'invalid' });
    else out.id = src.id;
    if (!isVersion(src.version)) {
      errors.push({ field: 'version', code: src.version === undefined ? 'required' : 'invalid' });
    } else out.version = src.version;
    for (const k of ['createdAt', 'updatedAt']) {
      if (src[k] === undefined) errors.push({ field: k, code: 'required' });
      else if (!isIso(src[k])) errors.push({ field: k, code: 'invalid' });
      else out[k] = src[k];
    }
    if (entity === 'tasks' || entity === 'columns') {
      if (src.order === undefined) errors.push({ field: 'order', code: 'required' });
      else if (typeof src.order !== 'string' || !ORDER_RE.test(src.order) || !isValidKey(src.order)) errors.push({ field: 'order', code: 'invalid' });
      else out.order = src.order;
    }
  }

  if (errors.length > 0) throw new ValidationError(errors);
  if (mode === 'patch') {
    return { version: /** @type {number} */ (src.version), changes: out };
  }
  return out;
}

/**
 * Normalisiert Eingaben zum Anlegen (ohne id/version/Zeitstempel/order, außer gültiger id).
 * @param {string} entity
 * @param {unknown} input
 * @param {{ uuid?: () => string }} [options]
 * @returns {Record<string, any>}
 */
export function normalizeCreate(entity, input, { uuid = createId } = {}) {
  return /** @type {Record<string, any>} */ (run(entity, input, 'create', uuid));
}

/**
 * Normalisiert einen Patch mit Pflichtfeld version (If-Match).
 * @param {string} entity
 * @param {unknown} patch
 * @param {{ uuid?: () => string }} [options]
 * @returns {{ version: number, changes: Record<string, any> }}
 */
export function normalizePatch(entity, patch, { uuid = createId } = {}) {
  return /** @type {{ version: number, changes: Record<string, any> }} */ (run(entity, patch, 'patch', uuid));
}

/**
 * Prüft einen vollständigen Snapshot (restore) und liefert die normalisierte Kopie.
 * @param {string} entity
 * @param {unknown} record
 * @param {{ uuid?: () => string }} [options]
 * @returns {Record<string, any>}
 */
export function validateRecord(entity, record, { uuid = createId } = {}) {
  return /** @type {Record<string, any>} */ (run(entity, record, 'record', uuid));
}
