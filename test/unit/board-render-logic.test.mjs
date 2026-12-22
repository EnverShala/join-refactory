import { test } from 'node:test';
import assert from 'node:assert/strict';
import { subtaskProgress, avatarOverflow, labelOverflow } from '../../src/board/card-logic.js';

test('subtaskProgress', () => {
  assert.deepEqual(subtaskProgress({ subtasks: [{ done: true }, { done: false }] }), { done: 1, total: 2 });
  assert.deepEqual(subtaskProgress({}), { done: 0, total: 0 });
});

test('avatarOverflow und labelOverflow', () => {
  assert.deepEqual(avatarOverflow(['a', 'b', 'c', 'd', 'e'], 3), { visible: ['a', 'b', 'c'], rest: 2 });
  assert.deepEqual(avatarOverflow(['a'], 3), { visible: ['a'], rest: 0 });
  assert.deepEqual(labelOverflow(['a', 'b', 'c', 'd']), { visible: ['a', 'b', 'c'], rest: 1 });
});
