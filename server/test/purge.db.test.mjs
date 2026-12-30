import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createSessionStore } from '../auth/sessions.mjs';
import { runPurge } from '../db/purge.mjs';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';
import { resetDb } from './helpers/pg-repo.mjs';
import { truncateAuth } from './helpers/auth.mjs';
import { apiFetch, loginAs, makeApiApp } from './helpers/api.mjs';

const config = { changeLogRetentionDays: 7 };

describe('Aufräumlauf (runPurge)', { skip: await dbSkipReason() }, () => {
  let db;
  let sql;
  let store;
  let userId;
  before(async () => {
    db = await createTestDb();
    sql = db.sql;
    store = createSessionStore({ sql });
  });
  after(async () => {
    await db?.drop();
  });
  beforeEach(async () => {
    await resetDb(sql);
    await truncateAuth(sql);
    const [row] = await sql`insert into users (name, email, email_norm, password_hash)
      values ('Test', 'a@example.org', 'a@example.org', 'x') returning id`;
    userId = row.id;
  });

  const count = async (table) => (await sql`select count(*)::int as n from ${sql(table)}`)[0].n;
  const floor = async () => Number((await sql`select seq from change_log_floor`)[0].seq);

  async function session(expired) {
    const token = await store.create(userId);
    if (expired) {
      await sql`update sessions set expires_at = now() - interval '1 minute' where token_hash = ${store.hashToken(token)}`;
    }
    return token;
  }

  async function undoEntry(ageHours) {
    const [{ id }] = await sql`insert into undo_log (user_id, entity, record_id, snapshot, created_at)
      values (${userId}, 'tasks', ${randomUUID()}, ${sql.json({})}, now() - make_interval(hours => ${ageHours})) returning id`;
    await sql`insert into undo_blobs (undo_id, attachment_id, data) values (${id}, ${randomUUID()}, ${Buffer.from([1, 2, 3])})`;
    return id;
  }

  async function importEntry(ageHours) {
    const id = randomUUID();
    await sql`insert into imports (id, user_id, created_at)
      values (${id}, ${userId}, now() - make_interval(hours => ${ageHours}))`;
    return id;
  }

  /** @returns {Promise<number>} seq des neuen Eintrags */
  async function logEntry(ageDays) {
    const [{ seq }] = await sql`insert into change_log (entity, id, op) values ('labels', ${randomUUID()}, 'i') returning seq`;
    await sql`update change_log set at = now() - make_interval(days => ${ageDays}) where seq = ${seq}`;
    return Number(seq);
  }

  const seqs = async () => (await sql`select seq from change_log order by seq`).map((r) => Number(r.seq));

  test('abgelaufene Sitzungen werden gelöscht, frische bleiben', async () => {
    await session(true);
    const fresh = await session(false);
    const result = await runPurge({ sql, store, config });
    assert.equal(result.sessions, 1);
    assert.equal(await count('sessions'), 1);
    assert.notEqual(await store.lookup(fresh), null);
  });

  test('abgelaufener Undo-Eintrag fällt samt undo_blobs, frischer bleibt', async () => {
    await undoEntry(25);
    const fresh = await undoEntry(1);
    const result = await runPurge({ sql, store, config });
    assert.equal(result.undo, 1);
    assert.deepEqual((await sql`select id from undo_log`).map((r) => r.id), [fresh]);
    assert.deepEqual((await sql`select undo_id from undo_blobs`).map((r) => r.undo_id), [fresh]);
  });

  test('Import-Merker: 25 Stunden alt wird gelöscht, 1 Stunde alt bleibt', async () => {
    await importEntry(25);
    const fresh = await importEntry(1);
    const result = await runPurge({ sql, store, config });
    assert.equal(result.imports, 1);
    assert.deepEqual((await sql`select id from imports`).map((r) => r.id), [fresh]);
  });

  test('change_log: 8 Tage alt fällt weg, 1 Tag alt bleibt, Boden = höchstes gelöschtes seq', async () => {
    await resetDb(sql);
    await logEntry(8);
    const lastOld = await logEntry(8);
    const fresh = await logEntry(1);
    const result = await runPurge({ sql, store, config });
    assert.equal(result.changeLog, 2);
    assert.deepEqual(await seqs(), [fresh]);
    assert.equal(await floor(), lastOld);
    // Zweiter Lauf ohne alte Einträge lässt Boden und Protokoll unverändert
    assert.equal((await runPurge({ sql, store, config })).changeLog, 0);
    assert.equal(await floor(), lastOld);
  });

  test('alles alt: change_log ist leer, Snapshot- und Feed-Cursor bleiben beim Boden', async () => {
    const app = makeApiApp({ sql });
    const fetchApi = apiFetch(app, await loginAs(app, { email: 'feed@example.org' }));
    const json = async (path) => {
      const res = await fetchApi(path);
      assert.equal(res.status, 200, path);
      return res.json();
    };
    await logEntry(8);
    const lastOld = await logEntry(8);
    // Auch die Zeilen der Anmeldung (eigener Kontakt) altern
    await sql`update change_log set at = now() - interval '8 days'`;
    await runPurge({ sql, store, config });
    assert.equal(await count('change_log'), 0);
    assert.ok(lastOld > 0);
    assert.equal(await floor(), lastOld);
    assert.equal((await json('/api/snapshot')).cursor, lastOld);
    assert.deepEqual(await json('/api/changes'), { cursor: lastOld, changes: [] });
    assert.deepEqual(await json(`/api/changes?since=${lastOld}`), { cursor: lastOld, changes: [] });
  });

  test('ein scheiternder Job meldet nur den festen Text, die anderen laufen weiter', async (t) => {
    const log = t.mock.method(console, 'error', () => {});
    await importEntry(25);
    const broken = { purgeExpired: async () => { throw new Error('geheime Einzelheit'); } };
    const result = await runPurge({ sql, store: broken, config });
    assert.equal(result.sessions, null);
    assert.equal(result.imports, 1);
    assert.deepEqual(log.mock.calls.map((c) => c.arguments), [['Sitzungs-Aufräumen fehlgeschlagen.']]);
  });
});
