import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';
import { apiFetch, makeApiApp } from './helpers/api.mjs';
import { cookieFrom, post, signup, truncateAuth } from './helpers/auth.mjs';
import { resetDb } from './helpers/pg-repo.mjs';

const OK = { name: 'Max', email: 'max@example.de', password: 'geheim123' };

describe('Eigener Kontakt je Konto (DB)', { skip: await dbSkipReason() }, () => {
  let db;
  let sql;
  let app;
  before(async () => { db = await createTestDb(); sql = db.sql; });
  after(async () => { await db?.drop(); });
  beforeEach(async () => {
    await resetDb(sql);
    await truncateAuth(sql);
    app = makeApiApp({ sql });
  });

  const register = async (data = OK) => {
    const res = await signup(app, data);
    assert.equal(res.status, 201);
    const { user } = await res.json();
    return { user, call: apiFetch(app, cookieFrom(res)) };
  };
  const contacts = () => sql`select * from contacts order by created_at, id`;
  const logFor = (id) => sql`select op from change_log where entity = 'contacts' and id = ${id} order by seq`;

  test('Signup legt Konto und eigenen Kontakt an und protokolliert ihn', async () => {
    const { user, call } = await register({ ...OK, name: '  Max  ', email: ' Max@Example.de ' });
    assert.deepEqual(Object.keys(user).sort(), ['contactId', 'email', 'id', 'name']);
    const list = await (await call('/api/contacts')).json();
    assert.equal(list.length, 1);
    assert.deepEqual(
      { id: list[0].id, name: list[0].name, email: list[0].email, phone: list[0].phone, version: list[0].version },
      { id: user.contactId, name: 'Max', email: 'Max@Example.de', phone: '', version: 1 },
    );
    assert.equal((await logFor(user.contactId)).length, 1);
    const [u] = await sql`select contact_id from users where id = ${user.id}`;
    assert.equal(u.contact_id, user.contactId);
  });

  test('EMAIL_TAKEN: Rollback, kein Kontakt bleibt zurück', async () => {
    await register();
    const [{ n: logBefore }] = await sql`select count(*)::int as n from change_log`;
    const res = await signup(app, { ...OK, name: 'Zweiter', email: 'MAX@example.de' });
    assert.equal(res.status, 409);
    assert.equal((await res.json()).error.code, 'EMAIL_TAKEN');
    assert.equal((await contacts()).length, 1);
    const [{ n: logAfter }] = await sql`select count(*)::int as n from change_log`;
    assert.equal(logAfter, logBefore);
  });

  test('vorhandener Kontakt mit gleicher E-Mail wird weder übernommen noch geändert', async () => {
    await sql`insert into contacts (id, name, email, phone, version, created_at, updated_at)
      values (gen_random_uuid(), 'Alter Kontakt', ${OK.email}, '123', 3, now(), now())`;
    const [before] = await contacts();
    const { user } = await register();
    const rows = await contacts();
    assert.equal(rows.length, 2);
    assert.notEqual(user.contactId, before.id);
    assert.deepEqual(rows.find((r) => r.id === before.id), before);
  });

  test('Login und GET /api/auth/me liefern dieselbe contactId', async () => {
    const { user, call } = await register();
    const login = await post(app, '/api/auth/login', OK);
    assert.equal(login.status, 200);
    assert.equal((await login.json()).user.contactId, user.contactId);
    assert.equal((await (await call('/api/auth/me')).json()).user.contactId, user.contactId);
  });
});
