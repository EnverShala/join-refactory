// Merge-Import ins Team-Board (Phase 13, D-07 bis D-09, D-12): Die Datei wird erneut geprüft und
// in EINER Transaktion ausschließlich hinzugefügt. Es gibt bewusst weder Ersetzen noch Löschen.
// Zugriffsschutz übernehmen Sitzungs- und Default-deny-Middleware, CSRF und Body-Limit setzt createApp.
// @ts-check
import { randomUUID } from 'node:crypto';
import { HTTPException } from 'hono/http-exception';
import { ConflictError, QuotaError, ValidationError } from '../../src/data/errors.js';
import { ImportError, parseExport } from '../../src/data/export.js';
import { planImport } from '../../src/data/import-merge.js';
import { isUuid } from '../../src/data/schema.js';
import { PgEngine } from '../db/pg-engine.mjs';
import { apiError } from '../middleware/errors.mjs';
import { uploadLimit } from './attachments.mjs';

/** Schreibreihenfolge: Ziele vor den Datensätzen, die auf sie verweisen. */
const STORES = /** @type {const} */ (['columns', 'labels', 'contacts', 'tasks', 'attachments']);

const invalid = (field, code = 'invalid') => new ValidationError([{ field, code }]);

/** Nur importId ist erlaubt; Angaben wie mode=replace werden abgelehnt. @param {any} c */
function readImportId(c) {
  const query = c.req.queries();
  if (Object.keys(query).some((key) => key !== 'importId')) throw invalid('query');
  const id = query.importId?.length === 1 ? query.importId[0] : undefined;
  if (!isUuid(id)) throw invalid('importId');
  return id;
}

/** parseExport mit Abbildung auf Repository-Fehler; Meldungen ohne Feldwerte. @param {string} text */
async function parseFile(text) {
  try {
    return (await parseExport(text)).data;
  } catch (e) {
    if (!(e instanceof ImportError)) throw e;
    if (e.code === 'too-large') throw new QuotaError();
    // Gleiche Wire-Form wie das Serverlimit in checkAttachments (13-IN-06).
    if (e.code === 'attachmentSize') throw invalid('attachments', 'too_large');
    throw invalid(e.path ?? '_', e.code);
  }
}

/** Serverlimits für Anhänge, vor der Transaktion geprüft. @param {any[]} attachments @param {any} deps */
async function checkAttachments(attachments, { config, verifyImage }) {
  const perTask = new Map();
  for (const { taskId, type, blob } of attachments) {
    // Eigener Fehler statt QUOTA: QUOTA meint nur die zu große Gesamtdatei (13-IN-06).
    if (blob.size > uploadLimit(config)) throw invalid('attachments', 'too_large');
    const n = (perTask.get(taskId) ?? 0) + 1;
    if (n > config.uploadMaxPerTask) throw invalid('attachments', 'too_many');
    perTask.set(taskId, n);
    if (!verifyImage(new Uint8Array(await blob.arrayBuffer()), type)) throw invalid('blob', 'type');
  }
}

/**
 * Plant gegen den in der Tx gelesenen Stand und schreibt alles; jeder Wurf rollt komplett zurück.
 * Eine schon angewendete importId ergibt 409 IMPORT_DUPLICATE.
 * @param {any} c @param {any} deps @param {any} file @param {string} importId
 */
async function apply(c, { sql }, file, importId) {
  const userId = c.get('user').id;
  const header = c.req.header('x-join-instance');
  const by = isUuid(header) ? header : randomUUID();
  const [user] = await sql`select contact_id from users where id = ${userId}`;
  const inTx = async (tx) => {
    const rows = await tx`insert into imports (id, user_id) values (${importId}, ${userId})
      on conflict do nothing returning id`;
    if (!rows.length) throw new ConflictError('imports', importId, { reason: 'duplicate' });
  };
  return new PgEngine(sql, { by, inTx }).tx([...STORES], 'readwrite', async (s) => {
    const current = {
      columns: await s.columns.getAll(),
      labels: await s.labels.getAll(),
      contacts: await s.contacts.getAll(),
      tasks: await s.tasks.getAll(),
    };
    // Nur ein noch vorhandener Kontakt kommt als Ziel der eigenen Zuweisungen in Frage.
    const own = current.contacts.some((x) => x.id === user?.contact_id) ? user.contact_id : null;
    const plan = planImport(file, current, { ownContactId: own, ownEmail: c.get('user').email });
    // Sammel-Insert hält den Schreib-Lock kürzer (Phase 14, D-24).
    for (const name of STORES) await s[name].insertMany(plan[name]);
    return Object.fromEntries(STORES.map((name) => [name, plan[name].length]));
  });
}

