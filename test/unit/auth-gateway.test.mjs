import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryRepository } from '../../src/data/memory-repository.js';
import { LocalAuthGateway, deleteDatabaseWait } from '../../src/app/auth/local-gateway.js';
import { createMemoryRegistry } from '../../src/app/auth/memory-registry.js';
import { SESSION_KEY } from '../../src/app/auth/session.js';

const fakeStore = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
};

function setup() {
  const registry = createMemoryRegistry();
  const repos = new Map();
  const storage = { local: fakeStore(), session: fakeStore() };
  const gw = new LocalAuthGateway({
    registry,
    storage,
    iterations: 1000,
    titles: () => ['A', 'B', 'C', 'D'],
    openRepo: async (id) => {
      if (!repos.has(id)) repos.set(id, createMemoryRepository());
      const r = repos.get(id);
      // close() des Gateways nicht durchreichen, damit der Test danach lesen kann
      return new Proxy(r, { get: (t, k) => (k === 'close' ? () => {} : typeof t[k] === 'function' ? t[k].bind(t) : t[k]) });
    },
  });
  return { gw, registry, repos, storage };
}

const user = { name: 'Anna Beispiel', email: 'a@example.com', password: 'passwort123' };

test('signUp legt Konto, Spalten, Self-Kontakt und Session an', async () => {
  const { gw, registry, repos, storage } = setup();
  const acc = await gw.signUp(user);
  assert.equal(acc.isGuest, false);
  const rec = await registry.get(acc.id);
  assert.equal(rec.kdf, 'PBKDF2-SHA256');
  assert.equal(rec.iterations, 1000);
  assert.ok(!('password' in rec));
  assert.ok(!JSON.stringify({ ...rec, salt: [...rec.salt], hash: [...rec.hash] }).includes(user.password));
  const repo = repos.get(acc.id);
  assert.equal((await repo.columns.list()).length, 4);
  const contacts = await repo.contacts.list();
  assert.equal(contacts.length, 1);
  assert.equal(await repo.meta.get('selfContactId'), contacts[0].id);
  assert.ok(storage.session.getItem(SESSION_KEY));
});

test('doppelte E-Mail case-insensitive: EMAIL_TAKEN', async () => {
  const { gw } = setup();
  await gw.signUp(user);
  await assert.rejects(gw.signUp({ ...user, email: 'A@Example.com' }), { code: 'EMAIL_TAKEN' });
});

test('logIn: richtig, falsch und unbekannt', async () => {
  const { gw, storage } = setup();
  await gw.signUp(user);
  await gw.logOut();
  const acc = await gw.logIn({ email: 'A@example.com', password: user.password, remember: true });
  assert.equal(acc.name, user.name);
  assert.ok(storage.local.getItem(SESSION_KEY));
  await assert.rejects(gw.logIn({ email: user.email, password: 'falschfalsch' }), { code: 'INVALID_CREDENTIALS' });
  await assert.rejects(gw.logIn({ email: 'x@example.com', password: 'falschfalsch' }), { code: 'INVALID_CREDENTIALS' });
});

test('currentAccount: kein Marker, Gast, verwaister Marker', async () => {
  const { gw, registry, storage } = setup();
  assert.equal(await gw.currentAccount(), null);
  await gw.logInGuest();
  assert.deepEqual(await gw.currentAccount(), { id: 'guest', name: 'Guest', email: '', isGuest: true });
  await gw.logOut();
  const acc = await gw.signUp(user);
  assert.equal((await gw.currentAccount()).id, acc.id);
  await registry.rename(acc.id, 'Neu');
  assert.equal((await gw.currentAccount()).name, 'Neu');
  storage.session.setItem(SESSION_KEY, JSON.stringify({ accountId: 'deleted-1' }));
  assert.equal(await gw.currentAccount(), null);
  assert.equal(storage.session.getItem(SESSION_KEY), null);
});

test('logOut loescht beide Marker, renameCurrent aendert Registry', async () => {
  const { gw, registry, storage } = setup();
  const acc = await gw.signUp(user);
  const r = await gw.renameCurrent('Bea');
  assert.equal(r.name, 'Bea');
  assert.equal((await registry.get(acc.id)).name, 'Bea');
  await gw.logOut();
  assert.equal(storage.session.getItem(SESSION_KEY), null);
  assert.equal(storage.local.getItem(SESSION_KEY), null);
});

