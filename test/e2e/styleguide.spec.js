import { test, expect } from '@playwright/test';
import { gotoClean } from './helpers.js';

test('alle Basiskomponenten sind vorhanden', async ({ page }) => {
  await gotoClean(page, '/styleguide');
  await expect(page.locator('.btn[data-variant="primary"]').first()).toBeVisible();
  await expect(page.locator('.field input').first()).toBeVisible();
  await expect(page.locator('.chip').first()).toBeVisible();
  await expect(page.locator('.avatar').first()).toBeVisible();
  await expect(page.locator('button[data-dialog-open]')).toBeVisible();
  await expect(page.locator('dialog.dialog')).toHaveCount(1);
  await expect(page.locator('.toast-region')).toHaveCount(1);
  await page.locator('[data-demo-toast]').first().click();
  await expect(page.locator('.toast').first()).toContainText('Aufgabe gelöscht.');
  await page.locator('[popovertarget="sg-menu"]').click();
  await expect(page.locator('#sg-menu')).toBeVisible();
  expect(await page.locator('#sg-menu').evaluate((el) => el.matches(':popover-open'))).toBe(true);
});

test('Manrope ist geladen, genau ein Font-Request', async ({ page }) => {
  const fontRequests = [];
  page.on('request', (r) => { if (r.url().includes('manrope-latin-wght.woff2')) fontRequests.push(r.url()); });
  await gotoClean(page, '/styleguide');
  const ok = await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('16px Manrope'); });
  expect(ok).toBe(true);
  expect(fontRequests).toHaveLength(1);
});

test('Glas nutzt backdrop-filter', async ({ page }) => {
  await gotoClean(page, '/styleguide');
  const bf = await page.locator('article.card').evaluate((el) => getComputedStyle(el).backdropFilter);
  expect(bf).toContain('blur(12px)');
});

test('Themes unterscheiden sich', async ({ page }) => {
  await gotoClean(page, '/styleguide');
  const theme = page.locator('[data-pref="theme"]');
  const bg = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  // Theme-Welle setzt das Theme asynchron: auf den Endzustand warten.
  await theme.getByText('Dunkel').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const dark = await bg();
  await theme.getByText('Hell').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect.poll(bg).not.toBe(dark);
});

test('Ueberschriften-Hierarchie ohne Spruenge', async ({ page }) => {
  await gotoClean(page, '/styleguide');
  const levels = await page.evaluate(() => [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => Number(h.tagName[1])));
  expect(levels.filter((l) => l === 1)).toHaveLength(1);
  expect(levels[0]).toBe(1);
  expect(levels).toContain(2);
  for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
});
