import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryRepository } from '../../src/data/memory-repository.js';
import { storageStatus, requestPersistence, attachPersistence } from '../../src/data/storage.js';
import { seedDefaultColumns } from '../../src/data/defaults.js';

const tick = () => new Promise((r) => setTimeout(r, 10));
const stub = (o = {}) => {
  const s = { calls: 0, persisted: async () => false, persist: async () => { s.calls++; return true; }, estimate: async () => ({ usage: 10, quota: 100 }), ...o };
  return s;
};

test('storageStatus ohne API', async () => {
  assert.deepEqual(await storageStatus(undefined, { storage: undefined }), {
    supported: false, persisted: false, usage: null, quota: null, requested: false, granted: null,
  });
});

test('storageStatus mit Stub und werfendem estimate', async () => {
  const repo = createMemoryRepository();
  const s = await storageStatus(repo, { storage: stub({ persisted: async () => true }) });
  assert.equal(s.supported, true);
  assert.equal(s.persisted, true);
  assert.equal(s.usage, 10);
  assert.equal(s.quota, 100);
  const w = await storageStatus(repo, { storage: stub({ estimate: async () => { throw new Error('x'); } }) });
  assert.equal(w.usage, null);
  assert.equal(w.quota, null);
});

test('requestPersistence genau einmal, Merker und granted', async () => {
  const repo = createMemoryRepository();
  const st = stub();
  await requestPersistence(repo, { storage: st });
  await requestPersistence(repo, { storage: st });
  await tick();
  assert.equal(st.calls, 1);
  const m = await repo.meta.get('persist');
  assert.equal(m.requested, true);
  assert.equal(m.granted, true);
});

test('requestPersistence blockiert nicht bei haengendem persist', async () => {
  const repo = createMemoryRepository();
  await requestPersistence(repo, { storage: stub({ persist: () => new Promise(() => {}) }) });
  assert.equal((await repo.meta.get('persist')).requested, true);
});

test('persisted true ruft persist nicht auf', async () => {
  const repo = createMemoryRepository();
  const st = stub({ persisted: async () => true });
  await requestPersistence(repo, { storage: st });
  assert.equal(st.calls, 0);
  assert.equal((await repo.meta.get('persist')).granted, true);
});

test('attachPersistence reagiert nur auf erstes lokales Schreiben', async () => {
  const repo = createMemoryRepository();
  const st = stub();
  attachPersistence(repo, { storage: st });
  repo.dispatchEvent(new CustomEvent('change', { detail: { remote: true } }));
  await tick();
  assert.equal(st.calls, 0);
  await repo.columns.create({ title: 'X' });
  await repo.columns.create({ title: 'Y' });
  await tick();
  assert.equal(st.calls, 1);
});

test('seedDefaultColumns idempotent', async () => {
  const repo = createMemoryRepository();
  const t = ['A', 'B', 'C', 'D'];
  const [a, b] = await Promise.all([seedDefaultColumns(repo, t), seedDefaultColumns(repo, t)]);
  assert.equal(a.length + b.length, 4);
  assert.deepEqual(await seedDefaultColumns(repo, t), []);
  const cols = await repo.columns.list();
  assert.deepEqual(cols.map((c) => c.title), t);
  assert.deepEqual(cols.map((c) => !!c.isDone), [false, false, false, true]);
});

test('seed ueberspringt bei vorhandener Spalte', async () => {
  const repo = createMemoryRepository();
  await repo.columns.create({ title: 'Eigene' });
  assert.deepEqual(await seedDefaultColumns(repo, ['A', 'B', 'C', 'D']), []);
  assert.equal((await repo.columns.list()).length, 1);
  assert.ok(await repo.meta.get('seeded'));
});

test('seed bricht mittendrin ab: kein Teil-Seed, kein Merker, Wiederholung legt alle vier an', async () => {
  let calls = 0;
  let failAt = 3; // 1 = instanceId, 2.. = Spalten-IDs
  const uuid = () => {
    calls++;
    if (calls === failAt) throw new Error('Abbruch');
    return crypto.randomUUID();
  };
  const repo = createMemoryRepository({ uuid });
  await assert.rejects(seedDefaultColumns(repo, ['A', 'B', 'C', 'D']), /Abbruch/);
  assert.deepEqual(await repo.columns.list(), []);
  assert.equal(await repo.meta.get('seeded'), undefined);
  failAt = -1;
  assert.equal((await seedDefaultColumns(repo, ['A', 'B', 'C', 'D'])).length, 4);
  assert.deepEqual((await repo.columns.list()).map((c) => c.isDone), [false, false, false, true]);
});

test('seed mit falschen Titeln wirft VALIDATION', async () => {
  await assert.rejects(seedDefaultColumns(createMemoryRepository(), ['A']), { code: 'VALIDATION' });
});
