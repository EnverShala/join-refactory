import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryRepository } from '../../src/data/memory-repository.js';
import { deleteContact, undoDelete, isSelf, updateContact } from '../../src/app/contacts/actions.js';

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

test('WR-06: updateContact schützt E-Mail und Namenslänge des eigenen Kontakts', async () => {
  const repo = createMemoryRepository();
  const s = await repo.contacts.create({ name: 'Self', email: 'self@example.com' });
  await repo.meta.set('selfContactId', s.id);
  const k = await repo.contacts.create({ name: 'Karl', email: 'k@example.com' });
  try {
    const u = await updateContact(repo, s.id, { name: 'N'.repeat(70), email: 'evil@example.com', version: s.version });
    assert.equal(u.email, 'self@example.com');
    assert.equal(u.name.length, 60);
    const v = await updateContact(repo, k.id, { email: 'neu@example.com', version: k.version });
    assert.equal(v.email, 'neu@example.com');
  } finally {
    repo.close?.();
  }
});

test('D-04: Server-Modus bestimmt den eigenen Kontakt aus account.contactId, nie aus meta', async () => {
  const { repo, k, s } = await setup();
  const account = { mode: 'server', contactId: k.id };
  try {
    assert.equal(await isSelf(repo, k.id, account), true);
    assert.equal(await isSelf(repo, s.id, account), false);
    assert.equal(await isSelf(repo, s.id, { mode: 'local' }), true);
    await assert.rejects(() => deleteContact(repo, k.id, { account }), (e) => e.code === 'SELF_CONTACT');
    await deleteContact(repo, s.id, { account });
    await assert.rejects(() => repo.contacts.get(s.id), (e) => e.code === 'NOT_FOUND' || e.name === 'NotFoundError');
  } finally { await repo.close(); }
});

test('D-04: updateContact schützt im Server-Modus den Kontakt des Kontos, nicht den aus meta', async () => {
  const repo = createMemoryRepository();
  const s = await repo.contacts.create({ name: 'Meta', email: 'meta@example.com' });
  await repo.meta.set('selfContactId', s.id);
  const k = await repo.contacts.create({ name: 'Konto', email: 'konto@example.com' });
  const account = { mode: 'server', contactId: k.id };
  try {
    const u = await updateContact(repo, k.id, { email: 'evil@example.com', version: k.version }, { account });
    assert.equal(u.email, 'konto@example.com');
    const v = await updateContact(repo, s.id, { email: 'neu@example.com', version: s.version }, { account });
    assert.equal(v.email, 'neu@example.com');
  } finally { await repo.close(); }
});

test('D-23: Löschen mit aktueller version liefert den Snapshot, Undo stellt wieder her', async () => {
  const { repo, k } = await setup();
  try {
    const snap = await deleteContact(repo, k.id, { version: k.version });
    assert.equal(snap.record.id, k.id);
    await assert.rejects(() => repo.contacts.get(k.id), (e) => e.code === 'NOT_FOUND');
    await undoDelete(repo, snap);
    assert.equal((await repo.contacts.get(k.id)).name, 'Karl');
  } finally { await repo.close(); }
});

test('D-23: veraltete version löscht nicht, sondern meldet den Konflikt', async () => {
  const { repo, k } = await setup();
  try {
    await repo.contacts.update(k.id, { name: 'Karla', version: k.version });
    await assert.rejects(
      () => deleteContact(repo, k.id, { version: k.version }),
      (e) => e.code === 'CONFLICT' && e.reason === 'version' && e.currentVersion === k.version + 1,
    );
    assert.equal((await repo.contacts.get(k.id)).name, 'Karla');
  } finally { await repo.close(); }
});
