import { test, expect } from '@playwright/test';
import { gotoClean, readPixels } from './helpers.js';

const FILES = [
  ['/public/icons/favicon.svg', 'image/svg+xml'],
  ['/favicon.ico', 'image/x-icon'],
  ['/public/icons/apple-touch-icon.png', 'image/png'],
  ['/public/icons/icon-192.png', 'image/png'],
  ['/public/icons/icon-512.png', 'image/png'],
  ['/public/icons/icon-maskable-512.png', 'image/png'],
  ['/manifest.webmanifest', 'application/manifest+json'],
  ['/public/icons/logo.svg', 'image/svg+xml'],
];

test('Icon-Dateien laden mit korrektem Typ', async ({ request }) => {
  for (const [url, type] of FILES) {
    const res = await request.get(url);
    expect(res.status(), url).toBe(200);
    expect(res.headers()['content-type'], url).toContain(type);
  }
});

test('Manifest-Icons existieren und haben die angegebene Groesse', async ({ page, request }) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest.icons.length).toBeGreaterThan(0);
  await gotoClean(page, '/styleguide');
  for (const icon of manifest.icons) {
    const res = await request.get(icon.src);
    expect(res.status(), icon.src).toBe(200);
    const w = await page.evaluate((src) => new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img.naturalWidth);
      img.onerror = () => reject(new Error('Bild nicht ladbar'));
      img.src = src;
    }), icon.src);
    expect(`${w}x${w}`, icon.src).toBe(icon.sizes);
  }
});

test('Head-Links fuer Icons und Manifest', async ({ page }) => {
  for (const p of ['/', '/styleguide']) {
    await page.goto(p);
    await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveCount(1);
    await expect(page.locator('link[rel="icon"][href="/favicon.ico"]')).toHaveCount(1);
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
    await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
  }
});

test('Sprite-Logo rendert den Verlauf', async ({ page, context }) => {
  await gotoClean(page, '/styleguide');
  const buf = await page.locator('.brand svg').first().screenshot();
  const { data } = await readPixels(context, buf);
  let found = false;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 200 && data[i] < 120 && data[i + 1] > 140 && data[i + 2] > 200) { found = true; break; }
  }
  expect(found).toBe(true);
});

test('Logo-Bild im Styleguide', async ({ page }) => {
  await gotoClean(page, '/styleguide');
  const img = page.locator('img[src="/public/icons/logo.svg"]');
  expect(await img.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);
  expect(await img.getAttribute('alt')).toBeTruthy();
});

test('Logo rendert 36 px auf Startseite und Styleguide', async ({ page }) => {
  await gotoClean(page, '/styleguide');
  const logos = page.locator('.brand svg.icon');
  const n = await logos.count();
  expect(n).toBeGreaterThanOrEqual(2);
  for (let i = 0; i < n; i++) {
    const b = await logos.nth(i).boundingBox();
    expect(b.width, `Logo ${i} Breite`).toBeCloseTo(36, 0);
    expect(b.height, `Logo ${i} Höhe`).toBeCloseTo(36, 0);
  }
});

test('Maskable-Icon hält die Safe-Zone ein', async ({ page }) => {
  await gotoClean(page, '/styleguide');
  const r = await page.evaluate(() => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const n = img.naturalWidth;
      const c = document.createElement('canvas');
      c.width = n; c.height = n;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, n, n).data;
      const bg = [0x0a, 0x12, 0x20];
      const off = (i) => Math.max(...bg.map((v, k) => Math.abs(d[i + k] - v)));
      let outside = 0; let logo = 0;
      const half = n / 2; const radius = 0.4 * n;
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          const i = (y * n + x) * 4;
          const dist = Math.hypot(x + 0.5 - half, y + 0.5 - half);
          if (dist > radius) { if (off(i) > 3 || d[i + 3] < 252) outside++; }
          else if (off(i) > 3) logo++;
        }
      }
      resolve({ n, outside, logo });
    };
    img.onerror = () => reject(new Error('Bild nicht ladbar'));
    img.src = '/public/icons/icon-maskable-512.png';
  }));
  expect(r.n).toBe(512);
  expect(r.outside, 'Pixel außerhalb des 80-%-Kreises mit Logo-Farbe').toBe(0);
  expect(r.logo, 'Logo-Pixel innerhalb der Safe-Zone').toBeGreaterThan(1000);
});

test('Manifest für Standalone', async ({ request }) => {
  const m = await (await request.get('/manifest.webmanifest')).json();
  expect(m.display).toBe('standalone');
  expect(m.start_url).toBe('./');
  expect(m.scope).toBe('./');
  expect(m.id).toBe('./');
  expect(m.name).toBe('Join');
  expect(m.short_name).toBe('Join');
  expect(m.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
  expect(m.background_color).toMatch(/^#[0-9a-f]{6}$/i);
  expect(m.icons.filter((i) => i.purpose === 'maskable')).toHaveLength(1);
  const sizes = m.icons.map((i) => i.sizes);
  expect(sizes).toContain('192x192');
  expect(sizes).toContain('512x512');
});
