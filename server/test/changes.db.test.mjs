import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { collapse } from '../routes/changes.mjs';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';
import { resetDb } from './helpers/pg-repo.mjs';
import { truncateAuth } from './helpers/auth.mjs';
import { apiFetch, loginAs, makeApiApp } from './helpers/api.mjs';

const INSTANCE_A = '11111111-1111-4111-8111-111111111111';
const INSTANCE_B = '22222222-2222-4222-8222-222222222222';

describe('collapse', () => {
  const T = randomUUID();
  const A = randomUUID();
  const task = (op) => ({ entity: 'tasks', id: T, op, parent: null });
  const att = (op, parent = T) => ({ entity: 'attachments', id: A, op, parent });

  test('mehrere Änderungen derselben id werden zu einem upsert', () => {
    assert.deepEqual(collapse([task('i'), task('u')]), [{ entity: 'tasks', id: T, op: 'upsert' }]);
  });

  test('i dann d ergibt delete', () => {
    assert.deepEqual(collapse([task('i'), task('d')]), [{ entity: 'tasks', id: T, op: 'delete' }]);
  });

  test('Anhang erscheint als upsert des Tasks, auch beim Löschen des Anhangs', () => {
    for (const op of ['i', 'u', 'd']) {
      assert.deepEqual(collapse([att(op)]), [{ entity: 'tasks', id: T, op: 'upsert' }]);
    }
  });

  test('ein Task-delete hat vor und nach der Anhangs-Zeile Vorrang', () => {
    const gone = [{ entity: 'tasks', id: T, op: 'delete' }];
    assert.deepEqual(collapse([att('u'), task('d')]), gone);
    assert.deepEqual(collapse([task('d'), att('d')]), gone);
  });

  test('Anhangs-Zeilen ohne parent entfallen, Reihenfolge folgt der ersten Nennung', () => {
    const L = randomUUID();
    const rows = [{ entity: 'labels', id: L, op: 'i', parent: null }, att('d', null), task('i'), { entity: 'labels', id: L, op: 'u', parent: null }];
    assert.deepEqual(collapse(rows), [{ entity: 'labels', id: L, op: 'upsert' }, { entity: 'tasks', id: T, op: 'upsert' }]);
  });
});