test('CR-01: Passwort mit Astral-Zeichen (Codepoints <= 128) bleibt nach Signup login-fähig', async () => {
  const { gw } = setup();
  const pw = '😀'.repeat(70); // 70 Codepoints, length 140
  await gw.signUp({ ...user, password: pw });
  await gw.logOut();
  const acc = await gw.logIn({ email: user.email, password: pw });
  assert.equal(acc.email, user.email);
});

test('CR-01: signUp validiert Name und Passwort im Gateway', async () => {
  const { gw } = setup();
  await assert.rejects(gw.signUp({ ...user, name: '   ' }), { code: 'INVALID_INPUT' });
  await assert.rejects(gw.signUp({ ...user, password: 'kurz' }), { code: 'INVALID_INPUT' });
  await assert.rejects(gw.signUp({ ...user, password: 'x'.repeat(129) }), { code: 'INVALID_INPUT' });
});

test('WR-01: Fehler beim Seeding entfernt das Konto wieder (Wiederholung möglich)', async () => {
  const registry = createMemoryRegistry();
  const deleted = [];
  let fail = true;
  const gw = new LocalAuthGateway({
    registry,
    storage: { local: fakeStore(), session: fakeStore() },
    iterations: 1000,
    titles: () => ['A', 'B', 'C', 'D'],
    deleteDb: async (n) => { deleted.push(n); },
    openRepo: async () => {
      if (fail) throw new Error('quota');
      return createMemoryRepository();
    },
  });
  await assert.rejects(gw.signUp(user), /quota/);
  assert.equal(await registry.findByEmail('a@example.com'), undefined);
  assert.equal(deleted.length, 1);
  assert.match(deleted[0], /^join-/);
  fail = false;
  const acc = await gw.signUp(user);
  assert.equal(acc.email, user.email);
});

test('WR-01: signUp meldet STORAGE, wenn die Session nicht geschrieben werden kann', async () => {
  const broken = { getItem: () => null, setItem: () => { throw new Error('quota'); }, removeItem: () => {} };
  const gw = new LocalAuthGateway({
    registry: createMemoryRegistry(),
    storage: { local: broken, session: broken },
    iterations: 1000,
    titles: () => ['A', 'B', 'C', 'D'],
    openRepo: async () => createMemoryRepository(),
  });
  await assert.rejects(gw.signUp(user), { code: 'STORAGE' });
});

test('WR-02: logIn und logInGuest melden STORAGE, wenn die Session nicht geschrieben werden kann', async () => {
  const { gw, storage } = setup();
  await gw.signUp(user);
  await gw.logOut();
  storage.session.setItem = () => { throw new Error('quota'); };
  storage.local.setItem = () => { throw new Error('quota'); };
  await assert.rejects(gw.logIn({ email: user.email, password: user.password }), { code: 'STORAGE' });
  await assert.rejects(gw.logInGuest(), { code: 'STORAGE' });
});

function guestSetup({ openFails = () => false } = {}) {
  const repos = new Map();
  const deleted = [];
  const gw = new LocalAuthGateway({
    registry: createMemoryRegistry(),
    storage: { local: fakeStore(), session: fakeStore() },
    iterations: 1000,
    titles: () => ['A', 'B', 'C', 'D'],
    deleteDb: async (n) => { deleted.push(n); repos.delete('guest'); },
    openRepo: async (id) => {
      if (openFails()) throw new Error('blocked');
      if (!repos.has(id)) repos.set(id, createMemoryRepository());
      const r = repos.get(id);
      return new Proxy(r, { get: (t, k) => (k === 'close' ? () => {} : typeof t[k] === 'function' ? t[k].bind(t) : t[k]) });
    },
  });
  return { gw, repos, deleted };
}

test('WR-03: vorübergehender Öffnungsfehler löscht bestehende Gastdaten nicht', async () => {
  let fail = false;
  const { gw, deleted } = guestSetup({ openFails: () => fail });
  await gw.logInGuest();
  fail = true;
  await assert.rejects(gw.logInGuest(), { code: 'STORAGE' });
  assert.deepEqual(deleted, []);
});

