import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { buildExport, EXPORT_LIMITS } from '../../src/data/export.js';
import { keysBetween } from '../../src/data/fractional-index.js';
import { WRITE_TIMEOUTS } from '../db/pg-engine.mjs';
import { AUTH_LIMITS } from '../middleware/rate-limit.mjs';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';
import { resetDb } from './helpers/pg-repo.mjs';
import { truncateAuth } from './helpers/auth.mjs';
import { apiFetch, loginAs, makeApiApp } from './helpers/api.mjs';

const AT = '2026-01-02T03:04:05.000Z';
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const TABLES = ['columns', 'labels', 'contacts', 'tasks', 'attachments', 'imports'];

const stamp = (extra) => ({ id: randomUUID(), version: 1, createdAt: AT, updatedAt: AT, ...extra });

const task = (columnId, order, extra = {}) => stamp({
  title: 'Aufgabe', description: '', columnId, order, priority: 'medium', dueDate: null,
  labelIds: [], assigneeIds: [], subtasks: [], archived: false, ...extra,
});

/** Kleines Board: 2 Spalten, 1 Label, 1 Kontakt, 3 Tasks, 1 PNG-Anhang. */
function board() {
  const [a, b] = keysBetween(null, null, 2);
  const columns = [
    stamp({ title: 'Import A', isDone: false, wipLimit: null, order: a }),
    stamp({ title: 'Import B', isDone: false, wipLimit: null, order: b }),
  ];
  const labels = [stamp({ name: 'Import-Label', color: 'teal' })];
  const contacts = [stamp({ name: 'Grace', email: 'grace@example.org', phone: '' })];
  const tasks = keysBetween(null, null, 3).map((order, i) => task(columns[i % 2].id, order, {
    title: `Import ${i}`, labelIds: [labels[0].id], assigneeIds: [contacts[0].id],
  }));
  const attachments = [stamp({
    taskId: tasks[0].id, name: 'bild.png', type: 'image/png', size: PNG.length,
    blob: new Blob([PNG], { type: 'image/png' }),
  })];
  return { columns, labels, contacts, tasks, attachments, meta: {} };
}

const exportText = async (snapshot) => JSON.stringify(await buildExport(snapshot));

/** Wartet, bis ein Upload seinen Lese-Slot belegt hat; das Test-Zeitlimit fängt einen Hänger ab. */
async function untilInflight(app, signal) {
  while (app.deps.limiter.inflightSize === 0) {
    // Ohne Abbruch liefe die Schleife nach dem Zeitlimit weiter und hielte den Prozess offen.
    signal.throwIfAborted();
    await new Promise(setImmediate);
  }
}

