import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { gotoClean } from './helpers.js';
import { cases } from '../contract/cases.mjs';

// Whitelist: nur diese Dateien werden per page.route eingespeist (kein Path-Traversal).
const ALLOWED = new Set(['cases.mjs', 'assert.mjs', 'browser-runner.mjs']);

const account = () => 'e2e-' + crypto.randomUUID();

// Playwright-WebKit (Windows-Build, kein echtes Safari) kann keine Blobs in IndexedDB ablegen
// ("preparing blob", als STORAGE_UNAVAILABLE/blob-unsupported abgebildet). Blob-Fälle laufen dort nicht.
const blobsUnsupported = (browserName) => browserName === 'webkit';

test.beforeEach(async ({ page }) => {
  page.errors = [];
  page.on('pageerror', (err) => page.errors.push(String(err)));
  await page.route('**/__contract/**', async (route) => {
    const name = new URL(route.request().url()).pathname.replace(/^\/__contract\//, '');
    if (!ALLOWED.has(name)) return route.fulfill({ status: 404, body: 'not found' });
    const body = await readFile(new URL(`../contract/${name}`, import.meta.url), 'utf8');
    return route.fulfill({ body, contentType: 'text/javascript; charset=utf-8' });
  });
  await gotoClean(page, '/styleguide');
});

test.afterEach(({ page }) => {
  expect(page.errors).toEqual([]);
});

for (const c of cases) {
  test(`IDB contract: ${c.name}`, async ({ page, browserName }) => {
    test.skip(blobsUnsupported(browserName) && /attachments\./.test(c.run.toString()), 'Playwright-WebKit: keine Blobs in IndexedDB');
    const res = await page.evaluate(async (name) => (await import('/__contract/browser-runner.mjs')).runCase(name), c.name);
    expect(res.message).toBe('');
  });
}

test('reload: Daten überleben Neuladen', async ({ page, browserName }) => {
  const withBlob = !blobsUnsupported(browserName);
  const id = account();
  const before = await page.evaluate(async ({ id, withBlob }) => {
    const { openRepository } = await import('/src/data/index.js');
    const repo = await openRepository(id, { requestPersistence: false });
    const col = await repo.columns.create({ title: 'To do' });
    const label = await repo.labels.create({ name: 'Bug', color: 'red' });
    const t1 = await repo.tasks.create({
      title: 'Eins', columnId: col.id, priority: 'urgent', dueDate: '2030-01-31',
      labelIds: [label.id], subtasks: [{ title: 'Sub', done: true }],
    });
    const t2 = await repo.tasks.create({ title: 'Zwei', columnId: col.id });
    const blob = new Blob([new Uint8Array([137, 80, 78, 71, 1, 2, 3])], { type: 'image/png' });
    let attMeta = null;
    if (withBlob) {
      attMeta = { ...(await repo.attachments.create({ taskId: t1.id, name: 'p.png', blob })) };
      delete attMeta.blob;
    }
    repo.close();
    return JSON.parse(JSON.stringify({ col, label, tasks: [t1, t2], attMeta }));
  }, { id, withBlob });
  await page.reload();
  await page.waitForLoadState('networkidle');
  const after = await page.evaluate(async ({ id, withBlob }) => {
    const { openRepository } = await import('/src/data/index.js');
    const repo = await openRepository(id, { requestPersistence: false });
    const col = (await repo.columns.list())[0];
    const label = (await repo.labels.list())[0];
    const tasks = await repo.tasks.list();
    let attMeta = null;
    let bytes = null;
    if (withBlob) {
      const att = (await repo.attachments.list({ taskId: tasks.find((t) => t.title === 'Eins').id }))[0];
      const full = await repo.attachments.get(att.id);
      bytes = [...new Uint8Array(await full.blob.arrayBuffer())];
      attMeta = { ...full };
      delete attMeta.blob;
    }
    repo.close();
    return JSON.parse(JSON.stringify({ col, label, tasks, attMeta, bytes }));
  }, { id, withBlob });
  expect(after.col).toEqual(before.col);
  expect(after.label).toEqual(before.label);
  expect(after.attMeta).toEqual(before.attMeta);
  if (withBlob) expect(after.bytes).toEqual([137, 80, 78, 71, 1, 2, 3]);
  const byId = (a) => Object.fromEntries(a.map((t) => [t.id, t]));
  expect(byId(after.tasks)).toEqual(byId(before.tasks));
});

// Gemeinsamer Helfer im Seitenkontext: v1-DB mit drei Tasks und einem Anhang anlegen.
const SEED_V1 = async (name, withBlob) => {
  const { openIdb, IdbEngine } = await import('/src/data/idb-engine.js');
  const { MIGRATIONS } = await import('/src/data/migrations.js');
  const { Repository } = await import('/src/data/repository.js');
  const db = await openIdb(name, { migrations: MIGRATIONS });
  const repo = new Repository(new IdbEngine(db), { channel: null });
  const col = await repo.columns.create({ title: 'A' });
  const tasks = [];
  for (const title of ['T1', 'T2', 'T3']) tasks.push(await repo.tasks.create({ title, columnId: col.id, dueDate: '2030-05-05' }));
  if (withBlob) await repo.attachments.create({ taskId: tasks[0].id, name: 'p.png', blob: new Blob([new Uint8Array([9, 8, 7, 6])], { type: 'image/png' }) });
  repo.close();
  return JSON.parse(JSON.stringify(tasks));
};

test('migration: v1 zu v2 ohne Datenverlust', async ({ page, browserName }) => {
  const withBlob = !blobsUnsupported(browserName);
  const name = 'join-' + account();
  const res = await page.evaluate(async ({ name, seed, withBlob }) => {
    const originals = await (new Function(`return (${seed})`))()(name, withBlob);
    const { openIdb } = await import('/src/data/idb-engine.js');
    const { MIGRATIONS } = await import('/src/data/migrations.js');
    const m2 = (db, tx) => {
      const store = tx.objectStore('tasks');
      store.createIndex('byDue', 'dueDate', { unique: false });
      store.openCursor().onsuccess = (e) => {
        const cursor = e.target.result;
        if (!cursor) return;
        cursor.update({ ...cursor.value, migratedV2: true });
        cursor.continue();
      };
    };
    const db = await openIdb(name, { migrations: [...MIGRATIONS, m2] });
    const tx = db.transaction(['tasks', 'attachments'], 'readonly');
    const all = await new Promise((ok, fail) => { const r = tx.objectStore('tasks').getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });
    const hasIndex = tx.objectStore('tasks').indexNames.contains('byDue');
    const atts = await new Promise((ok, fail) => { const r = tx.objectStore('attachments').getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });
    const bytes = atts.length ? [...new Uint8Array(await atts[0].blob.arrayBuffer())] : [];
    const version = db.version;
    db.close();
    return { originals, all: JSON.parse(JSON.stringify(all)), hasIndex, bytes, version, attCount: atts.length };
  }, { name, seed: SEED_V1.toString(), withBlob });
  expect(res.version).toBe(2);
  expect(res.hasIndex).toBe(true);
  expect(res.all).toHaveLength(3);
  for (const o of res.originals) {
    expect(res.all.find((t) => t.id === o.id)).toEqual({ ...o, migratedV2: true });
  }
  expect(res.attCount).toBe(withBlob ? 1 : 0);
  if (withBlob) expect(res.bytes).toEqual([9, 8, 7, 6]);
});

test('migration: fehlschlagender Schritt lässt v1 intakt', async ({ page, browserName }) => {
  const withBlob = !blobsUnsupported(browserName);
  const name = 'join-' + account();
  const res = await page.evaluate(async ({ name, seed, withBlob }) => {
    const originals = await (new Function(`return (${seed})`))()(name, withBlob);
    const { openIdb } = await import('/src/data/idb-engine.js');
    const { MIGRATIONS } = await import('/src/data/migrations.js');
    let rejected = false;
    try {
      await openIdb(name, { migrations: [...MIGRATIONS, () => { throw new Error('boom'); }] });
    } catch {
      rejected = true;
    }
    const db = await openIdb(name, { migrations: MIGRATIONS });
    const tx = db.transaction(['tasks'], 'readonly');
    const all = await new Promise((ok, fail) => { const r = tx.objectStore('tasks').getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });
    const version = db.version;
    db.close();
    return { rejected, version, originals, all: JSON.parse(JSON.stringify(all)) };
  }, { name, seed: SEED_V1.toString(), withBlob });
  expect(res.rejected).toBe(true);
  expect(res.version).toBe(1);
  const byId = (a) => Object.fromEntries(a.map((t) => [t.id, t]));
  expect(byId(res.all)).toEqual(byId(res.originals));
});

test('isolation: Konten getrennt', async ({ page }) => {
  const idA = account();
  const idB = account();
  const res = await page.evaluate(async ({ idA, idB }) => {
    const { openRepository } = await import('/src/data/index.js');
    const a = await openRepository(idA, { requestPersistence: false });
    await a.contacts.create({ name: 'Ada' });
    const b = await openRepository(idB, { requestPersistence: false });
    const bContacts = await b.contacts.list();
    const aContacts = await a.contacts.list();
    const names = indexedDB.databases ? (await indexedDB.databases()).map((d) => d.name) : null;
    a.close();
    b.close();
    return { a: aContacts.length, b: bContacts.length, names };
  }, { idA, idB });
  expect(res.a).toBe(1);
  expect(res.b).toBe(0);
  if (res.names) expect(res.names).toEqual(expect.arrayContaining([`join-${idA}`, `join-${idB}`]));
});

test('tab: change über BroadcastChannel', async ({ page }) => {
  const id = account();
  const page2 = await page.context().newPage();
  const errors2 = [];
  page2.on('pageerror', (err) => errors2.push(String(err)));
  await gotoClean(page2, '/styleguide');
  await page2.evaluate(async (id) => {
    const { openRepository } = await import('/src/data/index.js');
    const repo = await openRepository(id, { requestPersistence: false });
    window.__events = [];
    repo.addEventListener('change', (e) => window.__events.push(e.detail));
    window.__repo = repo;
  }, id);
  const taskId = await page.evaluate(async (id) => {
    const { openRepository } = await import('/src/data/index.js');
    const repo = await openRepository(id, { requestPersistence: false });
    const col = await repo.columns.create({ title: 'A' });
    const t = await repo.tasks.create({ title: 'X', columnId: col.id });
    window.__repo = repo;
    return t.id;
  }, id);
  await expect.poll(async () => (await page2.evaluate(() => window.__events))
    .some((e) => e.entity === 'tasks' && e.op === 'create' && e.remote === true && e.id === taskId)).toBe(true);
  expect(errors2).toEqual([]);
});

test('versionchange: alter Tab wird geschlossen', async ({ page }) => {
  const id = account();
  const page2 = await page.context().newPage();
  const errors2 = [];
  page2.on('pageerror', (err) => errors2.push(String(err)));
  await gotoClean(page2, '/styleguide');
  await page.evaluate(async (id) => {
    const { openRepository } = await import('/src/data/index.js');
    const repo = await openRepository(id, { requestPersistence: false });
    window.__closed = null;
    repo.addEventListener('closed', (e) => { window.__closed = e.detail.reason; });
    window.__repo = repo;
  }, id);
  const version = await page2.evaluate(async (id) => {
    const { openIdb } = await import('/src/data/idb-engine.js');
    const { dbName } = await import('/src/data/index.js');
    const { MIGRATIONS } = await import('/src/data/migrations.js');
    const db = await openIdb(dbName(id), { migrations: [...MIGRATIONS, (db) => db.createObjectStore('extra')] });
    const v = db.version;
    db.close();
    return v;
  }, id);
  expect(version).toBe(2);
  await expect.poll(() => page.evaluate(() => window.__repo.closed)).toBe(true);
  const code = await page.evaluate(async () => {
    try { await window.__repo.tasks.list(); return null; } catch (e) { return e.code; }
  });
  expect(code).toBe('STORAGE_UNAVAILABLE');
  expect(errors2).toEqual([]);
});
