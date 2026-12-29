import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb, dbSkipReason } from '../helpers/test-db.mjs';
import { asUser, cookieFrom, createCountingHasher, makeAuthApp, post, signup, tokenOf, truncateAuth } from '../helpers/auth.mjs';

const OK = { name: 'Max', email: 'max@example.de', password: 'geheim123' };

describe('login, logout, me (DB)', { skip: await dbSkipReason() }, () => {
  let db;
  let sql;
  let ctx;
  before(async () => { db = await createTestDb(); sql = db.sql; });
  after(async () => { await db?.drop(); });
  beforeEach(async () => {
    await truncateAuth(sql);
    ctx = makeAuthApp({ sql, limits: { signupEmail: { limit: 100, windowMs: 1000 }, signupIp: { limit: 100, windowMs: 1000 } } });
    await signup(ctx.app, OK);
  });

  const login = (body, headers) => post(ctx.app, '/api/auth/login', body, headers);

  test('Login setzt neues Cookie, alte Sitzung wird verworfen', async () => {
    const first = cookieFrom(await login({ email: 'MAX@example.de', password: OK.password }));
    assert.ok(first);
    const r = await login({ email: OK.email, password: OK.password }, { cookie: first });
    assert.equal(r.status, 200);
    const second = cookieFrom(r);
    assert.notEqual(tokenOf(first), tokenOf(second));
    assert.equal((await ctx.app.request('/api/auth/me', { headers: asUser(first) })).status, 401);
    assert.equal((await ctx.app.request('/api/auth/me', { headers: asUser(second) })).status, 200);
  });

  test('unbekannt und falsches Passwort sind identisch, je eine Ableitung', async () => {
    const h = ctx.hasher;
    let before_ = h.state.derivations;
    const a = await login({ email: 'nobody@example.de', password: 'irgendwas1' });
    assert.equal(h.state.derivations - before_, 1);
    before_ = h.state.derivations;
    const b = await login({ email: OK.email, password: 'falschfalsch' });
    assert.equal(h.state.derivations - before_, 1);
    assert.equal(a.status, 401);
    assert.equal(b.status, 401);
    assert.deepEqual(await a.json(), await b.json());
    assert.equal((await ctx.app.request('/api/auth/me')).status, 401);
  });

  test('6. Fehlversuch ergibt 429', async () => {
    for (let i = 0; i < 5; i++) assert.equal((await login({ email: OK.email, password: 'falschfalsch' })).status, 401);
    const r = await login({ email: OK.email, password: OK.password });
    assert.equal(r.status, 429);
    assert.ok(r.headers.get('retry-after'));
    assert.equal((await r.json()).error.code, 'RATE_LIMITED');
  });

  test('Logout: alter Cookie liefert 401', async () => {
    const c = cookieFrom(await login({ email: OK.email, password: OK.password }));
    const r = await post(ctx.app, '/api/auth/logout', {}, { cookie: c });
    assert.equal(r.status, 204);
    assert.equal(r.headers.get('clear-site-data'), '"cache"');
    assert.equal(cookieFrom(r), null);
    assert.equal((await ctx.app.request('/api/auth/me', { headers: asUser(c) })).status, 401);
  });

  test('Logout mit abgelaufener oder fehlender Sitzung: 204 mit Clear-Site-Data (Review WR-02)', async () => {
    const c = cookieFrom(await login({ email: OK.email, password: OK.password }));
    assert.equal((await post(ctx.app, '/api/auth/logout', {}, { cookie: c })).status, 204);
    // Alter, serverseitig schon beendeter Cookie
    const stale = await post(ctx.app, '/api/auth/logout', {}, { cookie: c });
    assert.equal(stale.status, 204);
    assert.equal(stale.headers.get('clear-site-data'), '"cache"');
    // Ganz ohne Cookie
    const none = await post(ctx.app, '/api/auth/logout', {});
    assert.equal(none.status, 204);
    assert.equal(none.headers.get('clear-site-data'), '"cache"');
  });

  test('me GET und PATCH', async () => {
    const c = cookieFrom(await login({ email: OK.email, password: OK.password }));
    const me = await (await ctx.app.request('/api/auth/me', { headers: asUser(c) })).json();
    assert.equal(me.user.email, OK.email);
    const patch = (name) => ctx.app.request('/api/auth/me', { method: 'PATCH', headers: asUser(c), body: JSON.stringify({ name }) });
    const r = await patch('Moritz');
    assert.equal((await r.json()).user.name, 'Moritz');
    assert.equal((await patch('  ')).status, 400);
  });

  test('BUSY ergibt 503', async () => {
    const busy = createCountingHasher();
    busy.verifyPassword = async () => { throw Object.assign(new Error('BUSY'), { code: 'BUSY' }); };
    const { app } = makeAuthApp({ sql, hasher: busy });
    const r = await post(app, '/api/auth/login', { email: OK.email, password: OK.password });
    assert.equal(r.status, 503);
  });
});
