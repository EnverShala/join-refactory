import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  DRAFT_KEY, clearDraft, discardForeignDraft, expireSession, holdSessionExpiry, loginUrlFor, registerDraftProvider, resetSessionExpiryForTests, saveDraft, takeDraft,
} from '../../src/app/session-expiry.js';

const fakeStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
};
const locked = () => ({
  getItem() { throw new Error('gesperrt'); },
  setItem() { throw new Error('gesperrt'); },
  removeItem() { throw new Error('gesperrt'); },
});

const DRAFT = { kind: 'task', id: 't1', columnId: 'c1', baseVersion: 3, fields: { title: 'Titel' }, hadNewImages: false };

/** Fakes für expireSession mit Protokoll der Aufrufreihenfolge. */
function fakes({ drafts = [DRAFT], marker = { accountId: 'a', mode: 'server' } } = {}) {
  const log = [];
  const storage = fakeStorage();
  const setItem = storage.setItem;
  storage.setItem = (k, v) => { log.push('save'); setItem(k, v); };
  return {
    log,
    storage,
    session: {
      readSession: () => marker,
      clearSession: () => { log.push('clear'); marker = null; },
    },
    location: { pathname: '/board', search: '?task=abc', replace: (url) => log.push(`replace ${url}`) },
    providers: drafts.map((d, i) => () => { log.push(`provider ${i}`); return d; }),
  };
}

beforeEach(() => resetSessionExpiryForTests());

test('loginUrlFor kodiert Pfad und Query und hängt reason=expired an', () => {
  assert.equal(loginUrlFor({ pathname: '/board', search: '?task=abc' }), '/login?next=%2Fboard%3Ftask%3Dabc&reason=expired');
});

test('die erste 401 gewinnt: Provider, clearSession und replace laufen genau einmal', () => {
  const f = fakes();
  expireSession(f);
  expireSession(f);
  assert.deepEqual(f.log, ['provider 0', 'save', 'clear', 'replace /login?next=%2Fboard%3Ftask%3Dabc&reason=expired']);
});

test('der gespeicherte Entwurf trägt Konto, Pfad und Zeitpunkt', () => {
  const f = fakes();
  expireSession(f);
  const saved = JSON.parse(f.storage.getItem(DRAFT_KEY));
  assert.equal(saved.accountId, 'a');
  assert.equal(saved.path, '/board');
  assert.equal(saved.baseVersion, 3);
  assert.deepEqual(saved.fields, { title: 'Titel' });
  assert.ok(saved.savedAt);
});

test('der erste Entwurf ungleich null zählt, ein werfender Provider hält nichts auf', () => {
  const f = fakes({ drafts: [null, { ...DRAFT, id: 't2' }, { ...DRAFT, id: 't3' }] });
  f.providers.unshift(() => { throw new Error('kaputt'); });
  expireSession(f);
  assert.equal(JSON.parse(f.storage.getItem(DRAFT_KEY)).id, 't2');
  assert.equal(f.log.includes('provider 2'), false);
});

test('Provider liefert null: kein Eintrag, Weiterleitung trotzdem', () => {
  const f = fakes({ drafts: [null] });
  expireSession(f);
  assert.equal(f.storage.m.size, 0);
  assert.equal(f.log.at(-1), 'replace /login?next=%2Fboard%3Ftask%3Dabc&reason=expired');
});

test('ohne bekanntes Konto wird nichts gesichert', () => {
  const f = fakes({ marker: null });
  expireSession(f);
  assert.equal(f.storage.m.size, 0);
});

test('registrierte Provider werden abgefragt, abgemeldete nicht mehr', () => {
  const off = registerDraftProvider(() => ({ ...DRAFT, id: 'alt' }), { accountId: 'a' });
  off();
  registerDraftProvider(() => DRAFT, { accountId: 'a' });
  const f = fakes();
  expireSession({ ...f, providers: undefined });
  assert.equal(JSON.parse(f.storage.getItem(DRAFT_KEY)).id, 't1');
});

test('das Konto bei der Registrierung gilt, auch wenn der Marker inzwischen fehlt oder gewechselt hat', () => {
  for (const marker of [null, { accountId: 'b', mode: 'server' }]) {
    resetSessionExpiryForTests();
    registerDraftProvider(() => DRAFT, { accountId: 'a' });
    const f = fakes({ marker });
    expireSession({ ...f, providers: undefined });
    assert.equal(JSON.parse(f.storage.getItem(DRAFT_KEY)).accountId, 'a');
  }
});

test('saveDraft schreibt unter join.draft und verwirft Bytes', () => {
  const storage = fakeStorage();
  saveDraft({
    accountId: 'a', path: '/board', ...DRAFT, hadNewImages: true,
    fields: {
      title: 'Titel', dueDate: null, assigneeIds: ['u1'], subtasks: [{ id: 's', title: 'x', done: false }],
      image: new Blob(['abc']), file: new File(['abc'], 'a.png'), files: [new Blob(['x'])], bytes: new Uint8Array([1, 2]), buffer: new ArrayBuffer(4),
    },
  }, { storage });
  assert.equal(DRAFT_KEY, 'join.draft');
  const saved = JSON.parse(storage.getItem(DRAFT_KEY));
  assert.equal(saved.hadNewImages, true);
  assert.deepEqual(saved.fields, {
    title: 'Titel', dueDate: null, assigneeIds: ['u1'], subtasks: [{ id: 's', title: 'x', done: false }], files: [],
  });
});

