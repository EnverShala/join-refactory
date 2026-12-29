import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';
import { resetDb } from './helpers/pg-repo.mjs';
import { truncateAuth } from './helpers/auth.mjs';
import { apiFetch, loginAs, makeApiApp } from './helpers/api.mjs';

const ENTITY_NAMES = ['tasks', 'columns', 'labels', 'contacts'];
const SPECS = [{ title: 'A' }, { title: 'B' }, { title: 'C' }, { title: 'D', isDone: true }];

describe('REST: Entitäten und Sonderrouten', { skip: await dbSkipReason() }, () => {
  let db;
  let app;
  let fetchApi;
  before(async () => {
    db = await createTestDb();
    // restore-record nur hier eingeschaltet; die Produktionsinstanz kennt die Route nicht (eigener Test)
    app = makeApiApp({ sql: db.sql, contractRoutes: true });
  });
  after(async () => {
    await db?.drop();
  });
  beforeEach(async () => {
    await resetDb(db.sql);
    await truncateAuth(db.sql);
    fetchApi = apiFetch(app, await loginAs(app));
  });

  /** @returns {Promise<{ status: number, body: any, headers: Headers }>} */
  async function call(method, path, body, headers = {}) {
    const res = await fetchApi(path, {
      method,
      headers: method === 'GET' ? headers : { 'content-type': 'application/json', ...headers },
      body: method === 'GET' ? undefined : typeof body === 'string' ? body : JSON.stringify(body ?? {}),
    });
    assert.equal(res.headers.get('cache-control'), 'no-store', `${method} ${path}`);
    return { status: res.status, body: await res.json(), headers: res.headers };
  }

  async function ok(method, path, body) {
    const res = await call(method, path, body);
    assert.equal(res.status, 200, `${method} ${path}: ${JSON.stringify(res.body)}`);
    return res.body;
  }

  const column = async (title = 'Offen') => (await ok('POST', '/api/columns', { title })).data;
  const task = async (columnId, extra = {}) => (await ok('POST', '/api/tasks', { title: 'T', columnId, ...extra })).data;
  const events = (list) => list.map((e) => `${e.entity}:${e.op}:${e.id}`);

  test('POST liefert Envelope mit Version 1 und create-Ereignis, GET liefert nackte Ressourcen', async () => {
    const c = await column();
    const res = await ok('POST', '/api/tasks', { title: 'Neu', columnId: c.id });
    assert.equal(res.data.version, 1);
    assert.deepEqual(res.events, [{ entity: 'tasks', op: 'create', id: res.data.id }]);
    assert.deepEqual(await ok('GET', `/api/tasks/${res.data.id}`), res.data);
    assert.deepEqual(await ok('GET', '/api/tasks'), [res.data]);
    assert.deepEqual(await ok('GET', `/api/tasks?columnId=${c.id}`), [res.data]);
    assert.deepEqual(await ok('GET', '/api/columns'), [c]);
  });

  test('labels und contacts: anlegen, lesen, ändern', async () => {
    for (const entity of ['labels', 'contacts']) {
      const { data } = await ok('POST', `/api/${entity}`, { name: 'Ada' });
      const res = await ok('PATCH', `/api/${entity}/${data.id}`, { name: 'Bob', version: 1 });
      assert.equal(res.data.name, 'Bob');
      assert.deepEqual(res.events, [{ entity, op: 'update', id: data.id }]);
      // Unter den Kontakten liegt zusätzlich der eigene Kontakt aus der Anmeldung ('Test')
      const list = await ok('GET', `/api/${entity}`);
      assert.equal(list.length, entity === 'contacts' ? 2 : 1);
      assert.deepEqual(list.filter((r) => r.name !== 'Test'), [res.data]);
    }
  });

  test('vorgegebene UUID zweimal: 409 exists; ungültige id: 422', async () => {
    const id = randomUUID();
    await ok('POST', '/api/labels', { id, name: 'x' });
    const again = await call('POST', '/api/labels', { id, name: 'y' });
    assert.equal(again.status, 409);
    assert.equal(again.body.error.reason, 'exists');
    assert.equal((await call('POST', '/api/labels', { id: 'kaputt', name: 'y' })).status, 422);
  });

  test('Body ohne Objektform: 422', async () => {
    for (const entity of ENTITY_NAMES) {
      for (const body of ['null', '[]', '"x"']) {
        assert.equal((await call('POST', `/api/${entity}`, body)).status, 422, `${entity} ${body}`);
      }
    }
  });

  test('PATCH: veraltete version 409 mit currentVersion, ohne version 422', async () => {
    const t = await task((await column()).id);
    await ok('PATCH', `/api/tasks/${t.id}`, { title: 'eins', version: 1 });
    const stale = await call('PATCH', `/api/tasks/${t.id}`, { title: 'zwei', version: 1 });
    assert.equal(stale.status, 409);
    assert.equal(stale.body.error.currentVersion, 2);
    assert.equal((await call('PATCH', `/api/tasks/${t.id}`, { title: 'drei' })).status, 422);
  });

  test('ungültiger Filter 422, Nicht-UUID und unbekannte ID 404', async () => {
    assert.equal((await call('GET', '/api/tasks?columnId=kaputt')).status, 422);
    for (const entity of ENTITY_NAMES) {
      assert.equal((await call('GET', `/api/${entity}/kaputt`)).status, 404, entity);
      assert.equal((await call('GET', `/api/${entity}/${randomUUID()}`)).status, 404, entity);
    }
  });

  test('DELETE Kontakt: Kaskaden-Ereignisse, Snapshot mit undoId', async () => {
    const c = await column();
    const k = (await ok('POST', '/api/contacts', { name: 'Ada' })).data;
    const a = await task(c.id, { assigneeIds: [k.id] });
    const b = await task(c.id, { assigneeIds: [k.id] });
    const res = await ok('DELETE', `/api/contacts/${k.id}?version=1`);
    assert.equal(res.data.entity, 'contacts');
    assert.equal(res.data.record.id, k.id);
    assert.match(res.data.undoId, /^[0-9a-f-]{36}$/);
    assert.deepEqual(events(res.events).sort(), [`contacts:delete:${k.id}`, `tasks:update:${a.id}`, `tasks:update:${b.id}`].sort());
    assert.equal((await call('GET', `/api/contacts/${k.id}`)).status, 404);
  });

  test('DELETE mit veralteter version: 409, nichts gelöscht, kein Undo-Eintrag', async () => {
    const k = (await ok('POST', '/api/contacts', { name: 'Ada' })).data;
    const res = await call('DELETE', `/api/contacts/${k.id}?version=7`);
    assert.equal(res.status, 409);
    assert.equal(res.body.error.currentVersion, 1);
    await ok('GET', `/api/contacts/${k.id}`);
    assert.equal((await db.sql`select count(*)::int as n from undo_log`)[0].n, 0);
  });

  test('nur Löschungen erzeugen einen Undo-Eintrag', async () => {
    const c = await column();
    const t = await task(c.id);
    await ok('PATCH', `/api/tasks/${t.id}`, { title: 'x', version: 1 });
    await ok('GET', '/api/snapshot');
    const count = async () => (await db.sql`select count(*)::int as n from undo_log`)[0].n;
    assert.equal(await count(), 0);
    await ok('DELETE', `/api/tasks/${t.id}`);
    assert.equal(await count(), 1);
  });

  test('DELETE Spalte: ohne moveTasksTo 409 not_empty, mit moveTasksTo wandern die Tasks', async () => {
    const src = await column('Quelle');
    const dst = await column('Ziel');
    const t = await task(src.id);
    const full = await call('DELETE', `/api/columns/${src.id}?version=1`);
    assert.equal(full.status, 409);
    assert.equal(full.body.error.reason, 'not_empty');
    const res = await ok('DELETE', `/api/columns/${src.id}?version=1&moveTasksTo=${dst.id}`);
    assert.equal(res.data.moveTasksTo, dst.id);
    assert.deepEqual(events(res.events), [`columns:delete:${src.id}`, `tasks:move:${t.id}`]);
    assert.equal((await ok('GET', `/api/tasks/${t.id}`)).columnId, dst.id);
  });

  test('restore-record legt den Datensatz wieder an', async () => {
    const { data } = await ok('POST', '/api/labels', { name: 'x' });
    await ok('DELETE', `/api/labels/${data.id}`);
    const res = await ok('POST', '/api/labels/restore-record', data);
    assert.deepEqual(res.data, data);
    assert.deepEqual(res.events, [{ entity: 'labels', op: 'restore', id: data.id }]);
    assert.equal((await call('POST', '/api/labels/restore-record', '[]')).status, 422);
  });

  test('restore-record: version über der Obergrenze 422', async () => {
    const { data } = await ok('POST', '/api/labels', { name: 'x' });
    await ok('DELETE', `/api/labels/${data.id}`);
    const res = await call('POST', '/api/labels/restore-record', { ...data, version: 2147483647 });
    assert.equal(res.status, 422);
    assert.deepEqual(res.body.error.fields, [{ field: 'version', code: 'invalid' }]);
  });

  test('restore-record gibt es ohne contractRoutes nicht', async () => {
    const strict = makeApiApp({ sql: db.sql });
    const fetchStrict = apiFetch(strict, await loginAs(strict, { email: 'strict@example.org' }));
    const { data } = await ok('POST', '/api/labels', { name: 'x' });
    await ok('DELETE', `/api/labels/${data.id}`);
    const res = await fetchStrict('/api/labels/restore-record', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data),
    });
    assert.equal(res.status, 404);
    assert.equal((await ok('GET', '/api/labels')).length, 0);
  });

  test('move: neue version und move-Ereignis; Body null oder Array 422', async () => {
    const src = await column('Quelle');
    const dst = await column('Ziel');
    const first = await task(dst.id);
    const t = await task(src.id);
    const res = await ok('POST', `/api/tasks/${t.id}/move`, { columnId: dst.id, afterId: first.id, version: 1 });
    assert.equal(res.data.version, 2);
    assert.equal(res.data.columnId, dst.id);
    assert.deepEqual(res.events, [{ entity: 'tasks', op: 'move', id: t.id }]);
    for (const body of ['null', '[]']) {
      assert.equal((await call('POST', `/api/tasks/${t.id}/move`, body)).status, 422);
      assert.equal((await call('POST', `/api/columns/${src.id}/move`, body)).status, 422);
    }
    const col = await ok('POST', `/api/columns/${dst.id}/move`, { beforeId: src.id, version: 1 });
    assert.equal(col.data.version, 2);
    assert.deepEqual((await ok('GET', '/api/columns')).map((c) => c.id), [dst.id, src.id]);
  });

  test('ohne contractRoutes: Move ohne ganzzahlige version 422, mit version 200', async () => {
    const strict = apiFetch(makeApiApp({ sql: db.sql }), await loginAs(app, { email: 'strict@example.org' }));
    const src = await column('Quelle');
    const dst = await column('Ziel');
    const t = await task(src.id);
    const post = (path, body) => strict(path, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    const cases = [
      [`/api/tasks/${t.id}/move`, { columnId: dst.id }],
      [`/api/columns/${dst.id}/move`, { beforeId: src.id }],
    ];
    for (const [path, body] of cases) {
      for (const version of [undefined, null, '1', 1.5]) {
        const res = await post(path, { ...body, version });
        assert.equal(res.status, 422, `${path} version=${version}`);
        const { error } = await res.json();
        assert.equal(error.code, 'VALIDATION');
        assert.deepEqual(error.fields, [{ field: 'version', code: 'required' }]);
      }
    }
    assert.equal((await ok('GET', `/api/tasks/${t.id}`)).version, 1);
    for (const [path, body] of cases) assert.equal((await post(path, { ...body, version: 1 })).status, 200, path);
  });

  test('zwei parallele PATCH und zwei parallele Moves mit gleicher version: genau einer gewinnt', async () => {
    const src = await column('Quelle');
    const dst = await column('Ziel');
    const t = await task(src.id);
    const patches = await Promise.all(['a', 'b'].map((title) => call('PATCH', `/api/tasks/${t.id}`, { title, version: 1 })));
    assert.deepEqual(patches.map((r) => r.status).sort(), [200, 409]);
    assert.equal(patches.find((r) => r.status === 409).body.error.currentVersion, 2);
    const moves = await Promise.all([dst.id, src.id].map((columnId) => call('POST', `/api/tasks/${t.id}/move`, { columnId, version: 2 })));
    assert.deepEqual(moves.map((r) => r.status).sort(), [200, 409]);
    assert.equal(moves.find((r) => r.status === 409).body.error.currentVersion, 3);
  });

  test('seed: zweimal ergibt genau 4 Spalten; falsche Form 422', async () => {
    const first = await ok('POST', '/api/columns/seed', { specs: SPECS });
    assert.equal(first.data.length, 4);
    assert.equal(first.events.length, 4);
    const second = await ok('POST', '/api/columns/seed', { specs: SPECS });
    assert.deepEqual(second, { data: [], events: [] });
    assert.equal((await ok('GET', '/api/columns')).length, 4);
    for (const body of [{}, { specs: 'x' }, { specs: [] }, { specs: Array(11).fill({ title: 'x' }) }, '[]']) {
      assert.equal((await call('POST', '/api/columns/seed', body)).status, 422, JSON.stringify(body));
    }
  });

  test('done-column setzt die Erledigt-Spalte', async () => {
    const a = await column('A');
    const b = await column('B');
    await ok('PUT', '/api/columns/done-column', { id: a.id });
    const res = await ok('PUT', '/api/columns/done-column', { id: b.id });
    assert.equal(res.data.length, 2);
    assert.deepEqual((await ok('GET', '/api/columns')).map((c) => c.isDone), [false, true]);
    assert.equal((await call('PUT', '/api/columns/done-column', 'null')).status, 422);
    for (const id of ['kein-uuid', '', 5, {}, undefined]) {
      const bad = await call('PUT', '/api/columns/done-column', { id });
      assert.equal(bad.status, 422, `id=${JSON.stringify(id)}`);
      assert.deepEqual(bad.body.error.fields, [{ field: 'id', code: 'invalid' }]);
    }
    await ok('PUT', '/api/columns/done-column', { id: null });
    assert.deepEqual((await ok('GET', '/api/columns')).map((c) => c.isDone), [false, false]);
  });

  test('Meta: Allowlist getrennt für Lesen und Schreiben', async () => {
    const set = await ok('PUT', '/api/meta/labelsSeeded', { value: true });
    assert.deepEqual(set, { data: { value: true }, events: [] });
    assert.deepEqual(await ok('GET', '/api/meta/labelsSeeded'), { value: true });
    for (const key of ['selfContactId', 'seeded']) {
      const res = await call('PUT', `/api/meta/${key}`, { value: 'x' });
      assert.equal(res.status, 422, key);
      assert.deepEqual(res.body.error.fields, [{ field: 'key', code: 'not_allowed' }]);
    }
    assert.equal((await call('PUT', '/api/meta/labelsSeeded', {})).status, 422);
    await db.sql`insert into meta (key, value) values ('selfContactId', '"geheim"')`;
    assert.deepEqual(await ok('GET', '/api/meta/selfContactId'), {});
    assert.deepEqual(await ok('GET', '/api/meta/seeded'), {});
    await ok('POST', '/api/columns/seed', { specs: SPECS });
    assert.equal(typeof (await ok('GET', '/api/meta/seeded')).value.at, 'string');
  });

  test('snapshot: Entitäten, Anhänge ohne Bytes, erlaubte Meta-Werte und steigender cursor', async () => {
    const empty = await ok('GET', '/api/snapshot');
    assert.equal(typeof empty.cursor, 'number');
    const c = await column();
    const t = await task(c.id);
    const attId = randomUUID();
    await db.sql`insert into attachments (id, task_id, name, type, size, version, created_at, updated_at)
      values (${attId}, ${t.id}, 'a.png', 'image/png', 1, 1, now(), now())`;
    await db.sql`insert into attachment_blobs (attachment_id, data) values (${attId}, ${Buffer.from([1])})`;
    await db.sql`insert into meta (key, value) values ('labelsSeeded', 'true'), ('selfContactId', '"geheim"')`;
    const snap = await ok('GET', '/api/snapshot');
    assert.deepEqual(Object.keys(snap).sort(), ['attachments', 'columns', 'contacts', 'cursor', 'labels', 'meta', 'tasks']);
    assert.deepEqual(snap.tasks, [t]);
    assert.deepEqual(snap.columns, [c]);
    assert.deepEqual(snap.meta, { labelsSeeded: true });
    assert.equal(snap.attachments.length, 1);
    assert.equal(snap.attachments[0].id, attId);
    assert.ok(!('blob' in snap.attachments[0]));
    assert.ok(snap.cursor > empty.cursor);
  });

  test('Body über 256 KB: 413 QUOTA; ungültiges JSON: 400 INVALID_JSON ohne Details', async () => {
    const big = await call('POST', '/api/tasks', { title: 'x'.repeat(257 * 1024) });
    assert.equal(big.status, 413);
    assert.deepEqual(big.body, { error: { code: 'QUOTA' } });
    const bad = await call('POST', '/api/tasks', '{"title":');
    assert.equal(bad.status, 400);
    assert.deepEqual(bad.body, { error: { code: 'INVALID_JSON' } });
  });

  test('X-Join-Instance: nur eine UUID wird ins change_log übernommen', async () => {
    const id = randomUUID();
    const headers = (v) => ({ 'x-join-instance': v });
    const a = await call('POST', '/api/labels', { name: 'a' }, headers('kein-uuid'));
    assert.equal(a.status, 200);
    const b = await call('POST', '/api/labels', { name: 'b' }, headers(id));
    assert.equal(b.status, 200);
    const by = async (entityId) => (await db.sql`select by from change_log where id = ${entityId}`)[0].by;
    assert.equal(await by(b.body.data.id), id);
    assert.notEqual(await by(a.body.data.id), 'kein-uuid');
  });
});
