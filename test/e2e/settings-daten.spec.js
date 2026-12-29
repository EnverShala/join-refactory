import { test, expect } from '@playwright/test';
import { asGuestSession, gotoReady } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await asGuestSession(page);
});

const section = (page) => page.locator('section#daten');
const heading = (page) => page.locator('#set-data');

test('/settings#daten zeigt den Datenbereich und fokussiert die Überschrift', async ({ page }) => {
  await gotoReady(page, '/settings#daten');
  await expect(section(page)).toBeVisible();
  await expect(heading(page)).toBeFocused();
  await expect(heading(page)).toBeInViewport();
});

test('/settings ohne Anker zeigt den Datenbereich und lässt den Fokus stehen', async ({ page }) => {
  await gotoReady(page, '/settings');
  await expect(section(page)).toBeVisible();
  await expect(heading(page)).not.toBeFocused();
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
});

test('nachträglicher Wechsel auf #daten springt zum Abschnitt', async ({ page }) => {
  await gotoReady(page, '/settings');
  await page.evaluate(() => { location.hash = '#daten'; });
  await expect(heading(page)).toBeFocused();
  await expect(heading(page)).toBeInViewport();
});
