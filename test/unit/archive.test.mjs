import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryRepository } from '../../src/data/memory-repository.js';
import { archiveTask, archiveAllDone, unarchive, restoreTask, sortArchived } from '../../src/task/archive-logic.js';

async function setup() {
  const repo = createMemoryRepository();
  const done = await repo.columns.create({ title: 'Erledigt', isDone: true });
  const a = await repo.tasks.create({ title: 'A', columnId: done.id });
  const b = await repo.tasks.create({ title: 'B', columnId: done.id });
  const c = await repo.tasks.create({ title: 'C', columnId: done.id });
  return { repo, done, a, b, c };
}

test('archiveTask setzt archived', async () => {
  const { repo, a } = await setup();
  await archiveTask(repo, a);
  assert.equal((await repo.tasks.get(a.id)).archived, true);
});

test('archiveAllDone archiviert alle und Undo stellt zurück', async () => {
  const { repo, done, a, b, c } = await setup();
  const r = await archiveAllDone(repo, done.id);
  assert.equal(r.ok.length, 3);
  assert.equal(r.failed, 0);
  await unarchive(repo, r.ok);
  for (const t of [a, b, c]) assert.equal((await repo.tasks.get(t.id)).archived, false);
});

test('Wiederherstellen landet am Spaltenende', async () => {
  const { repo, done, a, b, c } = await setup();
  await archiveTask(repo, a);
  await restoreTask(repo, a, done.id);
  const list = (await repo.tasks.list({ columnId: done.id })).filter((x) => !x.archived)
    .sort((x, y) => (x.order < y.order ? -1 : 1));
  assert.deepEqual(list.map((x) => x.id), [b.id, c.id, a.id]);
});

test('sortArchived: updatedAt absteigend', () => {
  const s = sortArchived([{ id: 1, updatedAt: '2026-01-01' }, { id: 2, updatedAt: '2026-03-01' }, { id: 3, updatedAt: '2026-02-01' }]);
  assert.deepEqual(s.map((x) => x.id), [2, 3, 1]);
});
