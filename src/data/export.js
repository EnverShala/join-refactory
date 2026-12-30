// @ts-check
// Exportformat `join-export` v1: Aufbau, strikte Import-Validierung, Migration.
// DOM-frei; kein Zugriff auf Browser-Globals beim Import. Fehlermeldungen enthalten nie Feldwerte.
import { ValidationError } from './errors.js';
import { STEPS } from './export-migrations.js';
import { LIMITS, validateRecord } from './schema.js';

export const EXPORT_FORMAT = 'join-export';
export const CURRENT_SCHEMA_VERSION = 1;
export const META_KEYS = ['selfContactId', 'labelsSeeded', 'seeded', 'demoSeeded'];
export const EXPORT_LIMITS = Object.freeze({
  fileBytes: 50 * 1024 * 1024,
  perEntity: 20000,
  attachmentsPerTask: 10,
  attachmentBytes: LIMITS.attachmentBytes,
});

/** Reihenfolge, in der Entitäten geprüft werden. */
const LISTS = ['columns', 'labels', 'contacts', 'tasks', 'attachments'];

export class ImportError extends Error {
  /**
   * @param {'too-large'|'read'|'format'|'version-newer'|'invalid'|'attachmentSize'} code
   * @param {string} [path]
   * @param {{ file?: string, title?: string }} [ref] Bezug eines zu großen Anhangs; nie Teil der Meldung
   */
  constructor(code, path, { file, title } = {}) {
    super(path ? `${code}: ${path}` : code);
    this.name = 'ImportError';
    this.code = code;
    this.path = path;
    this.file = file;
    this.title = title;
  }
}

/** @param {Date} date */
export function exportFileName(date) {
  const p = (/** @type {number} */ n) => String(n).padStart(2, '0');
  return `join-export-${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}.json`;
}

/** @param {Blob} blob @returns {Promise<string>} */
export async function blobToDataUrl(blob) {
  if (typeof globalThis.FileReader === 'function') {
    return new Promise((ok, fail) => {
      const r = new globalThis.FileReader();
      r.onload = () => ok(/** @type {string} */ (r.result));
      r.onerror = () => fail(r.error);
      r.readAsDataURL(blob);
    });
  }
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return `data:${blob.type};base64,${btoa(bin)}`;
}

const DATA_URL_RE = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/;

/**
 * Prüft die Dateisignatur gegen den deklarierten Typ; der Server nutzt sie auch für Anhänge.
 * @param {Uint8Array} b @param {string} type
 */
export function magicMatches(b, type) {
  const at = (/** @type {number[]} */ sig, off = 0) => sig.every((v, i) => b[off + i] === v);
  switch (type) {
    case 'image/png': return at([0x89, 0x50, 0x4e, 0x47]);
    case 'image/jpeg': return at([0xff, 0xd8, 0xff]);
    case 'image/gif': return at([0x47, 0x49, 0x46, 0x38]);
    case 'image/webp': return at([0x52, 0x49, 0x46, 0x46]) && at([0x57, 0x45, 0x42, 0x50], 8);
    default: return false;
  }
}

/**
 * @param {unknown} url
 * @param {{ maxBytes?: number }} [options]
 * @returns {{ blob: Blob, bytes: number } | null}
 */
export function dataUrlToBlob(url, { maxBytes = EXPORT_LIMITS.attachmentBytes } = {}) {
  if (typeof url !== 'string' || url.length > Math.ceil((maxBytes * 4) / 3) + 64) return null;
  const m = DATA_URL_RE.exec(url);
  if (!m) return null;
  let bin;
  try { bin = atob(m[2]); } catch { return null; }
  if (bin.length > maxBytes || bin.length === 0) return null;
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (!magicMatches(bytes, m[1])) return null;
  return { blob: new Blob([bytes], { type: m[1] }), bytes: bytes.length };
}

/** Dekodierte Größe einer Bild-Data-URL, sonst 0. @param {unknown} url */
function dataUrlBytes(url) {
  const m = typeof url === 'string' ? DATA_URL_RE.exec(url) : null;
  if (!m) return 0;
  const padding = m[2].endsWith('==') ? 2 : m[2].endsWith('=') ? 1 : 0;
  return Math.floor((m[2].length * 3) / 4) - padding;
}

