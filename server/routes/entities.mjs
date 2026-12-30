// REST-Routen über dem unveränderten Repository: Entitäten, Sonderrouten, Snapshot und Undo.
// Die Routen sind dünn: Sie prüfen nur die Form (Objekt, Array), die Fachvalidierung,
// Versionen und Ereignisse liegen im Repository. Fehler werden geworfen (onError).
// Zugriffsschutz übernehmen Sitzungs- und Default-deny-Middleware.
import { randomUUID } from 'node:crypto';
import { pwLen } from '../../src/app/auth/password.js';
import { ConflictError, NotFoundError, ValidationError } from '../../src/data/errors.js';
import { Repository } from '../../src/data/repository.js';
import { isUuid } from '../../src/data/schema.js';
import { COLUMNS, fromRow } from '../db/mappers.mjs';
import { normEmail } from '../auth/email.mjs';
import { PgEngine } from '../db/pg-engine.mjs';
import { consumeUndo, isUndoUsed, loadUndo, writeUndo } from '../db/undo-store.mjs';
import { apiError, readJson } from '../middleware/errors.mjs';

/** Geteilte Meta-Schlüssel. Nutzerbezogene Werte gehören nie in das geteilte Meta. */
export const DEFAULT_META_KEYS = Object.freeze({
  read: Object.freeze(['seeded', 'labelsSeeded']),
  write: Object.freeze(['labelsSeeded']),
});

const ENTITY_NAMES = ['tasks', 'columns', 'labels', 'contacts'];
const MAX_SEED_SPECS = 10;

const isObj = (b) => b !== null && typeof b === 'object' && !Array.isArray(b);
const invalid = (field, code = 'invalid') => new ValidationError([{ field, code }]);

/** JSON-Body, der ein Objekt sein muss. @param {any} c */
async function readObject(c) {
  const body = await readJson(c);
  if (!isObj(body)) throw invalid('_', 'type');
  return body;
}

/**
 * Repository je Request; sammelt die Ereignisse der Schreibzugriffe.
 * X-Join-Instance landet im change_log und wird nur als UUID übernommen.
 * @param {any} c @param {any} deps
 * @param {{ inTx?: (tx: any, result: any, mode: 'readwrite'|'readonly') => Promise<void> }} [options]
 */
export function makeRequestRepo(c, deps, { inTx } = {}) {
  const header = c.req.header('x-join-instance');
  const by = isUuid(header) ? header : randomUUID();
  const { sql } = deps;
  const repo = new Repository(new PgEngine(sql, { by, inTx }));
  /** @type {Array<{ entity: string, op: string, id: string }>} */
  const events = [];
  repo.addEventListener('change', (e) => {
    const { entity, op, id } = /** @type {CustomEvent} */ (e).detail;
    events.push({ entity, op, id });
  });
  return { repo, events };
}

const withoutBlob = (record) => {
  const copy = { ...record };
  delete copy.blob;
  return copy;
};

/** Lösch-Snapshot bzw. Datensatz für die Antwort: ohne Anhang-Bytes. */
function toWire(entity, value) {
  if (entity === 'attachments') return value.record ? { ...value, record: withoutBlob(value.record) } : withoutBlob(value);
  return value.attachments ? { ...value, attachments: value.attachments.map(withoutBlob) } : value;
}

/**
 * Löscht und legt in derselben Transaktion den Undo-Eintrag an.
 * @param {any} c @param {any} deps @param {string} entity @param {string} id
 * @param {{ version?: number, moveTasksTo?: string }} opts
 */
export async function deleteWithUndo(c, deps, entity, id, opts) {
  let undoId;
  // Diese Repository-Instanz führt nur das Löschen aus; jede andere Tx entsteht ohne Hook.
  const inTx = async (tx, result, mode) => {
    if (mode !== 'readwrite' || !result) return;
    undoId = await writeUndo(tx, { userId: c.get('user').id, entity, snapshot: result });
  };
  const { repo, events } = makeRequestRepo(c, deps, { inTx });
  const snapshot = await repo[entity].delete(id, opts);
  return { data: { ...toWire(entity, snapshot), undoId }, events };
}

/**
 * Stellt eine Löschung des angemeldeten Nutzers wieder her. Der Snapshot kommt nur vom Server.
 * Der Token ist einmalig: Er wird in derselben Tx eingelöst, ein zweiter Aufruf scheitert mit
 * CONFLICT exists. So spielt ein alter Token nie einen veralteten Stand über spätere Änderungen.
 * @param {any} c @param {any} deps @param {string} entity @param {string} id @param {unknown} body
 */
