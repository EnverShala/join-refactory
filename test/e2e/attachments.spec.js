import { test, expect } from '@playwright/test';
import { clearAll, collectNetwork, waitReady } from './helpers.js';
import { makeJpegWithExif } from '../fixtures/make-jpeg-exif.mjs';
import { hasExif } from '../../src/task/image-pipeline.js';

let net;
test.beforeEach(async ({ page }) => {
  net = await collectNetwork(page);
  await page.addInitScript(() => {
    window.__urls = { created: 0, revoked: 0 };
    const c = URL.createObjectURL.bind(URL);
    const r = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = (b) => { window.__urls.created++; return c(b); };
    URL.revokeObjectURL = (u) => { window.__urls.revoked++; return r(u); };
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await waitReady(page);
  await page.getByRole('button', { name: 'Als Gast fortfahren' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/board');
  await expect(page.locator('.board')).not.toHaveAttribute('aria-busy', 'true');
  // Task-Dialog wird erst nach aria-busy verdrahtet.
  await waitReady(page);
});

const dlg = (page) => page.locator('dialog.task-dialog');

/** Echtes JPEG (Canvas) mit eingespleißtem Exif/GPS-Segment. */
async function exifJpeg(page, w, h) {
  const app1 = Array.from(makeJpegWithExif().slice(2, -2));
  const b64 = await page.evaluate(async ({ w, h, app1 }) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgb(200,60,60)';
    ctx.fillRect(0, 0, w, h);
    const bytes = new Uint8Array(await (await new Promise((res) => c.toBlob(res, 'image/jpeg'))).arrayBuffer());
    const out = new Uint8Array(bytes.length + app1.length);
    out.set(bytes.slice(0, 2), 0); out.set(app1, 2); out.set(bytes.slice(2), 2 + app1.length);
    let s = ''; for (const b of out) s += String.fromCharCode(b);
    return btoa(s);
  }, { w, h, app1 });
  return Buffer.from(b64, 'base64');
}

async function bigPng(page, w, h) {
  const b64 = await page.evaluate(async ({ w, h }) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').fillRect(0, 0, w, h);
    const bytes = new Uint8Array(await (await new Promise((res) => c.toBlob(res, 'image/png'))).arrayBuffer());
    let s = ''; for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s);
  }, { w, h });
  return Buffer.from(b64, 'base64');
}

async function newTask(page, title) {
  await page.getByRole('button', { name: 'Aufgabe anlegen' }).first().click();
  await dlg(page).locator('#title').fill(title);
}
const save = async (page) => {
  await dlg(page).getByRole('button', { name: 'Aufgabe speichern' }).click();
  await expect(dlg(page)).toBeHidden();
};

const stored = (page) => page.evaluate(async () => {
  const dbs = (await indexedDB.databases()).filter((d) => d.name?.startsWith('join'));
  const out = [];
  for (const d of dbs) {
    const db = await new Promise((res) => { const r = indexedDB.open(d.name); r.onsuccess = () => res(r.result); });
    if (db.objectStoreNames.contains('attachments')) {
      const all = await new Promise((res) => { const g = db.transaction('attachments').objectStore('attachments').getAll(); g.onsuccess = () => res(g.result); });
      for (const a of all) {
        const buf = new Uint8Array(await a.blob.arrayBuffer());
        const bmp = await createImageBitmap(a.blob);
        out.push({ type: a.blob.type, name: a.name, bytes: Array.from(buf), w: bmp.width, h: bmp.height });
      }
    }
    db.close();
  }
  return out;
});

test('exif und resize', async ({ page }) => {
  const jpg = await exifJpeg(page, 3000, 2000);
  expect(hasExif(new Uint8Array(jpg))).toBe(true);
  const png = await bigPng(page, 4000, 3000);
  await newTask(page, 'Mit Bildern');
  await dlg(page).locator('#attach-input').setInputFiles([
    { name: 'foto.jpg', mimeType: 'image/jpeg', buffer: jpg },
    { name: 'gross.png', mimeType: 'image/png', buffer: png },
  ]);
  await expect(dlg(page).locator('.thumb')).toHaveCount(2);
  await save(page);
  const rows = await stored(page);
  expect(rows).toHaveLength(2);
  for (const r of rows) {
    expect(['image/webp', 'image/jpeg']).toContain(r.type);
    expect(hasExif(new Uint8Array(r.bytes))).toBe(false);
    expect(Math.max(r.w, r.h)).toBeLessThanOrEqual(2000);
  }
  await net.finish();
  expect(net.violations).toEqual([]);
});

test('type error', async ({ page }) => {
  await newTask(page, 'Typ');
  await dlg(page).locator('#attach-input').setInputFiles({ name: 'fake.png', mimeType: 'image/png', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>') });
  await expect(dlg(page).locator('.attach-status .is-error')).toContainText('fake.png: Dieses Format wird nicht unterstützt');
});

test('size error', async ({ page }) => {
  await newTask(page, 'Groesse');
  const big = Buffer.alloc(5 * 1024 * 1024 + 10, 1);
  await dlg(page).locator('#attach-input').setInputFiles({ name: 'riesig.jpg', mimeType: 'image/jpeg', buffer: big });
  await expect(dlg(page).locator('.attach-status .is-error')).toContainText('riesig.jpg ist größer als 5 MB');
});

test('limit', async ({ page }) => {
  const png = await bigPng(page, 20, 20);
  await newTask(page, 'Limit');
  const files = Array.from({ length: 11 }, (_, i) => ({ name: `b${i}.png`, mimeType: 'image/png', buffer: png }));
  await dlg(page).locator('#attach-input').setInputFiles(files);
  await expect(dlg(page).locator('.attach-status .is-error')).toContainText('höchstens 10 Bilder');
  await expect(dlg(page).locator('.thumb')).toHaveCount(10);
});

test('lightbox und objecturl', async ({ page }) => {
  const png = await bigPng(page, 40, 30);
  await newTask(page, 'Lightbox');
  await dlg(page).locator('#attach-input').setInputFiles([
    { name: 'a b.png', mimeType: 'image/png', buffer: png },
    { name: 'zwei.png', mimeType: 'image/png', buffer: png },
  ]);
  await expect(dlg(page).locator('.thumb')).toHaveCount(2);
  await save(page);
  await page.locator('.card-task', { hasText: 'Lightbox' }).locator('a').first().click();
  await expect(dlg(page).locator('.thumb')).toHaveCount(2);
  const first = dlg(page).locator('.thumb').first();
  await first.click();
  const lb = page.locator('dialog.lightbox');
  await expect(lb).toBeVisible();
  await expect(lb).toContainText('1 von 2');
  await expect(lb.locator('a[download]')).toHaveAttribute('download', /^(a b|zwei)\.(webp|jpg)$/);
  await page.keyboard.press('ArrowRight');
  await expect(lb).toContainText('2 von 2');
  await expect(lb.locator('[data-announcer]')).toContainText('2 von 2');
  await page.keyboard.press('Escape');
  await expect(lb).toBeHidden();
  await expect(dlg(page)).toBeVisible();
  await expect(first).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dlg(page)).toBeHidden();
  const urls = await page.evaluate(() => window.__urls);
  expect(urls.created).toBeGreaterThan(0);
  expect(urls.revoked).toBe(urls.created);
  await net.finish();
  expect(net.violations).toEqual([]);
});
