import { test, expect } from '@playwright/test';
import { gotoClean, guestBoard } from './helpers.js';

const TARGETS = 'button, a[href]:not(p a):not(dd a), input:not([type="radio"]), select, summary, [role="button"], .segmented-option';

test.describe('320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  const scrollW = (page) => page.evaluate(() => document.documentElement.scrollWidth);

  test('kein horizontaler Scroll', async ({ page }) => {
    for (const p of ['/', '/styleguide']) {
      await gotoClean(page, p);
      expect(await scrollW(page), p).toBeLessThanOrEqual(320);
    }
  });

  test('Phase-3-Seiten ohne horizontalen Scroll', async ({ page }) => {
    for (const p of ['/login', '/signup', '/imprint.de', '/imprint.en', '/privacy.de', '/privacy.en', '/accessibility.de', '/accessibility.en', '/help.de', '/help.en']) {
      await gotoClean(page, p);
      expect(await scrollW(page), p).toBeLessThanOrEqual(320);
    }
    await page.evaluate(() => sessionStorage.setItem('join.session', JSON.stringify({ accountId: 'guest' })));
    for (const p of ['/dashboard', '/board', '/contacts', '/settings']) {
      await gotoClean(page, p);
      expect(await scrollW(page), p).toBeLessThanOrEqual(320);
    }
    await gotoClean(page, '/contacts');
    await page.locator('#contact-new').click();
    await expect(page.locator('#contact-dialog')).toBeVisible();
    expect(await scrollW(page)).toBeLessThanOrEqual(320);
  });

  test('auch mit offenem Dialog und Menue', async ({ page }) => {
    await gotoClean(page, '/styleguide');
    await page.locator('[data-dialog-open="sg-dialog"]').click();
    await expect(page.locator('#sg-dialog')).toBeVisible();
    expect(await scrollW(page)).toBeLessThanOrEqual(320);
    await page.keyboard.press('Escape');
    await page.locator('[popovertarget="sg-menu"]').click();
    await expect(page.locator('#sg-menu')).toBeVisible();
    expect(await scrollW(page)).toBeLessThanOrEqual(320);
    const box = await page.locator('#sg-menu').boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
  });

  test('Zielgroessen mindestens 24 px, Touch 44 px', async ({ page }) => {
    await gotoClean(page, '/styleguide');
    const small = await page.evaluate((sel) => [...document.querySelectorAll(sel)]
      .filter((el) => el.checkVisibility() && !el.closest('dialog:not([open])'))
      .map((el) => ({ el: el.outerHTML.slice(0, 80), r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 24 || r.height < 24)
      .map(({ el, r }) => `${el} ${r.width}x${r.height}`), TARGETS);
    expect(small).toEqual([]);
    for (const sel of ['.btn:not([disabled])', '.segmented-option']) {
      for (const h of await page.locator(sel).evaluateAll((els) => els.filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect().height))) {
        expect(h, sel).toBeGreaterThanOrEqual(44);
      }
    }
  });

  test('Dialog ist unten verankert', async ({ page }) => {
    await gotoClean(page, '/styleguide');
    await page.locator('[data-dialog-open="sg-dialog"]').click();
    const box = await page.locator('#sg-dialog').boundingBox();
    expect(Math.abs(box.y + box.height - 640)).toBeLessThanOrEqual(1);
  });
});

test('Desktop: Buttons mindestens 40 px hoch', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoClean(page, '/styleguide');
  const hs = await page.locator('.btn:not([data-icon-only])').evaluateAll((els) => els.filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect().height));
  expect(hs.length).toBeGreaterThan(0);
  for (const h of hs) expect(h).toBeGreaterThanOrEqual(40);
});

test.describe('Phase 6 bei 320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test('Dashboard, Einstellungen und Board-Toolbar ohne horizontalen Scroll, Palette passt', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Als Gast fortfahren' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    for (const p of ['/dashboard', '/settings', '/board']) {
      await gotoClean(page, p);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), p).toBeLessThanOrEqual(320);
    }
    await page.locator('.board:not([aria-busy="true"])').waitFor();
    const bar = await page.locator('.board-toolbar').evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }));
    expect(bar.sw).toBeLessThanOrEqual(bar.cw);
    await page.keyboard.press('Control+k');
    const pal = page.locator('dialog.palette');
    await expect(pal).toBeVisible();
    await page.waitForTimeout(400);
    const box = await pal.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320.5);
  });
});

test.describe('Board-Spaltenköpfe 1440x900', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('Kartenlisten starten auf gleicher Höhe, Aktionen stehen in Zeile 1', async ({ page }) => {
    await guestBoard(page);
    const ys = await page.locator('.board .cards').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().y));
    expect(ys.length).toBeGreaterThanOrEqual(4);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(1);
    const rows = await page.locator('.board .column').evaluateAll((cols) => cols.map((c) => {
      const h = c.querySelector('h2').getBoundingClientRect();
      const b = c.querySelector('[data-quick-open]').getBoundingClientRect();
      return Math.abs(b.y + b.height / 2 - (h.y + h.height / 2));
    }));
    for (const d of rows) expect(d).toBeLessThanOrEqual(2);
  });
});
