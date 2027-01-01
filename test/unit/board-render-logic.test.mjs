import { test } from 'node:test';
import assert from 'node:assert/strict';
import { subtaskProgress, avatarOverflow, labelOverflow, assigneeNames } from '../../src/board/card-logic.js';
import { changeAction } from '../../src/board/controller.js';

test('subtaskProgress', () => {
  assert.deepEqual(subtaskProgress({ subtasks: [{ done: true }, { done: false }] }), { done: 1, total: 2 });
  assert.deepEqual(subtaskProgress({}), { done: 0, total: 0 });
});

test('avatarOverflow und labelOverflow', () => {
  assert.deepEqual(avatarOverflow(['a', 'b', 'c', 'd', 'e'], 3), { visible: ['a', 'b', 'c'], rest: 2 });
  assert.deepEqual(avatarOverflow(['a'], 3), { visible: ['a'], rest: 0 });
  assert.deepEqual(labelOverflow(['a', 'b', 'c', 'd']), { visible: ['a', 'b', 'c'], rest: 1 });
});

test('assigneeNames: Intl.ListFormat mit „N weitere“ (270101-kiq)', () => {
  const de = (/** @type {number} */ n) => `${n} weitere`;
  const en = (/** @type {number} */ n) => `${n} more`;
  assert.equal(assigneeNames([], 'de', de), '');
  assert.equal(assigneeNames(['Anna'], 'de', de), 'Anna');
  assert.equal(assigneeNames(['Anna', 'Ben'], 'de', de), 'Anna und Ben');
  assert.equal(assigneeNames(['Anna', 'Ben', 'Clara'], 'de', de), 'Anna, Ben und Clara');
  assert.equal(assigneeNames(['Anna', 'Ben', 'Clara', 'Dora', 'Emil'], 'de', de), 'Anna, Ben, Clara und 2 weitere');
  assert.equal(assigneeNames(['Anna', 'Ben', 'Clara', 'Dora', 'Emil'], 'en', en), 'Anna, Ben, Clara, and 2 more');
  assert.equal(assigneeNames(['Anna', 'Ben'], 'en', en), 'Anna and Ben');
});

test('assigneeNames: Rest genau übergeben, Rest 0 ruft more nicht auf', () => {
  /** @type {number[]} */
  const calls = [];
  const more = (/** @type {number} */ n) => { calls.push(n); return `${n} weitere`; };
  assert.equal(assigneeNames(['A', 'B', 'C', 'D'], 'de', more), 'A, B, C und 1 weitere');
  assert.deepEqual(calls, [1]);
  assigneeNames(['A', 'B', 'C'], 'de', more);
  assert.deepEqual(calls, [1]);
});

test('assigneeNames: ungültige Namen übersprungen, Nicht-Array leer', () => {
  const more = (/** @type {number} */ n) => `${n} weitere`;
  assert.equal(assigneeNames(/** @type {any} */ (['Anna', '', null, '  ', 'Ben']), 'de', more), 'Anna und Ben');
  assert.equal(assigneeNames(/** @type {any} */ (null), 'de', more), '');
  assert.equal(assigneeNames(/** @type {any} */ ('Anna'), 'de', more), '');
});

test('changeAction: lookupOnly lädt nicht erneut (12-IN-01)', () => {
  assert.equal(changeAction({ entity: 'labels', lookupOnly: true }), 'none');
  assert.equal(changeAction({ entity: 'contacts', lookupOnly: true }), 'none');
  assert.equal(changeAction({ entity: 'tasks' }), 'tasks');
  for (const entity of ['columns', 'labels', 'contacts']) assert.equal(changeAction({ entity }), 'lookups');
  assert.equal(changeAction({ entity: '*' }), 'none');
});
