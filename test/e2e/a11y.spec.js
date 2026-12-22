import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoClean } from './helpers.js';

// Hinweis: axe prueft Kontrast auf Glasflaechen nicht zuverlaessig (Pitfall 2).
// Das Gate dafuer ist tools/contrast.mjs (npm run contrast).
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function scan(page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const msg = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`).join('\n');
  expect(violations, msg).toEqual([]);
}

const choose = (page, name, value) => page.locator(`[data-pref="${name}"] label.segmented-option:has(input[value="${value}"])`).click();

for (const theme of ['dark', 'light']) {
  for (const lang of ['de', 'en']) {
    test.describe(`${theme} / ${lang}`, () => {
      test.beforeEach(async ({ page }) => {
        await gotoClean(page, '/styleguide');
        await choose(page, 'theme', theme);
        await choose(page, 'lang', lang);
        await expect(page.locator('html')).toHaveAttribute('lang', lang);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
      });

      test('Styleguide', async ({ page }) => {
        await scan(page);
      });

      test('Styleguide mit offenem Dialog', async ({ page }) => {
        await page.locator('[data-dialog-open="sg-dialog"]').click();
        await expect(page.locator('#sg-dialog')).toHaveAttribute('open', '');
        await page.waitForTimeout(400);
        await scan(page);
      });

      test('Styleguide mit offenem Menü', async ({ page }) => {
        await page.locator('[popovertarget="sg-menu"]').click();
        await expect(page.locator('#sg-menu:popover-open')).toHaveCount(1);
        await page.waitForTimeout(400);
        await scan(page);
      });

      test('Startseite', async ({ page }) => {
        await gotoClean(page, '/');
        await scan(page);
      });
    });
  }
}
