import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryRepository } from '../../src/data/memory-repository.js';
import { createDeleteQueue } from '../../src/task/delete-queue.js';

async function setup() {
  const repo = createMemoryRepository();
  const col = await repo.columns.create({ title: 'Todo' });
  const a = await repo.tasks.create({ title: 'A', columnId: col.id });
  const b = await repo.tasks.create({ title: 'B', columnId: col.id });
  return { repo, a, b };
}
const exists = (repo, id) => repo.tasks.get(id).then(() => true, () => false);

test('schedule blendet aus, undo stellt wieder her', async () => {
  const { repo, a } = await setup();
  try {
    const q = createDeleteQueue(repo);
    await q.schedule(a);
    assert.equal(q.isHidden(a.id), true);
    assert.equal(await exists(repo, a.id), true);
    assert.equal(q.undo(), a.id);
    assert.equal(q.isHidden(a.id), false);
    assert.equal(q.pendingId(), null);
    assert.equal(await exists(repo, a.id), true);
  } finally { await repo.close(); }
});

test('neue Löschung schreibt vorherige fest', async () => {
  const { repo, a, b } = await setup();
  try {
    const q = createDeleteQueue(repo);
    await q.schedule(a);
    await q.schedule(b);
    assert.equal(await exists(repo, a.id), false);
    assert.equal(await exists(repo, b.id), true);
    assert.equal(q.isHidden(b.id), true);
    await q.commit();
    assert.equal(await exists(repo, b.id), false);
  } finally { await repo.close(); }
});

test('commit ohne Pending und bei bereits gelöschtem Task', async () => {
  const { repo, a } = await setup();
  try {
    const q = createDeleteQueue(repo);
    await q.commit();
    await q.schedule(a);
    await repo.tasks.delete(a.id, { version: a.version });
    await q.commit();
    assert.equal(q.isHidden(a.id), false);
  } finally { await repo.close(); }
});

test("undo mit fremder ID stellt nicht den falschen Task wieder her (CR-01)", async () => {
  const { repo, a, b } = await setup();
  try {
    const q = createDeleteQueue(repo);
    await q.schedule(a);
    await q.schedule(b);
    assert.equal(q.undo(a.id), null);
    assert.equal(q.isHidden(b.id), true);
    assert.equal(q.pendingId(), b.id);
    assert.equal(q.undo(b.id), b.id);
  } finally { await repo.close(); }
});

test("fehlgeschlagener Commit verhindert neue Löschung nicht (WR-01)", async () => {
  const { repo, a, b } = await setup();
  try {
    const q = createDeleteQueue(repo);
    await q.schedule({ id: a.id, version: a.version + 99 });
    await assert.rejects(q.schedule(b));
    assert.equal(q.pendingId(), b.id);
    assert.equal(q.isHidden(b.id), true);
  } finally { await repo.close(); }
});

/** @param {{ remote?: boolean, code?: string }} [o] */
function fakeRepo({ remote, code } = {}) {
  const calls = [];
  return {
    calls,
    ...(remote ? { remote: true } : {}),
    tasks: {
      delete: (id) => {
        calls.push(id);
        return code ? Promise.reject(Object.assign(new Error(code), { code })) : Promise.resolve();
      },
    },
  };
}
const task = { id: 't1', version: 1 };

test('lokal: NOT_FOUND beim Commit wird verschluckt', async () => {
  const q = createDeleteQueue(fakeRepo({ code: 'NOT_FOUND' }));
  await q.schedule(task);
  await q.commit();
  assert.equal(q.isHidden(task.id), false);
});

test('Servermodus: NOT_FOUND beim Commit wird gemeldet, Karte nicht mehr ausgeblendet', async () => {
  const q = createDeleteQueue(fakeRepo({ remote: true, code: 'NOT_FOUND' }));
  await q.schedule(task);
  await assert.rejects(q.commit(), { code: 'NOT_FOUND' });
  assert.equal(q.isHidden(task.id), false);
});

test('Servermodus: CONFLICT beim Commit lehnt ab und blendet die Karte wieder ein', async () => {
  const q = createDeleteQueue(fakeRepo({ remote: true, code: 'CONFLICT' }));
  await q.schedule(task);
  await assert.rejects(q.commit(), { code: 'CONFLICT' });
  assert.equal(q.isHidden(task.id), false);
});

test('commit startet delete synchron (pagehide)', async () => {
  const repo = fakeRepo({ remote: true });
  const q = createDeleteQueue(repo);
  await q.schedule(task);
  const done = q.commit();
  assert.equal(repo.calls.length, 1);
  await done;
});
