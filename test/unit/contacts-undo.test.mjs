import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryRepository } from '../../src/data/index.js';
import { deleteContact, undoDelete, isSelf } from '../../src/app/contacts/actions.js';

async function setup() {
  const repo = createMemoryRepository();
  const col = await repo.columns.create({ title: 'Todo' });
  const k = await repo.contacts.create({ name: 'Karl' });
  const s = await repo.contacts.create({ name: 'Self' });
  await repo.meta.set('selfContactId', s.id);
  const t = await repo.tasks.create({ title: 'T', columnId: col.id, assigneeIds: [k.id] });
  return { repo, k, s, t };
}

test('Löschen entfernt Zuweisung, Undo stellt sie wieder her', async () => {
  const { repo, k, t } = await setup();
  try {
    assert.deepEqual((await repo.tasks.get(t.id)).assigneeIds, [k.id]);
    const snap = await deleteContact(repo, k.id);
    await assert.rejects(() => repo.contacts.get(k.id), (e) => e.code === 'NOT_FOUND' || e.name === 'NotFoundError');
    assert.deepEqual((await repo.tasks.get(t.id)).assigneeIds, []);
    await undoDelete(repo, snap);
    assert.equal((await repo.contacts.get(k.id)).name, 'Karl');
    assert.deepEqual((await repo.tasks.get(t.id)).assigneeIds, [k.id]);
  } finally { await repo.close(); }
});

test('Self-Kontakt nicht löschbar', async () => {
  const { repo, s, k } = await setup();
  try {
    await assert.rejects(() => deleteContact(repo, s.id), (e) => e.code === 'SELF_CONTACT');
    assert.ok(await repo.contacts.get(s.id));
    assert.equal(await isSelf(repo, s.id), true);
    assert.equal(await isSelf(repo, k.id), false);
  } finally { await repo.close(); }
});
