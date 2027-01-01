// iPhone 15 (WebKit), Quick 270101-kiq: Home-Bildschirm-Tags, Milchglas und Safe-Areas.
// channel '' hebt den Edge-Kanal des Projekts auf. Eigene Datei, weil devices[...] (defaultBrowserType)
// nur auf oberster Ebene gesetzt werden darf. Die Pläne 02/03 ergänzen Karten- und Übersichtsprüfungen;
// die Helfer unten sind dafür wiederverwendbar gehalten.
import { test, expect, devices } from '@playwright/test';
import { asGuestSession, gotoClean, guestBoard, waitReady } from './helpers.js';

test.use({ ...devices['iPhone 15'], channel: '' });

/** Gast-Sitzung, Seite laden und auf den Boot warten. */
async function openIphone(page, path) {
  await asGuestSession(page);
  await gotoClean(page, path);
  await waitReady(page);
}

/** Simuliert Notch und Home-Indikator über die Safe-Area-Tokens (CSP erlaubt CSSOM, keine <style>). */
async function setSafe(page, { top = 0, bottom = 0, left = 0, right = 0 }) {
  await page.evaluate((s) => {
    for (const [k, v] of Object.entries(s)) document.documentElement.style.setProperty(`--safe-${k}`, `${v}px`);
  }, { top, bottom, left, right });
}

/** getBoundingClientRect des ersten Treffers. */
const rectOf = (page, sel) => page.locator(sel).first().evaluate((el) => el.getBoundingClientRect().toJSON());

test('Head-Tags für den Home-Bildschirm sind vorhanden', async ({ page }) => {
  await openIphone(page, '/dashboard');
  await expect(page.locator('meta[name="theme-color"][media="(prefers-color-scheme: light)"]')).toHaveCount(1);
  await expect(page.locator('meta[name="theme-color"][media="(prefers-color-scheme: dark)"]')).toHaveCount(1);
  await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute('content', 'yes');
  await expect(page.locator('meta[name="apple-mobile-web-app-status-bar-style"]')).toHaveAttribute('content', 'default');
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'Join');
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute('content', /viewport-fit=cover/);
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
});

test('Bottom-Nav und Header sind Milchglas (WebKit)', async ({ page }) => {
  await openIphone(page, '/dashboard');
  for (const sel of ['.bottom-nav', '.app-header']) {
    const f = await page.locator(sel).evaluate((el) => {
      const s = getComputedStyle(el);
      return `${s.backdropFilter ?? ''} ${s.getPropertyValue('-webkit-backdrop-filter')}`;
    });
    expect(f, sel).toContain('blur');
  }
});

test('Safe-Areas: Header unter der Notch, Bottom-Nav über dem Home-Indikator, Fokus frei', async ({ page }) => {
  await openIphone(page, '/dashboard');
  await setSafe(page, { top: 47, bottom: 34 });
  const vh = await page.evaluate(() => window.innerHeight);
  const gap = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--shell-gap')));
  const head = await rectOf(page, '.app-header');
  expect(head.top).toBeGreaterThanOrEqual(47 + gap - 0.5);
  const nav = await rectOf(page, '.bottom-nav');
  expect(nav.bottom).toBeLessThanOrEqual(vh - 34 - 6);
  const link = page.locator('.bottom-nav a').first();
  await link.focus();
  await expect(link).toBeFocused();
  const r = await link.evaluate((el) => el.getBoundingClientRect().toJSON());
  expect(r.top).toBeGreaterThanOrEqual(0);
  expect(r.bottom).toBeLessThanOrEqual(vh - 34);
  // Nichts überdeckt den fokussierten Link (Mitte trifft den Link selbst).
  const hit = await link.evaluate((el) => {
    const b = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2));
  });
  expect(hit).toBe(true);
});

test('Board-Karten: Prioritätskante, überlappende Avatare und Ring (Plan 02)', async ({ page }) => {
  // Demo-Daten entstehen erst beim Gast-Login (die reine Gast-Sitzung zeigt ein leeres Board).
  await guestBoard(page);
  const card = page.locator('.card-task', { hasText: 'Teamziele' });
  const edge = await card.evaluate((el) => {
    const s = getComputedStyle(el, '::before');
    return { display: s.display, w: parseFloat(s.width), h: parseFloat(s.height) };
  });
  expect(edge.display).not.toBe('none');
  expect(edge.w).toBeGreaterThanOrEqual(3);
  expect(edge.h).toBeGreaterThan(0);
  const [a, b] = await card.locator('.avatar-stack .avatar').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
  expect(a.right - b.left).toBeGreaterThanOrEqual(6);
  const ring = page.locator('.card-task', { hasText: 'Startseite neu gestalten' }).locator('.card-ring');
  await expect(ring).toBeVisible();
  await expect(ring).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('.card-task progress')).toHaveCount(0);
});

test('Übersicht: Begrüßung, Satz zu heute fälligen Aufgaben und Lade-Platzhalter (Plan 03)', async ({ page }) => {
  await guestBoard(page);
  await page.goto('/dashboard');
  await expect(page.locator('#greeting')).toContainText('Gast');
  await expect(page.locator('.dashboard-subtitle [data-due-today]')).toBeVisible();
  // palette.js lädt nach dem Guard und vor dem Rendern der Daten: zurückhalten zeigt den Ladezustand.
  let release;
  const gate = new Promise((r) => { release = r; });
  await page.route('**/src/app/palette.js', async (route) => { await gate; await route.continue(); });
  await page.goto('/dashboard', { waitUntil: 'commit' });
  const stats = page.locator('.stats[aria-busy="true"]');
  await expect(stats).toBeVisible();
  const h = await stats.evaluate((el) => parseFloat(getComputedStyle(el, '::before').blockSize));
  expect(h).toBeGreaterThan(0);
  release();
  await expect(page.locator('.stats[aria-busy="false"]')).toBeAttached();
  expect(await page.locator('.stats').evaluate((el) => getComputedStyle(el, '::before').content)).toBe('none');
});
