import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHttpClient } from '../../src/data/http-client.js';
import { createHttpRepository } from '../../src/data/http-repository.js';
import { remoteMessageKey } from '../../src/app/storage-notice.js';

const INSTANCE = '123e4567-e89b-42d3-a456-426614174000';

const reply = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: () => null },
  json: async () => body,
  blob: async () => body,
});

/** Fake-fetch: Antworten der Reihe nach; Error wird geworfen, Funktion bekommt (url, init). */
function fake(...responses) {
  const calls = [];
  const fetchImpl = (url, init) => {
    calls.push({ url, init });
    const r = responses.length > 1 ? responses.shift() : responses[0];
    if (typeof r === 'function') return r(url, init);
    return r instanceof Error ? Promise.reject(r) : Promise.resolve(r);
  };
  return { calls, fetchImpl };
}

/** Hängt, bis der AbortController auslöst (Verhalten von fetch). */
const hang = (url, init) => new Promise((_, reject) => {
  init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
});

const open = Symbol('offen');
const settled = (promise, ms = 30) => Promise.race([promise, new Promise((r) => setTimeout(() => r(open), ms))]);

describe('http-client', () => {
  const client = (f, extra = {}) => createHttpClient({ fetchImpl: f.fetchImpl, instanceId: INSTANCE, ...extra });

  test('GET startet fetch synchron mit Cookie-, Accept- und Instanz-Header', async () => {
    const f = fake(reply(200, [1]));
    const p = client(f).request('GET', '/api/tasks', { query: { columnId: undefined } });
    assert.equal(f.calls.length, 1);
    const { url, init } = f.calls[0];
    assert.equal(url, '/api/tasks');
    assert.equal(init.method, 'GET');
    assert.equal(init.credentials, 'same-origin');
    assert.equal(init.headers.accept, 'application/json');
    assert.equal(init.headers['x-join-instance'], INSTANCE);
    assert.equal(init.body, undefined);
    assert.equal(init.keepalive, undefined);
    assert.deepEqual(await p, [1]);
  });

  test('query enthält nur definierte Werte', async () => {
    const f = fake(reply(200, []));
    await client(f).request('GET', '/api/tasks', { query: { columnId: 'a b', x: undefined } });
    assert.equal(f.calls[0].url, '/api/tasks?columnId=a+b');
  });

  test('DELETE: keepalive und content-type application/json mit leerem Objekt', async () => {
    const f = fake(reply(200, {}));
    await client(f).request('DELETE', '/api/tasks/1');
    const { init } = f.calls[0];
    assert.equal(init.keepalive, true);
    assert.equal(init.headers['content-type'], 'application/json');
    assert.equal(init.body, '{}');
  });

  test('raw: Blob als Body mit eigenem content-type', async () => {
    const f = fake(reply(200, {}));
    const blob = new Blob([new Uint8Array([1])], { type: 'image/png' });
    await client(f).request('POST', '/api/attachments', { raw: blob, contentType: blob.type });
    assert.equal(f.calls[0].init.body, blob);
    assert.equal(f.calls[0].init.headers['content-type'], 'image/png');
  });

  test('2xx liefert den Body, 204 null, blob: true den Blob', async () => {
    const blob = new Blob(['x']);
    assert.deepEqual(await client(fake(reply(200, { a: 1 }))).request('GET', '/x'), { a: 1 });
    assert.equal(await client(fake(reply(204))).request('GET', '/x'), null);
    assert.equal(await client(fake(reply(200, blob))).request('GET', '/x', { blob: true }), blob);
  });

  test('2xx ohne JSON wird STORAGE_UNAVAILABLE internal', async () => {
    const res = { ...reply(200), json: async () => { throw new SyntaxError('kein JSON'); } };
    await assert.rejects(client(fake(res)).request('GET', '/x'), { code: 'STORAGE_UNAVAILABLE', reason: 'internal', remote: true });
  });

  test('Netzfehler: STORAGE_UNAVAILABLE unavailable, remote', async () => {
    const f = fake(new TypeError('offline'));
    await assert.rejects(client(f).request('GET', '/x'), { code: 'STORAGE_UNAVAILABLE', reason: 'unavailable', remote: true });
    assert.equal(f.calls.length, 1);
  });

  test('Timeout bricht per AbortController ab', async () => {
    const f = fake(hang);
    await assert.rejects(client(f, { timeoutMs: 20 }).request('GET', '/x'), { code: 'STORAGE_UNAVAILABLE', reason: 'unavailable', remote: true });
    assert.equal(f.calls[0].init.signal.aborted, true);
  });

  test('409, 503 und 500 werden abgebildet', async () => {
    const at = (status, body) => client(fake(reply(status, body))).request('GET', '/x');
    await assert.rejects(at(409, { error: { code: 'CONFLICT', currentVersion: 4 } }), { code: 'CONFLICT', currentVersion: 4, remote: true });
    await assert.rejects(at(503, null), { code: 'STORAGE_UNAVAILABLE', reason: 'unavailable' });
    await assert.rejects(at(500, { error: { code: 'INTERNAL' } }), { code: 'STORAGE_UNAVAILABLE', reason: 'internal' });
  });

  test('timeoutMs je Request hat Vorrang vor dem Upload-Timeout', async () => {
    const f = fake(hang);
    const c = client(f, { timeoutMs: 60000, uploadTimeoutMs: 60000 });
    const p = c.request('POST', '/x', { raw: '{}', contentType: 'application/json', timeoutMs: 20 });
    assert.equal(await settled(p.catch((e) => e.reason), 500), 'unavailable');
    assert.equal(f.calls[0].init.signal.aborted, true);
  });

  test('401 mit Handler: genau ein Aufruf, Promises bleiben offen', async () => {
    let handled = 0;
    const closed = [];
    const c = client(fake(reply(401, {})), { onUnauthenticated: () => { handled++; }, onClosed: (r) => closed.push(r) });
    const results = await Promise.all([settled(c.request('GET', '/a')), settled(c.request('GET', '/b'))]);
    assert.deepEqual(results, [open, open]);
    assert.equal(handled, 1);
    assert.equal(closed[0], 'unauthenticated');
  });

  test('401 ohne Handler: UnauthenticatedError mit remote', async () => {
    await assert.rejects(client(fake(reply(401, {}))).request('GET', '/x'), { code: 'UNAUTHENTICATED', remote: true });
  });
});

