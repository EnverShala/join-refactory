import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTarget, stepPosition, neighborIds, clampIndex, isSamePosition,
  resolveUndoIndex, shortTitle, autoScrollDelta, allTasksDone,
} from '../../src/board/move-logic.js';

const cols = [
  { id: 'todo', left: 0, right: 100, mids: [10, 50, 90] },
  { id: 'doing', left: 110, right: 210, mids: [] },
  { id: 'done', left: 220, right: 320, mids: [20, 60] },
];

test('computeTarget: Spalte per X, Index per Mittelpunkten', () => {
  assert.deepEqual(computeTarget({ columns: cols, x: 50, y: 0 }), { columnId: 'todo', index: 0 });
  assert.deepEqual(computeTarget({ columns: cols, x: 50, y: 55 }), { columnId: 'todo', index: 2 });
  assert.deepEqual(computeTarget({ columns: cols, x: 50, y: 500 }), { columnId: 'todo', index: 3 });
});

test('computeTarget: leere Spalte ergibt Index 0', () => {
  assert.deepEqual(computeTarget({ columns: cols, x: 150, y: 300 }), { columnId: 'doing', index: 0 });
});

test('computeTarget: außerhalb nimmt die nächste Spalte', () => {
  assert.equal(computeTarget({ columns: cols, x: -50, y: 0 }).columnId, 'todo');
  assert.equal(computeTarget({ columns: cols, x: 900, y: 0 }).columnId, 'done');
  assert.equal(computeTarget({ columns: cols, x: 217, y: 0 }).columnId, 'done');
  assert.equal(computeTarget({ columns: cols, x: 105, y: 0 }).columnId, 'todo');
});

test('computeTarget: keine Spalten ergibt null', () => {
  assert.equal(computeTarget({ columns: [], x: 1, y: 1 }), null);
});

const sc = [{ id: 'a', count: 2 }, { id: 'b', count: 0 }, { id: 'c', count: 3 }];

test('stepPosition: vertikal und Ränder', () => {
  assert.deepEqual(stepPosition({ columns: sc, from: { col: 0, index: 1 }, key: 'ArrowUp' }), { col: 0, index: 0, edge: null });
  assert.deepEqual(stepPosition({ columns: sc, from: { col: 0, index: 0 }, key: 'ArrowUp' }), { col: 0, index: 0, edge: 'top' });
  assert.deepEqual(stepPosition({ columns: sc, from: { col: 0, index: 2 }, key: 'ArrowDown' }), { col: 0, index: 2, edge: 'bottom' });
  assert.deepEqual(stepPosition({ columns: sc, from: { col: 0, index: 1 }, key: 'ArrowDown' }), { col: 0, index: 2, edge: null });
  assert.deepEqual(stepPosition({ columns: sc, from: { col: 1, index: 0 }, key: 'ArrowDown' }), { col: 1, index: 0, edge: 'bottom' });
});

test('stepPosition: horizontal klemmt den Index', () => {
  assert.deepEqual(stepPosition({ columns: sc, from: { col: 0, index: 2 }, key: 'ArrowRight' }), { col: 1, index: 0, edge: null });
  assert.deepEqual(stepPosition({ columns: sc, from: { col: 1, index: 0 }, key: 'ArrowRight' }), { col: 2, index: 0, edge: null });
  assert.deepEqual(stepPosition({ columns: sc, from: { col: 0, index: 0 }, key: 'ArrowLeft' }), { col: 0, index: 0, edge: 'left' });
  assert.deepEqual(stepPosition({ columns: sc, from: { col: 2, index: 1 }, key: 'ArrowRight' }), { col: 2, index: 1, edge: 'right' });
});

test('stepPosition: Home, End, unbekannte Taste, einzelne Spalte', () => {
  assert.deepEqual(stepPosition({ columns: sc, from: { col: 2, index: 2 }, key: 'Home' }), { col: 2, index: 0, edge: null });
  assert.deepEqual(stepPosition({ columns: sc, from: { col: 2, index: 0 }, key: 'End' }), { col: 2, index: 3, edge: null });
  assert.deepEqual(stepPosition({ columns: sc, from: { col: 2, index: 1 }, key: 'x' }), { col: 2, index: 1, edge: null });
  const one = [{ id: 'a', count: 0 }];
  assert.equal(stepPosition({ columns: one, from: { col: 0, index: 0 }, key: 'ArrowLeft' }).edge, 'left');
  assert.equal(stepPosition({ columns: one, from: { col: 0, index: 0 }, key: 'ArrowRight' }).edge, 'right');
});

