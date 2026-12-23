import { test, expect } from '@playwright/test';
import { clearAll, guestBoard, cardOrder, columnIds } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
});

/** Verschiebt per Mover; col/index relativ zu den Spalten. */
async function move(page, { fromCol = 0, card = 0, toCol, index, focus = 'link', source = 'menu' }) {
  return page.evaluate(async (a) => {
    const b = window.joinBoard;
    const cols = [...document.querySelectorAll('section.column')].map((s) => s.dataset.columnId);
    const li = document.querySelectorAll(`ul.cards[data-column-id="${cols[a.fromCol]}"] > li[data-task-id]`)[a.card];
    const origin = b.mover.captureOrigin(li);
    return b.mover.applyMove(origin.taskId, { columnId: cols[a.toCol], index: a.index }, { origin, source: a.source, focus: a.focus });
  }, { fromCol, card, toCol, index, focus, source });
}

test('applyMove persistiert, zeigt Toast, Ansage und Fokus', async ({ page }) => {
  await guestBoard(page);
  const [c1, c2] = await columnIds(page);
  const before = await cardOrder(page);
  const id = before[c1][0];
  expect(await move(page, { toCol: 1, index: 0 })).toBe('moved');
  await expect(page.locator('#toasts')).toContainText('Aufgabe in In Arbeit verschoben.');
  await expect(page.locator('#announcer')).toContainText('abgelegt in Spalte In Arbeit');
  await expect(page.locator(`li[data-task-id="${id}"] a`)).toBeFocused();
  const after = await cardOrder(page);
  expect(after[c2][0]).toBe(id);
  expect(after[c1]).not.toContain(id);
  await page.reload();
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  expect(await cardOrder(page)).toEqual(after);
});

test('Rückgängig stellt die Ursprungsreihenfolge wieder her', async ({ page }) => {
  await guestBoard(page);
  const before = await cardOrder(page);
  await move(page, { toCol: 1, index: 0 });
  await page.locator('#toasts').getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.locator('#announcer')).toContainText('Verschiebung rückgängig gemacht.');
  await expect.poll(() => cardOrder(page)).toEqual(before);
});

test('Speicherfehler rollt zurück und meldet', async ({ page }) => {
  await guestBoard(page);
  const [c1] = await columnIds(page);
  const before = await cardOrder(page);
  await page.evaluate(() => { window.joinBoard.repo.moveTask = async () => { throw new Error('boom'); }; });
  expect(await move(page, { toCol: 1, index: 0 })).toBe('failed');
  expect((await cardOrder(page))[c1]).toEqual(before[c1]);
  await expect(page.locator('#toasts')).toContainText('Die Aufgabe konnte nicht verschoben werden');
  // WR-07: nur der Toast (Live-Region) meldet den Fehler, keine Doppelansage.
  await expect(page.locator('#announcer')).not.toContainText('Die Aufgabe konnte nicht verschoben werden');
});

test('gleiche Position schreibt nicht', async ({ page }) => {
  await guestBoard(page);
  await page.evaluate(() => {
    window.__calls = [];
    const orig = window.joinBoard.repo.moveTask.bind(window.joinBoard.repo);
    window.joinBoard.repo.moveTask = (...a) => { window.__calls.push(a); return orig(...a); };
  });
  expect(await move(page, { toCol: 0, index: 0 })).toBe('unchanged');
  expect(await page.evaluate(() => window.__calls.length)).toBe(0);
  await expect(page.locator('#toasts .toast')).toHaveCount(0);
});

test('nie beforeId und afterId zugleich', async ({ page }) => {
  await guestBoard(page);
  await page.evaluate(() => {
    window.__calls = [];
    const orig = window.joinBoard.repo.moveTask.bind(window.joinBoard.repo);
    window.joinBoard.repo.moveTask = (...a) => { window.__calls.push(a); return orig(...a); };
  });
  const n = (await cardOrder(page));
  const cols = await columnIds(page);
  const len = n[cols[1]].length;
  await move(page, { toCol: 1, index: 0 });
  await move(page, { toCol: 1, index: Math.min(1, len) });
  await move(page, { toCol: 1, index: 99 });
  const calls = await page.evaluate(() => window.__calls);
  expect(calls.length).toBeGreaterThan(0);
  for (const [, opts] of calls) expect(opts.beforeId !== undefined && opts.afterId !== undefined).toBe(false);
});

test('reduced motion: keine View Transition', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    window.__vt = 0;
    const o = document.startViewTransition?.bind(document);
    if (o) document.startViewTransition = (...a) => { window.__vt++; return o(...a); };
  });
  await guestBoard(page);
  await move(page, { toCol: 1, index: 0 });
  expect(await page.evaluate(() => window.__vt)).toBe(0);
});

test('ohne reduced motion: View Transition falls unterstützt', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    window.__vt = 0;
    const o = document.startViewTransition?.bind(document);
    if (o) document.startViewTransition = (...a) => { window.__vt++; return o(...a); };
  });
  await guestBoard(page);
  const supported = await page.evaluate(() => typeof document.startViewTransition === 'function');
  test.skip(!supported, 'startViewTransition wird von dieser Engine nicht unterstützt');
  await move(page, { toCol: 1, index: 0 });
  expect(await page.evaluate(() => window.__vt)).toBeGreaterThanOrEqual(1);
});

test('Karten-Link: draggable=false und Bedienhilfe', async ({ page }) => {
  await guestBoard(page);
  const a = page.locator('li[data-task-id] a').first();
  await expect(a).toHaveAttribute('draggable', 'false');
  await expect(a).toHaveAttribute('aria-describedby', /drag-help/);
});

test('WR-01: aufgeschobene Spaltenänderung lädt nach der Geste die Spalten neu', async ({ page }) => {
  await guestBoard(page);
  const [c1] = await columnIds(page);
  await page.evaluate(async (id) => {
    const b = window.joinBoard;
    b.mover.beginGesture();
    const col = await b.repo.columns.get(id);
    await b.repo.columns.update(id, { version: col.version, title: 'Umbenannt' });
  }, c1);
  // Während der Geste bleibt der alte Titel stehen (aufgeschoben).
  await expect(page.locator(`section.column[data-column-id="${c1}"] h2`)).not.toContainText('Umbenannt');
  await page.evaluate(() => window.joinBoard.mover.endGesture());
  await expect(page.locator(`section.column[data-column-id="${c1}"] h2`)).toContainText('Umbenannt');
});