describe('REST: Import', { skip: await dbSkipReason() }, () => {
  let db;
  let app;
  let smallApp;
  let cookie;
  let ada;
  let ownContactId;
  before(async () => {
    db = await createTestDb();
    app = makeApiApp({ sql: db.sql });
    smallApp = makeApiApp({ sql: db.sql, env: { UPLOAD_MAX_BYTES: '2048', UPLOAD_MAX_PER_TASK: '2' } });
  });
  after(async () => {
    await db?.drop();
  });
  beforeEach(async () => {
    await resetDb(db.sql);
    await truncateAuth(db.sql);
    cookie = await loginAs(app, { name: 'Ada', email: 'ada@example.org' });
    ada = apiFetch(app, cookie);
    [{ contact_id: ownContactId }] = await db.sql`select contact_id from users`;
  });

  async function counts() {
    const out = {};
    for (const t of TABLES) out[t] = (await db.sql`select count(*)::int as n from ${db.sql(t)}`)[0].n;
    return out;
  }

  async function post(body, { user = ada, query = { importId: randomUUID() }, headers = {} } = {}) {
    const res = await user(`/api/import?${new URLSearchParams(query)}`, {
      method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body,
    });
    return { status: res.status, body: await res.json() };
  }

  const snapshot = async () => (await ada('/api/snapshot')).json();

  /** Abgelehnter Import: Status und Code prüfen, keine Tabelle darf sich ändern. */
  async function rejected(body, status, code, options) {
    const beforeCounts = await counts();
    const res = await post(body, options);
    assert.equal(res.status, status, JSON.stringify(res.body));
    assert.equal(res.body.error.code, code);
    assert.deepEqual(await counts(), beforeCounts);
    return res.body.error;
  }

  test('gültige Datei wird mit neuen IDs angelegt, change_log trägt die Instanz', async () => {
    const file = board();
    const instance = randomUUID();
    const res = await post(await exportText(file), { headers: { 'x-join-instance': instance } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.deepEqual(res.body, { data: { tasks: 3, contacts: 1, columns: 2, labels: 1, attachments: 1 }, events: [] });
    const now = await snapshot();
    assert.equal(now.tasks.length, 3);
    assert.equal(now.columns.length, 2);
    assert.equal(now.contacts.length, 2);
    assert.equal(now.attachments.length, 1);
    const oldIds = new Set([...file.tasks, ...file.columns, ...file.labels, ...file.contacts, ...file.attachments].map((r) => r.id));
    for (const r of [...now.tasks, ...now.columns, ...now.labels, ...now.contacts, ...now.attachments]) {
      assert.ok(!oldIds.has(r.id));
    }
    const content = await ada(`/api/attachments/${now.attachments[0].id}/content`);
    assert.deepEqual(new Uint8Array(await content.arrayBuffer()), PNG);
    const [{ n }] = await db.sql`select count(*)::int as n from change_log where by = ${instance}`;
    assert.ok(n >= 8, `change_log mit by: ${n}`);
  });

  test('gleiche importId zweimal ergibt 409 IMPORT_DUPLICATE ohne Änderung', async () => {
    const text = await exportText(board());
    const query = { importId: randomUUID() };
    assert.equal((await post(text, { query })).status, 200);
    await rejected(text, 409, 'IMPORT_DUPLICATE', { query });
  });

  test('der eigene Kontakt der Datei wird auf den Kontakt des Kontos abgebildet', async () => {
    const file = board();
    file.contacts[0].email = 'ada@example.org';
    file.meta.selfContactId = file.contacts[0].id;
    const res = await post(await exportText(file));
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.contacts, 0);
    const now = await snapshot();
    assert.equal(now.contacts.length, 1);
    for (const t of now.tasks) assert.deepEqual(t.assigneeIds, [ownContactId]);
  });

  test('der eigene Kontakt einer fremden Datei (andere E-Mail) bleibt ein eigener Kontakt', async () => {
    const file = board();
    file.meta.selfContactId = file.contacts[0].id;
    const res = await post(await exportText(file));
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.contacts, 1);
    const now = await snapshot();
    const grace = now.contacts.find((x) => x.email === 'grace@example.org');
    assert.ok(grace);
    for (const t of now.tasks) assert.deepEqual(t.assigneeIds, [grace.id]);
  });

  test('SVG-Anhang und falsche Magic Bytes werden komplett abgelehnt', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>').toString('base64');
    for (const data of [`data:image/svg+xml;base64,${svg}`, `data:image/png;base64,${svg}`]) {
      const doc = JSON.parse(await exportText(board()));
      doc.data.attachments[0].data = data;
      delete doc.data.attachments[0].size;
      await rejected(JSON.stringify(doc), 422, 'VALIDATION');
    }
  });

  test('die Prüfung verifyImage der App gilt zusätzlich', async () => {
    const strict = makeApiApp({ sql: db.sql, verifyImage: () => false });
    await rejected(await exportText(board()), 422, 'VALIDATION', { user: apiFetch(strict, cookie) });
  });

  test('Fehler mitten in der Transaktion rollt alles zurück', async () => {
    const file = board();
    // NUL passiert das Schema, scheitert aber erst beim Schreiben nach Spalten, Labels und Kontakten
    file.tasks[2].title = 'kaputt\u0000';
    const query = { importId: randomUUID() };
    await rejected(await exportText(file), 422, 'VALIDATION', { query });
    // dieselbe importId bleibt danach verwendbar
    assert.equal((await post(await exportText(board()), { query })).status, 200);
  });

  test('Serverlimits: zu viele Anhänge je Task und zu großer Einzelanhang ergeben 422', async () => {
    const small = apiFetch(smallApp, cookie);
    const many = board();
    const [first] = many.attachments;
    many.attachments.push({ ...first, id: randomUUID() }, { ...first, id: randomUUID() });
    const error = await rejected(await exportText(many), 422, 'VALIDATION', { user: small });
    assert.deepEqual(error.fields, [{ field: 'attachments', code: 'too_many' }]);

    const big = board();
    const bytes = new Uint8Array(4096);
    bytes.set(PNG);
    big.attachments[0] = { ...big.attachments[0], size: bytes.length, blob: new Blob([bytes], { type: 'image/png' }) };
    const tooLarge = await rejected(await exportText(big), 422, 'VALIDATION', { user: small });
    assert.deepEqual(tooLarge.fields, [{ field: 'attachments', code: 'too_large' }]);
    // Schon die Prüfung der Datei meldet Anhänge über dem Exportlimit auf dieselbe Weise.
    const huge = Buffer.alloc(EXPORT_LIMITS.attachmentBytes + 1);
    huge.set(PNG);
    big.attachments[0] = { ...big.attachments[0], size: huge.length, blob: new Blob([huge], { type: 'image/png' }) };
    const overLimit = await rejected(await exportText(big), 422, 'VALIDATION');
    assert.deepEqual(overLimit.fields, [{ field: 'attachments', code: 'too_large' }]);
    // Nur die zu große Gesamtdatei bleibt QUOTA (13-IN-06).
    await rejected(Buffer.alloc(EXPORT_LIMITS.fileBytes + 1025, 0x20), 413, 'QUOTA', { user: small });
  });

  test('importId Pflicht, weitere Query-Angaben werden abgelehnt', async () => {
    const text = await exportText(board());
    await rejected(text, 422, 'VALIDATION', { query: {} });
    await rejected(text, 422, 'VALIDATION', { query: { importId: 'abc' } });
    await rejected(text, 422, 'VALIDATION', { query: { importId: randomUUID(), mode: 'replace' } });
  });

  test('kein gültiges Exportformat ergibt 422', async () => {
    await rejected('{', 422, 'VALIDATION');
    await rejected('{"format":"anderes"}', 422, 'VALIDATION');
  });

  test('Body-Limit: über dem Entity-Limit angenommen, über der Dateigrenze 413', async () => {
    const file = board();
    for (const t of file.tasks) t.description = 'x'.repeat(2000);
    const padded = (await exportText(file)) + ' '.repeat(300 * 1024);
    assert.equal((await post(padded)).status, 200);
    await rejected(Buffer.alloc(EXPORT_LIMITS.fileBytes + 1025, 0x20), 413, 'QUOTA');
  });

  test('ohne Sitzung 401, ohne CSRF-Kennung 403', async () => {
    const path = `/api/import?importId=${randomUUID()}`;
    const headers = { 'content-type': 'application/json' };
    const anonymous = await app.request(path, { method: 'POST', headers: { ...headers, 'sec-fetch-site': 'same-origin' }, body: '{}' });
    assert.equal(anonymous.status, 401);
    const foreign = await app.request(path, { method: 'POST', headers: { ...headers, cookie }, body: '{}' });
    assert.equal(foreign.status, 403);
  });

  test('der 11. Import innerhalb von 15 min ergibt 429', async () => {
    const limited = apiFetch(makeApiApp({ sql: db.sql, limits: { importUser: AUTH_LIMITS.importUser } }), cookie);
    for (let i = 0; i < 10; i++) assert.equal((await post('{', { user: limited })).status, 422);
    const res = await post('{', { user: limited });
    assert.equal(res.status, 429);
    assert.equal(res.body.error.code, 'RATE_LIMITED');
  });

  test('höchstens ein Import gleichzeitig, der abgelehnte zählt nicht', async () => {
    const limitedApp = makeApiApp({ sql: db.sql, limits: { importUser: { limit: 1, windowMs: 60_000 } } });
    const limited = apiFetch(limitedApp, cookie);
    const slot = limitedApp.deps.limiter.acquire('import', 1);
    const busy = await post('{', { user: limited });
    assert.equal(busy.status, 503);
    assert.equal(busy.body.error.code, 'BUSY');
    slot.release();
    assert.equal((await post(await exportText(board()), { user: limited })).status, 200);
    assert.equal(limitedApp.deps.limiter.inflightSize, 0);
  });

  test('ein laufender Upload belegt den globalen Import-Slot noch nicht', { timeout: 30000 }, async (t) => {
    const limitedApp = makeApiApp({ sql: db.sql });
    const bytes = new TextEncoder().encode(await exportText(board()));
    let finish;
    const gate = new Promise((resolve) => { finish = resolve; });
    const body = new ReadableStream({
      async start(controller) {
        controller.enqueue(bytes.subarray(0, 10));
        await gate;
        controller.enqueue(bytes.subarray(10));
        controller.close();
      },
    });
    const pending = apiFetch(limitedApp, cookie)(`/api/import?importId=${randomUUID()}`, {
      // Mit Content-Length reicht bodyLimit den Stream durch, erst die Route liest ihn.
      method: 'POST', headers: { 'content-type': 'application/json', 'content-length': String(bytes.length) }, body, duplex: 'half',
    });
    await untilInflight(limitedApp, t.signal);
    const probe = limitedApp.deps.limiter.acquire('import', 1);
    assert.equal(probe.ok, true);
    probe.release();
    finish();
    assert.equal((await pending).status, 200);
  });

  /** Upload, der nach den ersten Bytes hängt, bis finish() läuft. Ohne length chunked. */
  function stalledUpload(user, bytes, { length = true } = {}) {
    let finish;
    const gate = new Promise((resolve) => { finish = resolve; });
    const body = new ReadableStream({
      async start(controller) {
        controller.enqueue(bytes.subarray(0, 10));
        await gate;
        controller.enqueue(bytes.subarray(10));
        controller.close();
      },
    });
    const headers = { 'content-type': 'application/json', ...(length ? { 'content-length': String(bytes.length) } : {}) };
    const pending = user(`/api/import?importId=${randomUUID()}`, { method: 'POST', headers, body, duplex: 'half' });
    return { pending, finish };
  }

  test('je Konto wird höchstens ein Import-Body gleichzeitig gelesen, auch chunked (WR-02)', { timeout: 30000 }, async (t) => {
    const limitedApp = makeApiApp({ sql: db.sql, limits: { importUser: { limit: 3, windowMs: 60_000 } } });
    const limited = apiFetch(limitedApp, cookie);
    const bytes = new TextEncoder().encode(await exportText(board()));
    for (const length of [true, false]) {
      const first = stalledUpload(limited, bytes, { length });
      await untilInflight(limitedApp, t.signal);
      const second = await post(await exportText(board()), { user: limited });
      assert.equal(second.status, 503);
      assert.equal(second.body.error.code, 'BUSY');
      first.finish();
      assert.equal((await first.pending).status, 200);
    }
    // Die beiden mit BUSY abgelehnten zählen nicht: Der dritte Versuch passt noch ins Limit 3.
    assert.equal((await post('{', { user: limited })).status, 422);
    assert.equal((await post('{', { user: limited })).status, 429);
    assert.equal(limitedApp.deps.limiter.inflightSize, 0);
  });

  test('serverweit höchstens importReads Bodys gleichzeitig im Einlesen (WR-02)', { timeout: 30000 }, async (t) => {
    const limitedApp = makeApiApp({ sql: db.sql, limits: { importReads: 1 } });
    const bea = apiFetch(limitedApp, await loginAs(limitedApp, { name: 'Bea', email: 'bea@example.org' }));
    const first = stalledUpload(apiFetch(limitedApp, cookie), new TextEncoder().encode(await exportText(board())));
    await untilInflight(limitedApp, t.signal);
    const other = await post(await exportText(board()), { user: bea });
    assert.equal(other.status, 503);
    assert.equal(other.body.error.code, 'BUSY');
    first.finish();
    assert.equal((await first.pending).status, 200);
    assert.equal((await post(await exportText(board()), { user: bea })).status, 200);
  });

  test('ein hängender Upload scheitert nach importReadMs mit 503 READ_TIMEOUT und gibt alles frei (WR-02, WR-01)', async () => {
    const limitedApp = makeApiApp({ sql: db.sql, limits: { importReadMs: 100 } });
    const limited = apiFetch(limitedApp, cookie);
    const bytes = new TextEncoder().encode(await exportText(board()));
    for (const length of [true, false]) {
      const beforeCounts = await counts();
      const stalled = stalledUpload(limited, bytes, { length });
      const res = await stalled.pending;
      assert.equal(res.status, 503);
      // Eigener Code ohne Retry-After: Ein sofortiger neuer Versuch hilft bei langsamer Leitung nicht.
      assert.equal(res.headers.get('retry-after'), null);
      assert.equal((await res.json()).error.code, 'READ_TIMEOUT');
      assert.equal(limitedApp.deps.limiter.inflightSize, 0);
      assert.deepEqual(await counts(), beforeCounts);
      stalled.finish();
    }
    assert.equal((await post(await exportText(board()), { user: limited })).status, 200);
  });

  /** Server-Snapshot samt Anhangs-Bytes, wie ihn der Export im Server-Modus zusammensetzt. */
  async function fullSnapshot() {
    const now = await snapshot();
    const attachments = [];
    for (const a of now.attachments) {
      const res = await ada(`/api/attachments/${a.id}/content`);
      attachments.push({ ...a, blob: new Blob([await res.arrayBuffer()], { type: a.type }) });
    }
    return { ...now, attachments };
  }

  /** Inhalt ohne IDs: Verweise werden durch Namen bzw. Bytes ersetzt. */
  function contentOf(s) {
    const nameOf = (list, field) => new Map(list.map((r) => [r.id, r[field]]));
    const columns = nameOf(s.columns, 'title');
    const labels = nameOf(s.labels, 'name');
    const contacts = nameOf(s.contacts, 'name');
    return Promise.all(s.tasks.map(async (t) => JSON.stringify({
      title: t.title,
      description: t.description,
      priority: t.priority,
      dueDate: t.dueDate,
      archived: t.archived,
      subtasks: t.subtasks.map((x) => [x.title, x.done]),
      column: columns.get(t.columnId),
      labels: t.labelIds.map((id) => labels.get(id)).sort(),
      assignees: t.assigneeIds.map((id) => contacts.get(id)).sort(),
      attachments: await Promise.all(s.attachments.filter((a) => a.taskId === t.id)
        .map(async (a) => [a.name, a.type, Buffer.from(await a.blob.arrayBuffer()).toString('base64')])),
    })));
  }

  test('Roundtrip: Snapshot exportieren und erneut importieren ergibt dieselben Inhalte mit neuen IDs', async () => {
    const file = board();
    Object.assign(file.tasks[0], {
      description: 'Umlaute: ä ö ü ß', priority: 'urgent', dueDate: '2026-03-04',
      subtasks: [{ id: randomUUID(), title: 'Teil', done: true }],
      assigneeIds: [file.contacts[0].id],
    });
    assert.equal((await post(await exportText(file))).status, 200);
    const original = await fullSnapshot();

    const res = await post(await exportText(original));
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.tasks, original.tasks.length);
    assert.equal(res.body.data.columns, 0);
    assert.equal(res.body.data.labels, 0);

    const doubled = await fullSnapshot();
    assert.deepEqual(doubled.columns.map((x) => x.id), original.columns.map((x) => x.id));
    assert.equal(doubled.attachments.length, 2 * original.attachments.length);
    const expected = await contentOf(original);
    assert.deepEqual((await contentOf(doubled)).sort(), [...expected, ...expected].sort());
    assert.equal(new Set(doubled.tasks.map((t) => t.id)).size, 2 * original.tasks.length);
  });

  test('Lastfall: 2000 Tasks bleiben unter der Lock-Wartezeit', async (t) => {
    const file = board();
    file.attachments = [];
    file.tasks = keysBetween(null, null, 2000).map((order, i) => task(file.columns[i % 2].id, order, {
      title: `Last ${i}`, labelIds: [file.labels[0].id], assigneeIds: [file.contacts[0].id],
    }));
    const text = await exportText(file);
    const start = performance.now();
    const res = await post(text);
    const duration = performance.now() - start;
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.tasks, 2000);
    t.diagnostic(`Import von 2000 Tasks: ${Math.round(duration)} ms`);
    // Länger gehaltener Schreib-Lock ließe parallele Schreiber am lock_timeout scheitern
    assert.ok(duration < WRITE_TIMEOUTS.lockMs, `Import dauerte ${Math.round(duration)} ms`);
  });
});

describe('REST: kein Ersetzen und kein Massenlöschen (ACC-05)', { skip: await dbSkipReason() }, () => {
  let db;
  let ada;
  before(async () => {
    db = await createTestDb();
    const app = makeApiApp({ sql: db.sql });
    ada = apiFetch(app, await loginAs(app, { name: 'Ada', email: 'ada@example.org' }));
  });
  after(async () => {
    await db?.drop();
  });

  const del = async (path) => (await ada(path, { method: 'DELETE', headers: { 'content-type': 'application/json' } })).status;

  test('DELETE auf Gesamtstand oder ganze Sammlungen gibt es nicht', async () => {
    for (const path of ['/api/snapshot', '/api/tasks', '/api/columns', '/api/labels', '/api/contacts', '/api/import']) {
      assert.equal(await del(path), 404, path);
    }
  });

  test('POST /api/import mit mode=replace wird abgelehnt', async () => {
    const res = await ada(`/api/import?importId=${randomUUID()}&mode=replace`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: await exportText(board()),
    });
    assert.equal(res.status, 422);
  });
});
