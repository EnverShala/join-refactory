import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wipState, wipCrossed } from '../../src/board/wip-logic.js';

test('ohne Limit', () => {
  const s = wipState(3, null);
  assert.equal(s.limited, false);
  assert.equal(s.over, false);
});

test('undefined Limit', () => {
  assert.equal(wipState(9, undefined).limited, false);
});

test('genau am Limit nicht drüber', () => {
  assert.equal(wipState(3, 3).over, false);
  assert.equal(wipState(3, 3).limited, true);
});

test('über dem Limit', () => {
  assert.equal(wipState(4, 3).over, true);
});

test('leere Spalte mit Limit', () => {
  assert.equal(wipState(0, 1).over, false);
});

test('wipCrossed nur bei Flanke', () => {
  assert.equal(wipCrossed(false, true), true);
  assert.equal(wipCrossed(true, true), false);
  assert.equal(wipCrossed(true, false), false);
  assert.equal(wipCrossed(false, false), false);
});
