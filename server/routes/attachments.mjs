// Anhang-Routen: roher Bild-Upload ohne Formularkodierung, Metadaten ohne Bytes, geschützte Auslieferung,
// Löschen mit Undo. Zugriffsschutz übernehmen Sitzungs- und Default-deny-Middleware,
// Größenlimit vor dem Einlesen und CSRF-Ausnahme für Bildtypen setzt createApp.
import { randomUUID } from 'node:crypto';
import { NotFoundError, QuotaError, ValidationError } from '../../src/data/errors.js';
import { ATTACHMENT_TYPES, LIMITS, isUuid } from '../../src/data/schema.js';
import { COLUMNS, fromRow } from '../db/mappers.mjs';
import { readJson } from '../middleware/errors.mjs';
import { deleteWithUndo, makeRequestRepo, restoreWithUndo } from './entities.mjs';

// Gespeicherte Bytes laufen nie als aktiver Inhalt. no-cache: Der Browser fragt vor jeder Nutzung
// nach (billig per ETag/304), nach Löschen oder Abmelden antwortet der Server 404 bzw. 401.
const CONTENT_HEADERS = Object.freeze({
  'x-content-type-options': 'nosniff',
  'content-security-policy': "default-src 'none'; sandbox",
  'cache-control': 'private, no-cache',
});

/** Starker ETag: Bytes und Typ eines Anhangs ändern sich unter seiner id nie. @param {string} id */
const etagOf = (id) => `"${id}"`;

/** If-None-Match trifft den ETag (Liste, `*` und schwache Form zulässig). @param {string | undefined} header @param {string} etag */
function matchesEtag(header, etag) {
  if (!header) return false;
  return header.split(',').some((t) => {
    const tag = t.trim();
    return tag === '*' || tag.replace(/^W\//, '') === etag;
  });
}

const invalid = (field, code = 'invalid') => new ValidationError([{ field, code }]);

/** Größte zulässige Anhangsgröße: Konfiguration, gedeckelt durch Schema und Datenbank. @param {any} config */
export const uploadLimit = (config) => Math.min(config.uploadMaxBytes, LIMITS.attachmentBytes);

/** Metadaten ohne Bytes. @param {any} record */
function metadata(record) {
  const copy = { ...record };
  delete copy.blob;
  return copy;
}

/** Metadaten direkt aus der Tabelle, ohne attachment_blobs zu lesen. @param {any} sql @param {any} where */
async function selectMetadata(sql, where) {
  const rows = await sql`select ${sql(COLUMNS.attachments)} from attachments ${where} order by id`;
  return rows.map((row) => metadata(fromRow('attachments', row)));
}

/** Query und Bytes prüfen, dann in einer Tx anlegen. @param {any} c @param {any} deps */
async function upload(c, deps) {
  const taskId = c.req.query('taskId');
  if (!isUuid(taskId)) throw invalid('taskId');
  const name = c.req.query('name')?.trim();
  if (!name || name.length > LIMITS.attachmentName) throw invalid('name');
  const id = c.req.query('id') ?? randomUUID();
  if (!isUuid(id)) throw invalid('id');
  const type = (c.req.header('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (!ATTACHMENT_TYPES.includes(type)) throw invalid('blob', 'type');

  const bytes = new Uint8Array(await c.req.arrayBuffer());
  if (bytes.length > uploadLimit(deps.config)) throw new QuotaError();
  if (!deps.verifyImage(bytes, type)) throw invalid('blob', 'type');

  // Zählen in derselben Tx wie das Anlegen: unter dem Schreib-Lock gibt es kein Race, Wurf = Rollback.
  const inTx = async (tx, result, mode) => {
    if (mode !== 'readwrite') return;
    const [{ n }] = await tx`select count(*)::int as n from attachments where task_id = ${taskId}`;
    if (n > deps.config.uploadMaxPerTask) throw invalid('attachments', 'too_many');
  };
  const { repo, events } = makeRequestRepo(c, deps, { inTx });
  const record = await repo.attachments.create({ id, taskId, name, blob: new Blob([bytes], { type }) });
  return c.json({ data: metadata(record), events });
}

/** @param {any} app @param {any} deps */
export function registerAttachmentRoutes(app, deps) {
  const { sql } = deps;

  app.post('/api/attachments', (c) => upload(c, deps));

  app.get('/api/attachments', async (c) => {
    const taskId = c.req.query('taskId');
    if (!isUuid(taskId)) throw invalid('taskId');
    return c.json(await selectMetadata(sql, sql`where task_id = ${taskId}`));
  });

  app.get('/api/attachments/:id', async (c) => {
    const id = c.req.param('id');
    const [record] = isUuid(id) ? await selectMetadata(sql, sql`where id = ${id}`) : [];
    if (!record) throw new NotFoundError('attachments', id);
    return c.json(record);
  });

  app.get('/api/attachments/:id/content', async (c) => {
    // Sitzung prüft die Middleware vorher; ein 304 gibt es also nur für Angemeldete.
    const id = c.req.param('id');
    if (!isUuid(id)) throw new NotFoundError('attachments', id);
    const etag = etagOf(id);
    if (matchesEtag(c.req.header('if-none-match'), etag)) {
      // Existenz ohne die Bytes zu lesen: nach dem Löschen 404 statt 304
      const [hit] = await sql`select 1 from attachments a join attachment_blobs b on b.attachment_id = a.id where a.id = ${id}`;
      if (!hit) throw new NotFoundError('attachments', id);
      return new Response(null, { status: 304, headers: { ...CONTENT_HEADERS, etag } });
    }
    const [row] = await sql`select a.type, b.data from attachments a join attachment_blobs b on b.attachment_id = a.id where a.id = ${id}`;
    if (!row) throw new NotFoundError('attachments', id);
    return new Response(row.data, {
      headers: { ...CONTENT_HEADERS, etag, 'content-type': row.type, 'content-length': String(row.data.length) },
    });
  });

  app.patch('/api/attachments/:id', async (c) => {
    // Umbenennen; welche Felder änderbar sind, entscheidet das Repository.
    const body = await readJson(c);
    const { repo, events } = makeRequestRepo(c, deps);
    const record = await repo.attachments.update(c.req.param('id'), body);
    return c.json({ data: metadata(record), events });
  });

  app.delete('/api/attachments/:id', async (c) => {
    const version = c.req.query('version');
    const opts = { version: version === undefined ? undefined : Number(version) };
    return c.json(await deleteWithUndo(c, deps, 'attachments', c.req.param('id'), opts));
  });

  app.post('/api/attachments/:id/restore', async (c) => {
    const body = await readJson(c);
    return c.json(await restoreWithUndo(c, deps, 'attachments', c.req.param('id'), body));
  });
}
