import { test, expect } from '@playwright/test';
import { clearAll, guestBoard, cardOrder, columnIds } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
});

/** WCAG 2.4.11: Fokus wird nicht von Header, Bottom-Nav oder Toast verdeckt. */
async function assertFocusVisible(page) {
  const overlap = await page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return 'kein Fokus';
    const r = el.getBoundingClientRect();
    const pts = [[0.5, 0.5], [0.1, 0.5], [0.9, 0.5]].map(([fx, fy]) => [r.left + r.width * fx, r.top + r.height * fy])
      .filter(([x, y]) => x >= 0 && y >= 0 && x < innerWidth && y < innerHeight);
    for (const [x, y] of pts) {
      const top = document.elementFromPoint(x, y);
      if (top && !el.contains(top) && !top.contains(el) && top.closest('.app-header, .bottom-nav, #toasts')) return 'verdeckt';
    }
    return null;
  });
  expect(overlap, 'Fokus verdeckt (2.4.11)').toBeNull();
}

const firstLink = (page, colIdx = 0) => page.locator('section.column').nth(colIdx).locator('li[data-task-id] .card-title a').first();
const announcer = (page) => page.locator('#announcer');

async function grabFirst(page) {
  await guestBoard(page);
  const order = await cardOrder(page);
  const cols = await columnIds(page);
  const link = firstLink(page);
  await link.focus();
  await page.keyboard.press('Space');
  return { order, cols, link, id: order[cols[0]][0] };
}

test('Leertaste nimmt die Karte auf und sagt sie an', async ({ page }) => {
  await guestBoard(page);
  const link = firstLink(page);
  await link.focus();
  const y = await page.evaluate(() => scrollY);
  await page.keyboard.press('Space');
  await expect(link.locator('xpath=ancestor::li[1]')).toHaveAttribute('data-grabbed', '');
  await expect(announcer(page)).toContainText('aufgenommen, Position 1 von');
  await expect(announcer(page)).toContainText('Spalte To do');
  expect(await page.evaluate(() => scrollY)).toBe(y);
});

test('ArrowDown bewegt in der Spalte, Fokus bleibt auf dem Link', async ({ page }) => {
  const { cols, id } = await grabFirst(page);
  const link = page.locator(`li[data-task-id="${id}"] .card-title a`);
  const before = await cardOrder(page);
  test.skip(before[cols[0]].length < 2, 'Spalte hat nur eine Karte');
  await page.keyboard.press('ArrowDown');
  expect((await cardOrder(page))[cols[0]].indexOf(id)).toBe(1);
  await expect(link).toBeFocused();
  await assertFocusVisible(page);
  await expect(announcer(page)).toContainText('Position 2 von');
});

test('ArrowRight wechselt die Spalte, Leertaste legt ab, Persistenz', async ({ page }) => {
  const { cols, id } = await grabFirst(page);
  await page.keyboard.press('ArrowRight');
  expect((await cardOrder(page))[cols[1]]).toContain(id);
  await expect(page.locator(`li[data-task-id="${id}"] .card-title a`)).toBeFocused();
  await expect(announcer(page)).toContainText('Spalte In Arbeit, Position');
  await page.keyboard.press('Space');
  await expect(announcer(page)).toContainText('abgelegt in Spalte In Arbeit');
  await expect(page.locator('li[data-grabbed]')).toHaveCount(0);
  const after = await cardOrder(page);
  await page.reload();
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  expect(await cardOrder(page)).toEqual(after);
  expect(after[cols[1]]).toContain(id);
});

