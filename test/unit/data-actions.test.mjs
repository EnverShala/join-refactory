import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seedDefaultColumns } from '../../src/data/index.js';
import { createMemoryRepository } from '../../src/data/memory-repository.js';
import { resetAccountData } from '../../src/app/data-actions.js';
import { clearBackupPrefs, readLastExport, readSnooze, shouldRemind, snoozeReminder, writeLastExport } from '../../src/app/backup-prefs.js';

const fakeStore = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m };
};
const titles = ['A', 'B', 'C', 'D'];
const NOW = new Date('2026-06-30T12:00:00.000Z');
const daysAgo = (n) => new Date(NOW.getTime() - n * 86_400_000).toISOString();

test('lastExport: Roundtrip, ungültig, werfender Storage', () => {
  const s = fakeStore();
  const iso = NOW.toISOString();
  writeLastExport(s, 'abc', iso);
  assert.equal(readLastExport(s, 'abc'), iso);
  s.setItem('join.lastExport.abc', 'kaputt');
  assert.equal(readLastExport(s, 'abc'), null);
  const bad = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); }, removeItem: () => { throw new Error('x'); } };
  assert.equal(readLastExport(bad, 'abc'), null);
  writeLastExport(bad, 'abc', iso);
  clearBackupPrefs(bad, 'abc');
});

test('snooze: now + 30 Tage; clearBackupPrefs entfernt nur die zwei Keys', () => {
  const s = fakeStore();
  snoozeReminder(s, 'abc', NOW);
  assert.equal(readSnooze(s, 'abc'), new Date(NOW.getTime() + 30 * 86_400_000).toISOString());
  writeLastExport(s, 'abc', NOW.toISOString());
  s.setItem('join.theme', 'dark');
  s.setItem('join.lastExport.other', NOW.toISOString());
  clearBackupPrefs(s, 'abc');
  assert.deepEqual([...s.m.keys()].sort(), ['join.lastExport.other', 'join.theme']);
});

test('shouldRemind: Regeln', () => {
  const base = { lastExport: null, snoozedUntil: null, now: NOW, taskCount: 3 };
  assert.deepEqual(shouldRemind({ ...base, taskCount: 0 }), { show: false, days: null });
  assert.deepEqual(shouldRemind(base), { show: true, days: null });
  assert.equal(shouldRemind({ ...base, lastExport: daysAgo(29) }).show, false);
  assert.deepEqual(shouldRemind({ ...base, lastExport: daysAgo(30) }), { show: true, days: 30 });
  const future = new Date(NOW.getTime() + 1000).toISOString();
  assert.equal(shouldRemind({ ...base, snoozedUntil: future }).show, false);
  assert.equal(shouldRemind({ ...base, lastExport: daysAgo(90), snoozedUntil: future }).show, false);
});

async function filled() {
  const repo = createMemoryRepository();
  await seedDefaultColumns(repo, titles);
  const col = (await repo.columns.list())[0];
  await repo.tasks.create({ title: 'T', columnId: col.id });
  await repo.labels.create({ name: 'L', color: 'red' });
  await repo.contacts.create({ name: 'Alt', email: 'alt@example.com' });
  return repo;
}

test('resetAccountData Konto: 4 Spalten, Self-Kontakt, sonst leer', async () => {
  const repo = await filled();
  const account = { id: 'x', name: 'Anna', email: 'a@example.com', isGuest: false };
  await resetAccountData(repo, { account, titles });
  const cols = await repo.columns.list();
  assert.equal(cols.length, 4);
  assert.equal(cols.at(-1).isDone, true);
  assert.equal((await repo.tasks.list()).length, 0);
  assert.equal((await repo.labels.list()).length, 0);
  const contacts = await repo.contacts.list();
  assert.equal(contacts.length, 1);
  assert.equal(contacts[0].name, 'Anna');
  assert.equal(contacts[0].email, 'a@example.com');
  assert.equal(await repo.meta.get('selfContactId'), contacts[0].id);
});

test('resetAccountData Gast: keine Kontakte, demoSeeded bleibt', async () => {
  const repo = await filled();
  await repo.meta.set('demoSeeded', true);
  await resetAccountData(repo, { account: { id: 'guest', name: 'G', email: '', isGuest: true }, titles });
  assert.equal((await repo.columns.list()).length, 4);
  assert.equal((await repo.contacts.list()).length, 0);
  assert.equal(await repo.meta.get('demoSeeded'), true);
});

test('WR-10: Fehler beim Anlegen des Self-Kontakts lässt den alten Stand unverändert (ein Tx)', async () => {
  const { MemoryEngine } = await import('../../src/data/memory-engine.js');
  const { Repository } = await import('../../src/data/repository.js');
  const engine = new MemoryEngine();
  let failContacts = false;
  const wrapped = {
    close: () => engine.close(),
    tx: (names, mode, fn) => engine.tx(names, mode, (stores) => fn(new Proxy(stores, {
      get(t, name) {
        const st = t[name];
        if (name !== 'contacts' || !st) return st;
        return { ...st, put: async (r) => { if (failContacts) throw new Error('quota'); return st.put(r); } };
      },
    }))),
  };
  const repo = new Repository(wrapped);
  await seedDefaultColumns(repo, titles);
  const col = (await repo.columns.list())[0];
  await repo.tasks.create({ title: 'T', columnId: col.id });
  failContacts = true;
  const account = { id: 'x', name: 'Anna', email: 'a@example.com', isGuest: false };
  await assert.rejects(resetAccountData(repo, { account, titles }), /quota/);
  assert.equal((await repo.tasks.list()).length, 1);
  const cols = await repo.columns.list();
  assert.equal(cols.length, 4);
  assert.ok(cols.some((c) => c.id === col.id), 'alte Spalten bleiben erhalten');
});
