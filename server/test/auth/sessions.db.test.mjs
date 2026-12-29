import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createSessionStore } from '../../auth/sessions.mjs';
import { createTestDb, dbSkipReason } from '../helpers/test-db.mjs';

describe('sessions (DB)', { skip: await dbSkipReason() }, () => {
  let db;
  let sql;
  let uid;
  let clock;
  let store;
  before(async () => {
    db = await createTestDb();
    sql = db.sql;
    [{ id: uid }] = await sql`insert into users (name, email, email_norm, password_hash)
      values ('Max', 'Max@x.de', 'max@x.de', 'h') returning id`;
    clock = new Date('2026-01-01T00:00:00Z');
    store = createSessionStore({ sql, now: () => clock });
  });
  after(async () => { await db?.drop(); });

  test('Token nur als Hash, lookup liefert Nutzer', async () => {
    const token = await store.create(uid);
    assert.equal(token.length, 43);
    const rows = await sql`select * from sessions where user_id = ${uid}`;
    assert.ok(!JSON.stringify(rows).includes(token));
    assert.ok(Buffer.isBuffer(rows[0].token_hash) && rows[0].token_hash.length === 32);
    const s = await store.lookup(token);
    assert.equal(s.userId, uid);
    assert.deepEqual(s.user, { id: uid, name: 'Max', email: 'Max@x.de', contactId: null });
    assert.equal(s.remember, false);
    assert.equal(await store.lookup('x'.repeat(43)), null);
    assert.equal(await store.lookup('kurz'), null);
    await store.delete(token);
  });

  test('Ablauf und gleitende Verlängerung mit absoluter Grenze', async () => {
    clock = new Date('2026-01-01T00:00:00Z');
    const token = await store.create(uid);
    clock = new Date('2026-01-01T11:00:00Z');
    let s = await store.lookup(token);
    assert.ok(s);
    assert.equal(await store.touch(s), true);
    clock = new Date('2026-01-01T22:00:00Z');
    s = await store.lookup(token);
    assert.ok(s, 'durch touch verlängert');
    clock = new Date('2026-01-01T11:02:00Z');
    s = { ...s, lastSeen: new Date('2026-01-01T11:00:00Z') };
    assert.equal(await store.touch(s), false, 'weniger als 5 Minuten');
    clock = new Date('2026-01-03T00:00:00Z');
    assert.equal(await store.lookup(token), null);
    const rem = await store.create(uid, { remember: true });
    clock = new Date('2026-02-02T00:00:01Z');
    assert.equal(await store.lookup(rem), null, 'absolute Grenze 30 Tage');
    const [{ n }] = await sql`select count(*)::int n from sessions where expires_at > absolute_expires_at`;
    assert.equal(n, 0);
    assert.ok((await store.purgeExpired()) >= 2);
  });

  test('delete, deleteOtherSessions, rotate', async () => {
    clock = new Date('2026-03-01T00:00:00Z');
    await sql`delete from sessions`;
    const a = await store.create(uid);
    const b = await store.create(uid);
    const c = await store.create(uid);
    const sa = await store.lookup(a);
    assert.equal(await store.deleteOtherSessions(uid, sa.tokenHash), 2);
    assert.equal(await store.lookup(b), null);
    assert.ok(await store.lookup(a));
    const n = await store.rotate(a, uid, { remember: true });
    assert.equal(await store.lookup(a), null);
    assert.equal((await store.lookup(n)).remember, true);
    await store.delete(n);
    assert.equal(await store.lookup(n), null);
    void c;
  });
});