test('Enter legt ab und öffnet keinen Dialog', async ({ page }) => {
  await grabFirst(page);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(announcer(page)).toContainText('abgelegt in Spalte');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

test('Escape stellt die Ursprungsposition wieder her', async ({ page }) => {
  const { order, link } = await grabFirst(page);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Escape');
  expect(await cardOrder(page)).toEqual(order);
  await expect(announcer(page)).toContainText('Verschieben abgebrochen');
  await expect(link).toBeFocused();
  await page.reload();
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  expect(await cardOrder(page)).toEqual(order);
});

test('Ränder, Home und End', async ({ page }) => {
  const { cols, id } = await grabFirst(page);
  await page.keyboard.press('ArrowUp');
  await expect(announcer(page)).toContainText('Bereits ganz oben.');
  await page.keyboard.press('ArrowLeft');
  await expect(announcer(page)).toContainText('Keine Spalte weiter links.');
  await page.keyboard.press('End');
  const n = (await cardOrder(page))[cols[0]].length;
  expect((await cardOrder(page))[cols[0]].indexOf(id)).toBe(n - 1);
  await expect(page.locator(`li[data-task-id="${id}"] .card-title a`)).toBeFocused();
  await page.keyboard.press('Home');
  expect((await cardOrder(page))[cols[0]].indexOf(id)).toBe(0);
});

test('Tab im Greifmodus legt ab', async ({ page }) => {
  await grabFirst(page);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Tab');
  await expect(page.locator('li[data-grabbed]')).toHaveCount(0);
  await expect(announcer(page)).toContainText('abgelegt in Spalte');
});

test('Ansagen werden entprellt', async ({ page }) => {
  const { cols } = await grabFirst(page);
  const n = (await cardOrder(page))[cols[0]].length;
  test.skip(n < 3, 'zu wenige Karten');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(400);
  await expect(announcer(page).locator('span')).toHaveCount(1);
  await expect(announcer(page)).toContainText('Position 3 von');
});

test('Ohne Greifen ändern Pfeile nichts', async ({ page }) => {
  await guestBoard(page);
  const before = await cardOrder(page);
  await firstLink(page).focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  expect(await cardOrder(page)).toEqual(before);
});

test('EN: Ansagen auf Englisch', async ({ page }) => {
  await guestBoard(page);
  await page.evaluate(() => localStorage.setItem('join.lang', 'en'));
  await page.reload();
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  await firstLink(page).focus();
  await page.keyboard.press('Space');
  await expect(announcer(page)).toContainText('picked up');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await expect(announcer(page)).toContainText('dropped in column');
});

test('Leere Spalte wird als leer angesagt', async ({ page }) => {
  await guestBoard(page);
  const cols = await columnIds(page);
  const last = cols.length - 1;
  // letzte Spalte leeren: alle Karten per Service in die erste Spalte
  await page.evaluate(async ([first, lastId]) => {
    const b = window.joinBoard;
    for (const id of b.mover.cardIds(lastId)) {
      const li = document.querySelector(`li[data-task-id="${id}"]`);
      const origin = b.mover.captureOrigin(li);
      await b.mover.applyMove(id, { columnId: first, index: 0 }, { origin, source: 'menu', focus: 'keep' });
    }
  }, [cols[0], cols[last]]);
  expect((await cardOrder(page))[cols[last]]).toHaveLength(0);
  const link = firstLink(page, last - 1);
  await link.focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await expect(announcer(page)).toContainText('leer. Position 1 von 1.');
});

test('CR-01: Leertaste direkt nach dem Ablegen greift nicht die abgehängte Karte (keine Duplikate)', async ({ page }) => {
  const { cols, id } = await grabFirst(page);
  await page.keyboard.press('ArrowRight');
  // Ablegen, sofort wieder greifen und bewegen, alles synchron, während applyMove noch läuft.
  const grabbedWhileBusy = await page.evaluate(() => {
    const key = (k) => document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    key(' ');
    key(' ');
    const grabbed = document.querySelectorAll('li[data-grabbed]').length;
    key('ArrowDown');
    return grabbed;
  });
  expect(grabbedWhileBusy, 'Greifen während applyMove muss blockiert sein').toBe(0);
  await expect(announcer(page)).toContainText('abgelegt in Spalte In Arbeit');
  // Nach dem Re-Render: ein weiterer Pfeil darf keinen abgehängten <li> zurück ins Board holen.
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('li[data-grabbed]')).toHaveCount(0);
  const dupes = await page.evaluate(() => {
    const ids = [...document.querySelectorAll('li[data-task-id]')].map((li) => li.getAttribute('data-task-id'));
    return ids.filter((x, i) => ids.indexOf(x) !== i);
  });
  expect(dupes).toEqual([]);
  expect((await cardOrder(page))[cols[1]]).toContain(id);
});

test('WR-03: Auto-Repeat der Leertaste legt nicht sofort wieder ab', async ({ page }) => {
  const { link } = await grabFirst(page);
  await page.evaluate(() => {
    for (let i = 0; i < 3; i++) {
      document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', repeat: true, bubbles: true, cancelable: true }));
    }
  });
  await expect(link.locator('xpath=ancestor::li[1]')).toHaveAttribute('data-grabbed', '');
  await page.keyboard.press('Escape');
  await expect(page.locator('li[data-grabbed]')).toHaveCount(0);
});