export async function restoreWithUndo(c, deps, entity, id, body) {
  const undoId = isObj(body) ? /** @type {any} */ (body).undoId : undefined;
  if (!isUuid(undoId)) throw invalid('undoId');
  const key = { undoId, userId: c.get('user').id, entity, recordId: id };
  const snapshot = await loadUndo(deps.sql, key);
  if (!snapshot) {
    if (await isUndoUsed(deps.sql, key)) throw new ConflictError(entity, id, { reason: 'exists' });
    throw new NotFoundError(entity, id);
  }
  const inTx = async (tx, result, mode) => {
    if (mode !== 'readwrite' || !result) return;
    if (!(await consumeUndo(tx, key))) throw new ConflictError(entity, id, { reason: 'exists' });
    // Upload-Grenze wie beim Anlegen: gezählt wird nach dem Schreiben unter dem Schreib-Lock,
    // der Wurf rollt alles zurück und der Undo-Eintrag bleibt unverbraucht (11-IN-01).
    if (entity !== 'tasks' && entity !== 'attachments') return;
    const taskId = entity === 'tasks' ? result.id : result.taskId;
    const [{ n }] = await tx`select count(*)::int as n from attachments where task_id = ${taskId}`;
    if (n > deps.config.uploadMaxPerTask) throw invalid('attachments', 'too_many');
  };
  const { repo, events } = makeRequestRepo(c, deps, { inTx });
  const record = await repo[entity].restoreDeleted(snapshot);
  return { data: toWire(entity, record), events };
}

/** Konsistenter Gesamtstand samt change_log-Cursor aus EINER Transaktion. @param {any} deps */
function readSnapshot({ sql, metaKeys }) {
  // Anhänge ohne Bytes, Meta nur erlaubte Schlüssel: beides am Store vorbei in derselben Tx.
  const inTx = async (tx, result) => {
    const rows = await tx`select ${tx(COLUMNS.attachments)} from attachments order by id`;
    result.attachments = rows.map((row) => withoutBlob(fromRow('attachments', row)));
    const meta = await tx`select key, value from meta where key = any(${[...metaKeys.read]})`;
    result.meta = Object.fromEntries(meta.map((m) => [m.key, m.value]));
    const [{ cursor }] = await tx`select coalesce(max(seq), (select seq from change_log_floor))::int as cursor from change_log`;
    result.cursor = cursor;
  };
  return new PgEngine(sql, { inTx }).tx(ENTITY_NAMES, 'readonly', async (s) => ({
    tasks: await s.tasks.getAll(),
    columns: await s.columns.getAllByIndex('byOrder'),
    labels: await s.labels.getAll(),
    contacts: await s.contacts.getAll(),
  }));
}

/**
 * Invarianten verknüpfter Kontakte (D-05) in derselben Tx wie das Update, gleich wer ändert:
 * Die E-Mail bleibt die Konto-E-Mail (sonst 409 CONTACT_LINKED). Nur wenn der Patch den Namen
 * enthält (13-IN-08), wird er in users.name gespiegelt und muss dafür die Kontogrenze von
 * 60 Zeichen einhalten. Jeder Wurf rollt zurück.
 * @param {any} tx @param {any} contact @param {'readwrite'|'readonly'} mode @param {boolean} renames
 */
async function syncLinkedAccount(tx, contact, mode, renames) {
  if (mode !== 'readwrite' || !isUuid(contact?.id)) return;
  const [user] = await tx`select id, name, email_norm from users where contact_id = ${contact.id}`;
  if (!user) return;
  if (normEmail(contact.email ?? '') !== user.email_norm) throw new ConflictError('contacts', contact.id, { reason: 'linked' });
  if (!renames) return;
  const name = String(contact.name).trim();
  if (name === user.name) return;
  if (pwLen(name) > 60) throw invalid('name', 'too_long');
  await tx`update users set name = ${name} where id = ${user.id}`;
}

/** Schreibzugriff ausführen und als { data, events } beantworten. */
async function write(c, deps, fn, { inTx } = {}) {
  const { repo, events } = makeRequestRepo(c, deps, { inTx });
  const data = await fn(repo);
  return c.json({ data, events });
}

