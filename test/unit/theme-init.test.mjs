import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const code = readFileSync(new URL('../../src/boot/theme-init.js', import.meta.url), 'utf8');

function run(store, { throwing = false, fixed = false } = {}) {
  const calls = { set: 0, remove: 0 };
  const appended = [];
  const root = { dataset: fixed ? { langFixed: '' } : {}, lang: fixed ? 'en' : 'de' };
  const localStorage = {
    getItem(k) {
      if (throwing) throw new Error('blocked');
      return store.has(k) ? store.get(k) : null;
    },
    setItem() { calls.set++; },
    removeItem() { calls.remove++; },
  };
  const document = {
    documentElement: root,
    head: { append: (e) => appended.push(e), appendChild: (e) => appended.push(e) },
    createElement: (tag) => ({ tagName: tag }),
  };
  vm.runInNewContext(code, { document, localStorage });
  return { root, calls, appended };
}

test('leerer Storage: keine Aenderung, kein Schreiben', () => {
  const r = run(new Map());
  assert.equal(r.root.dataset.theme, undefined);
  assert.equal(r.root.lang, 'de');
  assert.equal(r.calls.set + r.calls.remove, 0);
  assert.equal(r.appended.length, 0);
});

test('light und dark werden gesetzt', () => {
  assert.equal(run(new Map([['join.theme', 'light']])).root.dataset.theme, 'light');
  assert.equal(run(new Map([['join.theme', 'dark']])).root.dataset.theme, 'dark');
});

test('system setzt kein data-theme', () => {
  assert.equal(run(new Map([['join.theme', 'system']])).root.dataset.theme, undefined);
});

test('manipulierte Werte werden verworfen', () => {
  for (const bad of ['<img>', '../x', 'LIGHT']) {
    const r = run(new Map([['join.theme', bad], ['join.lang', bad]]));
    assert.equal(r.root.dataset.theme, undefined);
    assert.equal(r.root.lang, 'de');
    assert.equal(r.appended.length, 0);
  }
});

test('lang en setzt lang und genau einen modulepreload-Link', () => {
  const r = run(new Map([['join.lang', 'en']]));
  assert.equal(r.root.lang, 'en');
  assert.equal(r.appended.length, 1);
  assert.equal(r.appended[0].rel, 'modulepreload');
  assert.equal(r.appended[0].href, '/src/i18n/en.js');
});

test('werfender Storage: kein Fehler, keine Aenderung', () => {
  const r = run(new Map(), { throwing: true });
  assert.equal(r.root.dataset.theme, undefined);
  assert.equal(r.root.lang, 'de');
});

test('Dichte: Whitelist compact/comfortable, Fremdwert ignoriert', () => {
  assert.equal(run(new Map([['join.density', 'compact']])).root.dataset.density, 'compact');
  assert.equal(run(new Map([['join.density', 'comfortable']])).root.dataset.density, 'comfortable');
  assert.equal(run(new Map([['join.density', 'x']])).root.dataset.density, undefined);
  assert.equal(run(new Map([['join.density', 'compact']])).calls.set, 0);
});

test('data-lang-fixed: gespeicherte Sprache ueberschreibt lang nicht, Theme und Dichte gelten', () => {
  const r = run(new Map([['join.lang', 'de'], ['join.theme', 'dark'], ['join.density', 'compact']]), { fixed: true });
  assert.equal(r.root.lang, 'en');
  assert.equal(r.appended.length, 0);
  assert.equal(r.root.dataset.theme, 'dark');
  assert.equal(r.root.dataset.density, 'compact');
  const en = run(new Map([['join.lang', 'en']]), { fixed: true });
  assert.equal(en.appended.length, 0);
});
