import { test, expect } from '@playwright/test';
import { gotoClean, asGuestSession } from './helpers.js';

const NAMES = ['imprint', 'privacy', 'accessibility', 'help'];

test.describe('ohne JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  for (const name of NAMES) {
    for (const lang of ['de', 'en']) {
      test(`/${name}.${lang} ist lesbar`, async ({ page }) => {
        await page.goto(`/${name}.${lang}`);
        await expect(page.locator('html')).toHaveAttribute('lang', lang);
        await expect(page.locator('h1').first()).toBeVisible();
        await expect(page.locator('main')).toBeVisible();
        await expect(page.locator('footer.legal-foot')).toBeVisible();
      });
    }
  }
});

test('Aushandlung per Accept-Language', async ({ browser }) => {
  const en = await browser.newContext({ extraHTTPHeaders: { 'Accept-Language': 'en-US,en;q=0.9' } });
  const p1 = await en.newPage();
  const res = await p1.goto('/privacy');
  await expect(p1.locator('html')).toHaveAttribute('lang', 'en');
  expect(res.headers()['vary'] ?? '').toMatch(/accept-language/i);
  await en.close();
  const none = await browser.newContext({ locale: 'de-DE', extraHTTPHeaders: { 'Accept-Language': '' } });
  const p2 = await none.newPage();
  await p2.goto('/privacy');
  await expect(p2.locator('html')).toHaveAttribute('lang', 'de');
  await none.close();
});

test('feste Sprache in URL bleibt trotz App-Sprache', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('join.lang', 'de'));
  await page.goto('/imprint.en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('Footer auf /login folgt dem Sprachwechsel', async ({ page }) => {
  await gotoClean(page, '/login');
  const links = page.locator('footer.legal-foot a[data-legal]');
  await expect(links).toHaveCount(4);
  await expect(page.locator('a[data-legal="imprint"]').first()).toHaveAttribute('href', '/imprint.de');
  await page.locator('[popovertarget="appearance-menu"]').click();
  await page.locator('[data-pref="lang"] label.segmented-option:has(input[value="en"])').click();
  const imprint = page.locator('footer.legal-foot a[data-legal="imprint"]');
  await expect(imprint).toHaveAttribute('href', '/imprint.en');
  await imprint.click();
  await expect(page).toHaveURL(/\/imprint\.en$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('Gast auf /board: Footer und Hilfe-Link im Benutzermenü', async ({ page }) => {
  await asGuestSession(page);
  await gotoClean(page, '/board');
  await page.waitForSelector('html[data-ready]');
  await expect(page.locator('footer.legal-foot a[data-legal]')).toHaveCount(4);
  await expect(page.locator('.menu-item[data-legal="help"]')).toHaveAttribute('href', '/help.de');
});

test('Altlink /imprint.html leitet um', async ({ page }) => {
  await page.goto('/imprint.html');
  await expect(page).toHaveURL(/\/imprint$/);
});
