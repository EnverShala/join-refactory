import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.document = { documentElement: {} };
const { evictionTargets, createOnce } = await import('../../src/ui/toast.js');

test('evictionTargets zaehlt nur den Ueberhang', () => {
  assert.equal(evictionTargets(3, 3), 0);
  assert.equal(evictionTargets(4, 3), 1);
  assert.equal(evictionTargets(6, 3), 3);
  assert.equal(evictionTargets(0, 3), 0);
});

test('createOnce ruft hoechstens einmal auf', () => {
  const calls = [];
  const once = createOnce((r) => calls.push(r));
  once('action');
  once('evicted');
  assert.deepEqual(calls, ['action']);
});
