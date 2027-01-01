import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { clearAll, collectNetwork, guestBoard, cardOrder, columnIds } from './helpers.js';
import { makeExport } from '../fixtures/make-export.mjs';

// Quick 270101-rt8 Plan 03: Welle beim Tippen (Effekt 7) und Konfetti bei der letzten erledigten Aufgabe (Effekt 8).
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

// Zeichnet jedes eingefügte [data-confetti] und [data-ripple] samt Zustand beim Einfügen und Zeitpunkt des Entfernens auf.
function fxRecorder() {
  const rec = { confetti: [], ripple: [] };
  window.__fx = rec;
  new MutationObserver((list) => {
    for (const m of list) {
      for (const n of m.addedNodes) {
        if (!(n instanceof HTMLElement)) continue;
        const kind = n.hasAttribute('data-confetti') ? 'confetti' : n.hasAttribute('data-ripple') ? 'ripple' : null;
        if (!kind) continue;
        const cs = getComputedStyle(n);
        rec[kind].push({
          el: n, at: performance.now(), gone: null, hidden: n.getAttribute('aria-hidden'), pe: cs.pointerEvents, pos: cs.position,
          host: n.parentElement?.getAttribute('data-action') ?? n.parentElement?.className ?? '',
        });
      }
      for (const n of m.removedNodes) {
        for (const k of ['confetti', 'ripple']) {
          const r = rec[k].find((x) => x.el === n);
          if (r && r.gone === null) r.gone = performance.now();
        }
      }
    }
  }).observe(document, { childList: true, subtree: true });
}

const fx = (page, kind) => page.evaluate((k) => window.__fx[k].map(({ el, ...r }) => ({ ...r, attached: el.isConnected })), kind);
const announcer = (page) => page.locator('#announcer');
const btnOf = (page, id) => page.locator(`li[data-task-id="${id}"] .card-menu-btn`);

/**
 * Gast-Board mit 4 Aufgaben (je Spalte eine). open = Zahl der Aufgaben, die außerhalb von Erledigt bleiben
 * (der Rest wandert vorab nach Erledigt). lang setzt die Sprache vor dem Neuladen.
 */
async function seedBoard(page, { open = 3, lang = null } = {}) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await guestBoard(page);
  const doc = makeExport({ tasks: 4 });
  const done = doc.data.columns.find((c) => c.isDone).id;
  doc.data.tasks.forEach((tk, i) => { if (i >= open && tk.columnId !== done) tk.columnId = done; });
  await page.evaluate(async ({ d, l }) => {
    const { parseExport } = await import('/src/data/export.js');
    const p = await parseExport(JSON.stringify(d));
    await window.joinBoard.repo.replaceAll(p.data);
    if (l) localStorage.setItem('join.lang', l);
  }, { d: doc, l: lang });
  await page.reload();
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  await page.locator('html[data-ready]').waitFor({ state: 'attached' });
  await page.evaluate(() => window.joinBoard.settled());
}

/** Offene Karten (ohne Erledigt) in Spaltenreihenfolge. */
async function openCards(page) {
  const ids = await columnIds(page);
  const order = await cardOrder(page);
  return ids.slice(0, 3).flatMap((c) => order[c]);
}

/** Verschiebt per Kartenmenü nach Erledigt und wartet, bis die Karte dort steht. */
async function moveToDone(page, id) {
  await btnOf(page, id).click();
  await page.locator('#move-menu').getByRole('menuitem', { name: 'Erledigt' }).click();
  const ids = await columnIds(page);
  await expect.poll(async () => (await cardOrder(page))[ids[3]].includes(id)).toBe(true);
  await page.evaluate(() => window.joinBoard.settled());
}

