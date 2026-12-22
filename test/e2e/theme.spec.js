import { test, expect } from '@playwright/test';
import { gotoClean } from './helpers.js';

const bg = (page) => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
const choose = (page, name, value) => page.locator(`[data-pref="${name}"] label.segmented-option:has(input[value="${value}"])`).click();
const stored = (page) => page.evaluate(() => localStorage.length);

test('folgt dem System ohne Wahl', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await gotoClean(page, '/styleguide');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.*/);
  await expect(page.locator('[data-pref="theme"] input[value="system"]')).toBeChecked();
  const dark = await bg(page);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(() => bg(page)).not.toBe(dark);
});

test('nichts gespeichert ohne Wahl', async ({ page }) => {
  for (const path of ['/', '/styleguide']) {
    await page.emulateMedia({ colorScheme: 'dark' });
    await gotoClean(page, path);
    expect(await stored(page)).toBe(0);
    await page.emulateMedia({ colorScheme: 'light' });
    expect(await stored(page)).toBe(0);
  }
});

test('Hell wählen, speichern, Reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await gotoClean(page, '/styleguide');
  await choose(page, 'theme', 'light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(await page.evaluate(() => localStorage.getItem('join.theme'))).toBe('light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('[data-pref="theme"] input[value="light"]')).toBeChecked();
});

test('System wählen entfernt data-theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await gotoClean(page, '/styleguide');
  await choose(page, 'theme', 'light');
  await choose(page, 'theme', 'system');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.*/);
  expect(await page.evaluate(() => localStorage.getItem('join.theme'))).toBe('system');
  const dark = await bg(page);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(() => bg(page)).not.toBe(dark);
});

test('manipulierter Wert wird ignoriert', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.addInitScript(() => localStorage.setItem('join.theme', '<img src=x>'));
  await gotoClean(page, '/styleguide');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.*/);
  expect(errors).toEqual([]);
});

test('Ansage Farbschema: Hell', async ({ page }) => {
  await gotoClean(page, '/styleguide');
  await choose(page, 'theme', 'light');
  await expect(page.locator('#announcer')).toContainText('Farbschema: Hell');
});

test('kein FOUC: data-theme vor DOMContentLoaded', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('join.theme', 'light');
    document.addEventListener('DOMContentLoaded', () => {
      window.__themeAtDcl = document.documentElement.dataset.theme;
    });
  });
  await gotoClean(page, '/styleguide');
  expect(await page.evaluate(() => window.__themeAtDcl)).toBe('light');
});