describe('HttpRepository', () => {
  const ID = '11111111-1111-4111-8111-111111111111';
  const OTHER = '22222222-2222-4222-8222-222222222222';
  const png = () => new Blob([new Uint8Array([1, 2])], { type: 'image/png' });
  const setup = (responses, options = {}) => {
    const f = fake(...responses);
    return { f, repo: createHttpRepository({ fetchImpl: f.fetchImpl, ...options }) };
  };
  const body = (call) => JSON.parse(call.init.body);
  const envelope = (data, events = []) => reply(200, { data, events });

  test('remote, instanceId als UUID und als Header', async () => {
    const { f, repo } = setup([reply(200, [])]);
    assert.equal(repo.remote, true);
    assert.equal(repo.closed, false);
    assert.match(repo.instanceId, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    const p = repo.tasks.list();
    assert.equal(f.calls.length, 1);
    assert.equal(f.calls[0].init.headers['x-join-instance'], repo.instanceId);
    assert.deepEqual(await p, []);
  });

  test('ungültige ID und ungültiger Filter ohne fetch', async () => {
    const { f, repo } = setup([reply(200, [])]);
    await assert.rejects(repo.tasks.get('kein-uuid'), { code: 'NOT_FOUND' });
    await assert.rejects(repo.tasks.delete(undefined), { code: 'NOT_FOUND' });
    await assert.rejects(repo.moveTask('x', { columnId: ID }), { code: 'NOT_FOUND' });
    await assert.rejects(repo.moveColumn('x'), { code: 'NOT_FOUND' });
    await assert.rejects(repo.setDoneColumn('x'), { code: 'NOT_FOUND' });
    await assert.rejects(repo.tasks.list({ columnId: 'x' }), { code: 'VALIDATION' });
    await assert.rejects(repo.attachments.list({ taskId: 'x' }), { code: 'VALIDATION' });
    assert.equal(f.calls.length, 0);
  });

  test('create: POST, data zurück, change-Ereignisse mit remote false', async () => {
    const events = [{ entity: 'columns', op: 'create', id: ID }, { entity: 'columns', op: 'update', id: OTHER }];
    const { f, repo } = setup([envelope({ id: ID }, events)]);
    const seen = [];
    repo.addEventListener('change', (e) => seen.push(e.detail));
    assert.deepEqual(await repo.columns.create({ title: 'A' }), { id: ID });
    assert.equal(f.calls[0].url, '/api/columns');
    assert.equal(f.calls[0].init.method, 'POST');
    assert.deepEqual(body(f.calls[0]), { title: 'A' });
    assert.deepEqual(seen, events.map((e) => ({ ...e, remote: false })));
  });

  test('delete liefert den Snapshot, restoreDeleted schickt nur die undoId', async () => {
    const snap = { entity: 'tasks', record: { id: ID, title: 'T' }, attachments: [], tasks: [], moveTasksTo: null, undoId: OTHER };
    const { f, repo } = setup([envelope(snap), envelope(snap.record)]);
    assert.deepEqual(await repo.tasks.delete(ID, { version: 2 }), snap);
    assert.equal(f.calls[0].url, `/api/tasks/${ID}?version=2`);
    assert.equal(f.calls[0].init.keepalive, true);
    assert.deepEqual(await repo.tasks.restoreDeleted(snap), snap.record);
    assert.equal(f.calls[1].url, `/api/tasks/${ID}/restore`);
    assert.deepEqual(body(f.calls[1]), { undoId: OTHER });
  });

  test('delete column mit moveTasksTo, restoreDeleted mit fremder entity VALIDATION', async () => {
    const { f, repo } = setup([envelope({})]);
    await repo.columns.delete(ID, { moveTasksTo: OTHER });
    assert.equal(f.calls[0].url, `/api/columns/${ID}?moveTasksTo=${OTHER}`);
    await assert.rejects(repo.tasks.restoreDeleted({ entity: 'contacts', record: { id: ID } }), { code: 'VALIDATION' });
    await assert.rejects(repo.tasks.restoreDeleted(null), { code: 'VALIDATION' });
    assert.equal(f.calls.length, 1);
  });

  test('Sonderrouten: move, done-column, seed, restore-record, update', async () => {
    const { f, repo } = setup([envelope({})]);
    await repo.moveTask(ID, { columnId: OTHER, afterId: ID, version: 3 });
    await repo.moveColumn(ID, { beforeId: OTHER });
    await repo.setDoneColumn(null);
    await repo.seedColumns([{ title: 'A', isDone: false }]);
    await repo.labels.restore({ id: ID });
    await repo.contacts.update(ID, { name: 'x', version: 1 });
    assert.deepEqual(f.calls.map((c) => `${c.init.method} ${c.url}`), [
      `POST /api/tasks/${ID}/move`, `POST /api/columns/${ID}/move`, 'PUT /api/columns/done-column',
      'POST /api/columns/seed', 'POST /api/labels/restore-record', `PATCH /api/contacts/${ID}`,
    ]);
    assert.deepEqual(body(f.calls[0]), { columnId: OTHER, afterId: ID, version: 3 });
    assert.deepEqual(body(f.calls[2]), { id: null });
    assert.deepEqual(body(f.calls[3]), { specs: [{ title: 'A', isDone: false }] });
  });

  test('attachments.create: SVG wird lokal abgelehnt', async () => {
    const { f, repo } = setup([envelope({})]);
    const blob = new Blob(['<svg/>'], { type: 'image/svg+xml' });
    await assert.rejects(repo.attachments.create({ taskId: ID, name: 'x.svg', blob }), { code: 'VALIDATION' });
    assert.equal(f.calls.length, 0);
  });

  test('attachments.create: roher Upload mit query, Ergebnis mit blob', async () => {
    const { f, repo } = setup([envelope({ id: OTHER, size: 2 })]);
    const blob = png();
    const p = repo.attachments.create({ id: OTHER, taskId: ID, name: 'a b.png', blob });
    assert.equal(f.calls.length, 1);
    assert.equal(f.calls[0].url, `/api/attachments?taskId=${ID}&name=a+b.png&id=${OTHER}`);
    assert.equal(f.calls[0].init.body, blob);
    assert.equal(f.calls[0].init.headers['content-type'], 'image/png');
    assert.deepEqual(await p, { id: OTHER, size: 2, blob });
  });

  test('attachments.list: Inhalte je Eintrag, 404 wird ausgelassen', async () => {
    const blob = png();
    const route = (url) => {
      if (url.startsWith('/api/attachments?')) return Promise.resolve(reply(200, [{ id: ID }, { id: OTHER }]));
      return Promise.resolve(url.includes(ID) ? reply(200, blob) : reply(404, { error: { code: 'NOT_FOUND' } }));
    };
    const { f, repo } = setup([route]);
    const list = await repo.attachments.list({ taskId: ID });
    assert.deepEqual(list.map((a) => a.id), [ID]);
    assert.equal(list[0].blob, blob);
    assert.equal(f.calls[1].url, `/api/attachments/${ID}/content`);
    assert.equal(f.calls.length, 3);
  });

  test('attachments.get: Metadaten plus Inhalt', async () => {
    const blob = png();
    const { repo } = setup([(url) => Promise.resolve(reply(200, url.endsWith('/content') ? blob : { id: ID, size: 2 }))]);
    assert.deepEqual(await repo.attachments.get(ID), { id: ID, size: 2, blob });
  });

  test('meta: unbekannter Schlüssel undefined, set nutzt PUT', async () => {
    const { f, repo } = setup([reply(200, {}), envelope({ value: 1 })]);
    assert.equal(await repo.meta.get('unknown'), undefined);
    assert.equal(await repo.meta.set('labelsSeeded', 1), undefined);
    assert.equal(f.calls[1].init.method, 'PUT');
    assert.equal(f.calls[1].url, '/api/meta/labelsSeeded');
    assert.deepEqual(body(f.calls[1]), { value: 1 });
  });

  const snapshotOf = (count) => ({
    tasks: [{ id: ID }], columns: [], labels: [], contacts: [], meta: { seeded: 1 }, cursor: 7,
    attachments: Array.from({ length: count }, (_, i) => ({ id: `aaaaaaaa-aaaa-4aaa-8aaa-${String(i).padStart(12, '0')}`, type: 'image/png', size: 2 })),
  });

  test('snapshot: genau ein GET /api/snapshot ohne Anhangs-Bytes', async () => {
    const snap = snapshotOf(2);
    const { f, repo } = setup([reply(200, snap)]);
    assert.deepEqual(await repo.snapshot(), snap);
    assert.deepEqual(f.calls.map((c) => c.url), ['/api/snapshot']);
  });

  test('exportSnapshot: alle Bytes, höchstens 4 parallel, Typ aus dem Datensatz', async () => {
    const snap = snapshotOf(6);
    let running = 0;
    let peak = 0;
    const route = async (url) => {
      if (url === '/api/snapshot') return reply(200, snap);
      peak = Math.max(peak, ++running);
      await new Promise((r) => setTimeout(r, 5));
      running--;
      return reply(200, new Blob([new Uint8Array([1, 2])]));
    };
    const { f, repo } = setup([route]);
    const result = await repo.exportSnapshot();
    assert.equal(f.calls.filter((c) => c.url.endsWith('/content')).length, 6);
    assert.equal(peak, 4);
    assert.deepEqual(result.attachments.map((a) => a.id), snap.attachments.map((a) => a.id));
    assert.ok(result.attachments.every((a) => a.blob.type === 'image/png' && a.blob.size === 2));
    assert.deepEqual(result.meta, { seeded: 1 });
    assert.deepEqual(result.tasks, snap.tasks);
  });

  test('exportSnapshot: 404 eines Anhangs bricht ab, kein Teil-Export', async () => {
    const snap = snapshotOf(12);
    const missing = snap.attachments[1].id;
    const route = async (url) => {
      if (url === '/api/snapshot') return reply(200, snap);
      if (url.includes(missing)) return reply(404, { error: { code: 'NOT_FOUND' } });
      await new Promise((r) => setTimeout(r, 5));
      return reply(200, png());
    };
    const { f, repo } = setup([route]);
    await assert.rejects(repo.exportSnapshot(), { code: 'NOT_FOUND' });
    await new Promise((r) => setTimeout(r, 40));
    // Nach dem Fehler wird nichts Neues mehr angefragt.
    assert.ok(f.calls.length < 1 + snap.attachments.length);
  });

  test('importMerge: Rohtext an POST /api/import, langes Limit, Zahlen aus data', async (t) => {
    const counts = { tasks: 12, contacts: 3, columns: 2, labels: 1, attachments: 4 };
    const { f, repo } = setup([envelope(counts)]);
    const timer = t.mock.method(globalThis, 'setTimeout');
    const text = '{"format":"join-export"}';
    const pending = repo.importMerge(text, 'u-1');
    assert.equal(timer.mock.calls[0].arguments[1], 300000);
    assert.deepEqual(await pending, counts);
    const { url, init } = f.calls[0];
    assert.equal(url, '/api/import?importId=u-1');
    assert.equal(init.method, 'POST');
    assert.equal(init.body, text);
    assert.equal(init.headers['content-type'], 'application/json');
  });

  test('importMerge: 413 QUOTA, 422 VALIDATION, 409 CONFLICT, 429 mit status', async () => {
    const cases = [[413, 'QUOTA'], [422, 'VALIDATION'], [409, 'CONFLICT'], [429, 'STORAGE_UNAVAILABLE']];
    for (const [status, code] of cases) {
      const { repo } = setup([reply(status, null)]);
      await assert.rejects(repo.importMerge('{}', 'u-1'), { code, status, remote: true });
    }
  });

  test('importMerge: 409 IMPORT_DUPLICATE hat den Grund duplicate', async () => {
    const { repo } = setup([reply(409, { error: { code: 'IMPORT_DUPLICATE' } })]);
    await assert.rejects(repo.importMerge('{}', 'u-1'), { code: 'CONFLICT', reason: 'duplicate', status: 409 });
  });

  test('linkedContactIds: GET /api/contacts/linked liefert ids, Fehler werden weitergereicht', async () => {
    const { f, repo } = setup([reply(200, { ids: [ID, OTHER] }), reply(503, null)]);
    assert.deepEqual(await repo.linkedContactIds(), [ID, OTHER]);
    assert.equal(f.calls[0].url, '/api/contacts/linked');
    assert.equal(f.calls[0].init.method, 'GET');
    await assert.rejects(repo.linkedContactIds(), { code: 'STORAGE_UNAVAILABLE', remote: true });
  });

  test('replaceAll, clearAll, attachments.restore: unsupported', async () => {
    const { f, repo } = setup([reply(200, {})]);
    for (const fn of [() => repo.replaceAll({}), () => repo.clearAll(), () => repo.attachments.restore({})]) {
      await assert.rejects(fn(), { code: 'VALIDATION', reason: 'unsupported' });
    }
    assert.equal(f.calls.length, 0);
  });

  test('close: danach STORAGE_UNAVAILABLE closed', async () => {
    const { f, repo } = setup([reply(200, [])], { onUnauthenticated: () => {} });
    repo.close();
    assert.equal(repo.closed, true);
    await assert.rejects(repo.tasks.list(), { code: 'STORAGE_UNAVAILABLE', reason: 'closed' });
    await assert.rejects(repo.meta.get('seeded'), { reason: 'closed' });
    assert.equal(f.calls.length, 0);
  });

  test('markClosed feuert closed genau einmal', () => {
    const { repo } = setup([reply(200, [])]);
    const reasons = [];
    repo.addEventListener('closed', (e) => reasons.push(e.detail.reason));
    repo.markClosed('x');
    repo.markClosed('y');
    repo.close();
    assert.deepEqual(reasons, ['x']);
  });

  test('401 mit Handler: closed-Ereignis, weitere Aufrufe bleiben ohne Request offen', async () => {
    let handled = 0;
    const { f, repo } = setup([reply(401, {})], { onUnauthenticated: () => { handled++; } });
    const reasons = [];
    repo.addEventListener('closed', (e) => reasons.push(e.detail.reason));
    assert.equal(await settled(repo.tasks.list()), open);
    assert.equal(await settled(repo.tasks.list()), open);
    assert.equal(await settled(repo.tasks.create({ title: 'x' })), open);
    assert.equal(f.calls.length, 1);
    assert.equal(handled, 1);
    assert.deepEqual(reasons, ['unauthenticated']);
  });

  test('401 ohne Handler: weiterer Aufruf UNAUTHENTICATED ohne Meldung', async () => {
    const { f, repo } = setup([reply(401, {})]);
    await assert.rejects(repo.tasks.list(), { code: 'UNAUTHENTICATED', remote: true });
    const err = await repo.tasks.list().catch((e) => e);
    assert.equal(err.code, 'UNAUTHENTICATED');
    assert.equal(err.remote, true);
    assert.equal(remoteMessageKey(err), null);
    assert.equal(f.calls.length, 1);
  });
});

describe('Feed: Abbruch-Signal, Fehlermerkmale und changes()', () => {
  const client = (f, extra = {}) => createHttpClient({ fetchImpl: f.fetchImpl, instanceId: INSTANCE, ...extra });
  const replyWith = (status, body, headers) => ({ ...reply(status, body), headers: { get: (name) => headers[name] ?? null } });
  /** Wie hang, achtet aber auch auf ein schon abgebrochenes Signal. */
  const hangAbortable = (url, init) => (init.signal.aborted
    ? Promise.reject(new DOMException('aborted', 'AbortError'))
    : hang(url, init));

  test('das äußere Signal bricht den fetch ab', async () => {
    const f = fake(hang);
    const outer = new AbortController();
    const p = client(f).request('GET', '/api/changes', { query: { since: 3 }, signal: outer.signal });
    assert.equal(f.calls[0].url, '/api/changes?since=3');
    assert.equal(f.calls[0].init.signal.aborted, false);
    outer.abort();
    await assert.rejects(p, { code: 'STORAGE_UNAVAILABLE' });
    assert.equal(f.calls[0].init.signal.aborted, true);
  });

  test('bereits abgebrochenes Signal: fetch startet abgebrochen, der Fehler kommt an', async () => {
    const f = fake(hangAbortable);
    const outer = new AbortController();
    outer.abort();
    await assert.rejects(client(f).request('GET', '/api/changes', { signal: outer.signal }), { code: 'STORAGE_UNAVAILABLE' });
    assert.equal(f.calls[0].init.signal.aborted, true);
  });

  test('429 trägt status, retryAfter und read', async () => {
    const f = fake(replyWith(429, null, { 'retry-after': '30' }));
    await assert.rejects(client(f).request('GET', '/api/changes'), { status: 429, retryAfter: '30', read: true, remote: true });
  });

  test('503 trägt den Server-Code als wire, ohne Body bleibt wire leer (Review WR-01)', async () => {
    const timeout = fake(replyWith(503, { error: { code: 'READ_TIMEOUT' } }, {}));
    await assert.rejects(client(timeout).request('POST', '/api/import'), { status: 503, wire: 'READ_TIMEOUT', code: 'STORAGE_UNAVAILABLE' });
    const proxy = fake(replyWith(503, null, {}));
    const err = await client(proxy).request('POST', '/api/import').catch((e) => e);
    assert.equal(err.wire, undefined);
  });

  test('Netzfehler: ohne status, read nur bei GET', async () => {
    const f = fake(new TypeError('fetch failed'));
    const get = await client(f).request('GET', '/api/tasks').catch((e) => e);
    assert.equal(get.status, undefined);
    assert.equal(get.read, true);
    const put = await client(f).request('PUT', '/api/meta/x', { body: {} }).catch((e) => e);
    assert.equal(put.read, false);
  });

  test('2xx ohne JSON und 401 ohne Handler tragen den status', async () => {
    const portal = { ...reply(200, null), json: async () => { throw new SyntaxError('kein JSON'); } };
    await assert.rejects(client(fake(portal)).request('GET', '/api/changes'), { status: 200, read: true });
    await assert.rejects(client(fake(reply(401, null))).request('GET', '/api/changes'), { status: 401, read: true });
  });

  test('changes() ohne since sendet keinen Parameter, changes(5) sendet since=5', async () => {
    const f = fake(reply(200, { cursor: 7, changes: [] }));
    const repo = createHttpRepository({ fetchImpl: f.fetchImpl });
    assert.deepEqual(await repo.changes(), { cursor: 7, changes: [] });
    await repo.changes(5);
    assert.equal(f.calls[0].url, '/api/changes');
    assert.equal(f.calls[1].url, '/api/changes?since=5');
    assert.equal(f.calls[1].init.headers['x-join-instance'], repo.instanceId);
  });

  test('changes() reicht das Signal durch', async () => {
    const f = fake(hang);
    const outer = new AbortController();
    const p = createHttpRepository({ fetchImpl: f.fetchImpl }).changes(1, { signal: outer.signal });
    outer.abort();
    await assert.rejects(p, { code: 'STORAGE_UNAVAILABLE', read: true });
  });
});
