import { test, expect } from '@playwright/test';
import { clearAll, guestBoard, cardOrder, columnIds, collectNetwork } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
});

const card = (page, id) => page.locator(`li[data-task-id="${id}"]`);

async function center(page, id) {
  const box = await card(page, id).locator('.card-task').boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, box };
}

/** Zieht per Maus von der Mitte einer Karte zum Zielpunkt; up bleibt dem Aufrufer überlassen. */
async function dragTo(page, id, x, y) {
  const from = await center(page, id);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 12 });
  // zwei Frames, damit der rAF-Loop das Ziel verarbeitet
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

test('Maus: Karte in andere Spalte ziehen, Ghost, Platzhalter, Persistenz', async ({ page }) => {
  await guestBoard(page);
  const cols = await columnIds(page);
  const before = await cardOrder(page);
  const id = before[cols[0]][0];
  const target = await center(page, before[cols[1]][0]);
  await dragTo(page, id, target.x, target.y + 10);
  await expect(page.locator('.drag-ghost')).toHaveCount(1);
  await expect(page.locator('li.drop-placeholder')).toHaveCount(1);
  await expect(page.locator('section.column[data-drop-target]')).toHaveAttribute('data-column-id', cols[1]);
  await page.mouse.up();
  await expect(page.locator('.drag-ghost')).toHaveCount(0);
  await expect.poll(async () => (await cardOrder(page))[cols[1]].includes(id)).toBe(true);
  await expect(page.locator('#toasts')).toContainText('verschoben');
  await page.reload();
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  expect((await cardOrder(page))[cols[1]]).toContain(id);
});

test('Maus: Karte innerhalb der Spalte unter die zweite ziehen', async ({ page }) => {
  await guestBoard(page);
  const cols = await columnIds(page);
  const before = (await cardOrder(page))[cols[0]];
  const second = await center(page, before[1]);
  await dragTo(page, before[0], second.x, second.y + 15);
  await page.mouse.up();
  await expect.poll(async () => (await cardOrder(page))[cols[0]].slice(0, 2)).toEqual([before[1], before[0]]);
  await expect(page.locator('#toasts')).not.toContainText('verschoben');
});

test('Bewegung unter 5 px ist ein Klick und öffnet den Dialog', async ({ page }) => {
  await guestBoard(page);
  const id = (await cardOrder(page))[(await columnIds(page))[0]][0];
  const link = card(page, id).locator('.card-title a');
  const box = await link.boundingBox();
  await page.mouse.move(box.x + 4, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 7, box.y + box.height / 2);
  await page.mouse.up();
  await expect(page.locator('.drag-ghost')).toHaveCount(0);
  await expect(page.locator('dialog[open]')).toHaveCount(1);
});

