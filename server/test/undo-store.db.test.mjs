import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Repository } from '../../src/data/repository.js';
import { PgEngine } from '../db/pg-engine.mjs';
import { UNDO_TTL_HOURS, loadUndo, purgeUndo, writeUndo } from '../db/undo-store.mjs';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';
import { resetDb } from './helpers/pg-repo.mjs';
import { truncateAuth } from './helpers/auth.mjs';

const BYTES_A = [0, 1, 2, 255, 128, 13, 10, 0];
const BYTES_B = [137, 80, 78, 71];
const png = (bytes) => new Blob([Uint8Array.from(bytes)], { type: 'image/png' });
const bytesOf = async (blob) => [...new Uint8Array(await blob.arrayBuffer())];

describe('Undo-Speicher', { skip: await dbSkipReason() }, () => {
  let db;
  let sql;
  let userId;
  before(async () => {
    db = await createTestDb();
    sql = db.sql;
  });
  after(async () => {
    await db?.drop();
  });
  beforeEach(async () => {
    await resetDb(sql);
    await truncateAuth(sql);
    userId = await addUser('a@example.org');
  });

  async function addUser(email) {
    const [row] = await sql`insert into users (name, email, email_norm, password_hash)
      values ('Test', ${email}, ${email}, 'x') returning id`;
    return row.id;
  }

  const count = async (table) => (await sql`select count(*)::int as n from ${sql(table)}`)[0].n;

  /** Repository, dessen Lösch-Tx den Snapshot im Hook als Undo-Eintrag ablegt. */
  function undoRepo() {
    const state = { undoId: null };
    const inTx = async (tx, result, mode) => {
      if (mode !== 'readwrite' || !result?.entity) return;
      state.undoId = await writeUndo(tx, { userId, entity: result.entity, snapshot: result });
    };
    return { repo: new Repository(new PgEngine(sql, { inTx })), state };
  }

  async function seedTask(repo) {
    const column = await repo.columns.create({ title: 'C' });
    const task = await repo.tasks.create({ title: 'T', columnId: column.id });
    const a = await repo.attachments.create({ taskId: task.id, name: 'a.png', type: 'image/png', size: BYTES_A.length, blob: png(BYTES_A) });
    const b = await repo.attachments.create({ taskId: task.id, name: 'b.png', type: 'image/png', size: BYTES_B.length, blob: png(BYTES_B) });
    return { task, a, b };
  }

  async function deleteTask() {
    const { repo, state } = undoRepo();
    const { task, a, b } = await seedTask(repo);
    const snapshot = await repo.tasks.delete(task.id);
    const key = { undoId: state.undoId, userId, entity: 'tasks', recordId: task.id };
    return { repo, snapshot, key, task, a, b };
  }

  const byId = (list) => [...list].sort((x, y) => x.id.localeCompare(y.id));
  const meta = (list) => byId(list).map(({ blob: _blob, ...rest }) => rest);

  test('TTL beträgt 24 Stunden', () => {
    assert.equal(UNDO_TTL_HOURS, 24);
  });

  test('Task mit zwei Anhängen: Rundreise byte-identisch und wiederherstellbar', async () => {
    const { repo, snapshot, key, task, a, b } = await deleteTask();
    assert.match(key.undoId, /^[0-9a-f-]{36}$/);
    assert.equal(await count('undo_blobs'), 2);
    assert.equal(snapshot.attachments.every((x) => x.blob instanceof Blob), true, 'Snapshot des Aufrufers bleibt unverändert');

    const loaded = await loadUndo(sql, key);
    assert.equal(loaded.entity, 'tasks');
    assert.deepEqual(loaded.record, snapshot.record);
    assert.deepEqual(meta(loaded.attachments), meta(snapshot.attachments));
    const blobs = new Map(loaded.attachments.map((x) => [x.id, x.blob]));
    assert.equal(blobs.get(a.id).type, 'image/png');
    assert.deepEqual(await bytesOf(blobs.get(a.id)), BYTES_A);
    assert.deepEqual(await bytesOf(blobs.get(b.id)), BYTES_B);

    await repo.tasks.restoreDeleted(loaded);
    assert.equal((await repo.tasks.get(task.id)).title, 'T');
    assert.deepEqual(await bytesOf((await repo.attachments.get(a.id)).blob), BYTES_A);
  });

  test('gelöschte Anhangs-Entität: record.blob wird gespeichert und wiederhergestellt', async () => {
    const { repo, state } = undoRepo();
    const { a } = await seedTask(repo);
    const snapshot = await repo.attachments.delete(a.id);
    const loaded = await loadUndo(sql, { undoId: state.undoId, userId, entity: 'attachments', recordId: a.id });
    assert.equal(await count('undo_blobs'), 1);
    assert.equal(loaded.record.blob.type, 'image/png');
    assert.deepEqual(await bytesOf(loaded.record.blob), BYTES_A);
    assert.equal(loaded.record.name, snapshot.record.name);
    await repo.attachments.restoreDeleted(loaded);
    assert.deepEqual(await bytesOf((await repo.attachments.get(a.id)).blob), BYTES_A);
  });

  test('fremder Nutzer, falsche Entität, falsche oder unbekannte ID liefern null', async () => {
    const { key } = await deleteTask();
    const other = await addUser('b@example.org');
    for (const change of [
      { userId: other },
      { entity: 'columns' },
      { recordId: randomUUID() },
      { undoId: randomUUID() },
      { undoId: 'kein-uuid' },
      { undoId: undefined },
      { recordId: 'kein-uuid' },
    ]) {
      assert.equal(await loadUndo(sql, { ...key, ...change }), null, JSON.stringify(change));
    }
    assert.notEqual(await loadUndo(sql, key), null);
  });

  test('abgelaufener Eintrag liefert null, purgeUndo löscht ihn samt Blobs', async () => {
    const expired = await deleteTask();
    const fresh = await deleteTask();
    await sql`update undo_log set created_at = now() - interval '25 hours' where id = ${expired.key.undoId}`;
    await sql`update undo_log set created_at = now() - interval '23 hours' where id = ${fresh.key.undoId}`;
    assert.equal(await loadUndo(sql, expired.key), null);
    assert.notEqual(await loadUndo(sql, fresh.key), null);
    assert.equal(await count('undo_blobs'), 4);
    assert.equal(await purgeUndo(sql), 1);
    assert.equal(await count('undo_log'), 1);
    assert.equal(await count('undo_blobs'), 2);
    assert.equal(await purgeUndo(sql), 0);
  });

  test('scheitert writeUndo, bleibt der Datensatz erhalten (eine Tx)', async () => {
    const { repo } = undoRepo();
    const { task } = await seedTask(repo);
    userId = randomUUID(); // unbekannter Nutzer verletzt den Fremdschlüssel
    await assert.rejects(() => repo.tasks.delete(task.id));
    assert.equal(await count('tasks'), 1);
    assert.equal(await count('attachments'), 2);
    assert.equal(await count('undo_log'), 0);
  });
});
