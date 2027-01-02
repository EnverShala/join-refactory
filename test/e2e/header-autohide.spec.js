// Header-Auto-Hide auf dem Smartphone (Quick 270102-1op): Ausblenden beim Runterscrollen, Einblenden beim
// Hochscrollen und ganz oben, Fokus- und Popover-Sperre, scroll-padding passend zum sichtbaren Header (2.4.11),
// reduced motion ohne Gleitanimation. Desktop bleibt unverändert. Alle Prüfungen sind reine Geometrie.
import { test, expect, devices } from '@playwright/test';
import { asGuestSession, gotoClean, waitReady } from './helpers.js';

async function open(page, viewport) {
  if (viewport) await page.setViewportSize(viewport);
  await asGuestSession(page);
  await gotoClean(page, '/board');
  await waitReady(page);
  // Genug Scrollhöhe, unabhängig von der Kartenanzahl (CSP erlaubt CSSOM).
  await page.evaluate(() => { document.querySelector('main').style.minBlockSize = '3000px'; });
}

/** Scrollt in Schritten von je höchstens 20 px und wartet nach jedem Schritt zwei Frames. */
const scroll = (page, dy) => page.evaluate(async (total) => {
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const step = Math.sign(total) * 20;
  for (let done = 0; Math.abs(done) < Math.abs(total); done += step) {
    scrollBy({ top: step, behavior: 'instant' });
    await frame();
  }
}, dy);

const headRect = (page) => page.locator('.app-header').evaluate((el) => el.getBoundingClientRect().toJSON());
const headAttr = (page) => page.evaluate(() => document.documentElement.getAttribute('data-head'));

async function expectHidden(page) {
  await expect.poll(() => headAttr(page)).toBe('hidden');
  await expect.poll(async () => (await headRect(page)).bottom).toBeLessThanOrEqual(0);
}

async function expectShown(page) {
  await expect.poll(() => headAttr(page)).toBeNull();
  await expect.poll(async () => (await headRect(page)).top).toBeGreaterThanOrEqual(0);
}

/** Fälle 1 bis 3: runter blendet aus, hoch und ganz oben blenden ein; Bottom-Nav bleibt sichtbar. */
async function scrollCycle(page) {
  await scroll(page, 600);
  await expectHidden(page);
  const nav = await page.locator('.bottom-nav').evaluate((el) => el.getBoundingClientRect().toJSON());
  const vh = await page.evaluate(() => innerHeight);
  expect(nav.top).toBeGreaterThanOrEqual(0);
  expect(nav.bottom).toBeLessThanOrEqual(vh);

  await scroll(page, -40);
  await expectShown(page);

  await scroll(page, 400);
  await expectHidden(page);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expectShown(page);
}

test.describe('iPhone 15', () => {
  // defaultBrowserType darf nicht in describe stehen: Gerät im Projekt-Browser emulieren.
  // eslint-disable-next-line no-unused-vars
  const { defaultBrowserType, ...iphone } = devices['iPhone 15'];
  test.use(iphone);

  test('runter aus, hoch und oben ein, Bottom-Nav bleibt', async ({ page }) => {
    await open(page);
    await scrollCycle(page);
  });

  test('Fokus im Header und offenes Benutzermenü halten ihn sichtbar', async ({ page }) => {
    await open(page);
    await scroll(page, 600);
    await expectHidden(page);
    const trigger = page.locator('.app-header [popovertarget="user-menu"]');
    await trigger.focus();
    await expectShown(page);

    await trigger.click();
    await expect(page.locator('#user-menu')).toBeVisible();
    await scroll(page, 400);
    await expectShown(page);
    await page.keyboard.press('Escape');
  });

  test('2.4.11: fokussiertes Element liegt nicht unter dem sichtbaren Header', async ({ page }) => {
    await open(page);
    await scroll(page, 1500);
    await expectHidden(page);
    const target = page.locator('main :is(a[href], button, input):visible').first();
    await target.focus();
    await page.waitForTimeout(500);
    const [el, head] = await Promise.all([target.evaluate((n) => n.getBoundingClientRect().toJSON()), headRect(page)]);
    expect(el.top).toBeGreaterThanOrEqual(0);
    expect(el.top).toBeGreaterThanOrEqual(Math.max(0, head.bottom));
  });

  test('reduced motion: ohne Gleitanimation, sofort ausgeblendet', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    const duration = await page.locator('.app-header').evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(duration).toBe('0s');
    await scroll(page, 600);
    expect(await headAttr(page)).toBe('hidden');
    expect((await headRect(page)).bottom).toBeLessThanOrEqual(0);
  });
});

test.describe('schmaler Chromium-Viewport', () => {
  test('runter aus, hoch und oben ein, Bottom-Nav bleibt', async ({ page }) => {
    await open(page, { width: 390, height: 844 });
    await scrollCycle(page);
  });
});

test.describe('Desktop', () => {
  test('kein Auto-Hide, Header unverändert', async ({ page }) => {
    await open(page, { width: 1280, height: 800 });
    await scroll(page, 600);
    await page.waitForTimeout(200);
    expect(await headAttr(page)).toBeNull();
    expect(await page.locator('.app-header').evaluate((el) => getComputedStyle(el).transform)).toBe('none');
  });
});
