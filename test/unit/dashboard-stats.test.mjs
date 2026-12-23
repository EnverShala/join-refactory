import { test } from 'node:test';
import assert from 'node:assert/strict';
import { greetingKey, computeStats } from '../../src/app/dashboard-stats.js';

const at = (h, m) => new Date(2026, 11, 23, h, m);
const now = new Date(2026, 11, 23, 9, 0);

test('greetingKey Grenzen', () => {
  assert.equal(greetingKey(at(4, 59)), 'greeting.evening');
  assert.equal(greetingKey(at(5, 0)), 'greeting.morning');
  assert.equal(greetingKey(at(11, 59)), 'greeting.morning');
  assert.equal(greetingKey(at(12, 0)), 'greeting.day');
  assert.equal(greetingKey(at(17, 59)), 'greeting.day');
  assert.equal(greetingKey(at(18, 0)), 'greeting.evening');
});

const cols = [
  { id: 'c1', title: 'To do', isDone: false, wipLimit: 3 },
  { id: 'c2', title: 'Done', isDone: true, wipLimit: null },
];
const T = (id, columnId, o = {}) => ({ id, columnId, priority: 'medium', dueDate: null, archived: false, ...o });

test('archivierte werden ignoriert', () => {
  const s = computeStats([T('a', 'c1'), T('b', 'c1', { archived: true })], cols, now);
  assert.equal(s.total, 1);
  assert.equal(s.perColumn[0].count, 1);
});

test('perColumn in Spaltenreihenfolge mit wipLimit', () => {
  const s = computeStats([], cols, now);
  assert.deepEqual(s.perColumn.map((c) => [c.id, c.wipLimit]), [['c1', 3], ['c2', null]]);
});

test('urgent und done über isDone', () => {
  const s = computeStats([
    T('a', 'c1', { priority: 'urgent' }),
    T('b', 'c2', { priority: 'urgent' }),
    T('c', 'c2'),
  ], cols, now);
  assert.equal(s.urgent, 1);
  assert.equal(s.done, 2);
  assert.equal(s.doneColumnId, 'c2');
});

test('overdue ohne Done-Tasks', () => {
  const s = computeStats([
    T('a', 'c1', { dueDate: '2026-12-20' }),
    T('b', 'c2', { dueDate: '2026-12-20' }),
  ], cols, now);
  assert.equal(s.overdue, 1);
});

test('nächste Frist ignoriert Überfällige und Erledigte', () => {
  const s = computeStats([
    T('a', 'c1', { dueDate: '2026-12-20' }),
    T('b', 'c1', { dueDate: '2026-12-30' }),
    T('c', 'c1', { dueDate: '2026-12-24' }),
    T('d', 'c2', { dueDate: '2026-12-23' }),
  ], cols, now);
  assert.equal(s.nextDeadline.task.id, 'c');
  assert.equal(s.nextDeadline.date, '2026-12-24');
});

test('ohne Fristen und ohne Done-Spalte', () => {
  const s = computeStats([T('a', 'c1')], [cols[0]], now);
  assert.equal(s.nextDeadline, null);
  assert.equal(s.doneColumnId, null);
  assert.equal(s.done, 0);
});

test('WR-06: nächste dringende Frist nur aus dringenden offenen Tasks', () => {
  const s = computeStats([
    T('low', 'c1', { dueDate: '2026-12-24', priority: 'low' }),
    T('u1', 'c1', { dueDate: '2026-12-30', priority: 'urgent' }),
    T('u2', 'c2', { dueDate: '2026-12-25', priority: 'urgent' }),
  ], cols, now);
  assert.equal(s.nextDeadline.task.id, 'low');
  assert.equal(s.nextUrgentDeadline.task.id, 'u1');
});