const busy = (c) => apiError(c, 503, 'BUSY', { 'Retry-After': '1' });

/**
 * Leitet den Body weiter und lässt ihn nach ms mit 503 READ_TIMEOUT scheitern. Der Abbruch beendet auch das
 * Lesen der Quelle, ein Slow-Upload hält so weder Lese-Slot noch Puffer länger. Liefert das Aufräumen.
 * Ohne Retry-After: Ein sofortiger neuer Versuch über dieselbe Leitung scheitert genauso. Kein 408,
 * den Chromium auf wiederverwendeten Verbindungen selbst erneut sendet, samt Upload (Review WR-01).
 * @param {any} c @param {number} ms
 */
function readDeadline(c, ms) {
  const source = c.req.raw.body;
  if (!source) return () => {};
  const reader = source.getReader();
  let timer;
  const body = new ReadableStream({
    start(controller) {
      timer = setTimeout(() => {
        controller.error(new HTTPException(503, { res: apiError(c, 503, 'READ_TIMEOUT') }));
        reader.cancel().catch(() => {});
      }, ms);
    },
    async pull(controller) {
      const { done, value } = await reader.read();
      if (!done) return controller.enqueue(value);
      clearTimeout(timer);
      controller.close();
    },
    cancel(reason) {
      clearTimeout(timer);
      return reader.cancel(reason);
    },
  });
  c.req.raw = new Request(c.req.raw, { body, duplex: 'half' });
  return () => clearTimeout(timer);
}

/**
 * Läuft vor bodyLimit, das Bodys ohne Content-Length selbst puffert: Prüft importId und Rate-Limit,
 * bevor ein Byte gelesen wird, und begrenzt das Einlesen auf einen Upload je Konto und importReads
 * serverweit, jeweils mit Zeitlimit (Review WR-02). Belegt ist sofort 503 BUSY wie beim Verarbeitungs-Slot,
 * die Reservierung zählt dann nicht. Die Route gibt die Lese-Slots nach dem Einlesen frei.
 * @param {any} deps
 */
export function createImportGate({ limiter, limits }) {
  return async (c, next) => {
    if (c.req.method !== 'POST') return next();
    const importId = readImportId(c);
    const userId = c.get('user').id;
    const rate = limiter.reserve(`import:user:${userId}`, limits.importUser);
    if (rate.limited) return apiError(c, 429, 'RATE_LIMITED', { 'Retry-After': String(rate.retryAfter) });
    const own = limiter.acquire(`import:read:${userId}`, 1);
    const all = own.ok ? limiter.acquire('import:read', limits.importReads) : own;
    if (!all.ok) {
      own.release();
      rate.release();
      return busy(c);
    }
    const stop = readDeadline(c, limits.importReadMs);
    const read = () => { stop(); all.release(); own.release(); };
    c.set('import', { importId, rate, read });
    try {
      await next();
    } finally {
      read();
    }
  };
}

/** @param {any} app @param {any} deps */
export function registerImportRoutes(app, deps) {
  const { limiter } = deps;

  app.post('/api/import', async (c) => {
    const { importId, rate, read } = c.get('import');
    // Erst den Body lesen (Lese-Slots und bodyLimit begrenzen ihn), dann den Slot belegen: Sonst
    // blockiert ein langsamer Upload eines Nutzers alle Importe aller Nutzer (Review WR-06).
    let text;
    try {
      text = await c.req.text();
    } finally {
      read();
    }
    // Höchstens ein Import gleichzeitig: Prüfung und Schreib-Lock sind teuer (T-13-26).
    const slot = limiter.acquire('import', 1);
    if (!slot.ok) {
      rate.release();
      return busy(c);
    }
    try {
      const file = await parseFile(text);
      await checkAttachments(file.attachments, deps);
      const n = await apply(c, deps, file, importId);
      const data = { tasks: n.tasks, contacts: n.contacts, columns: n.columns, labels: n.labels, attachments: n.attachments };
      return c.json({ data, events: [] });
    } finally {
      slot.release();
    }
  });
}
