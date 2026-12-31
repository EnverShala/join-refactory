// Board mobil (Quick 261231-fn7): echte Touch-Wischgeste per CDP bis „Spalte hinzufügen“.
import { test, expect } from '@playwright/test';
import { guestBoard } from './helpers.js';

test.skip(({ browserName }) => browserName !== 'chromium', 'CDP nur in Chromium');
test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

/**
 * Wischt mit dem Finger ab dem Punkt; negative Distanz = nach links. Rohe Touch-Ereignisse, weil
 * Input.synthesizeScrollGesture mit gestureSourceType 'touch' in Chromium unter Windows nichts bewegt.
 */
async function swipe(page, { x, y }, xDistance) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', [{ x, y }]);
  for (let step = 1; step <= 10; step += 1) {
    await send('touchMove', [{ x: x + (xDistance * step) / 10, y }]);
    await page.waitForTimeout(16);
  }
  await send('touchEnd', []);
  await cdp.detach();
}

const state = (page) => page.locator('.board').evaluate((el) => {
  const add = el.querySelector('[data-action="add-column"]').getBoundingClientRect();
  return { left: Math.round(el.scrollLeft), max: el.scrollWidth - el.clientWidth, addLeft: Math.round(add.left), addRight: Math.round(add.right) };
});

/** Wischt mehrfach, bis das Ende erreicht ist oder sich nichts mehr bewegt (eingeschwungener Stand). */
async function swipeToEnd(page, from, direction) {
  let now = await state(page);
  for (let i = 0; i < 8; i += 1) {
    const before = now.left;
    await swipe(page, await from(), direction * 260);
    await page.waitForTimeout(400);
    now = await state(page);
    const atEnd = direction < 0 ? now.max - now.left <= 2 : now.left <= 2;
    if (atEnd || now.left === before) break;
  }
  return now;
}

const center = async (locator, dy = 0.5) => {
  const b = await locator.boundingBox();
  return { x: 300, y: Math.round(b.y + b.height * dy) };
};

for (const [name, from] of [
  ['auf einer Karte', (page) => center(page.locator('.card-task').first())],
  // Unterhalb der Karten: freie Fläche des Boards.
  ['auf freier Fläche', async (page) => {
    const b = await page.locator('.board').boundingBox();
    return { x: 300, y: Math.round(Math.min(b.y + b.height - 8, 720)) };
  }],
]) {
  test(`Wischen ${name} erreicht „Spalte hinzufügen“ und zurück`, async ({ page }) => {
    test.slow(); // jede CDP-Geste dauert etwa eine Sekunde
    await guestBoard(page);
    await page.locator('.board').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    const end = await swipeToEnd(page, () => from(page), -1);
    test.info().annotations.push({ type: 'messung', description: JSON.stringify(end) });
    expect(end.addLeft, JSON.stringify(end)).toBeGreaterThanOrEqual(0);
    expect(end.addRight, JSON.stringify(end)).toBeLessThanOrEqual(390);
    expect(Math.abs(end.left - end.max), JSON.stringify(end)).toBeLessThanOrEqual(2);
    // Nicht zurückgeschnappt.
    await page.waitForTimeout(300);
    expect((await state(page)).left).toBe(end.left);

    const back = await swipeToEnd(page, async () => ({ x: 60, y: (await from(page)).y }), 1);
    expect(back.left).toBeLessThanOrEqual(2);
  });
}

test('„Spalte hinzufügen“ ist nach dem Wischen bedienbar', async ({ page }) => {
  test.slow();
  await guestBoard(page);
  await page.locator('.board').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await swipeToEnd(page, () => center(page.locator('.card-task').first()), -1);
  await page.locator('[data-action="add-column"]').tap();
  const input = page.locator('.column-add-slot input');
  await expect(input).toBeVisible();
  await expect(input).toBeFocused();
  await input.fill('Review');
  await input.press('Enter');
  await expect(page.locator('section.column h2').filter({ hasText: 'Review' })).toBeVisible();
});
