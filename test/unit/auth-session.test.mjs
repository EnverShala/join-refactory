import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readSession, writeSession, clearSession, safeNext, SESSION_KEY } from '../../src/app/auth/session.js';

const fake = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m };
};
const O = 'http://localhost:4173';

test('remember:true schreibt in local und leert session', () => {
  const s = { local: fake(), session: fake() };
  s.session.setItem(SESSION_KEY, '{"accountId":"old"}');
  writeSession({ accountId: 'abc-1' }, { remember: true, ...s });
  assert.equal(s.local.m.has(SESSION_KEY), true);
  assert.equal(s.session.m.has(SESSION_KEY), false);
  assert.deepEqual(readSession(s), { accountId: 'abc-1' });
});

test('remember:false schreibt in session und leert local', () => {
  const s = { local: fake(), session: fake() };
  s.local.setItem(SESSION_KEY, '{"accountId":"old"}');
  writeSession({ accountId: 'guest' }, { remember: false, ...s });
  assert.equal(s.session.m.has(SESSION_KEY), true);
  assert.equal(s.local.m.has(SESSION_KEY), false);
});

test('Server-Modus wird mitgeschrieben und gelesen', () => {
  const s = { local: fake(), session: fake() };
  writeSession({ accountId: 'abc-1', mode: 'server' }, { remember: true, ...s });
  assert.deepEqual(readSession(s), { accountId: 'abc-1', mode: 'server' });
});

test('ohne mode bleibt der Marker ohne mode', () => {
  const s = { local: fake(), session: fake() };
  writeSession({ accountId: 'abc-1' }, { remember: true, ...s });
  assert.equal(s.local.m.get(SESSION_KEY), '{"accountId":"abc-1"}');
});

test('nur mode "server" wird akzeptiert', () => {
  for (const mode of ['evil', 5]) {
    const s = { local: fake(), session: fake() };
    s.local.setItem(SESSION_KEY, JSON.stringify({ accountId: 'abc-1', mode }));
    assert.deepEqual(readSession(s), { accountId: 'abc-1' }, String(mode));
  }
});

test('readSession verwirft kaputtes JSON und ungueltige IDs', () => {
  for (const bad of ['{x', '{"accountId":"../x"}', '{"accountId":"A"}', '{"accountId":5}', 'null', '{"accountId":""}']) {
    const s = { local: fake(), session: fake() };
    s.local.setItem(SESSION_KEY, bad);
    assert.equal(readSession(s), null, bad);
  }
});

test('readSession mit gesperrtem Storage liefert null', () => {
  const boom = { getItem() { throw new Error('x'); }, setItem() {}, removeItem() {} };
  assert.equal(readSession({ local: boom, session: boom }), null);
});

test('clearSession entfernt beide', () => {
  const s = { local: fake(), session: fake() };
  s.local.setItem(SESSION_KEY, '{"accountId":"a"}');
  s.session.setItem(SESSION_KEY, '{"accountId":"a"}');
  clearSession(s);
  assert.equal(readSession(s), null);
});

test('safeNext erlaubt Allowlist-Pfade samt Query', () => {
  assert.equal(safeNext('/contacts?contact=x', O), '/contacts?contact=x');
  assert.equal(safeNext('/board', O), '/board');
});

test('safeNext weist Angriffsstrings ab', () => {
  for (const bad of ['//evil.com', '/\\evil.com', 'https://x.test/board', 'javascript:alert(1)', '/unbekannt', '', null, undefined]) {
    assert.equal(safeNext(bad, O), '/dashboard', String(bad));
  }
});
