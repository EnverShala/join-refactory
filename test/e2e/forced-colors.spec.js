import { test, expect } from '@playwright/test';
import { gotoClean } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await gotoClean(page, '/styleguide');
});

const style = (loc, prop) => loc.first().evaluate((el, p) => getComputedStyle(el)[p], prop);

test('Emulation aktiv', async ({ page }) => {
  expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
});

test('backdrop-filter entfaellt', async ({ page }) => {
  expect(await style(page.locator('.card'), 'backdropFilter')).toBe('none');
  await page.locator('[popovertarget="sg-menu"]').click();
  expect(await style(page.locator('#sg-menu'), 'backdropFilter')).toBe('none');
  await page.keyboard.press('Escape');
  await page.locator('[data-demo-toast]').first().click();
  await expect(page.locator('.toast').first()).toBeVisible();
  expect(await style(page.locator('.toast'), 'backdropFilter')).toBe('none');
  await page.locator('[data-dialog-open="sg-dialog"]').click();
  expect(await style(page.locator('#sg-dialog'), 'backdropFilter')).toBe('none');
});

test('Rahmen sind sichtbar', async ({ page }) => {
  for (const sel of ['.btn[data-variant="primary"]', '.field input', '.card', '.chip', '.segmented']) {
    const w = await style(page.locator(sel), 'borderTopWidth');
    expect(w, sel).not.toBe('0px');
  }
});

test('Verlauf entfaellt am Primary-Button', async ({ page }) => {
  expect(await style(page.locator('.btn[data-variant="primary"]'), 'backgroundImage')).toBe('none');
});

test('Tastaturfokus hat eine Kontur', async ({ page }) => {
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const o = await page.evaluate(() => {
    const cs = getComputedStyle(document.activeElement);
    return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth) };
  });
  expect(o.style).not.toBe('none');
  expect(o.width).toBeGreaterThanOrEqual(2);
});
