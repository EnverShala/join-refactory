import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';
import { apiFetch, loginAs, makeApiApp } from './helpers/api.mjs';
import { truncateAuth } from './helpers/auth.mjs';
import { resetDb } from './helpers/pg-repo.mjs';

describe('Verknüpfte Kontakte: Löschschutz und Liste (DB)', { skip: await dbSkipReason() }, () => {
  let db;
  let sql;
  let app;
  let ada;
  let bob;
  let adaContact;
  let bobContact;
  before(async () => { db = await createTestDb(); sql = db.sql; });
  after(async () => { await db?.drop(); });
  beforeEach(async () => {
    await resetDb(sql);
    await truncateAuth(sql);
    app = makeApiApp({ sql });
    ada = apiFetch(app, await loginAs(app, { name: 'Ada', email: 'ada@example.org' }));
    bob = apiFetch(app, await loginAs(app, { name: 'Bob', email: 'bob@example.org' }));
    adaContact = await contactIdOf(ada);
    bobContact = await contactIdOf(bob);
  });

  const contactIdOf = async (call) => (await (await call('/api/auth/me')).json()).user.contactId;
  async function call(user, method, path, body) {
    const res = await user(path, {
      method,
      // Auch DELETE ohne Body braucht den JSON-Content-Type (CSRF-Schutz)
      headers: method === 'GET' ? {} : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  }
  const count = async (table) => (await sql`select count(*)::int as n from ${sql(table)}`)[0].n;
  const freeContact = async () => (await call(ada, 'POST', '/api/contacts', { name: 'Kim' })).body.data;

  test('verknüpften Kontakt löschen: 409 CONTACT_LINKED, nichts ändert sich', async () => {
    const before = (await call(ada, 'GET', `/api/contacts/${adaContact}`)).body;
    const logBefore = await count('change_log');
    for (const user of [bob, ada]) {
      const res = await call(user, 'DELETE', `/api/contacts/${adaContact}`);
      assert.equal(res.status, 409);
      assert.equal(res.body.error.code, 'CONTACT_LINKED');
    }
    assert.deepEqual((await call(ada, 'GET', `/api/contacts/${adaContact}`)).body, before);
    assert.equal(await count('undo_log'), 0);
    assert.equal(await count('change_log'), logBefore);
  });

  test('verknüpften Kontakt bearbeiten bleibt erlaubt', async () => {
    const res = await call(bob, 'PATCH', `/api/contacts/${adaContact}`, { phone: '0123', version: 1 });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.phone, '0123');
    assert.equal(res.body.data.version, 2);
  });

  test('E-Mail eines verknüpften Kontakts ändern: 409 CONTACT_LINKED, gleiche E-Mail bleibt erlaubt', async () => {
    const logBefore = await count('change_log');
    for (const user of [bob, ada]) {
      const res = await call(user, 'PATCH', `/api/contacts/${adaContact}`, { email: 'neu@example.org', version: 1 });
      assert.equal(res.status, 409, JSON.stringify(res.body));
      assert.equal(res.body.error.code, 'CONTACT_LINKED');
    }
    assert.equal(await count('change_log'), logBefore);
    assert.equal((await call(ada, 'GET', `/api/contacts/${adaContact}`)).body.email, 'ada@example.org');
    const same = await call(bob, 'PATCH', `/api/contacts/${adaContact}`, { email: ' Ada@Example.org ', phone: '1', version: 1 });
    assert.equal(same.status, 200, JSON.stringify(same.body));
  });

  test('Name eines verknüpften Kontakts ändern: wird in den Kontonamen gespiegelt', async () => {
    const res = await call(bob, 'PATCH', `/api/contacts/${adaContact}`, { name: 'Ada Lovelace', version: 1 });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal((await (await ada('/api/auth/me')).json()).user.name, 'Ada Lovelace');
    const tooLong = await call(bob, 'PATCH', `/api/contacts/${adaContact}`, { name: 'x'.repeat(61), version: 2 });
    assert.equal(tooLong.status, 422, JSON.stringify(tooLong.body));
    assert.equal(tooLong.body.error.code, 'VALIDATION');
    assert.equal((await (await ada('/api/auth/me')).json()).user.name, 'Ada Lovelace');
    assert.equal((await call(ada, 'GET', `/api/contacts/${adaContact}`)).body.name, 'Ada Lovelace');
  });

  test('unverknüpften Kontakt löschen wie bisher, mit Undo-Eintrag', async () => {
    const kim = await freeContact();
    const res = await call(bob, 'DELETE', `/api/contacts/${kim.id}`);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.ok(res.body.data.undoId);
    assert.equal(await count('undo_log'), 1);
  });

  test('GET /api/contacts/linked nennt nur die Kontakte mit Konto', async () => {
    const kim = await freeContact();
    const res = await call(bob, 'GET', '/api/contacts/linked');
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.deepEqual(Object.keys(res.body), ['ids']);
    assert.deepEqual([...res.body.ids].sort(), [adaContact, bobContact].sort());
    assert.ok(!res.body.ids.includes(kim.id));
  });

  test('GET /api/contacts/linked ohne Sitzung: 401', async () => {
    assert.equal((await app.request('/api/contacts/linked')).status, 401);
  });

  test('Kontakte und Snapshot tragen kein Feld linked', async () => {
    const list = (await call(ada, 'GET', '/api/contacts')).body;
    const snapshot = (await call(ada, 'GET', '/api/snapshot')).body;
    for (const contact of [...list, ...snapshot.contacts]) assert.ok(!('linked' in contact));
  });

  test('Nicht-UUID im Pfad: 404 wie bei anderen Entitäten, nie 500', async () => {
    const contacts = await call(ada, 'DELETE', '/api/contacts/keine-uuid');
    const labels = await call(ada, 'DELETE', '/api/labels/keine-uuid');
    assert.equal(contacts.status, 404);
    assert.equal(contacts.status, labels.status);
  });
});
