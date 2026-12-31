// Gesten beim Light-Dismiss (Quick 261231-fn7): Nur ein ruhiger Ein-Finger-Tipp außerhalb schließt.
// Echte Touch-Ereignisse per CDP (Input.dispatchTouchEvent).
import { test, expect } from '@playwright/test';
import { asGuestSession, gotoClean, waitReady } from './helpers.js';

test.skip(({ browserName }) => browserName !== 'chromium', 'CDP nur in Chromium');
test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

const palette = (page) => page.locator('dialog.palette');
/** Startpunkt im Backdrop, oberhalb der Palette (deren Abstand oben ist 64 px). */
const AT = { x: 100, y: 30 };

let touch;

test.beforeEach(async ({ page }) => {
  await asGuestSession(page);
  await gotoClean(page, '/dashboard');
  await waitReady(page);
  const cdp = await page.context().newCDPSession(page);
  touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', {
    type, touchPoints: points.map(([x, y], id) => ({ x, y, id })),
  });
  await page.locator('[data-action="open-palette"]').tap();
  await expect(palette(page)).toBeVisible();
  const box = await palette(page).boundingBox();
  expect(box.y).toBeGreaterThan(AT.y);
});

/** Ein Schließen käme synchron mit touchend; zwei Frames genügen als Nachlauf. */
async function expectStillOpen(page) {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await expect(palette(page)).toBeVisible();
}

test('ruhiger Tipp außerhalb schließt', async ({ page }) => {
  await touch('touchStart', [AT.x, AT.y]);
  await touch('touchEnd');
  await expect(palette(page)).toBeHidden();
});

test('Wischen (40 px) schließt nicht', async ({ page }) => {
  await touch('touchStart', [AT.x, AT.y]);
  await touch('touchMove', [AT.x + 40, AT.y]);
  await touch('touchEnd');
  await expectStillOpen(page);
});

test('Hin- und Zurückwischen schließt nicht', async ({ page }) => {
  await touch('touchStart', [AT.x, AT.y]);
  await touch('touchMove', [AT.x + 60, AT.y]);
  await touch('touchMove', [AT.x, AT.y]);
  await touch('touchEnd');
  await expectStillOpen(page);
});

test('Zittern (6 px) schließt', async ({ page }) => {
  await touch('touchStart', [AT.x, AT.y]);
  await touch('touchMove', [AT.x + 6, AT.y]);
  await touch('touchEnd');
  await expect(palette(page)).toBeHidden();
});

test('zwei Finger (Pinch) schließen nicht', async ({ page }) => {
  await touch('touchStart', [AT.x, AT.y], [AT.x + 150, AT.y]);
  await touch('touchEnd');
  await expectStillOpen(page);
});

test('zweiter Finger kommt hinzu: schließt nicht', async ({ page }) => {
  await touch('touchStart', [AT.x, AT.y]);
  await touch('touchStart', [AT.x, AT.y], [AT.x + 150, AT.y]);
  await touch('touchEnd');
  await expectStillOpen(page);
});

test('touchcancel schließt nicht, der folgende Tipp schließt', async ({ page }) => {
  await touch('touchStart', [AT.x, AT.y]);
  await touch('touchCancel');
  await expectStillOpen(page);
  await touch('touchStart', [AT.x, AT.y]);
  await touch('touchEnd');
  await expect(palette(page)).toBeHidden();
});
