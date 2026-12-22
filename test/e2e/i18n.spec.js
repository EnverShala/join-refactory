import { test, expect } from '@playwright/test';
import { gotoClean } from './helpers.js';

const choose = (page, value) => page.locator(`[data-pref="lang"] label.segmented-option:has(input[value="${value}"])`).click();
const trigger = (page) => page.locator('[popovertarget="sg-menu"]');

test.describe('Standard ohne Ableitung', () => {
  test.use({ locale: 'en-US' });
  test('Deutsch trotz en-US, nichts gespeichert', async ({ page }) => {
    await gotoClean(page, '/styleguide');
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await expect(page.locator('.skip')).toHaveText('Zum Inhalt springen');
    await expect(page.locator('[data-demo-date]')).toHaveText('22.12.2026');
    expect(await page.evaluate(() => localStorage.length)).toBe(0);
  });
});

test('EN wählen, Formate, Reload', async ({ page }) => {
  await gotoClean(page, '/styleguide');
  await choose(page, 'en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.skip')).toHaveText('Skip to content');
  await expect(page.locator('[data-demo-date]')).toHaveText('12/22/2026');
  await expect(page.locator('[data-demo-number]')).toHaveText('1,234.5');
  await expect(page.locator('[data-demo-plural="3"]')).toHaveText('3 tasks');
  await expect(trigger(page)).toHaveAttribute('aria-label', 'More actions');
  expect(await page.evaluate(() => localStorage.getItem('join.lang'))).toBe('en');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.skip')).toHaveText('Skip to content');
  await expect(page).toHaveTitle('Style guide – Join');
});

test('Ansage Sprache: English mit lang=de', async ({ page }) => {
  await gotoClean(page, '/styleguide');
  await choose(page, 'en');
  const span = page.locator('#announcer span');
  await expect(span).toHaveText('Sprache: English');
  await expect(span).toHaveAttribute('lang', 'de');
});

test('zurück zu DE', async ({ page }) => {
  await gotoClean(page, '/styleguide');
  await choose(page, 'en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await choose(page, 'de');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(page.locator('.skip')).toHaveText('Zum Inhalt springen');
  await expect(page.locator('[data-demo-date]')).toHaveText('22.12.2026');
  await expect(page.locator('[data-demo-number]')).toHaveText('1.234,5');
  expect(await page.evaluate(() => localStorage.getItem('join.lang'))).toBe('de');
});

test('nur aktive Sprache geladen', async ({ page }) => {
  const urls = [];
  page.on('request', (r) => urls.push(new URL(r.url()).pathname));
  await gotoClean(page, '/styleguide');
  expect(urls.filter((u) => u === '/src/i18n/en.js')).toHaveLength(0);
  expect(urls.filter((u) => u === '/src/i18n/de.js').length).toBeGreaterThan(0);
  await choose(page, 'en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  expect(urls.filter((u) => u === '/src/i18n/en.js')).toHaveLength(1);
});

test('manipulierter Wert wird ignoriert', async ({ page }) => {
  const urls = [];
  page.on('request', (r) => urls.push(new URL(r.url()).pathname));
  await page.addInitScript(() => localStorage.setItem('join.lang', '../../evil'));
  await gotoClean(page, '/styleguide');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  const bad = urls.filter((u) => u.startsWith('/src/i18n/') && !/^\/src\/i18n\/(de|en)\.js$/.test(u));
  expect(bad).toEqual([]);
  expect(urls.some((u) => u.includes('evil'))).toBe(false);
});
