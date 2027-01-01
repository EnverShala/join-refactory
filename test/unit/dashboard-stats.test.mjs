import { test } from 'node:test';
import assert from 'node:assert/strict';
import { greetingKey, computeStats, nextUp } from '../../src/app/dashboard-stats.js';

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

test('nextUp: nur offene aktive Tasks mit Datum, Überfällige zuerst, höchstens 3', () => {
  const list = [
    T('later', 'c1', { dueDate: '2026-12-30' }),
    T('old', 'c1', { dueDate: '2026-12-01' }),
    T('today', 'c1', { dueDate: '2026-12-23' }),
    T('soon', 'c1', { dueDate: '2026-12-24' }),
    T('done', 'c2', { dueDate: '2026-11-01' }),
    T('arch', 'c1', { dueDate: '2026-11-01', archived: true }),
    T('nodate', 'c1'),
  ];
  const r = nextUp(list, cols, now);
  assert.deepEqual(r.map((e) => e.task.id), ['old', 'today', 'soon']);
  assert.deepEqual(r.map((e) => [e.date, e.overdue, e.days]), [['2026-12-01', true, -22], ['2026-12-23', false, 0], ['2026-12-24', false, 1]]);
});

test('nextUp: gleiches Datum nach Priorität, dann Titel', () => {
  const d = { dueDate: '2026-12-24' };
  const list = [
    T('low', 'c1', { ...d, priority: 'low', title: 'A' }),
    T('medB', 'c1', { ...d, title: 'B' }),
    T('medA', 'c1', { ...d, title: 'A' }),
    T('urg', 'c1', { ...d, priority: 'urgent', title: 'Z' }),
  ];
  assert.deepEqual(nextUp(list, cols, now, 4).map((e) => e.task.id), ['urg', 'medA', 'medB', 'low']);
});

test('nextUp: Tagesgrenze lokal, ohne Kandidaten leer, limit', () => {
  const night = new Date(2026, 11, 23, 0, 5);
  const [y] = nextUp([T('y', 'c1', { dueDate: '2026-12-22' })], cols, night);
  assert.equal(y.overdue, true);
  const [h] = nextUp([T('h', 'c1', { dueDate: '2026-12-23' })], cols, night);
  assert.equal(h.overdue, false);
  assert.equal(h.days, 0);
  assert.deepEqual(nextUp([T('a', 'c1'), T('b', 'c2', { dueDate: '2026-12-01' })], cols, night), []);
  const five = ['a', 'b', 'c', 'd', 'e'].map((id) => T(id, 'c1', { dueDate: '2026-12-24', title: id }));
  assert.equal(nextUp(five, cols, now).length, 3);
});

test('computeStats: Fortschritt, auch ohne Aufgaben ohne NaN', () => {
  assert.deepEqual(computeStats([], cols, now).progress, { done: 0, total: 0, percent: 0 });
  const s = computeStats([T('a', 'c1'), T('b', 'c1'), T('c', 'c2'), T('d', 'c2', { archived: true })], cols, now);
  assert.deepEqual(s.progress, { done: 1, total: 3, percent: 33 });
});

test('greetingKey ohne Namen: Plain-Varianten mit denselben Grenzen', () => {
  assert.equal(greetingKey(at(4, 59), false), 'greeting.eveningPlain');
  assert.equal(greetingKey(at(5, 0), false), 'greeting.morningPlain');
  assert.equal(greetingKey(at(11, 59), false), 'greeting.morningPlain');
  assert.equal(greetingKey(at(12, 0), false), 'greeting.dayPlain');
  assert.equal(greetingKey(at(17, 59), false), 'greeting.dayPlain');
  assert.equal(greetingKey(at(18, 0), false), 'greeting.eveningPlain');
  assert.equal(greetingKey(at(9, 0), true), 'greeting.morning');
});

test('dueToday: nur offene, aktive, heute fällige Aufgaben', () => {
  const s = computeStats([
    T('a', 'c1', { dueDate: '2026-12-23' }),
    T('b', 'c1', { dueDate: '2026-12-23', priority: 'urgent' }),
    T('arch', 'c1', { dueDate: '2026-12-23', archived: true }),
    T('done', 'c2', { dueDate: '2026-12-23' }),
    T('gestern', 'c1', { dueDate: '2026-12-22' }),
    T('morgen', 'c1', { dueDate: '2026-12-24' }),
    T('ohne', 'c1'),
  ], cols, now);
  assert.equal(s.dueToday, 2);
});

test('dueToday: Tagesgrenzen und ohne Aufgaben 0', () => {
  assert.equal(computeStats([T('a', 'c1', { dueDate: '2026-12-23' })], cols, at(23, 59)).dueToday, 1);
  assert.equal(computeStats([T('a', 'c1', { dueDate: '2026-12-22' })], cols, at(0, 0)).dueToday, 0);
  assert.equal(computeStats([], cols, now).dueToday, 0);
});
