import { test, expect } from '@playwright/test';
import { gotoClean } from './helpers.js';

async function open(page, errors) {
  page.on('pageerror', (err) => errors.push(String(err)));
  await gotoClean(page, '/styleguide');
  await page.waitForFunction(() => document.documentElement.lang);
}

const account = () => 'e2e-' + crypto.randomUUID();

test('persist: Anfrage beim ersten Schreiben', async ({ page }) => {
  const errors = [];
  await open(page, errors);
  const id = account();
  await page.evaluate(async (id) => {
    const m = await import('/src/data/index.js');
    const repo = await m.openRepository(id);
    if ((await repo.meta.get('persist')) !== undefined) throw new Error('Merker schon da');
    await repo.columns.create({ title: 'X' });
    window.__repo = repo;
  }, id);
  await expect.poll(() => page.evaluate(async () => (await window.__repo.meta.get('persist'))?.requested), { timeout: 5000 }).toBe(true);
  expect(errors).toEqual([]);
});

test('persist: Schreibpfad blockiert nicht', async ({ page }) => {
  const errors = [];
  await page.addInitScript(() => {
    Object.defineProperty(StorageManager.prototype, 'persist', { configurable: true, value: () => new Promise(() => {}) });
    Object.defineProperty(StorageManager.prototype, 'persisted', { configurable: true, value: async () => false });
  });
  await open(page, errors);
  const id = account();
  const ok = await page.evaluate(async (id) => {
    const m = await import('/src/data/index.js');
    const repo = await m.openRepository(id);
    const work = (async () => { await repo.columns.create({ title: 'A' }); await repo.columns.create({ title: 'B' }); return true; })();
    return Promise.race([work, new Promise((r) => setTimeout(() => r(false), 2000))]);
  }, id);
  expect(ok).toBe(true);
  expect(errors).toEqual([]);
});

test('storageStatus: Form', async ({ page }) => {
  const errors = [];
  await open(page, errors);
  const s = await page.evaluate(async (id) => {
    const m = await import('/src/data/index.js');
    return m.storageStatus(await m.openRepository(id));
  }, account());
  expect(Object.keys(s).sort()).toEqual(['granted', 'persisted', 'quota', 'requested', 'supported', 'usage']);
  expect(typeof s.persisted).toBe('boolean');
  for (const k of ['usage', 'quota']) expect(s[k] === null || typeof s[k] === 'number').toBe(true);
  expect(errors).toEqual([]);
});

test('quota: Toast bei QuotaError', async ({ page }) => {
  const errors = [];
  await open(page, errors);
  const handled = await page.evaluate(async () => (await import('/src/app/storage-notice.js')).reportStorageError({ code: 'QUOTA' }));
  expect(handled).toBe(true);
  await expect(page.locator('#toasts .toast')).toContainText('Speicher ist voll');
  await page.evaluate(async () => {
    await (await import('/src/app/i18n.js')).setLocale('en');
    (await import('/src/app/storage-notice.js')).reportStorageError({ code: 'QUOTA' });
  });
  await expect(page.locator('#toasts .toast').last()).toContainText('Storage is full');
  expect(errors).toEqual([]);
});

test('storage-Toast: gleicher Grund nur einmal offen, nach Schließen wieder möglich', async ({ page }) => {
  const errors = [];
  await open(page, errors);
  await page.evaluate(async () => {
    const { reportStorageError } = await import('/src/app/storage-notice.js');
    for (let i = 0; i < 3; i++) reportStorageError({ code: 'STORAGE_UNAVAILABLE', reason: 'closed' });
    for (let i = 0; i < 2; i++) reportStorageError({ code: 'QUOTA' });
  });
  await expect(page.locator('#toasts .toast')).toHaveCount(2);
  const closedToast = page.locator('#toasts .toast').first();
  await closedToast.getByRole('button', { name: /schließen|dismiss/i }).click();
  await expect(page.locator('#toasts .toast')).toHaveCount(1);
  await page.evaluate(async () => {
    (await import('/src/app/storage-notice.js')).reportStorageError({ code: 'STORAGE_UNAVAILABLE', reason: 'closed' });
  });
  await expect(page.locator('#toasts .toast')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('quota: unbehandelte Ablehnung', async ({ page }) => {
  const errors = [];
  await open(page, errors);
  await page.evaluate(() => { Promise.reject(Object.assign(new Error('q'), { code: 'QUOTA' })); });
  await expect(page.locator('#toasts .toast')).toContainText('Speicher ist voll');
  expect(errors).toEqual([]);
});

test('quota: echter Quota-Fehler (Chromium, CDP)', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Storage.overrideQuotaForOrigin nur in Chromium');
  const errors = [];
  await open(page, errors);
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('Storage.overrideQuotaForOrigin', { origin: 'http://127.0.0.1:4173', quotaSize: 1024 * 1024 });
  } catch {
    test.skip(true, 'CDP Storage.overrideQuotaForOrigin nicht verfügbar (Assumption A1)');
  }
  const res = await page.evaluate(async (id) => {
    const m = await import('/src/data/index.js');
    const repo = await m.openRepository(id);
    const col = await repo.columns.create({ title: 'Q' });
    const task = await repo.tasks.create({ title: 'T', columnId: col.id });
    let code = null;
    for (let i = 0; i < 10 && !code; i++) {
      try {
        await repo.attachments.create({ taskId: task.id, name: `a${i}.png`, blob: new Blob([new Uint8Array(4 * 1024 * 1024)], { type: 'image/png' }) });
      } catch (e) { code = e.code; }
    }
    return { code, columns: (await repo.columns.list()).length, tasks: (await repo.tasks.list()).length };
  }, account());
  expect(res).toEqual({ code: 'QUOTA', columns: 1, tasks: 1 });
  expect(errors).toEqual([]);
});

test('seed: Standardspalten idempotent', async ({ page }) => {
  const errors = [];
  await open(page, errors);
  const id = account();
  const run = (id) => page.evaluate(async (id) => {
    const m = await import('/src/data/index.js');
    const repo = await m.openRepository(id);
    const titles = ['To do', 'In Arbeit', 'Warten auf Feedback', 'Erledigt'];
    await m.seedDefaultColumns(repo, titles);
    await m.seedDefaultColumns(repo, titles);
    const cols = await repo.columns.list();
    repo.close();
    return cols.map((c) => [c.title, !!c.isDone]);
  }, id);
  const expected = [['To do', false], ['In Arbeit', false], ['Warten auf Feedback', false], ['Erledigt', true]];
  expect(await run(id)).toEqual(expected);
  await page.reload();
  await page.waitForFunction(() => document.documentElement.lang);
  expect(await run(id)).toEqual(expected);
  expect(errors).toEqual([]);
});

test('seed: zwei Repositories (Tabs) gleichzeitig legen nur vier Spalten an', async ({ page }) => {
  const errors = [];
  await open(page, errors);
  const cols = await page.evaluate(async (id) => {
    const m = await import('/src/data/index.js');
    const a = await m.openRepository(id, { requestPersistence: false });
    const b = await m.openRepository(id, { requestPersistence: false });
    const titles = ['To do', 'In Arbeit', 'Warten auf Feedback', 'Erledigt'];
    await Promise.all([m.seedDefaultColumns(a, titles), m.seedDefaultColumns(b, titles)]);
    const list = await a.columns.list();
    a.close();
    b.close();
    return list.map((c) => [c.title, !!c.isDone]);
  }, account());
  expect(cols).toEqual([['To do', false], ['In Arbeit', false], ['Warten auf Feedback', false], ['Erledigt', true]]);
  expect(errors).toEqual([]);
});
