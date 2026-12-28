import { test, expect } from '@playwright/test';
import { gotoClean, gotoReady } from './helpers.js';

const durations = (page, sel) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).transitionDuration.split(',').map((s) => s.trim()));

test.describe('reduced motion', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoClean(page, '/styleguide');
  });

  test('Emulation aktiv', async ({ page }) => {
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
  });

  test('Transition-Dauern sind 0s', async ({ page }) => {
    await page.locator('[popovertarget="sg-menu"]').click();
    for (const sel of ['.btn', '.card', '#sg-menu .menu-item']) {
      for (const d of await durations(page, sel)) expect(d, sel).toBe('0s');
    }
    await page.keyboard.press('Escape');
    await page.locator('[data-dialog-open="sg-dialog"]').click();
    for (const d of await durations(page, '#sg-dialog')) expect(d).toBe('0s');
  });

  test('scroll-behavior ist auto', async ({ page }) => {
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');
  });
});

test('ohne Reduktion hat .btn eine Transition', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await gotoClean(page, '/styleguide');
  const ds = await durations(page, '.btn');
  expect(ds.some((d) => parseFloat(d) > 0)).toBe(true);
});

test('Phase 6: Palette und Dialoge ohne Transition', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gotoReady(page, '/login');
  await page.getByRole('button', { name: 'Als Gast fortfahren' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.locator('[data-action="open-palette"]').waitFor();
  await page.keyboard.press('Control+k');
  await expect(page.locator('dialog.palette')).toBeVisible();
  for (const d of await durations(page, 'dialog.palette')) expect(d).toBe('0s');
  expect(await page.locator('dialog.palette').evaluate((el) => el.getAnimations().length)).toBe(0);
  await page.keyboard.press('Escape');
  await page.keyboard.press('?');
  await expect(page.locator('dialog.shortcut-help')).toBeVisible();
  for (const d of await durations(page, 'dialog.shortcut-help')) expect(d).toBe('0s');
});