test('neighborIds: nie beide Schlüssel', () => {
  assert.deepEqual(neighborIds(['a', 'b', 'c'], 2), { afterId: 'b' });
  assert.deepEqual(neighborIds(['a', 'b', 'c'], 0), { beforeId: 'a' });
  assert.deepEqual(neighborIds([], 0), {});
  for (let i = 0; i <= 3; i++) {
    const r = neighborIds(['a', 'b', 'c'], i);
    assert.ok(!('afterId' in r && 'beforeId' in r));
  }
});

test('clampIndex', () => {
  assert.equal(clampIndex(-3, 4), 0);
  assert.equal(clampIndex(9, 4), 4);
  assert.equal(clampIndex(2, 4), 2);
  assert.equal(clampIndex(NaN, 4), 4);
});

test('isSamePosition', () => {
  assert.equal(isSamePosition({ columnId: 'a', index: 1 }, { columnId: 'a', index: 1 }), true);
  assert.equal(isSamePosition({ columnId: 'a', index: 1 }, { columnId: 'b', index: 1 }), false);
  assert.equal(isSamePosition({ columnId: 'a', index: 1 }, { columnId: 'a', index: 2 }), false);
});

test('resolveUndoIndex', () => {
  const ids = ['a', 'b', 'c'];
  assert.equal(resolveUndoIndex({ prevId: 'b', nextId: 'c', ids }), 2);
  assert.equal(resolveUndoIndex({ prevId: 'x', nextId: 'c', ids }), 2);
  assert.equal(resolveUndoIndex({ prevId: null, nextId: 'a', ids }), 0);
  assert.equal(resolveUndoIndex({ prevId: 'x', nextId: 'y', ids }), 3);
  assert.equal(resolveUndoIndex({ prevId: null, nextId: null, ids: [] }), 0);
});

test('shortTitle', () => {
  const s = shortTitle('x'.repeat(61));
  assert.equal(s.length, 60);
  assert.ok(s.endsWith('…'));
  assert.equal(shortTitle('x'.repeat(60)), 'x'.repeat(60));
  assert.equal(shortTitle('  Hallo  '), 'Hallo');
});

test('autoScrollDelta', () => {
  const p = { start: 0, end: 100, zone: 20 };
  assert.equal(autoScrollDelta({ ...p, pos: 50 }), 0);
  assert.equal(autoScrollDelta({ ...p, pos: 0 }), -16);
  assert.equal(autoScrollDelta({ ...p, pos: 10 }), -8);
  assert.equal(autoScrollDelta({ ...p, pos: 100 }), 16);
  assert.equal(autoScrollDelta({ ...p, pos: 90 }), 8);
  assert.equal(autoScrollDelta({ ...p, pos: -30 }), -16);
  assert.equal(autoScrollDelta({ ...p, pos: 140 }), 16);
});
// Quick 270101-rt8 Plan 03: Konfetti nur, wenn keine aktive Aufgabe mehr außerhalb von Erledigt liegt.
const doneCols = [{ id: 'todo' }, { id: 'done', isDone: true }, { id: 'shipped', isDone: true }];

test('allTasksDone: leere Liste und nur archivierte ergeben false', () => {
  assert.equal(allTasksDone([], doneCols), false);
  assert.equal(allTasksDone([{ columnId: 'todo', archived: true }], doneCols), false);
});

test('allTasksDone: alle aktiven in Erledigt ergeben true, eine offene false', () => {
  assert.equal(allTasksDone([{ columnId: 'done' }], doneCols), true);
  assert.equal(allTasksDone([{ columnId: 'done' }, { columnId: 'todo' }], doneCols), false);
});

test('allTasksDone: archivierte außerhalb von Erledigt zählen nicht', () => {
  assert.equal(allTasksDone([{ columnId: 'todo', archived: true }, { columnId: 'done' }], doneCols), true);
});

test('allTasksDone: unbekannte Spalte zählt als offen, mehrere isDone-Spalten gelten', () => {
  assert.equal(allTasksDone([{ columnId: 'done' }, { columnId: 'weg' }], doneCols), false);
  assert.equal(allTasksDone([{ columnId: 'done' }, { columnId: 'shipped' }], doneCols), true);
});