test('takeDraft liefert den Entwurf genau einmal', () => {
  const storage = fakeStorage();
  saveDraft({ accountId: 'a', path: '/board', ...DRAFT }, { storage });
  assert.equal(takeDraft({ accountId: 'a', path: '/board' }, { storage })?.id, 't1');
  assert.equal(storage.m.size, 0);
  assert.equal(takeDraft({ accountId: 'a', path: '/board' }, { storage }), null);
});

test('takeDraft verwirft bei anderem Konto, Gast oder anderem Pfad', () => {
  for (const wanted of [{ accountId: 'b', path: '/board' }, { accountId: 'guest', path: '/board' }, { accountId: 'a', path: '/contacts' }]) {
    const storage = fakeStorage();
    saveDraft({ accountId: 'a', path: '/board', ...DRAFT }, { storage });
    assert.equal(takeDraft(wanted, { storage }), null);
    assert.equal(storage.m.size, 0);
  }
});

test('takeDraft verwirft unlesbare Einträge', () => {
  for (const raw of ['{kaputt', 'null', '42']) {
    const storage = fakeStorage();
    storage.setItem(DRAFT_KEY, raw);
    assert.equal(takeDraft({ accountId: 'a', path: '/board' }, { storage }), null);
    assert.equal(storage.m.size, 0);
  }
});

test('clearDraft entfernt den Eintrag', () => {
  const storage = fakeStorage();
  saveDraft({ accountId: 'a', path: '/board', ...DRAFT }, { storage });
  clearDraft({ storage });
  assert.equal(storage.m.size, 0);
});

test('gesperrter Storage führt zu keiner Ausnahme, die Weiterleitung läuft', () => {
  const storage = locked();
  assert.doesNotThrow(() => saveDraft({ accountId: 'a', path: '/board', ...DRAFT }, { storage }));
  assert.equal(takeDraft({ accountId: 'a', path: '/board' }, { storage }), null);
  assert.doesNotThrow(() => clearDraft({ storage }));
  const f = fakes();
  assert.doesNotThrow(() => expireSession({ ...f, storage }));
  assert.equal(f.log.at(-1), 'replace /login?next=%2Fboard%3Ftask%3Dabc&reason=expired');
});

test('während des Abmeldens löst eine 401 weder Umleitung noch Entwurf aus', () => {
  const f = fakes();
  holdSessionExpiry();
  expireSession(f);
  expireSession(f);
  assert.deepEqual(f.log, []);
});

test('scheitert das Abmelden, wird die zurückgehaltene 401 genau einmal nachgeholt', () => {
  const f = fakes();
  const release = holdSessionExpiry();
  expireSession(f);
  release();
  release();
  assert.deepEqual(f.log, ['provider 0', 'save', 'clear', 'replace /login?next=%2Fboard%3Ftask%3Dabc&reason=expired']);
});

test('Freigabe ohne zurückgehaltene 401 bleibt folgenlos, die nächste 401 wirkt wieder', () => {
  const f = fakes();
  holdSessionExpiry()();
  assert.deepEqual(f.log, []);
  expireSession(f);
  assert.equal(f.log.at(-1), 'replace /login?next=%2Fboard%3Ftask%3Dabc&reason=expired');
});

test('pendingId übersteht Sichern und Wiederherstellen, auch als null (IN-08)', () => {
  for (const pendingId of ['x', null]) {
    const storage = fakeStorage();
    saveDraft({ accountId: 'a', path: '/board', ...DRAFT, id: null, pendingId }, { storage });
    assert.equal(takeDraft({ accountId: 'a', path: '/board' }, { storage })?.pendingId, pendingId);
  }
});

test('expireSession sichert die pendingId des Providers mit (IN-08)', () => {
  const f = fakes({ drafts: [{ ...DRAFT, id: null, pendingId: 'x' }] });
  expireSession(f);
  assert.equal(JSON.parse(f.storage.getItem(DRAFT_KEY)).pendingId, 'x');
});

test('discardForeignDraft entfernt den Entwurf eines anderen Kontos (IN-05)', () => {
  const storage = fakeStorage();
  saveDraft({ accountId: 'a', path: '/board', ...DRAFT }, { storage });
  assert.equal(discardForeignDraft('b', { storage }), true);
  assert.equal(storage.m.size, 0);
});

test('discardForeignDraft lässt den eigenen Entwurf liegen', () => {
  const storage = fakeStorage();
  saveDraft({ accountId: 'a', path: '/board', ...DRAFT }, { storage });
  assert.equal(discardForeignDraft('a', { storage }), false);
  assert.equal(takeDraft({ accountId: 'a', path: '/board' }, { storage })?.id, 't1');
});

test('discardForeignDraft ohne Entwurf oder mit gesperrtem Storage liefert false', () => {
  assert.equal(discardForeignDraft('a', { storage: fakeStorage() }), false);
  assert.equal(discardForeignDraft('a', { storage: locked() }), false);
});
