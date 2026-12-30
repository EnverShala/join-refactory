import { test } from 'node:test';
import assert from 'node:assert/strict';
import { subtaskProgress, avatarOverflow, labelOverflow } from '../../src/board/card-logic.js';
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

test('changeAction: lookupOnly lädt nicht erneut (12-IN-01)', () => {
  assert.equal(changeAction({ entity: 'labels', lookupOnly: true }), 'none');
  assert.equal(changeAction({ entity: 'contacts', lookupOnly: true }), 'none');
  assert.equal(changeAction({ entity: 'tasks' }), 'tasks');
  for (const entity of ['columns', 'labels', 'contacts']) assert.equal(changeAction({ entity }), 'lookups');
  assert.equal(changeAction({ entity: '*' }), 'none');
});
