import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb, dbSkipReason } from '../helpers/test-db.mjs';
import { asUser, cookieFrom, makeAuthApp, post, signup, truncateAuth } from '../helpers/auth.mjs';

const OK = { name: 'Max', email: 'max@example.de', password: 'geheim123' };

describe('Passwortwechsel (DB)', { skip: await dbSkipReason() }, () => {
  let db;
  let sql;
  let app;
  let c1;
  let c2;
  before(async () => { db = await createTestDb(); sql = db.sql; });
  after(async () => { await db?.drop(); });
  beforeEach(async () => {
    await truncateAuth(sql);
    ({ app } = makeAuthApp({ sql }));
    await signup(app, OK);
    c1 = cookieFrom(await post(app, '/api/auth/login', OK));
    c2 = cookieFrom(await post(app, '/api/auth/login', OK));
  });

  const me = (c) => app.request('/api/auth/me', { headers: asUser(c) });
  const change = (c, body) => post(app, '/api/auth/password', body, { cookie: c });

  test('falsches altes Passwort: 403, Sitzungen bleiben', async () => {
    const r = await change(c1, { oldPassword: 'falschfalsch', newPassword: 'neuespasswort1' });
    assert.equal(r.status, 403);
    assert.equal((await r.json()).error.code, 'INVALID_CREDENTIALS');
    assert.equal((await me(c1)).status, 200);
    assert.equal((await me(c2)).status, 200);
  });

  test('richtig: andere Sitzungen enden, aktuelle rotiert', async () => {
    const r = await change(c1, { oldPassword: OK.password, newPassword: 'neuespasswort1' });
    assert.equal(r.status, 204);
    const fresh = cookieFrom(r);
    assert.ok(fresh && fresh !== c1);
    assert.equal((await me(c2)).status, 401);
    assert.equal((await me(c1)).status, 401);
    assert.equal((await me(fresh)).status, 200);
    assert.equal((await post(app, '/api/auth/login', { ...OK, password: 'neuespasswort1' })).status, 200);
    assert.equal((await post(app, '/api/auth/login', OK)).status, 401);
  });

  test('zu kurzes neues Passwort: 400', async () => {
    const r = await change(c1, { oldPassword: OK.password, newPassword: 'kurz' });
    assert.equal(r.status, 400);
    assert.equal((await r.json()).error.code, 'INVALID_INPUT');
  });
});
