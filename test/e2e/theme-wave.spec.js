import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { clearAll, guestBoard, waitReady } from './helpers.js';

// Quick 270101-rt8 Plan 01 (Paket Glanz): Theme-Welle per View Transition, kreisförmig vom gewählten Umschalter.
// Ohne startViewTransition, bei reduzierter Bewegung und forced-colors wechselt das Schema sofort.
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const option = (menu, value) => `#${menu} [data-pref="theme"] label.segmented-option:has(input[value="${value}"])`;

/** Merkt sich, ob html[data-vt] je gesetzt wurde. */
async function watchVt(page) {
  await page.addInitScript(() => {
    window.__vtSeen = false;
    new MutationObserver(() => {
      if (document.documentElement.dataset.vt) window.__vtSeen = true;
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-vt'] });
  });
}

async function openDashboard(page, media = {}) {
  await page.emulateMedia({ colorScheme: 'light', ...media });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await guestBoard(page);
  await page.goto('/dashboard');
  await waitReady(page);
  await page.locator('[popovertarget="user-menu"]').click();
  await expect(page.locator('#user-menu')).toBeVisible();
}

/** Wartet auf die Kreis-Animation der Welle und liefert Keyframes und data-vt. */
async function captureWave(page) {
  const handle = await page.waitForFunction(() => {
    const a = document.getAnimations().find((x) => x.effect?.pseudoElement === '::view-transition-new(root)');
    return a && { vt: document.documentElement.dataset.vt ?? null, frames: a.effect.getKeyframes().map((k) => k.clipPath) };
  }, null, { polling: 'raf', timeout: 3000 });
  return handle.jsonValue();
}

const center = (frame) => {
  const m = /circle\(([\d.]+)px at ([\d.]+)px ([\d.]+)px\)/.exec(frame);
  return m && { r: Number(m[1]), x: Number(m[2]), y: Number(m[3]) };
};

async function expectWave(page, menu, value) {
  const box = await page.locator(option(menu, value)).boundingBox();
  await page.locator(option(menu, value)).click();
  const wave = await captureWave(page);
  expect(wave.vt).toBe('theme');
  expect(wave.frames.every((f) => f.includes('circle('))).toBe(true);
  const start = center(wave.frames[0]);
  const end = center(wave.frames.at(-1));
  expect(start.r).toBe(0);
  expect(end.r).toBeGreaterThan(0);
  expect(start.x).toBeGreaterThanOrEqual(box.x - 2);
  expect(start.x).toBeLessThanOrEqual(box.x + box.width + 2);
  expect(start.y).toBeGreaterThanOrEqual(box.y - 2);
  expect(start.y).toBeLessThanOrEqual(box.y + box.height + 2);
  await expect(page.locator('html')).not.toHaveAttribute('data-vt', /.*/, { timeout: 2000 });
  await expect(page.locator('html')).toHaveAttribute('data-theme', value);
}

test('Welle auf der Übersicht: Kreis vom Label, danach Theme, Ansage und Shell-Namen', async ({ page }) => {
  await openDashboard(page);
  await expectWave(page, 'user-menu', 'dark');
  await expect(page.locator('#user-menu input[value="dark"]')).toBeChecked();
  await expect(page.locator('#announcer')).toContainText('Farbschema: Dunkel');
  expect(await page.locator('.app-header').evaluate((el) => getComputedStyle(el).viewTransitionName)).toBe('shell-head');
});

test('ohne View Transitions: sofortiger Wechsel ohne data-vt', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Document.prototype, 'startViewTransition', { value: undefined, configurable: true });
  });
  await watchVt(page);
  await openDashboard(page);
  const theme = await page.evaluate((sel) => {
    document.querySelector(sel).click();
    return document.documentElement.dataset.theme;
  }, option('user-menu', 'dark'));
  expect(theme).toBe('dark');
  await expect(page.locator('#announcer')).toContainText('Farbschema: Dunkel');
  expect(await page.evaluate(() => window.__vtSeen)).toBe(false);
});

for (const [label, media] of [['reduzierte Bewegung', { reducedMotion: 'reduce' }], ['forced-colors', { forcedColors: 'active' }]]) {
  test(`${label}: sofortiger Wechsel ohne Animation`, async ({ page }) => {
    await watchVt(page);
    await openDashboard(page, media);
    const result = await page.evaluate((sel) => {
      document.querySelector(sel).click();
      return {
        theme: document.documentElement.dataset.theme,
        waves: document.getAnimations().filter((a) => a.effect?.pseudoElement?.startsWith('::view-transition')).length,
      };
    }, option('user-menu', 'dark'));
    expect(result).toEqual({ theme: 'dark', waves: 0 });
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.__vtSeen)).toBe(false);
  });
}

test('Welle auf der Login-Seite', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/login');
  await clearAll(page);
  await page.reload();
  await waitReady(page);
  await page.locator('[popovertarget="appearance-menu"]').click();
  await expect(page.locator('#appearance-menu')).toBeVisible();
  await expectWave(page, 'appearance-menu', 'dark');
});

test('verträglich mit dem Seitenwechsel (270101-kiq): danach Board ohne Fehler', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await openDashboard(page);
  await expectWave(page, 'user-menu', 'dark');
  await page.keyboard.press('Escape');
  await page.locator('.sidebar a[href="/board"]').click();
  await page.waitForURL(/\/board$/);
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(errors.filter((e) => /ViewTransition|InvalidStateError/.test(e))).toEqual([]);
  expect(errors.filter((e) => !/Failed to load resource/.test(e))).toEqual([]);
});

for (const [from, to] of [['dark', 'light'], ['light', 'dark']]) {
  test(`axe nach der Welle (${to})`, async ({ page }) => {
    await openDashboard(page, { colorScheme: from });
    await expectWave(page, 'user-menu', to);
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
    const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    expect(violations).toEqual([]);
  });
}