test('Echter Drag öffnet keinen Dialog', async ({ page }) => {
  await guestBoard(page);
  const cols = await columnIds(page);
  const before = await cardOrder(page);
  const link = card(page, before[cols[0]][0]).locator('.card-title a');
  const lb = await link.boundingBox();
  const target = await center(page, before[cols[2]][0]);
  await page.mouse.move(lb.x + 4, lb.y + lb.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y + 10, { steps: 12 });
  await page.mouse.up();
  await expect.poll(async () => (await cardOrder(page))[cols[2]].includes(before[cols[0]][0])).toBe(true);
  await page.waitForTimeout(150);
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

test('Esc bricht ab, Reihenfolge bleibt, kein Repository-Aufruf', async ({ page }) => {
  await guestBoard(page);
  const cols = await columnIds(page);
  const before = await cardOrder(page);
  await page.evaluate(() => {
    window.__moves = 0;
    const orig = window.joinBoard.repo.moveTask.bind(window.joinBoard.repo);
    window.joinBoard.repo.moveTask = (...a) => { window.__moves++; return orig(...a); };
  });
  const target = await center(page, before[cols[1]][0]);
  await dragTo(page, before[cols[0]][0], target.x, target.y + 10);
  await expect(page.locator('.drag-ghost')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.locator('.drag-ghost')).toHaveCount(0);
  await expect(page.locator('li.drop-placeholder')).toHaveCount(0);
  expect(await cardOrder(page)).toEqual(before);
  expect(await page.evaluate(() => window.__moves)).toBe(0);
});

test('Leere Spalte als Ziel zeigt den Hinweis', async ({ page }) => {
  await guestBoard(page);
  const cols = await columnIds(page);
  const order = await cardOrder(page);
  await page.evaluate(async ({ ids, col }) => {
    for (const id of ids) await window.joinBoard.repo.moveTask(id, { columnId: col });
  }, { ids: order[cols[3]], col: cols[0] });
  await page.reload();
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  const now = await cardOrder(page);
  expect(now[cols[3]]).toHaveLength(0);
  const id = now[cols[0]][0];
  const box = await page.locator('section.column').nth(3).boundingBox();
  await dragTo(page, id, box.x + box.width / 2, box.y + 200);
  await expect(page.locator('li.drop-placeholder .drop-hint')).toHaveText('Aufgabe hier ablegen');
  await page.mouse.up();
  await expect.poll(async () => (await cardOrder(page))[cols[3]]).toEqual([id]);
});

test('Ghost ohne ids, aria-hidden, keine CSP-Verletzung', async ({ page }) => {
  const net = await collectNetwork(page);
  await guestBoard(page);
  const cols = await columnIds(page);
  const before = await cardOrder(page);
  const target = await center(page, before[cols[1]][0]);
  await dragTo(page, before[cols[0]][0], target.x, target.y + 10);
  await expect(page.locator('.drag-ghost')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('.drag-ghost [id], .drag-ghost[id], .drag-ghost [aria-describedby]')).toHaveCount(0);
  await page.mouse.up();
  await page.waitForTimeout(300);
  await net.finish();
  expect(net.violations).toEqual([]);
});

test('Auto-Scroll am rechten Boardrand', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 700 });
  await guestBoard(page);
  const overflow = await page.evaluate(() => { const b = document.querySelector('.board'); return b.scrollWidth - b.clientWidth; });
  test.skip(overflow <= 0, 'Board scrollt bei dieser Breite nicht');
  const cols = await columnIds(page);
  const id = (await cardOrder(page))[cols[0]][0];
  const b = await page.locator('.board').boundingBox();
  await dragTo(page, id, b.x + b.width - 6, b.y + 150);
  const start = await page.evaluate(() => document.querySelector('.board').scrollLeft);
  await page.waitForTimeout(600);
  const end = await page.evaluate(() => document.querySelector('.board').scrollLeft);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  expect(end).toBeGreaterThan(start);
});

test.describe('Touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  async function session(page) {
    const cdp = await page.context().newCDPSession(page);
    const send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
    });
    return send;
  }

  test('Long-Press (350 ms) zieht die Karte', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'CDP-Touch nur in Chromium');
    await guestBoard(page);
    const cols = await columnIds(page);
    const [a, b] = (await cardOrder(page))[cols[0]];
    await card(page, a).scrollIntoViewIfNeeded();
    const from = await center(page, a);
    const second = await center(page, b);
    const send = await session(page);
    await send('touchStart', from.x, from.y);
    await page.waitForTimeout(350);
    for (let i = 1; i <= 12; i++) {
      await send('touchMove', from.x, from.y + ((second.y + 20 - from.y) * i) / 12);
      await page.waitForTimeout(16);
    }
    await expect(page.locator('.drag-ghost')).toHaveCount(1);
    await send('touchEnd');
    await expect.poll(async () => (await cardOrder(page))[cols[0]].slice(0, 2)).toEqual([b, a]);
  });

  test('Bewegung vor 300 ms startet keinen Drag', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'CDP-Touch nur in Chromium');
    await guestBoard(page);
    const cols = await columnIds(page);
    const before = await cardOrder(page);
    await card(page, before[cols[0]][0]).scrollIntoViewIfNeeded();
    const from = await center(page, before[cols[0]][0]);
    const send = await session(page);
    await send('touchStart', from.x, from.y);
    await page.waitForTimeout(50);
    for (let i = 1; i <= 6; i++) {
      await send('touchMove', from.x, from.y + i * 10);
      await page.waitForTimeout(10);
    }
    await expect(page.locator('.drag-ghost')).toHaveCount(0);
    await page.waitForTimeout(350);
    await expect(page.locator('.drag-ghost')).toHaveCount(0);
    await send('touchEnd');
    expect(await cardOrder(page)).toEqual(before);
  });
});
