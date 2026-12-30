import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Repository } from '../../src/data/repository.js';
import { PgEngine } from '../db/pg-engine.mjs';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';
import { resetDb } from './helpers/pg-repo.mjs';
import { truncateAuth } from './helpers/auth.mjs';
import { apiFetch, loginAs, makeApiApp } from './helpers/api.mjs';

const png = (bytes) => new Blob([bytes], { type: 'image/png' });
const bytesOf = async (blob) => Buffer.from(await blob.arrayBuffer());

describe('REST: Undo über HTTP', { skip: await dbSkipReason() }, () => {
  let db;
  let app;
  let ada;
  let bob;
  let repo;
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
    ada = apiFetch(app, await loginAs(app, { name: 'Ada', email: 'ada@example.org' }));
    bob = apiFetch(app, await loginAs(app, { name: 'Bob', email: 'bob@example.org' }));
    // Anhänge direkt über das Repository anlegen (die Upload-Route ist nicht Teil dieser Tests)
    repo = new Repository(new PgEngine(db.sql));
  });

  async function call(user, method, path, body) {
    const res = await user(path, {
      method,
      // Auch DELETE ohne Body braucht den JSON-Content-Type (CSRF-Schutz)
      headers: method === 'GET' ? {} : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  }

  const count = async (table) => (await db.sql`select count(*)::int as n from ${db.sql(table)}`)[0].n;

  async function taskWithAttachments(blobs, extra = {}) {
    const column = await repo.columns.create({ title: 'Offen' });
    const task = await repo.tasks.create({ title: 'T', columnId: column.id, ...extra });
    const attachments = [];
    for (const [i, blob] of blobs.entries()) attachments.push(await repo.attachments.create({ taskId: task.id, name: `${i}.png`, blob }));
    return { task, attachments };
  }

  async function del(user, entity, id) {
    const res = await call(user, 'DELETE', `/api/${entity}/${id}`);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    return res.body;
  }

  const restore = (user, entity, id, undoId) => call(user, 'POST', `/api/${entity}/${id}/restore`, { undoId });

  test('Task mit Anhängen und Zuweisung: Löschen und Wiederherstellen byte-identisch', async () => {
    const k = await repo.contacts.create({ name: 'Kim' });
    const bytes = [Buffer.from([0, 1, 2, 255, 128, 13, 10, 0]), Buffer.from([137, 80, 78, 71])];
    const { task, attachments } = await taskWithAttachments(bytes.map(png), { assigneeIds: [k.id] });

    const gone = await del(ada, 'tasks', task.id);
    assert.equal(gone.data.attachments.length, 2);
    assert.ok(gone.data.attachments.every((a) => !('blob' in a)));
    assert.equal(await count('attachments'), 0);
    assert.equal(await count('attachment_blobs'), 0);
    assert.equal(await count('undo_blobs'), 2);

    const back = await restore(ada, 'tasks', task.id, gone.data.undoId);
    assert.equal(back.status, 200, JSON.stringify(back.body));
    assert.deepEqual(back.body.data, task);
    assert.deepEqual(back.body.data.assigneeIds, [k.id]);
    assert.deepEqual(
      back.body.events.map((e) => `${e.entity}:${e.op}:${e.id}`).sort(),
      [`tasks:restore:${task.id}`, ...attachments.map((a) => `attachments:restore:${a.id}`)].sort(),
    );
    for (const [i, a] of attachments.entries()) {
      assert.deepEqual(await bytesOf((await repo.attachments.get(a.id)).blob), bytes[i]);
    }
  });

  test('zweiter Restore mit derselben undoId: 409 exists', async () => {
    const { task } = await taskWithAttachments([]);
    const { data } = await del(ada, 'tasks', task.id);
    assert.equal((await restore(ada, 'tasks', task.id, data.undoId)).status, 200);
    const again = await restore(ada, 'tasks', task.id, data.undoId);
    assert.equal(again.status, 409);
    assert.equal(again.body.error.reason, 'exists');
  });

  test('Token ist einmalig: nach Restore, fremder Änderung und erneutem Löschen 409, Stand bleibt', async () => {
    const { task } = await taskWithAttachments([]);
    const first = await del(ada, 'tasks', task.id);
    assert.equal((await restore(ada, 'tasks', task.id, first.data.undoId)).status, 200);
    const [row] = await db.sql`select used_at, snapshot from undo_log where id = ${first.data.undoId}`;
    assert.ok(row.used_at);
    assert.deepEqual(row.snapshot, {});

    const edited = await call(bob, 'PATCH', `/api/tasks/${task.id}`, { title: 'von Bob', version: task.version });
    assert.equal(edited.status, 200, JSON.stringify(edited.body));
    const second = await del(bob, 'tasks', task.id);

    const stale = await restore(ada, 'tasks', task.id, first.data.undoId);
    assert.equal(stale.status, 409);
    assert.equal(stale.body.error.reason, 'exists');
    assert.equal(await count('tasks'), 0);
    const back = await restore(bob, 'tasks', task.id, second.data.undoId);
    assert.equal(back.status, 200, JSON.stringify(back.body));
    assert.equal(back.body.data.title, 'von Bob');
  });

  test('eingelöster Token gibt die Undo-Bytes frei', async () => {
    const { task } = await taskWithAttachments([png(Buffer.from([1, 2, 3]))]);
    const { data } = await del(ada, 'tasks', task.id);
    assert.equal(await count('undo_blobs'), 1);
    assert.equal((await restore(ada, 'tasks', task.id, data.undoId)).status, 200);
    assert.equal(await count('undo_blobs'), 0);
  });

  test('fremder Nutzer 404, der Eintrag bleibt für den Löschenden nutzbar', async () => {
    const { task } = await taskWithAttachments([]);
    const { data } = await del(ada, 'tasks', task.id);
    const foreign = await restore(bob, 'tasks', task.id, data.undoId);
    assert.equal(foreign.status, 404);
    assert.equal(foreign.body.error.code, 'NOT_FOUND');
    assert.equal(await count('tasks'), 0);
    assert.equal((await restore(ada, 'tasks', task.id, data.undoId)).status, 200);
  });

  test('abgelaufener, unbekannter und unpassender Token 404; ungültiger Token 422', async () => {
    const { task } = await taskWithAttachments([]);
    const { data } = await del(ada, 'tasks', task.id);
    assert.equal((await restore(ada, 'tasks', task.id, randomUUID())).status, 404);
    assert.equal((await restore(ada, 'tasks', randomUUID(), data.undoId)).status, 404);
    assert.equal((await restore(ada, 'tasks', 'kaputt', data.undoId)).status, 404);
    assert.equal((await restore(ada, 'labels', task.id, data.undoId)).status, 404);
    assert.equal((await restore(ada, 'tasks', task.id, 'abc')).status, 422);
    assert.equal((await call(ada, 'POST', `/api/tasks/${task.id}/restore`, null)).status, 422);
    await db.sql`update undo_log set created_at = now() - interval '25 hours'`;
    assert.equal((await restore(ada, 'tasks', task.id, data.undoId)).status, 404);
    assert.equal(await count('tasks'), 0);
  });

  test('Kontakt und Label: Zuweisungen kehren an die alte Position zurück', async () => {
    const column = await repo.columns.create({ title: 'Offen' });
    const k1 = await repo.contacts.create({ name: 'Eins' });
    const k2 = await repo.contacts.create({ name: 'Zwei' });
    const label = await repo.labels.create({ name: 'Bug' });
    const task = await repo.tasks.create({ title: 'T', columnId: column.id, assigneeIds: [k1.id, k2.id], labelIds: [label.id] });

    for (const [entity, record] of [['contacts', k1], ['labels', label]]) {
      const { data } = await del(ada, entity, record.id);
      const back = await restore(ada, entity, record.id, data.undoId);
      assert.equal(back.status, 200, JSON.stringify(back.body));
      assert.deepEqual(back.body.data, record);
    }
    const now = await repo.tasks.get(task.id);
    assert.deepEqual(now.assigneeIds, [k1.id, k2.id]);
    assert.deepEqual(now.labelIds, [label.id]);
  });

  test('Spalte: Restore holt die verschobenen Tasks zurück', async () => {
    const src = await repo.columns.create({ title: 'Quelle' });
    const dst = await repo.columns.create({ title: 'Ziel' });
    const task = await repo.tasks.create({ title: 'T', columnId: src.id });
    const gone = await call(ada, 'DELETE', `/api/columns/${src.id}?moveTasksTo=${dst.id}`);
    assert.equal(gone.status, 200);
    assert.equal((await restore(ada, 'columns', src.id, gone.body.data.undoId)).status, 200);
    assert.equal((await repo.tasks.get(task.id)).columnId, src.id);
  });

  test('Task mit 10 Anhängen je 100 KB: Löschen und Restore innerhalb des statement_timeout', async () => {
    const blobs = Array.from({ length: 10 }, (_, i) => png(Buffer.alloc(100 * 1024, i + 1)));
    const { task, attachments } = await taskWithAttachments(blobs);
    const { data } = await del(ada, 'tasks', task.id);
    assert.equal(await count('undo_blobs'), 10);
    assert.equal((await restore(ada, 'tasks', task.id, data.undoId)).status, 200);
    assert.equal(await count('attachment_blobs'), 10);
    assert.deepEqual(await bytesOf((await repo.attachments.get(attachments[9].id)).blob), Buffer.alloc(100 * 1024, 10));
  });

  /** Zweite Instanz mit kleiner Upload-Grenze; die Sitzung aus der Datenbank gilt dort mit. */
  const limitedAda = async () => {
    const small = makeApiApp({ sql: db.sql, env: { UPLOAD_MAX_PER_TASK: '2' } });
    return apiFetch(small, await loginAs(small, { name: 'Cleo', email: 'cleo@example.org' }));
  };

  test('Restore eines Anhangs über UPLOAD_MAX_PER_TASK: 422 too_many, alles bleibt, Token nutzbar', async () => {
    const cleo = await limitedAda();
    const { task, attachments } = await taskWithAttachments([png(Buffer.from([1])), png(Buffer.from([2]))]);
    const { data } = await del(cleo, 'attachments', attachments[0].id);
    const added = await repo.attachments.create({ taskId: task.id, name: 'neu.png', blob: png(Buffer.from([3])) });
    const logged = await count('change_log');

    const res = await restore(cleo, 'attachments', attachments[0].id, data.undoId);
    assert.equal(res.status, 422, JSON.stringify(res.body));
    assert.deepEqual(res.body.error.fields, [{ field: 'attachments', code: 'too_many' }]);
    assert.equal(await count('attachments'), 2);
    assert.equal(await count('attachment_blobs'), 2);
    assert.equal(await count('undo_blobs'), 1);
    assert.equal(await count('change_log'), logged);

    // Der Eintrag ist unverbraucht: Sobald wieder Platz ist, gelingt der Restore
    await repo.attachments.delete(added.id);
    const back = await restore(cleo, 'attachments', attachments[0].id, data.undoId);
    assert.equal(back.status, 200, JSON.stringify(back.body));
    assert.equal(await count('attachments'), 2);
  });

  test('Restore einer Aufgabe mit mehr Anhängen als UPLOAD_MAX_PER_TASK: 422, nichts kehrt zurück', async () => {
    const cleo = await limitedAda();
    const { task } = await taskWithAttachments([1, 2, 3].map((n) => png(Buffer.from([n]))));
    const { data } = await del(cleo, 'tasks', task.id);

    const res = await restore(cleo, 'tasks', task.id, data.undoId);
    assert.equal(res.status, 422, JSON.stringify(res.body));
    assert.deepEqual(res.body.error.fields, [{ field: 'attachments', code: 'too_many' }]);
    assert.equal(await count('tasks'), 0);
    assert.equal(await count('attachments'), 0);
    assert.equal(await count('undo_blobs'), 3);
    const [row] = await db.sql`select used_at from undo_log where id = ${data.undoId}`;
    assert.equal(row.used_at, null);
  });

  test('DELETE ohne content-type application/json: 415, nichts wird gelöscht', async () => {
    const { task } = await taskWithAttachments([]);
    // Der Client muss den Header auch bei DELETE ohne Body setzen
    const res = await ada(`/api/tasks/${task.id}`, { method: 'DELETE' });
    assert.equal(res.status, 415);
    assert.equal(await count('tasks'), 1);
  });
});
