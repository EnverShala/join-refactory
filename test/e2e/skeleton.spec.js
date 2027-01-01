// Quick 270101-kiq Plan 03: Lade-Platzhalter (reines CSS) für Board und Übersicht.
// Zurückgehalten wird src/app/palette.js: bootPage lädt es nach dem Entfernen von data-guard und vor onReady.
// Die Seitenmodule selbst lassen sich nicht zurückhalten, weil der Guard den body bis zu ihrem Lauf verbirgt.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { guestBoard } from './helpers.js';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const PAGES = [['/board', '.board'], ['/dashboard', '.stats']];

/** Hält das Nachladen der Palette an; die Rückgabe gibt es frei. */
async function hold(page) {
  let release;
  const gate = new Promise((r) => { release = r; });
  await page.route('**/src/app/palette.js', async (route) => { await gate; await route.continue(); });
  return () => release();
}

/** Seite im Ladezustand öffnen: body sichtbar, Container leer mit aria-busy. */
async function openLoading(page, path, sel) {
  const release = await hold(page);
  await page.goto(path, { waitUntil: 'commit' });
  await page.locator('html:not([data-guard])').waitFor({ state: 'attached' });
  await expect(page.locator(`${sel}[aria-busy="true"]`)).toBeVisible();
  return release;
}

/** Berechnete Stile des ::before des Containers. */
const pseudo = (page, sel) => page.locator(sel).evaluate((el) => {
  const s = getComputedStyle(el, '::before');
  return {
    content: s.content, blockSize: parseFloat(s.blockSize), bg: s.backgroundImage, bgColor: s.backgroundColor,
    anim: s.animationName, dur: s.animationDuration, border: s.borderTopStyle, kids: el.childElementCount,
  };
});

test.beforeEach(async ({ page }) => {
  // Demo-Daten entstehen erst beim Gast-Login.
  await guestBoard(page);
});

for (const [path, sel] of PAGES) {
  test(`Skeleton ${path}: sichtbar beim Laden, danach verschwunden`, async ({ page }) => {
    const release = await openLoading(page, path, sel);
    const s = await pseudo(page, sel);
    expect(s.kids).toBe(0);
    expect(s.content).toBe('""');
    expect(s.blockSize).toBeGreaterThan(80);
    expect(s.bg !== 'none' || s.bgColor !== 'rgba(0, 0, 0, 0)').toBe(true);
    release();
    await expect(page.locator(`${sel}:not([aria-busy="true"])`)).toBeAttached();
    expect((await pseudo(page, sel)).content).toBe('none');
    await expect(page.locator(path === '/board' ? '.board .column' : '.stats a.stat-tile').first()).toBeVisible();
  });

  test(`Skeleton ${path}: pulsiert nur ohne reduzierte Bewegung`, async ({ page }) => {
    let release = await openLoading(page, path, sel);
    expect((await pseudo(page, sel)).anim).toBe('skeleton-pulse');
    release();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.unrouteAll();
    release = await openLoading(page, path, sel);
    const s = await pseudo(page, sel);
    expect(s.anim === 'none' || s.dur === '0s').toBe(true);
    release();
  });

  test(`Skeleton ${path}: forced-colors als gestrichelte Fläche`, async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    const release = await openLoading(page, path, sel);
    const s = await pseudo(page, sel);
    expect(s.border).toBe('dashed');
    expect(s.bg).toBe('none');
    release();
  });

  for (const theme of ['light', 'dark']) {
    test(`axe ${theme}: Ladezustand ${path}`, async ({ page }) => {
      await page.evaluate((t) => localStorage.setItem('join.theme', t), theme);
      const release = await openLoading(page, path, sel);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      release();
      expect(violations, violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`).join('\n')).toEqual([]);
    });
  }

  for (const [w, h] of [[390, 844], [1440, 900]]) {
    test(`CLS ${path} ${w}x${h} bei 4-facher CPU-Drosselung unter 0,1`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.addInitScript(() => {
        window.__cls = 0;
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
        }).observe({ type: 'layout-shift', buffered: true });
      });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await page.goto(path);
      await page.locator(`${sel}:not([aria-busy="true"])`).waitFor({ state: 'attached' });
      await page.waitForTimeout(500);
      const cls = await page.evaluate(() => window.__cls);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      expect(cls).toBeLessThan(0.1);
    });
  }
}
