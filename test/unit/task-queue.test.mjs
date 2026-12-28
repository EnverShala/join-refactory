import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTaskQueue } from '../../src/board/task-queue.js';

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}
const tick = () => new Promise((r) => setImmediate(r));

test('Aufträge derselben Karte laufen nacheinander', async () => {
  const q = createTaskQueue();
  const first = deferred();
  const log = [];
  const p1 = q.run('a', async () => { log.push('start1'); await first.promise; log.push('end1'); return 1; });
  const p2 = q.run('a', async () => { log.push('start2'); return 2; });
  await tick();
  assert.deepEqual(log, ['start1']);
  first.resolve();
  assert.deepEqual(await Promise.all([p1, p2]), [1, 2]);
  assert.deepEqual(log, ['start1', 'end1', 'start2']);
});

test('verschiedene Karten laufen unabhängig', async () => {
  const q = createTaskQueue();
  const first = deferred();
  const p1 = q.run('a', () => first.promise);
  assert.equal(await q.run('b', async () => 'b'), 'b');
  first.resolve('a');
  assert.equal(await p1, 'a');
});

test('pending zählt laufende und wartende Aufträge', async () => {
  const q = createTaskQueue();
  const first = deferred();
  assert.equal(q.pending('a'), 0);
  const p1 = q.run('a', () => first.promise);
  const p2 = q.run('a', async () => {});
  assert.equal(q.pending('a'), 2);
  assert.equal(q.pending('b'), 0);
  first.resolve();
  await p1;
  assert.equal(q.pending('a'), 1, 'beim Auflösen ist der eigene Auftrag schon abgezogen');
  await p2;
  assert.equal(q.pending('a'), 0);
});

test('eine Ablehnung bricht die Kette nicht', async () => {
  const q = createTaskQueue();
  const p1 = q.run('a', async () => { throw new Error('kaputt'); });
  const p2 = q.run('a', async () => 'weiter');
  await assert.rejects(p1, /kaputt/);
  assert.equal(await p2, 'weiter');
  assert.equal(q.pending('a'), 0);
});
