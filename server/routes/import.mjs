// Merge-Import ins Team-Board (Phase 13, D-07 bis D-09, D-12): Die Datei wird erneut geprüft und
// in EINER Transaktion ausschließlich hinzugefügt. Es gibt bewusst weder Ersetzen noch Löschen.
// Zugriffsschutz übernehmen Sitzungs- und Default-deny-Middleware, CSRF und Body-Limit setzt createApp.
// @ts-check
import { randomUUID } from 'node:crypto';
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
    throw invalid(e.path ?? '_', e.code);
  }
}

/** Serverlimits für Anhänge, vor der Transaktion geprüft. @param {any[]} attachments @param {any} deps */
async function checkAttachments(attachments, { config, verifyImage }) {
  const perTask = new Map();
  for (const { taskId, type, blob } of attachments) {
    if (blob.size > uploadLimit(config)) throw new QuotaError();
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
    for (const name of STORES) {
      for (const record of plan[name]) await s[name].put(record);
    }
    return Object.fromEntries(STORES.map((name) => [name, plan[name].length]));
  });
}

/** @param {any} app @param {any} deps */
export function registerImportRoutes(app, deps) {
  const { limiter, limits } = deps;

  app.post('/api/import', async (c) => {
    const importId = readImportId(c);
    const rate = limiter.reserve(`import:user:${c.get('user').id}`, limits.importUser);
    if (rate.limited) return apiError(c, 429, 'RATE_LIMITED', { 'Retry-After': String(rate.retryAfter) });
    // Erst den Body lesen (bodyLimit begrenzt ihn), dann den Slot belegen: Sonst blockiert ein langsamer
    // Upload eines Nutzers alle Importe aller Nutzer (Review WR-06).
    const text = await c.req.text();
    // Höchstens ein Import gleichzeitig: Prüfung und Schreib-Lock sind teuer (T-13-26).
    const slot = limiter.acquire('import', 1);
    if (!slot.ok) {
      rate.release();
      return apiError(c, 503, 'BUSY', { 'Retry-After': '1' });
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