test.describe('Konfetti', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(fxRecorder);
  });

  test('erst die letzte offene Aufgabe löst Konfetti und Ansage aus, räumt sich auf', async ({ page }) => {
    const net = await collectNetwork(page);
    await seedBoard(page);
    const [a, b, c] = await openCards(page);
    await moveToDone(page, a);
    await moveToDone(page, b);
    await page.waitForTimeout(400);
    expect(await fx(page, 'confetti')).toHaveLength(0);
    await moveToDone(page, c);
    await expect.poll(async () => (await fx(page, 'confetti')).length).toBe(1);
    const [rec] = await fx(page, 'confetti');
    expect(rec.hidden).toBe('true');
    expect(rec.pe).toBe('none');
    expect(rec.pos).toBe('fixed');
    await expect(btnOf(page, c)).toBeFocused();
    await expect.poll(() => announcer(page).textContent(), { timeout: 3000 }).toContain('Alle Aufgaben erledigt');
    await expect.poll(async () => {
      const [r] = await fx(page, 'confetti');
      return r.gone !== null && !r.attached ? r.gone - r.at : null;
    }, { timeout: 3000 }).toBeLessThanOrEqual(2500);
    await expect(page.locator('[data-confetti]')).toHaveCount(0);
    await net.finish();
    expect(net.foreign).toEqual([]);
    expect(net.violations).toEqual([]);
  });

  test('EN: Ansage „All tasks done“', async ({ page }) => {
    await seedBoard(page, { open: 1, lang: 'en' });
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    const [c] = await openCards(page);
    await moveToDone(page, c);
    await expect.poll(async () => (await fx(page, 'confetti')).length).toBe(1);
    await expect.poll(() => announcer(page).textContent(), { timeout: 3000 }).toContain('All tasks done');
  });

  test('Undo erzeugt kein Konfetti, erneutes Erledigen wieder', async ({ page }) => {
    await seedBoard(page, { open: 1 });
    const [c] = await openCards(page);
    const ids = await columnIds(page);
    await moveToDone(page, c);
    await expect.poll(async () => (await fx(page, 'confetti')).length).toBe(1);
    await page.locator('#toasts').getByRole('button', { name: 'Rückgängig' }).click();
    await expect.poll(async () => (await cardOrder(page))[ids[3]].includes(c)).toBe(false);
    await page.evaluate(() => window.joinBoard.settled());
    await page.waitForTimeout(500);
    expect(await fx(page, 'confetti')).toHaveLength(1);
    await moveToDone(page, c);
    await expect.poll(async () => (await fx(page, 'confetti')).length).toBe(2);
  });

  for (const [name, media] of [
    ['reduzierte Bewegung', { reducedMotion: 'reduce' }],
    ['forced-colors', { forcedColors: 'active' }],
    ['erhöhter Kontrast', { contrast: 'more' }],
  ]) {
    test(`${name}: kein Konfetti, Ansage trotzdem`, async ({ page }) => {
      await page.emulateMedia(media);
      await seedBoard(page, { open: 1 });
      const [c] = await openCards(page);
      await moveToDone(page, c);
      await expect.poll(() => announcer(page).textContent(), { timeout: 3000 }).toContain('Alle Aufgaben erledigt');
      await page.waitForTimeout(300);
      expect(await fx(page, 'confetti')).toHaveLength(0);
    });
  }

  for (const colorScheme of ['light', 'dark']) {
    test(`axe nach dem Konfetti (${colorScheme}) ohne Verstöße`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await seedBoard(page, { open: 1 });
      const [c] = await openCards(page);
      await moveToDone(page, c);
      await expect.poll(async () => (await fx(page, 'confetti')).length).toBe(1);
      await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
      await expect(page.locator('[data-confetti]')).toHaveCount(0, { timeout: 3000 });
      const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
    });
  }
});

/** Gast-Board mit Aufzeichnung; Navigation über Nav-Einträge wird abgefangen (die Welle startet schon bei pointerdown). */
async function rippleBoard(page, media) {
  await page.addInitScript(fxRecorder);
  if (media) await page.emulateMedia(media);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await guestBoard(page);
  await page.evaluate(() => document.addEventListener('click', (e) => {
    if (/** @type {Element} */ (e.target).closest('.nav-item, .bottom-item')) e.preventDefault();
  }, true));
}

const newTask = (page) => page.locator('[data-action="new-task"]');

test.describe('Welle beim Tippen', () => {
  test.use({ hasTouch: true });

  test('Tap auf „Aufgabe anlegen“: Welle, Klick geht durch, Größe und Position unverändert', async ({ page }) => {
    await rippleBoard(page);
    const btn = newTask(page);
    const before = await btn.boundingBox();
    const posBefore = await btn.evaluate((el) => getComputedStyle(el).position);
    await btn.tap();
    await expect(page.locator('#task-dialog[open]')).toBeVisible();
    await expect.poll(async () => (await fx(page, 'ripple')).length).toBe(1);
    const [rec] = await fx(page, 'ripple');
    expect(rec.host).toBe('new-task');
    expect(rec.hidden).toBe('true');
    expect(rec.pe).toBe('none');
    await expect.poll(async () => {
      const [r] = await fx(page, 'ripple');
      return r.gone !== null && !r.attached ? r.gone - r.at : null;
    }, { timeout: 2000 }).toBeLessThanOrEqual(1000);
    expect(await btn.boundingBox()).toEqual(before);
    expect(await btn.evaluate((el) => getComputedStyle(el).position)).toBe(posBefore);
    expect(await btn.evaluate((el) => el.style.position)).toBe('');
  });

  test('Tap auf Nav-Einträge (Sidebar und Bottom-Nav) erzeugt eine Welle', async ({ page }) => {
    await rippleBoard(page);
    await page.locator('.nav-item[aria-current="page"]').tap();
    await expect.poll(async () => (await fx(page, 'ripple')).length).toBe(1);
    expect((await fx(page, 'ripple'))[0].host).toContain('nav-item');
    await page.setViewportSize({ width: 390, height: 800 });
    await page.locator('.bottom-item[aria-current="page"]').tap();
    await expect.poll(async () => (await fx(page, 'ripple')).length).toBe(2);
    expect((await fx(page, 'ripple'))[1].host).toContain('bottom-item');
    await expect(page).toHaveURL(/\/board$/);
  });

  for (const [name, media] of [['reduzierte Bewegung', { reducedMotion: 'reduce' }], ['erhöhter Kontrast', { contrast: 'more' }]]) {
    test(`${name}: keine Welle, Klick geht durch`, async ({ page }) => {
      await rippleBoard(page, media);
      await newTask(page).tap();
      await expect(page.locator('#task-dialog[open]')).toBeVisible();
      await page.waitForTimeout(300);
      expect(await fx(page, 'ripple')).toHaveLength(0);
    });
  }
});

test('Mausklick erzeugt keine Welle', async ({ page }) => {
  await rippleBoard(page);
  await newTask(page).click();
  await expect(page.locator('#task-dialog[open]')).toBeVisible();
  await page.waitForTimeout(300);
  expect(await fx(page, 'ripple')).toHaveLength(0);
});
