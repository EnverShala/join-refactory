import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { clearAll, guestBoard } from './helpers.js';

// Quick 270101-qwk: Aurora-Hintergrund nur auf der Übersicht (reines CSS, aria-hidden).
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await guestBoard(page);
});

async function openDashboard(page) {
  await page.goto('/dashboard');
  await page.locator('.stats:not([aria-busy="true"])').waitFor();
}

/** Computed-Stil und Animationen der Aurora. */
const probe = (page) => page.locator('.aurora').evaluate((el) => {
  const cs = getComputedStyle(el);
  const anims = el.getAnimations().map((a) => ({
    name: a.animationName, iterations: a.effect.getTiming().iterations, duration: Number(a.effect.getTiming().duration),
  }));
  return {
    position: cs.position, zIndex: cs.zIndex, pointerEvents: cs.pointerEvents, display: cs.display,
    gradients: (cs.backgroundImage.match(/radial-gradient/g) ?? []).length, anims,
  };
});

test('Übersicht hat genau ein aria-hidden Deko-Element hinter dem Inhalt', async ({ page }) => {
  await openDashboard(page);
  await expect(page.locator('.aurora')).toHaveCount(1);
  await expect(page.locator('.aurora')).toHaveAttribute('aria-hidden', 'true');
  const p = await probe(page);
  expect(p.position).toBe('fixed');
  expect(p.zIndex).toBe('-1');
  expect(p.pointerEvents).toBe('none');
  expect(p.gradients).toBeGreaterThanOrEqual(2);
});

test('Aurora driftet einmal höchstens 5 s und steht danach still', async ({ page }) => {
  await openDashboard(page);
  const { anims } = await probe(page);
  expect(anims).toHaveLength(1);
  expect(anims[0].name).toBe('aurora');
  expect(anims[0].iterations).toBe(1);
  expect(anims[0].duration).toBeLessThanOrEqual(5000);
  const end = await page.locator('.aurora').evaluate((el) => {
    el.getAnimations().forEach((a) => a.finish());
    const cs = getComputedStyle(el);
    return { transform: cs.transform, opacity: cs.opacity, left: el.getAnimations().length };
  });
  expect(end).toEqual({ transform: 'none', opacity: '1', left: 0 });
});

test('Bei reduzierter Bewegung steht der Verlauf statisch', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openDashboard(page);
  const p = await probe(page);
  expect(p.anims).toHaveLength(0);
  expect(p.gradients).toBeGreaterThanOrEqual(2);
});

test('Bei forced-colors ist die Aurora aus', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await openDashboard(page);
  const p = await probe(page);
  expect(p.display).toBe('none');
  expect(p.anims).toHaveLength(0);
});

test('Bei prefers-contrast: more ist die Aurora aus', async ({ page }) => {
  await page.emulateMedia({ contrast: 'more' });
  await openDashboard(page);
  expect(await page.evaluate(() => matchMedia('(prefers-contrast: more)').matches)).toBe(true);
  const p = await probe(page);
  expect(p.display).toBe('none');
  expect(p.anims).toHaveLength(0);
});

test('Board und Kontakte haben keine Aurora', async ({ page }) => {
  await page.goto('/board');
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  await expect(page.locator('.aurora')).toHaveCount(0);
  await page.goto('/contacts');
  await expect(page.locator('main')).toBeVisible();
  await expect(page.locator('.aurora')).toHaveCount(0);
});

test('320 px: kein horizontaler Überlauf während und nach der Drift', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openDashboard(page);
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
  expect(await overflow()).toBeLessThanOrEqual(0);
});

test('Klick auf eine Kachel geht durch die Aurora hindurch', async ({ page }) => {
  await openDashboard(page);
  const tile = page.locator('a.stat-tile').first();
  const href = await tile.getAttribute('href');
  await tile.click();
  await expect(page).toHaveURL(new RegExp(href.replace(/[?]/g, '\\?')));
});

for (const colorScheme of ['light', 'dark']) {
  test(`axe auf der Übersicht (${colorScheme}) ohne Verstöße`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openDashboard(page);
    await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
    const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    const msg = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`).join('\n');
    expect(violations, msg).toEqual([]);
  });
}
