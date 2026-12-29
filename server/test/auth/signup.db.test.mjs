import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb, dbSkipReason } from '../helpers/test-db.mjs';
import { cookieFrom, makeAuthApp, signup, truncateAuth } from '../helpers/auth.mjs';

const OK = { name: 'Max', email: 'Max@Example.de', password: 'geheim123' };
const code = async (r) => (await r.json()).error.code;

describe('signup (DB)', { skip: await dbSkipReason() }, () => {
  let db;
  let sql;
  before(async () => { db = await createTestDb(); sql = db.sql; });
  after(async () => { await db?.drop(); });
  beforeEach(() => truncateAuth(sql));

  test('config liefert Modus, nie den Code', async () => {
    const { app } = makeAuthApp({ sql, registration: 'code', code: 'geheimer-code-12345' });
    const r = await app.request('/api/auth/config');
    assert.deepEqual(await r.json(), { registration: 'code' });
  });

  test('open: 201, Cookie, Hash statt Klartext', async () => {
    const { app } = makeAuthApp({ sql });
    const r = await signup(app, OK);
    assert.equal(r.status, 201);
    const body = await r.json();
    assert.deepEqual(Object.keys(body.user).sort(), ['contactId', 'email', 'id', 'name']);
    assert.ok(cookieFrom(r));
    const [u] = await sql`select * from users`;
    assert.equal(u.email, 'Max@Example.de');
    assert.equal(u.email_norm, 'max@example.de');
    assert.ok(!JSON.stringify(u).includes('geheim123'));
  });

  test('code: ohne, falsch und richtig', async () => {
    const { app } = makeAuthApp({ sql, registration: 'code', code: 'geheimer-code-12345' });
    let r = await signup(app, OK);
    assert.equal(r.status, 403);
    assert.equal(await code(r), 'REGISTRATION_CODE_INVALID');
    r = await signup(app, { ...OK, code: 'falsch' });
    assert.equal(r.status, 403);
    r = await signup(app, { ...OK, code: 'geheimer-code-12345' });
    assert.equal(r.status, 201);
    assert.ok(!JSON.stringify(await r.clone().json()).includes('geheimer-code'));
  });

  test('closed: nie', async () => {
    const { app } = makeAuthApp({ sql, registration: 'closed' });
    const r = await signup(app, OK);
    assert.equal(r.status, 403);
    assert.equal(await code(r), 'REGISTRATION_CLOSED');
  });

  test('ungültige Eingaben ergeben 400', async () => {
    const { app } = makeAuthApp({ sql });
    for (const bad of [
      { ...OK, name: '  ' }, { ...OK, email: 'kaputt' },
      { ...OK, password: '1234567' }, { ...OK, password: 'x'.repeat(129) },
    ]) {
      const r = await signup(app, bad);
      assert.equal(r.status, 400);
      assert.equal(await code(r), 'INVALID_INPUT');
    }
  });

  test('doppelte E-Mail in anderer Schreibweise ergibt 409', async () => {
    const { app } = makeAuthApp({ sql });
    assert.equal((await signup(app, OK)).status, 201);
    const r = await signup(app, { ...OK, email: ' max@example.DE ' });
    assert.equal(r.status, 409);
    assert.equal(await code(r), 'EMAIL_TAKEN');
  });

  test('4. Signup derselben E-Mail in 1 h ergibt 429 mit Retry-After', async () => {
    const { app } = makeAuthApp({ sql });
    for (let i = 0; i < 3; i++) await signup(app, OK);
    const r = await signup(app, OK);
    assert.equal(r.status, 429);
    assert.ok(Number(r.headers.get('retry-after')) > 0);
  });
});
