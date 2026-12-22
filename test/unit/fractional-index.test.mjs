import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isValidKey, keyBetween, keysBetween } from '../../src/data/fractional-index.js';

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

test('Referenzwerte der Originalbibliothek', () => {
  assert.equal(keyBetween(null, null), 'a0');
  assert.equal(keyBetween(null, 'a0'), 'Zz');
  assert.equal(keyBetween('a0', null), 'a1');
  assert.equal(keyBetween('a0', 'a1'), 'a0V');
  assert.equal(keyBetween('a0V', 'a1'), 'a0l');
  assert.equal(keyBetween('Zz', 'a0'), 'ZzV');
  assert.equal(keyBetween('az', null), 'b00');
  assert.equal(keyBetween('Zz', null), 'a0');
});

test('keysBetween', () => {
  assert.deepEqual(keysBetween('a0', 'a2', 2), ['a0V', 'a1']);
  assert.deepEqual(keysBetween(null, null, 0), []);
  const k = keysBetween(null, null, 10);
  assert.deepEqual([...k].sort(cmp), k);
});

test('ungültige Eingaben werfen', () => {
  assert.throws(() => keyBetween('a1', 'a0'));
  assert.throws(() => keyBetween('a00', null));
});

test('5000 zufällige Einfügungen bleiben sortiert und eindeutig', () => {
  let seed = 12345;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  /** @type {string[]} */
  const list = [];
  for (let n = 0; n < 5000; n++) {
    const pos = Math.floor(rnd() * (list.length + 1));
    list.splice(pos, 0, keyBetween(list[pos - 1] ?? null, list[pos] ?? null));
  }
  assert.deepEqual([...list].sort(cmp), list);
  assert.equal(new Set(list).size, list.length);
});

test('200-faches Anhängen und Voranstellen terminiert und bleibt sortiert', () => {
  /** @type {string[]} */
  const tail = ['a0'];
  for (let i = 0; i < 200; i++) tail.push(keyBetween(tail[tail.length - 1], null));
  assert.deepEqual([...tail].sort(cmp), tail);
  const head = ['a0'];
  for (let i = 0; i < 200; i++) head.unshift(keyBetween(null, head[0]));
  assert.deepEqual([...head].sort(cmp), head);
  assert.equal(new Set(head).size, head.length);
});

test('isValidKey entspricht der Prüfung in keyBetween', () => {
  for (const k of ['a0', 'a5', 'Zz', 'b00V', keyBetween(null, null)]) assert.equal(isValidKey(k), true, k);
  for (const k of ['0', 'A', 'b', 'a10', 'A' + '0'.repeat(26)]) {
    assert.equal(isValidKey(k), false, k);
    assert.throws(() => keyBetween(k, null));
  }
});