/** @param {any} app @param {any} deps */
export function registerEntityRoutes(app, deps) {
  // Feste Pfade vor den :id-Routen
  app.get('/api/snapshot', async (c) => c.json(await readSnapshot(deps)));

  // Kontakte mit Konto: bewusst kein Feld am Kontakt, sonst stünde es im Snapshot und im Export
  app.get('/api/contacts/linked', async (c) => {
    const rows = await deps.sql`select contact_id from users where contact_id is not null`;
    return c.json({ ids: rows.map((r) => r.contact_id) });
  });

  app.get('/api/meta/:key', async (c) => {
    const key = c.req.param('key');
    if (!deps.metaKeys.read.includes(key)) return c.json({});
    return c.json({ value: await makeRequestRepo(c, deps).repo.meta.get(key) });
  });

  app.put('/api/meta/:key', async (c) => {
    const key = c.req.param('key');
    if (!deps.metaKeys.write.includes(key)) throw invalid('key', 'not_allowed');
    const body = await readObject(c);
    if (!Object.hasOwn(body, 'value')) throw invalid('value', 'required');
    return write(c, deps, async (repo) => {
      await repo.meta.set(key, body.value);
      return { value: body.value };
    });
  });

  app.put('/api/columns/done-column', async (c) => {
    const { id } = await readObject(c);
    if (id !== null && !isUuid(id)) throw invalid('id');
    return write(c, deps, (repo) => repo.setDoneColumn(id));
  });

  app.post('/api/columns/seed', async (c) => {
    const { specs } = await readObject(c);
    if (!Array.isArray(specs) || specs.length < 1 || specs.length > MAX_SEED_SPECS) throw invalid('specs');
    return write(c, deps, (repo) => repo.seedColumns(specs));
  });

  app.post('/api/tasks/:id/move', async (c) => {
    const { columnId, beforeId, afterId, version } = await readObject(c);
    // Ohne Version gäbe es keine Konfliktprüfung; nur die Contract-Suite darf darauf verzichten.
    if (!deps.contractRoutes && !Number.isInteger(version)) throw invalid('version', 'required');
    return write(c, deps, (repo) => repo.moveTask(c.req.param('id'), { columnId, beforeId, afterId, version }));
  });

  app.post('/api/columns/:id/move', async (c) => {
    const { beforeId, afterId, version } = await readObject(c);
    if (!deps.contractRoutes && !Number.isInteger(version)) throw invalid('version', 'required');
    return write(c, deps, (repo) => repo.moveColumn(c.req.param('id'), { beforeId, afterId, version }));
  });

  for (const entity of ENTITY_NAMES) {
    const base = `/api/${entity}`;

    app.get(base, async (c) => {
      const columnId = entity === 'tasks' ? c.req.query('columnId') : undefined;
      return c.json(await makeRequestRepo(c, deps).repo[entity].list({ columnId }));
    });

    app.post(base, async (c) => {
      const body = await readObject(c);
      return write(c, deps, (repo) => repo[entity].create(body));
    });

    // Metafelder kommen hier vom Client. Deshalb nur in ausdrücklich dafür gebauten Instanzen
    // (Contract-Suite, lockere E2E-Instanz), nie in Produktion.
    if (deps.contractRoutes) {
      app.post(`${base}/restore-record`, async (c) => {
        const body = await readObject(c);
        return write(c, deps, (repo) => repo[entity].restore(body));
      });
    }

    app.get(`${base}/:id`, async (c) => c.json(await makeRequestRepo(c, deps).repo[entity].get(c.req.param('id'))));

    app.patch(`${base}/:id`, async (c) => {
      const body = await readObject(c);
      const renames = Object.hasOwn(body, 'name');
      const inTx = entity === 'contacts' ? (tx, result, mode) => syncLinkedAccount(tx, result, mode, renames) : undefined;
      return write(c, deps, (repo) => repo[entity].update(c.req.param('id'), body), { inTx });
    });

    app.delete(`${base}/:id`, async (c) => {
      const id = c.req.param('id');
      // Verknüpfte Kontakte löscht nur die Kontolöschung (D-05). Die Vorprüfung ist racefrei, weil
      // Verknüpfungen nur bei Signup und Migration entstehen; im inTx wäre sie wirkungslos, weil dann
      // on delete set null schon gegriffen hat. Nicht-UUIDs weist das Repository ab (sonst 22P02).
      if (entity === 'contacts' && isUuid(id)) {
        const [linked] = await deps.sql`select 1 from users where contact_id = ${id}`;
        if (linked) return apiError(c, 409, 'CONTACT_LINKED');
      }
      const version = c.req.query('version');
      const opts = {
        version: version === undefined ? undefined : Number(version),
        moveTasksTo: entity === 'columns' ? c.req.query('moveTasksTo') : undefined,
      };
      return c.json(await deleteWithUndo(c, deps, entity, id, opts));
    });

    app.post(`${base}/:id/restore`, async (c) => {
      const body = await readJson(c);
      return c.json(await restoreWithUndo(c, deps, entity, c.req.param('id'), body));
    });
  }
}