/**
 * @param {{ columns: any[], labels: any[], contacts: any[], tasks: any[], attachments: any[], meta: Record<string, any> }} snapshot
 * @param {{ now?: Date, toDataUrl?: (b: Blob) => Promise<string> }} [options]
 */
export async function buildExport(snapshot, { now = new Date(), toDataUrl = blobToDataUrl } = {}) {
  const attachments = [];
  for (const a of snapshot.attachments ?? []) {
    const { blob, ...rest } = a;
    attachments.push({ ...rest, data: await toDataUrl(blob) });
  }
  /** @type {Record<string, any>} */
  const meta = {};
  for (const k of META_KEYS) if (snapshot.meta && Object.hasOwn(snapshot.meta, k)) meta[k] = snapshot.meta[k];
  return {
    format: EXPORT_FORMAT,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    data: {
      columns: snapshot.columns.map((x) => ({ ...x })),
      labels: snapshot.labels.map((x) => ({ ...x })),
      contacts: snapshot.contacts.map((x) => ({ ...x })),
      tasks: snapshot.tasks.map((x) => ({ ...x })),
      attachments,
      meta,
    },
  };
}

/**
 * true, wenn sich ein Export nicht wieder einlesen ließe. Probelauf mit denselben Prüfungen wie beim
 * Import (13-IN-10). Der Export entsteht trotzdem, der Aufrufer warnt nur.
 * @param {string} text serialisierte Datei @param {number} bytes ihre Größe
 */
export async function exceedsImportLimits(text, bytes) {
  if (bytes > EXPORT_LIMITS.fileBytes) return true;
  try {
    await parseExport(text);
    return false;
  } catch {
    return true;
  }
}

/**
 * @param {any} doc
 * @param {Readonly<Record<number, (d: any) => any>>} [steps]
 */
export function migrate(doc, steps = STEPS) {
  let cur = doc;
  while (cur.schemaVersion < CURRENT_SCHEMA_VERSION) {
    const step = steps[cur.schemaVersion];
    if (typeof step !== 'function') throw new ImportError('format');
    const next = step(cur);
    if (!next || !(next.schemaVersion > cur.schemaVersion)) throw new ImportError('format');
    cur = next;
  }
  return cur;
}

/** @param {any} data */
export function validateGraph(data) {
  /** @type {Record<string, Set<string>>} */
  const ids = {};
  for (const name of LISTS) {
    const list = data[name];
    if (list.length > EXPORT_LIMITS.perEntity) throw new ImportError('invalid', name);
    const seen = new Set();
    list.forEach((/** @type {any} */ r, /** @type {number} */ i) => {
      if (seen.has(r.id)) throw new ImportError('invalid', `${name}[${i}].id`);
      seen.add(r.id);
    });
    ids[name] = seen;
  }
  data.tasks.forEach((/** @type {any} */ t, /** @type {number} */ i) => {
    if (!ids.columns.has(t.columnId)) throw new ImportError('invalid', `tasks[${i}].columnId`);
    if (t.labelIds.some((/** @type {string} */ x) => !ids.labels.has(x))) throw new ImportError('invalid', `tasks[${i}].labelIds`);
    if (t.assigneeIds.some((/** @type {string} */ x) => !ids.contacts.has(x))) throw new ImportError('invalid', `tasks[${i}].assigneeIds`);
  });
  /** @type {Map<string, number>} */
  const perTask = new Map();
  data.attachments.forEach((/** @type {any} */ a, /** @type {number} */ i) => {
    if (!ids.tasks.has(a.taskId)) throw new ImportError('invalid', `attachments[${i}].taskId`);
    const n = (perTask.get(a.taskId) ?? 0) + 1;
    if (n > EXPORT_LIMITS.attachmentsPerTask) throw new ImportError('invalid', `attachments[${i}].taskId`);
    perTask.set(a.taskId, n);
  });
  if (data.columns.filter((/** @type {any} */ c) => c.isDone).length > 1) throw new ImportError('invalid', 'columns');
  if (data.meta.selfContactId !== undefined && !ids.contacts.has(data.meta.selfContactId)) delete data.meta.selfContactId;
}

/** @param {unknown} x */
function isPlain(x) {
  if (typeof x !== 'object' || x === null) return false;
  const p = Object.getPrototypeOf(x);
  return p === Object.prototype || p === null;
}