test('WR-03: Teil-Seed (demoSeeded fehlt) setzt die Gast-DB zurück und wiederholt', async () => {
  const { gw, repos, deleted } = guestSetup();
  const partial = createMemoryRepository();
  // Seed bricht am Ende ab (demoSeeded wird nie gesetzt) -> Teil-Seed
  partial.meta.set = async () => { throw new Error('quota'); };
  repos.set('guest', partial);
  const acc = await gw.logInGuest();
  assert.equal(acc.isGuest, true);
  assert.deepEqual(deleted, ['join-guest']);
  assert.equal(await repos.get('guest').meta.get('demoSeeded'), true);
});

function deleteSetup({ dbFails = false, registryFails = false } = {}) {
  const log = [];
  const registry = createMemoryRegistry();
  const origRemove = registry.remove.bind(registry);
  registry.remove = async (id) => { log.push('registry'); if (registryFails) throw new Error('reg'); return origRemove(id); };
  const storage = { local: fakeStore(), session: fakeStore() };
  const gw = new LocalAuthGateway({
    registry,
    storage,
    iterations: 1000,
    titles: () => ['A', 'B', 'C', 'D'],
    deleteDb: async (n) => { log.push('db:' + n); if (dbFails) throw new Error('db'); },
    openRepo: async () => createMemoryRepository(),
  });
  return { gw, registry, storage, log };
}

test('deleteAccount ohne Session: INVALID_CREDENTIALS, nichts gelöscht', async () => {
  const { gw, log } = deleteSetup();
  await assert.rejects(gw.deleteAccount(), { code: 'INVALID_CREDENTIALS' });
  assert.deepEqual(log, []);
});

test('deleteAccount: Reihenfolge DB, Registry, Session; Merker weg, Prefs bleiben', async () => {
  const { gw, registry, storage, log } = deleteSetup();
  const acc = await gw.signUp(user);
  storage.local.setItem('join.lastExport.' + acc.id, '2026-01-01T00:00:00.000Z');
  storage.local.setItem('join.exportReminder.' + acc.id, '2026-02-01T00:00:00.000Z');
  for (const k of ['join.theme', 'join.lang', 'join.density', 'join.shortcuts']) storage.local.setItem(k, 'x');
  await gw.deleteAccount();
  assert.deepEqual(log, ['db:join-' + acc.id, 'registry']);
  assert.equal(await gw.currentAccount(), null);
  assert.equal(await registry.get(acc.id), undefined);
  assert.equal(storage.local.getItem('join.lastExport.' + acc.id), null);
  assert.equal(storage.local.getItem('join.exportReminder.' + acc.id), null);
  for (const k of ['join.theme', 'join.lang', 'join.density', 'join.shortcuts']) assert.equal(storage.local.getItem(k), 'x');
});

test('deleteAccount: DB-Fehler -> STORAGE, Konto und Session bleiben', async () => {
  const { gw, registry, storage, log } = deleteSetup({ dbFails: true });
  const acc = await gw.signUp(user);
  await assert.rejects(gw.deleteAccount(), { code: 'STORAGE' });
  assert.deepEqual(log, ['db:join-' + acc.id]);
  assert.ok(await registry.get(acc.id));
  assert.ok(storage.session.getItem(SESSION_KEY));
});

test('deleteAccount: Registry-Fehler wird weitergereicht, Session bleibt', async () => {
  const { gw, storage } = deleteSetup({ registryFails: true });
  await gw.signUp(user);
  await assert.rejects(gw.deleteAccount(), /reg/);
  assert.ok(storage.session.getItem(SESSION_KEY));
});

test('WR-03: Tombstone vor der DB-Löschung, paralleler Reload findet kein Konto mehr', async () => {
  const { gw, registry, storage } = deleteSetup();
  const acc = await gw.signUp(user);
  const marker = storage.session.getItem(SESSION_KEY);
  let seenDuringDelete;
  gw.deleteDb = async () => {
    seenDuringDelete = (await registry.get(acc.id))?.deleting;
    storage.session.setItem(SESSION_KEY, marker);
    assert.equal(await gw.currentAccount(), null);
    storage.session.setItem(SESSION_KEY, marker);
  };
  await gw.deleteAccount();
  assert.equal(seenDuringDelete, true);
  assert.equal(await registry.get(acc.id), undefined);
});

