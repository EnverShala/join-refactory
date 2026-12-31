import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dueStatus, daysUntil } from '../../src/board/due.js';

const now = new Date(2026, 11, 23, 0, 5);

test('dueStatus Schwellen', () => {
  assert.equal(dueStatus(null, now), 'none');
  assert.equal(dueStatus('2026-12-22', now), 'overdue');
  assert.equal(dueStatus('2026-12-23', now), 'today');
  assert.equal(dueStatus('2026-12-24', now), 'soon');
  assert.equal(dueStatus('2026-12-25', now), 'soon');
  assert.equal(dueStatus('2026-12-26', now), 'later');
});

test('DST-sicher', () => {
  const n = new Date(2026, 2, 28, 23, 30);
  assert.equal(daysUntil('2026-03-30', n), 2);
  assert.equal(dueStatus('2026-03-30', n), 'soon');
});

test('Erledigt ist nie überfällig', () => {
  assert.equal(dueStatus('2026-12-01', now, { done: true }), 'later');
  assert.equal(dueStatus(null, now, { done: true }), 'none');
});

test('Tagesgrenze um Mitternacht: heute wird erst um 00:00 überfällig', () => {
  const before = new Date(2026, 11, 23, 23, 59);
  const after = new Date(2026, 11, 24, 0, 0);
  assert.equal(dueStatus('2026-12-23', before), 'today');
  assert.equal(dueStatus('2026-12-23', after), 'overdue');
  assert.equal(dueStatus('2026-12-23', before, { done: true }), 'later');
});