/** JSON-Primitive oder verschachtelte plain objects/Arrays, `__proto__` verworfen. @param {unknown} v @param {number} [depth] */
function safeValue(v, depth = 0) {
  if (depth > 4) return undefined;
  if (v === null || ['string', 'number', 'boolean'].includes(typeof v)) return v;
  if (Array.isArray(v)) return v.map((x) => safeValue(x, depth + 1));
  if (isPlain(v)) {
    /** @type {Record<string, any>} */
    const out = {};
    for (const [k, x] of Object.entries(/** @type {object} */ (v))) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      out[k] = safeValue(x, depth + 1);
    }
    return out;
  }
  return undefined;
}

/**
 * @param {unknown} text
 * @param {{ steps?: Readonly<Record<number, (d: any) => any>>, maxChars?: number }} [options]
 */
export async function parseExport(text, { steps = STEPS, maxChars = EXPORT_LIMITS.fileBytes } = {}) {
  if (typeof text !== 'string') throw new ImportError('read');
  if (text.length > maxChars) throw new ImportError('too-large');
  let doc;
  try { doc = JSON.parse(text); } catch { throw new ImportError('format'); }
  if (!isPlain(doc) || doc.format !== EXPORT_FORMAT || !isPlain(doc.data)) throw new ImportError('format');
  if (!Number.isInteger(doc.schemaVersion) || doc.schemaVersion < 1) throw new ImportError('format');
  if (doc.schemaVersion > CURRENT_SCHEMA_VERSION) throw new ImportError('version-newer');
  doc = migrate(doc, steps);
  if (!isPlain(doc.data)) throw new ImportError('format');

  /** @type {Record<string, any>} */
  const data = {};
  for (const name of LISTS) {
    const list = doc.data[name];
    if (!Array.isArray(list)) throw new ImportError('invalid', name);
    if (list.length > EXPORT_LIMITS.perEntity) throw new ImportError('invalid', name);
    data[name] = [];
  }
  for (const name of LISTS) {
    const list = doc.data[name];
    for (let i = 0; i < list.length; i++) {
      let rec = list[i];
      if (name === 'attachments' && isPlain(rec)) {
        const { data: url, ...rest } = rec;
        // Eigener Grund mit Datei und Aufgabe statt „ungültige Datei“ (13-IN-06).
        if (dataUrlBytes(url) > EXPORT_LIMITS.attachmentBytes) {
          const title = data.tasks.find((/** @type {any} */ t) => t.id === rest.taskId)?.title;
          const file = typeof rest.name === 'string' ? rest.name : undefined;
          throw new ImportError('attachmentSize', `attachments[${i}].data`, { file, title });
        }
        const dec = dataUrlToBlob(url);
        if (!dec) throw new ImportError('invalid', `attachments[${i}].data`);
        if (rest.size !== undefined && rest.size !== dec.bytes) throw new ImportError('invalid', `attachments[${i}].size`);
        rec = { ...rest, blob: dec.blob };
      }
      try {
        data[name].push(validateRecord(name, rec));
      } catch (e) {
        if (e instanceof ValidationError) {
          const f = e.fields[0]?.field ?? '_';
          throw new ImportError('invalid', `${name}[${i}].${f}`);
        }
        throw e;
      }
    }
  }
  /** @type {Record<string, any>} */
  const meta = {};
  const rawMeta = isPlain(doc.data.meta) ? doc.data.meta : {};
  for (const k of META_KEYS) {
    if (!Object.hasOwn(rawMeta, k)) continue;
    const v = safeValue(rawMeta[k]);
    if (v !== undefined) meta[k] = v;
  }
  data.meta = meta;
  validateGraph(data);
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    // ungültiges Datum -> null, sonst wirft Intl.DateTimeFormat#format in der Vorschau (WR-04)
    exportedAt: typeof doc.exportedAt === 'string' && !Number.isNaN(Date.parse(doc.exportedAt)) ? doc.exportedAt : null,
    counts: {
      tasks: data.tasks.length,
      contacts: data.contacts.length,
      labels: data.labels.length,
      columns: data.columns.length,
      attachments: data.attachments.length,
    },
    data,
  };
}
