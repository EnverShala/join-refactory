import { test, expect } from '@playwright/test';
import { asGuestSession, gotoClean, gotoReady } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await gotoClean(page, '/styleguide');
});

const style = (loc, prop) => loc.first().evaluate((el, p) => getComputedStyle(el)[p], prop);

test('Emulation aktiv', async ({ page }) => {
  expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
});

test('Verlauf hinter dem Header entfaellt', async ({ page }) => {
  await asGuestSession(page);
  await gotoReady(page, '/dashboard');
  const before = await page.locator('.app').evaluate((el) => {
    const s = getComputedStyle(el, '::before');
    return { content: s.content, display: s.display };
  });
  expect(before.display).toBe('none');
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

test.describe('Phase 6 Komponenten', () => {
  test.beforeEach(async ({ page }) => {
    await gotoReady(page, '/login');
    await page.getByRole('button', { name: 'Als Gast fortfahren' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.goto('/board?priority=urgent');
    await page.locator('.board:not([aria-busy="true"])').waitFor();
  });

  test('aktiver Filter-Chip und Label-Pillen haben einen Rand', async ({ page }) => {
    const chip = page.locator('.board-toolbar [popovertarget="filter-priority"]');
    await expect(chip).toBeVisible();
    expect(await style(chip, 'borderTopStyle')).not.toBe('none');
    expect(await style(chip, 'borderTopWidth')).not.toBe('0px');
    await page.goto('/board');
    await page.locator('.board:not([aria-busy="true"])').waitFor();
    const pill = page.locator('.card-task .label-pill, .card-task [data-label]').first();
    if (await pill.count()) expect(await style(pill, 'borderTopWidth')).not.toBe('0px');
  });

  test('aktive Palette-Option bleibt unterscheidbar', async ({ page }) => {
    await page.keyboard.press('Control+k');
    await expect(page.locator('dialog.palette')).toBeVisible();
    await page.keyboard.press('ArrowDown');
    const opt = page.locator('dialog.palette [role="option"][aria-selected="true"]').first();
    await expect(opt).toBeVisible();
    const d = await opt.evaluate((el) => {
      const cs = getComputedStyle(el);
      return { outline: cs.outlineStyle, border: parseFloat(cs.borderInlineStartWidth), bg: cs.backgroundColor, icon: !!el.querySelector('svg') };
    });
    expect(d.border > 0 || d.outline !== 'none' || d.icon).toBe(true);
    const other = await page.locator('dialog.palette [role="option"][aria-selected="false"]').first().evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(d.bg).not.toBe(other);
  });
});