describe('GET /api/changes', { skip: await dbSkipReason() }, () => {
  let db;
  let app;
  let fetchApi;
  before(async () => {
    db = await createTestDb();
    app = makeApiApp({ sql: db.sql });
  });
  after(async () => {
    await db?.drop();
  });
  beforeEach(async () => {
    await resetDb(db.sql);
    await truncateAuth(db.sql);
    fetchApi = apiFetch(app, await loginAs(app));
    // Die Anmeldung legt den eigenen Kontakt an: die Fälle beginnen mit leerem Log
    await db.sql`truncate change_log restart identity`;
  });

  async function feed(since, instance = INSTANCE_A) {
    const query = since === undefined ? '' : `?since=${since}`;
    const res = await fetchApi(`/api/changes${query}`, { headers: instance ? { 'x-join-instance': instance } : {} });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('cache-control') ?? '', /no-store/);
    return res.json();
  }

  async function send(method, path, body, instance = INSTANCE_B) {
    const res = await fetchApi(path, {
      method,
      headers: { 'content-type': 'application/json', 'x-join-instance': instance },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = await res.json();
    assert.equal(res.status, 200, `${method} ${path}: ${JSON.stringify(json)}`);
    return json.data;
  }

  const label = (instance, name = 'x') => send('POST', '/api/labels', { name }, instance);
  const insertLog = (by = null) => db.sql`insert into change_log (entity, id, op, by) values ('labels', ${randomUUID()}, 'i', ${by}) returning id`;

  test('ohne since: nur Cursor, keine Änderungen', async () => {
    assert.deepEqual(await feed(), { cursor: 0, changes: [] });
    await label(INSTANCE_B);
    assert.deepEqual(await feed(), { cursor: 1, changes: [] });
  });

  test('frisches Log mit since=0: kein reset, genau ein Eintrag je id', async () => {
    const l = await label(INSTANCE_B);
    await send('PATCH', `/api/labels/${l.id}`, { name: 'y', version: 1 });
    assert.deepEqual(await feed(0), { cursor: 2, changes: [{ entity: 'labels', id: l.id, op: 'upsert' }] });
    await send('DELETE', `/api/labels/${l.id}`);
    assert.deepEqual(await feed(0), { cursor: 3, changes: [{ entity: 'labels', id: l.id, op: 'delete' }] });
    assert.deepEqual(await feed(3), { cursor: 3, changes: [] });
  });

  test('eigene Zeilen fehlen, fremde und solche ohne Urheber erscheinen', async () => {
    const own = await label(INSTANCE_A);
    const other = await label(INSTANCE_B);
    const [anonymous] = await insertLog();
    const ids = async (instance) => (await feed(0, instance)).changes.map((c) => c.id);
    assert.deepEqual(await ids(INSTANCE_A), [other.id, anonymous.id]);
    // Ungültiger oder fehlender Header filtert nichts
    assert.deepEqual(await ids('kein-uuid'), [own.id, other.id, anonymous.id]);
    assert.deepEqual(await ids(null), [own.id, other.id, anonymous.id]);
  });

  test('since größer als cursor: reset', async () => {
    assert.deepEqual(await feed(1), { cursor: 0, changes: [], reset: true });
    await label(INSTANCE_B);
    assert.deepEqual(await feed(2), { cursor: 1, changes: [], reset: true });
  });

  test('since vor dem Boden: reset erst unterhalb von floor', async () => {
    for (let i = 0; i < 4; i++) await insertLog();
    // Stand nach dem Aufräumlauf: seq <= 2 gelöscht, Boden 2
    await db.sql`delete from change_log where seq <= 2`;
    await db.sql`update change_log_floor set seq = 2`;
    assert.deepEqual(await feed(1), { cursor: 4, changes: [], reset: true });
    const res = await feed(2);
    assert.equal(res.reset, undefined);
    assert.equal(res.changes.length, 2);
  });

  test('Lücke oberhalb des Bodens (zurückgerollte Tx) ergibt keinen Reset (14-WR-01)', async () => {
    // Eine zurückgerollte Schreib-Tx verbraucht seq-Werte: frische DB, erste Tx scheitert
    await db.sql.begin(async (tx) => {
      await tx`insert into change_log (entity, id, op) values ('labels', ${randomUUID()}, 'i')`;
      throw new Error('rollback');
    }).catch(() => {});
    const [{ id }] = await insertLog();
    assert.deepEqual(await feed(0), { cursor: 2, changes: [{ entity: 'labels', id, op: 'upsert' }] });
    // Nach einem Aufräumlauf: Lücke direkt über dem Boden
    await db.sql`delete from change_log`;
    await db.sql`update change_log_floor set seq = 2`;
    await db.sql.begin(async (tx) => {
      await tx`insert into change_log (entity, id, op) values ('labels', ${randomUUID()}, 'i')`;
      throw new Error('rollback');
    }).catch(() => {});
    const [next] = await insertLog();
    assert.deepEqual(await feed(2), { cursor: 4, changes: [{ entity: 'labels', id: next.id, op: 'upsert' }] });
    assert.deepEqual(await feed(1), { cursor: 4, changes: [], reset: true });
  });

  test('geleertes Protokoll: Cursor vor der Grenze bekommt Reset, Cursor = Boden nicht', async () => {
    for (let i = 0; i < 4; i++) await insertLog();
    // Stand nach dem Aufräumlauf: alles gelöscht, höchstes gelöschtes seq als Boden
    await db.sql`delete from change_log`;
    await db.sql`update change_log_floor set seq = 4`;
    assert.deepEqual(await feed(), { cursor: 4, changes: [] });
    assert.deepEqual(await feed(3), { cursor: 4, changes: [], reset: true });
    assert.deepEqual(await feed(4), { cursor: 4, changes: [] });
    const [{ id }] = await db.sql`insert into change_log (entity, id, op) values ('labels', ${randomUUID()}, 'i') returning id`;
    assert.deepEqual(await feed(4), { cursor: 5, changes: [{ entity: 'labels', id, op: 'upsert' }] });
    assert.deepEqual(await feed(3), { cursor: 5, changes: [], reset: true });
  });

  test('500 anstehende Zeilen werden geliefert, 501 ergeben reset', async () => {
    await db.sql`insert into change_log (entity, id, op) select 'labels', gen_random_uuid(), 'i' from generate_series(1, 500)`;
    const full = await feed(0);
    assert.equal(full.reset, undefined);
    assert.equal(full.changes.length, 500);
    await insertLog();
    assert.deepEqual(await feed(0), { cursor: 501, changes: [], reset: true });
  });

  test('Anhang anlegen und löschen erscheint als Task-Änderung, Task-Löschen hat Vorrang', async () => {
    const column = await send('POST', '/api/columns', { title: 'C' });
    const task = await send('POST', '/api/tasks', { title: 'T', columnId: column.id });
    const attachmentId = randomUUID();
    const asB = (fn) => db.sql.begin(async (tx) => {
      await tx`select set_config('join.by', ${INSTANCE_B}, true)`;
      await fn(tx);
    });
    const upsert = [{ entity: 'tasks', id: task.id, op: 'upsert' }];

    let { cursor } = await feed();
    await asB((tx) => tx`insert into attachments (id, task_id, name, type, size, version, created_at, updated_at)
      values (${attachmentId}, ${task.id}, 'a.png', 'image/png', 3, 1, now(), now())`);
    assert.deepEqual((await feed(cursor)).changes, upsert);
    // Der Urheber selbst sieht seine Anhangs-Zeile nicht
    assert.deepEqual((await feed(cursor, INSTANCE_B)).changes, []);

    ({ cursor } = await feed());
    await asB((tx) => tx`delete from attachments where id = ${attachmentId}`);
    assert.deepEqual((await feed(cursor)).changes, upsert);

    await asB((tx) => tx`insert into attachments (id, task_id, name, type, size, version, created_at, updated_at)
      values (${attachmentId}, ${task.id}, 'a.png', 'image/png', 3, 1, now(), now())`);
    await send('DELETE', `/api/tasks/${task.id}`);
    assert.deepEqual((await feed(cursor)).changes, [{ entity: 'tasks', id: task.id, op: 'delete' }]);
  });

  test('ungültiges since: 422', async () => {
    for (const since of ['abc', '-1', '1234567890', '', '1.5']) {
      const res = await fetchApi(`/api/changes?since=${since}`);
      assert.equal(res.status, 422, `since=${since}`);
      assert.deepEqual((await res.json()).error.fields, [{ field: 'since', code: 'invalid' }]);
    }
  });

  test('Poll verlängert die Sitzung nicht, andere Anfragen schon', async () => {
    const session = async () => (await db.sql`select last_seen, expires_at from sessions`)[0];
    // touch greift erst, wenn last_seen älter als 5 Minuten ist
    await db.sql`update sessions set last_seen = now() - interval '1 hour', expires_at = now() + interval '1 hour'`;
    const before = await session();
    await feed();
    await feed(0);
    assert.deepEqual(await session(), before);
    assert.equal((await fetchApi('/api/tasks')).status, 200);
    const afterwards = await session();
    assert.ok(afterwards.expires_at > before.expires_at);
    assert.ok(afterwards.last_seen > before.last_seen);
  });

  test('ohne Sitzung: 401', async () => {
    const res = await app.request('/api/changes?since=0', { headers: { 'sec-fetch-site': 'same-origin' } });
    assert.equal(res.status, 401);
  });
});
