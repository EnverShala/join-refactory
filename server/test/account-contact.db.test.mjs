import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';
import { apiFetch, makeApiApp } from './helpers/api.mjs';
import { cookieFrom, post, signup, truncateAuth } from './helpers/auth.mjs';
import { resetDb } from './helpers/pg-repo.mjs';

const OK = { name: 'Max', email: 'max@example.de', password: 'geheim123' };
const json = (method, body) => ({ method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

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

  const state = async (user) => {
    const [u] = await sql`select name from users where id = ${user.id}`;
    const [k] = await sql`select name, version from contacts where id = ${user.contactId}`;
    return { userName: u.name, contactName: k?.name, version: k?.version, log: (await logFor(user.contactId)).length };
  };
  const rename = async (call, name) => {
    const res = await call('/api/auth/me', json('PATCH', { name }));
    assert.equal(res.status, 200);
    return (await res.json()).user;
  };

  test('PATCH me mit neuem Namen ändert den Kontakt in genau einer Version', async () => {
    const { user, call } = await register({ ...OK, name: 'Alt' });
    const answer = await rename(call, '  Neu ');
    assert.deepEqual(answer, { id: user.id, name: 'Neu', email: OK.email, contactId: user.contactId });
    assert.deepEqual(await state(user), { userName: 'Neu', contactName: 'Neu', version: 2, log: 2 });
  });

  test('PATCH me ohne Namensänderung: keine Versionserhöhung, kein change_log-Eintrag', async () => {
    const { user, call } = await register();
    await rename(call, OK.name);
    assert.deepEqual(await state(user), { userName: 'Max', contactName: 'Max', version: 1, log: 1 });
  });

  test('Client-Reihenfolge: Kontakt speichern, dann PATCH me ergibt genau eine Kontaktänderung', async () => {
    const { user, call } = await register();
    const saved = await call(`/api/contacts/${user.contactId}`, json('PATCH', { name: 'Zweit', version: 1 }));
    assert.equal(saved.status, 200);
    await rename(call, 'Zweit');
    assert.deepEqual(await state(user), { userName: 'Zweit', contactName: 'Zweit', version: 2, log: 2 });
  });

  test('Kontakt trägt den Namen schon: nur users.name wird geschrieben', async () => {
    const { user, call } = await register({ ...OK, name: 'Alt' });
    await sql`update contacts set name = 'Neu' where id = ${user.contactId}`;
    const before = await state(user);
    await rename(call, 'Neu');
    assert.deepEqual(await state(user), { ...before, userName: 'Neu' });
  });

  test('Konto ohne Kontakt: PATCH me ändert nur users.name', async () => {
    const { user, call } = await register();
    await sql`update users set contact_id = null where id = ${user.id}`;
    const before = await contacts();
    const answer = await rename(call, 'Neu');
    assert.equal(answer.contactId, null);
    assert.equal(answer.name, 'Neu');
    assert.deepEqual(await contacts(), before);
  });

  test('PATCH eines verknüpften Kontakts ohne name lässt das Konto unberührt (13-IN-08)', async () => {
    const { user, call } = await register();
    // Stände auseinanderziehen: Nur so fiele eine unerwünschte Spiegelung auf; 61 Zeichen
    // wären zudem für das Konto zu lang und dürfen den Patch nicht blockieren
    const long = 'K'.repeat(61);
    await sql`update contacts set name = ${long} where id = ${user.contactId}`;
    const [{ xmin: rowBefore }] = await sql`select xmin::text from users where id = ${user.id}`;
    const res = await call(`/api/contacts/${user.contactId}`, json('PATCH', { phone: '123', version: 1 }));
    assert.equal(res.status, 200);
    const [row] = await sql`select name, xmin::text from users where id = ${user.id}`;
    assert.deepEqual({ name: row.name, xmin: row.xmin }, { name: 'Max', xmin: rowBefore });
  });

  /** sql-Proxy: Die erste Abfrage, die auf pattern passt, liefert keine Zeile. */
  const emptyFor = (pattern) => {
    const hook = { hits: 0 };
    hook.sql = new Proxy(sql, {
      apply(target, self, args) {
        const [strings] = args;
        if (strings?.raw && !hook.hits && pattern.test(strings.join('?'))) {
          hook.hits++;
          return Promise.resolve([]);
        }
        return Reflect.apply(target, self, args);
      },
    });
    return hook;
  };

  // Das Konto verschwindet NACH der Sitzungsprüfung, also erst für die Abfragen im Handler (13-IN-02)
  for (const [title, pattern, unlink] of [
    ['vor der Nutzerabfrage', /^select contact_id from users/, false],
    ['vor dem Schreiben', /^update users set name/, true],
  ]) {
    test(`PATCH me, Konto ${title} geloescht: 401 UNAUTHENTICATED`, async () => {
      const hook = emptyFor(pattern);
      app = makeApiApp({ sql: hook.sql });
      const { user, call } = await register();
      // Ohne Kontakt führt der Weg direkt zum update users
      if (unlink) await sql`update users set contact_id = null where id = ${user.id}`;
      const res = await call('/api/auth/me', json('PATCH', { name: 'Neu' }));
      assert.equal(hook.hits, 1);
      assert.equal(res.status, 401);
      assert.deepEqual(await res.json(), { error: { code: 'UNAUTHENTICATED' } });
    });
  }

  test('Ziel kommt nur aus der Sitzung, Zusatzfelder im Body wirken nicht', async () => {
    const other = await register({ ...OK, name: 'Fremd', email: 'fremd@example.de' });
    const { user, call } = await register();
    const res = await call('/api/auth/me', json('PATCH', { name: 'Neu', id: other.user.id, contactId: other.user.contactId, email: 'x@y.de' }));
    assert.equal(res.status, 200);
    assert.equal((await res.json()).user.email, OK.email);
    assert.equal((await state(user)).contactName, 'Neu');
    assert.deepEqual(await state(other.user), { userName: 'Fremd', contactName: 'Fremd', version: 1, log: 1 });
  });
});
