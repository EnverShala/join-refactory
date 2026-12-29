import { test, expect } from '@playwright/test';
import { collectNetwork, gotoClean } from './helpers.js';

const PAGES = ['/styleguide'];

test('keine Fremd-Origins, keine CSP-Verletzungen', async ({ page }) => {
  const net = await collectNetwork(page);
  await gotoClean(page, '/styleguide');
  await page.locator('[data-dialog-open="sg-dialog"]').click();
  await expect(page.locator('#sg-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('[popovertarget="sg-menu"]').click();
  await expect(page.locator('#sg-menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('[data-demo-toast]').first().click();
  await expect(page.locator('.toast').first()).toBeVisible();
  const theme = page.locator('[data-pref="theme"]');
  await theme.getByText('Hell').click();
  await theme.getByText('Dunkel').click();
  const lang = page.locator('[data-pref="lang"]');
  await lang.getByText('English').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await lang.getByText('Deutsch').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await page.waitForLoadState('networkidle');
  await net.finish();
  expect(net.foreign).toEqual([]);
  expect(net.violations).toEqual([]);
  expect(net.errors).toEqual([]);
});

test('Response-Header', async ({ page }) => {
  const res = await page.request.get('/styleguide');
  const h = res.headers();
  expect(h['content-security-policy']).toContain("default-src 'self'");
  expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(h['x-content-type-options']).toBe('nosniff');
});

test('Meta-CSP aktiv', async ({ page }) => {
  for (const p of PAGES) {
    await page.goto(p);
    const content = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
    expect(content).toContain("default-src 'self'");
  }
});

test('Selbsttest des Detektors schlaegt bei Fremd-Request an', async ({ page }) => {
  const net = await collectNetwork(page);
  await gotoClean(page, '/styleguide');
  await page.evaluate(() => {
    const img = document.createElement('img');
    img.src = 'https://example.com/x.png';
    document.body.append(img);
  });
  await page.waitForTimeout(500);
  await net.finish();
  expect(net.foreign.length + net.violations.length).toBeGreaterThan(0);
});

test('Detektor meldet andere 404 weiterhin', async ({ page }) => {
  const net = await collectNetwork(page);
  await gotoClean(page, '/styleguide');
  await page.evaluate(() => fetch('/gibt-es-nicht'));
  await expect.poll(() => net.errors.length).toBeGreaterThan(0);
  expect(net.errors.join(' ')).toContain('404');
});

test('Resource-Timing enthaelt nur eigenen Origin', async ({ page }) => {
  for (const p of PAGES) {
    await gotoClean(page, p);
    const names = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name));
    expect(names.length).toBeGreaterThan(0);
    const origin = new URL(page.url()).origin;
    for (const n of names) expect(n.startsWith(origin)).toBe(true);
  }
});

test('Phase-3-Seiten: keine Fremd-Origins, keine CSP-Verletzungen', async ({ page }) => {
  const net = await collectNetwork(page);
  // Die Ausnahme für die Probe darf nicht ins Leere greifen: sie muss wirklich mit 404 antworten.
  const probe = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/auth/config');
  for (const p of ['/login', '/signup', '/imprint.de', '/imprint.en', '/privacy.de', '/privacy.en', '/accessibility.de', '/accessibility.en', '/help.de', '/help.en']) await gotoClean(page, p);
  await page.evaluate(() => sessionStorage.setItem('join.session', JSON.stringify({ accountId: 'guest' })));
  for (const p of ['/dashboard', '/board', '/contacts', '/settings']) await gotoClean(page, p);
  expect((await probe).status()).toBe(404);
  await net.finish();
  expect(net.foreign).toEqual([]);
  expect(net.violations).toEqual([]);
  expect(net.errors).toEqual([]);
});

test('Phase-3-Seiten: Meta-CSP aktiv', async ({ page }) => {
  for (const p of ['/login', '/signup', '/dashboard', '/board', '/contacts', '/settings', '/privacy.de', '/imprint.de', '/help.de']) {
    await page.goto(p);
    const content = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
    expect(content, p).toContain("default-src 'self'");
  }
});

test('Board mit Archiv: keine Fremd-Requests, keine CSP-Verletzung', async ({ page }) => {
  const net = await collectNetwork(page);
  await gotoClean(page, '/login');
  await page.locator('button:has-text("Als Gast")').first().click();
  await page.waitForURL(/\/dashboard$/);
  await page.goto('/board');
  await expect(page.locator('.board')).not.toHaveAttribute('aria-busy', 'true');
  await page.locator('.card-task a').first().click();
  await expect(page.locator('dialog.task-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.goto('/board?archive=1');
  await expect(page.locator('dialog.archive-dialog')).toBeVisible();
  await page.waitForLoadState('networkidle');
  await net.finish();
  expect(net.foreign).toEqual([]);
  expect(net.violations).toEqual([]);
  expect(net.errors).toEqual([]);
});

test('Gast pollt nicht: kein /api/changes und keine Sync-UI', async ({ page }) => {
  const feed = [];
  page.on('request', (r) => { if (new URL(r.url()).pathname === '/api/changes') feed.push(r.url()); });
  await page.goto('/login');
  await page.locator('button:has-text("Als Gast")').first().click();
  await page.waitForURL(/\/dashboard$/);
  for (const p of ['/board', '/contacts', '/dashboard']) {
    await page.goto(p);
    await page.locator('html[data-ready]').waitFor({ state: 'attached' });
    // Länger als ein Takt, dazu der Anlass, der sonst sofort abfragt.
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForTimeout(6000);
    for (const selector of ['[data-sync-line]', '[data-sync-banner]']) {
      await expect(page.locator(selector), `${p} ${selector}`).toHaveCount(1);
      await expect(page.locator(selector), `${p} ${selector}`).toBeHidden();
    }
    await expect(page.locator('#sync-button'), p).toBeHidden();
  }
  expect(feed).toEqual([]);
});
