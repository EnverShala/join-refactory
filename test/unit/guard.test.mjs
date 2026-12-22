import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const code = readFileSync(new URL('../../src/boot/guard.js', import.meta.url), 'utf8');
const GOOD = '{"accountId":"abc-1"}';

function run(mode, { local, session, path = '/board', search = '?x=1' } = {}) {
  const replaced = [];
  const listeners = {};
  const root = { dataset: {} };
  const store = (v) => ({ getItem: () => (v ?? null) });
  const ctx = {
    document: { documentElement: root, querySelector: () => (mode ? { content: mode } : null) },
    location: { pathname: path, search, replace: (u) => replaced.push(u) },
    localStorage: store(local),
    sessionStorage: store(session),
    window: { addEventListener: (n, f) => { listeners[n] = f; } },
  };
  vm.runInNewContext(code, ctx);
  return { replaced, root, listeners };
}

test('protected ohne Marker: Redirect nach /login?next', () => {
  const r = run('protected');
  assert.deepEqual(r.replaced, ['/login?next=' + encodeURIComponent('/board?x=1')]);
  assert.equal(r.root.dataset.guard, 'redirect');
});

test('protected mit Marker (local oder session): pending', () => {
  for (const o of [{ local: GOOD }, { session: GOOD }]) {
    const r = run('protected', o);
    assert.deepEqual(r.replaced, []);
    assert.equal(r.root.dataset.guard, 'pending');
  }
});

test('public-only: Marker -> /dashboard, ohne Marker kein Redirect', () => {
  assert.deepEqual(run('public-only', { local: GOOD }).replaced, ['/dashboard']);
  assert.deepEqual(run('public-only').replaced, []);
});

test('root: Marker -> /dashboard, sonst /login', () => {
  assert.deepEqual(run('root', { session: GOOD }).replaced, ['/dashboard']);
  assert.deepEqual(run('root').replaced, ['/login']);
});

test('ungueltiger Marker zaehlt als keiner', () => {
  for (const bad of ['{"accountId":"../x"}', '{x', '{"accountId":"A"}']) {
    assert.equal(run('protected', { local: bad }).root.dataset.guard, 'redirect', bad);
  }
});

test('pageshow persisted prueft erneut', () => {
  const r = run('protected', { local: GOOD });
  assert.equal(r.replaced.length, 0);
  r.listeners.pageshow({ persisted: false });
  assert.equal(r.replaced.length, 0);
});
