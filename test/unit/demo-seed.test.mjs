import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryRepository } from '../../src/data/memory-repository.js';
import { seedDemo } from '../../src/app/demo/seed.js';
import de from '../../src/app/demo/demo-de.js';
import en from '../../src/app/demo/demo-en.js';

const titles = ['A', 'B', 'C', 'D'];
const today = new Date(2026, 0, 15);

test('seedDemo befüllt leeres Repo', async () => {
  const repo = createMemoryRepository();
  assert.equal(await seedDemo(repo, { locale: 'de', titles, today }), true);
  const cols = await repo.columns.list();
  const tasks = await repo.tasks.list();
  const contacts = await repo.contacts.list();
  assert.equal(cols.length, 4);
  assert.equal(tasks.length, 12);
  assert.equal(contacts.length, 6);
  assert.ok((await repo.labels.list()).length >= 4);
  for (const c of cols) assert.ok(tasks.filter((t) => t.columnId === c.id).length >= 2);
  const ids = new Set(contacts.map((c) => c.id));
  for (const t of tasks) for (const a of t.assigneeIds) assert.ok(ids.has(a));
  assert.ok(contacts.every((c) => !c.name.includes('(Du)')));
  assert.equal(await repo.meta.get('selfContactId'), undefined);
});

test('zweiter Aufruf ändert nichts', async () => {
  const repo = createMemoryRepository();
  await seedDemo(repo, { locale: 'en', titles, today });
  assert.equal(await seedDemo(repo, { locale: 'en', titles, today }), false);
  assert.equal((await repo.tasks.list()).length, 12);
  assert.equal((await repo.contacts.list()).length, 6);
});

test('Repo mit vorhandenen Kontakten wird nicht gesät', async () => {
  const repo = createMemoryRepository();
  await repo.contacts.create({ name: 'X' });
  assert.equal(await seedDemo(repo, { titles, today }), false);
  assert.equal((await repo.tasks.list()).length, 0);
});

test('DE und EN sind strukturgleich', () => {
  const shape = (d) => d.tasks.map((t) => [t.columnIndex, t.priority, t.dueInDays, t.contactIdx.length, t.labelIdx.length, (t.subtasks ?? []).length].join());
  assert.deepEqual(shape(de), shape(en));
  assert.equal(de.labels.length, en.labels.length);
  assert.equal(de.contacts.length, en.contacts.length);
});
