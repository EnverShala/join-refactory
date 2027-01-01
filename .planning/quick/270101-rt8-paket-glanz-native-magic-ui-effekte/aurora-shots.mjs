// Screenshots der Übersicht mit Aurora (Quick 270101-rt8 Plan 00), nicht Teil der Testsuite.
// Aufruf: node aurora-shots.mjs [--prefix vorher] [--base http://127.0.0.1:4173]
// Erwartet einen laufenden Dev-Server (node scripts/serve.mjs).
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const prefix = arg('prefix', 'nachher');
const base = arg('base', 'http://127.0.0.1:4173');
const dir = dirname(fileURLToPath(import.meta.url));
const channel = process.env.PW_CHANNEL || 'msedge';

const VIEWPORTS = [
  { tag: '390', opts: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true } },
  { tag: '1440', opts: { viewport: { width: 1440, height: 900 } } },
];
const SCHEMES = [['light', 'hell'], ['dark', 'dunkel']];

const browser = await chromium.launch({ channel });
try {
  for (const { tag, opts } of VIEWPORTS) {
    for (const [colorScheme, label] of SCHEMES) {
      const context = await browser.newContext({ ...opts, colorScheme, baseURL: base });
      const page = await context.newPage();
      await page.goto('/login');
      await page.locator('html[data-ready]').waitFor({ state: 'attached' });
      await page.getByRole('button', { name: 'Als Gast fortfahren' }).click();
      await page.waitForURL(/\/dashboard$/);
      await page.goto('/dashboard');
      await page.locator('html[data-ready] .stats:not([aria-busy="true"])').waitFor();
      await page.evaluate(async () => {
        document.getAnimations().forEach((a) => a.finish());
        await document.fonts.ready;
      });
      const file = join(dir, `${prefix}-aurora-${tag}-${label}.png`);
      await page.screenshot({ path: file });
      console.log(file);
      await context.close();
    }
  }
} finally {
  await browser.close();
}
