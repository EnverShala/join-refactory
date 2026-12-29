import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Repository } from '../../src/data/repository.js';
import { PgEngine } from '../db/pg-engine.mjs';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';
import { apiFetch, loginAs, makeApiApp } from './helpers/api.mjs';
import { cookieFrom, makeAuthApp, post, truncateAuth } from './helpers/auth.mjs';
import { resetDb } from './helpers/pg-repo.mjs';

const PASSWORD = 'sehr-langes-passwort-1';
const ADA = { name: 'Ada', email: 'ada@example.org' };

describe('Konto löschen (DB)', { skip: await dbSkipReason() }, () => {
  let db;
  let sql;
  let app;
  let repo;
  let ada;
  let bob;
  before(async () => { db = await createTestDb(); sql = db.sql; });
  after(async () => { await db?.drop(); });
  beforeEach(async () => {
    await resetDb(sql);
    await truncateAuth(sql);
    app = makeApiApp({ sql });
    repo = new Repository(new PgEngine(sql));
    ada = await register(ADA);
    bob = await register({ name: 'Bob', email: 'bob@example.org' });
  });

  /** Registriert und liefert Cookie, Aufruffunktion und das Konto. */
  async function register(data) {
    const cookie = await loginAs(app, data);
    const call = apiFetch(app, cookie);
    const { user } = await (await call('/api/auth/me')).json();
    return { cookie, call, user };
  }

  async function request(who, method, path, body) {
    const res = await who.call(path, {
      method,
      // Auch DELETE ohne Body braucht den JSON-Content-Type (CSRF-Schutz)
      headers: method === 'GET' ? {} : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : null };
  }

  const remove = (who, body = { password: PASSWORD }) => request(who, 'POST', '/api/auth/delete-account', body);
  const count = async (table) => (await sql`select count(*)::int as n from ${sql(table)}`)[0].n;
  const userExists = async (who) => (await sql`select 1 from users where id = ${who.user.id}`).length === 1;
  const contactExists = async (id) => (await sql`select 1 from contacts where id = ${id}`).length === 1;

  async function assertUntouched() {
    assert.equal((await request(ada, 'GET', '/api/auth/me')).status, 200);
    assert.ok(await userExists(ada));
    assert.ok(await contactExists(ada.user.contactId));
  }

  async function makeTask(extra) {
    const column = (await repo.columns.list())[0] ?? await repo.columns.create({ title: 'Offen' });
    return repo.tasks.create({ title: 'T', columnId: column.id, ...extra });
  }

  test('falsches Passwort: 403 INVALID_PASSWORD, Sitzung und Daten bleiben', async () => {
    const res = await remove(ada, { password: 'falsch-falsch-1' });
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'INVALID_PASSWORD');
    await assertUntouched();
  });

  test('leeres, zu langes oder fehlendes Passwort: nichts gelöscht', async () => {
    for (const password of ['', 'x'.repeat(2000)]) {
      const res = await remove(ada, { password });
      assert.equal(res.status, 403);
      assert.equal(res.body.error.code, 'INVALID_PASSWORD');
    }
    for (const body of [{}, { password: 5 }, []]) {
      const res = await remove(ada, body);
      assert.equal(res.status, 400);
      assert.equal(res.body.error.code, 'INVALID_INPUT');
    }
    await assertUntouched();
  });

  test('ohne Sitzung: 401', async () => {
    const res = await post(app, '/api/auth/delete-account', { password: PASSWORD });
    assert.equal(res.status, 401);
    assert.equal(await count('users'), 2);
  });

  test('richtig: 204, Cookie gelöscht, Konto, Sitzungen und eigener Kontakt weg', async () => {
    const login = await post(app, '/api/auth/login', { email: ADA.email, password: PASSWORD });
    const second = { call: apiFetch(app, cookieFrom(login)) };
    const res = await remove(ada);
    assert.equal(res.status, 204);
    assert.ok(res.headers.getSetCookie().some((c) => c.startsWith('join_session=;')));
    assert.equal(res.headers.get('clear-site-data'), '"cache"');
    assert.equal(await userExists(ada), false);
    assert.equal(await contactExists(ada.user.contactId), false);
    assert.equal((await sql`select 1 from sessions where user_id = ${ada.user.id}`).length, 0);
    assert.equal((await request(second, 'GET', '/api/auth/me')).status, 401);
    assert.equal((await request(ada, 'GET', '/api/auth/me')).status, 401);
    assert.ok(await userExists(bob));
    assert.ok(await contactExists(bob.user.contactId));
  });

  test('Löschziel kommt nur aus der Sitzung', async () => {
    const res = await remove(ada, { password: PASSWORD, id: bob.user.id, userId: bob.user.id, contactId: bob.user.contactId });
    assert.equal(res.status, 204);
    assert.equal(await userExists(ada), false);
    assert.ok(await userExists(bob));
    assert.ok(await contactExists(bob.user.contactId));
  });

  test('Zuweisungen werden entfernt, gemeinsame Daten bleiben', async () => {
    const kim = await repo.contacts.create({ name: 'Kim' });
    const label = await repo.labels.create({ name: 'Wichtig', color: 'red' });
    const task = await makeTask({ assigneeIds: [ada.user.contactId, kim.id], labelIds: [label.id] });
    await repo.attachments.create({ taskId: task.id, name: 'a.png', blob: new Blob([Buffer.from([1, 2, 3])], { type: 'image/png' }) });
    const columns = await repo.columns.list();

    assert.equal((await remove(ada)).status, 204);

    const after_ = await repo.tasks.get(task.id);
    assert.deepEqual(after_.assigneeIds, [kim.id]);
    assert.deepEqual(after_.labelIds, [label.id]);
    assert.equal(after_.version, task.version + 1);
    const log = await sql`select op from change_log where entity = 'tasks' and id = ${task.id} order by seq`;
    assert.deepEqual(log.map((e) => e.op), ['i', 'u']);
    assert.ok(await contactExists(kim.id));
    assert.deepEqual(await repo.labels.list(), [label]);
    assert.deepEqual(await repo.columns.list(), columns);
    assert.equal(await count('attachments'), 1);
    assert.equal(await count('attachment_blobs'), 1);
  });

  test('Undo: Eintrag des Kontakts weg, ID aus fremden Task-Snapshots gestrichen, Restore klappt', async () => {
    const kim = await repo.contacts.create({ name: 'Kim' });
    // Verknüpfte Kontakte sind nicht löschbar: für den Alt-Eintrag kurz lösen, danach wieder verknüpfen
    await sql`update users set contact_id = null where id = ${ada.user.id}`;
    const gone = await request(bob, 'DELETE', `/api/contacts/${ada.user.contactId}`);
    assert.equal(gone.status, 200, JSON.stringify(gone.body));
    const back = await request(bob, 'POST', `/api/contacts/${ada.user.contactId}/restore`, { undoId: gone.body.data.undoId });
    assert.equal(back.status, 200, JSON.stringify(back.body));
    // Zweiter Eintrag, nicht eingelöst: nur die Zeile zählt
    await sql`insert into undo_log (user_id, entity, record_id, snapshot)
      values (${bob.user.id}, 'contacts', ${ada.user.contactId}, ${sql.json({ record: back.body.data })})`;
    await sql`update users set contact_id = ${ada.user.contactId} where id = ${ada.user.id}`;

    const task = await makeTask({ assigneeIds: [ada.user.contactId, kim.id] });
    const deleted = await request(bob, 'DELETE', `/api/tasks/${task.id}`);
    assert.equal(deleted.status, 200, JSON.stringify(deleted.body));
    const own = await request(ada, 'DELETE', `/api/contacts/${(await repo.contacts.create({ name: 'Weg' })).id}`);
    assert.equal(own.status, 200);

    assert.equal((await remove(ada)).status, 204);

    assert.equal((await sql`select 1 from undo_log where entity = 'contacts' and record_id = ${ada.user.contactId}`).length, 0);
    assert.equal((await sql`select 1 from undo_log where user_id = ${ada.user.id}`).length, 0);
    const [entry] = await sql`select snapshot from undo_log where id = ${deleted.body.data.undoId}`;
    assert.deepEqual(entry.snapshot.record.assigneeIds, [kim.id]);
    const restored = await request(bob, 'POST', `/api/tasks/${task.id}/restore`, { undoId: deleted.body.data.undoId });
    assert.equal(restored.status, 200, JSON.stringify(restored.body));
    assert.deepEqual(restored.body.data.assigneeIds, [kim.id]);
  });

  test('Konto ohne Kontakt lässt sich löschen', async () => {
    await sql`update users set contact_id = null where id = ${ada.user.id}`;
    assert.equal((await remove(ada)).status, 204);
    assert.equal(await userExists(ada), false);
    // Der gelöste Kontakt gehört niemandem mehr und bleibt
    assert.ok(await contactExists(ada.user.contactId));
  });

  test('nach fünf Fehlversuchen: 429, auch mit richtigem Passwort', async () => {
    const limited = makeAuthApp({ sql }).app;
    const login = await post(limited, '/api/auth/login', { email: ADA.email, password: PASSWORD });
    const cookie = cookieFrom(login);
    const attempt = (password) => post(limited, '/api/auth/delete-account', { password }, { cookie });
    for (let i = 0; i < 5; i++) assert.equal((await attempt('falsch-falsch-1')).status, 403);
    const res = await attempt(PASSWORD);
    assert.equal(res.status, 429);
    assert.equal((await res.json()).error.code, 'RATE_LIMITED');
    assert.ok(await userExists(ada));
  });
});