test('WR-03: DB-Fehler nimmt den Tombstone zurück', async () => {
  const { gw, registry } = deleteSetup({ dbFails: true });
  const acc = await gw.signUp(user);
  await assert.rejects(gw.deleteAccount(), { code: 'STORAGE' });
  assert.equal((await registry.get(acc.id)).deleting, undefined);
});

test('WR-03: liegengebliebener Tombstone wird bei Login aufgeräumt, Signup mit gleicher E-Mail möglich', async () => {
  const { gw, registry, log } = deleteSetup();
  const acc = await gw.signUp(user);
  await registry.setDeleting(acc.id, true);
  await assert.rejects(gw.logIn(user), { code: 'INVALID_CREDENTIALS' });
  assert.equal(await registry.get(acc.id), undefined);
  assert.ok(log.includes('db:join-' + acc.id));
  const again = await gw.signUp(user);
  assert.ok(again.id);
});

test('deleteAccount Gast: DB gelöscht, Registry unberührt, Session weg', async () => {
  const { gw, storage, log } = deleteSetup();
  await gw.logInGuest();
  await gw.deleteAccount();
  assert.deepEqual(log, ['db:join-guest']);
  assert.equal(storage.session.getItem(SESSION_KEY), null);
});

test('deleteDatabaseWait: blocked dann success löst auf', async () => {
  const idb = { deleteDatabase: () => { const r = {}; setTimeout(() => { r.onblocked(); setTimeout(() => r.onsuccess(), 5); }, 1); return r; } };
  await deleteDatabaseWait('x', { idb, timeout: 500 });
});

test('deleteDatabaseWait: Timeout lehnt nicht ab, meldet einmal onWaiting und wartet auf success (WR-02)', async () => {
  let waiting = 0;
  const idb = { deleteDatabase: () => { const r = {}; setTimeout(() => { r.onblocked(); setTimeout(() => r.onsuccess(), 40); }, 1); return r; } };
  await deleteDatabaseWait('x', { idb, timeout: 10, onWaiting: () => { waiting++; } });
  assert.equal(waiting, 1);
});

test('deleteDatabaseWait: onerror lehnt ab', async () => {
  const idb = { deleteDatabase: () => { const r = { error: new Error('boom') }; setTimeout(() => r.onerror(), 1); return r; } };
  await assert.rejects(deleteDatabaseWait('x', { idb, timeout: 500 }), /boom/);
});

test('Registry öffnet erst bei Bedarf und nur einmal', async () => {
  let opened = 0;
  const registry = createMemoryRegistry();
  const gw = new LocalAuthGateway({
    openRegistry: async () => { opened++; return registry; },
    storage: { local: fakeStore(), session: fakeStore() },
    iterations: 1000,
    titles: () => ['A', 'B', 'C', 'D'],
    openRepo: async () => createMemoryRepository(),
  });
  assert.equal(await gw.currentAccount(), null);
  await gw.logInGuest();
  await gw.currentAccount();
  await gw.logOut();
  assert.equal(opened, 0);
  await assert.rejects(gw.logIn(user), { code: 'INVALID_CREDENTIALS' });
  assert.equal(opened, 1);
  await gw.signUp(user);
  await gw.logIn(user);
  assert.equal(opened, 1);
});

test('Registry: fehlgeschlagenes Öffnen wird beim nächsten Aufruf wiederholt', async () => {
  let fail = true;
  const registry = createMemoryRegistry();
  const gw = new LocalAuthGateway({
    openRegistry: async () => {
      if (fail) throw new Error('blocked');
      return registry;
    },
    storage: { local: fakeStore(), session: fakeStore() },
    iterations: 1000,
    titles: () => ['A', 'B', 'C', 'D'],
    openRepo: async () => createMemoryRepository(),
  });
  await assert.rejects(gw.logIn(user), /blocked/);
  fail = false;
  await assert.rejects(gw.logIn(user), { code: 'INVALID_CREDENTIALS' });
});
