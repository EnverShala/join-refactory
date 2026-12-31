// iPhone 15 (WebKit, Touch), Quick 261231-fn7. channel '' hebt den Edge-Kanal des Projekts auf.
// Eigene Datei, weil devices[...] (defaultBrowserType) nur auf oberster Ebene gesetzt werden darf.
import { test, expect, devices } from '@playwright/test';
import { asGuestSession, gotoClean, guestBoard, waitReady } from './helpers.js';

test.use({ ...devices['iPhone 15'], channel: '' });

const palette = (page) => page.locator('dialog.palette');
const contactDialog = (page) => page.locator('#contact-dialog');

async function open(page, path) {
  await asGuestSession(page);
  await gotoClean(page, path);
  await waitReady(page);
}

async function openPalette(page) {
  await page.locator('[data-action="open-palette"]').tap();
  await expect(palette(page)).toBeVisible();
}

async function openContact(page) {
  await page.locator('#contact-new').tap();
  await expect(contactDialog(page)).toBeVisible();
}

/** Tipp auf den Backdrop: 10 px unter dem oberen Rand (über Bottom-Sheet bzw. Palette). */
async function tapAbove(page, dialog) {
  const box = await dialog.boundingBox();
  expect(box.y, 'Platz über dem Dialog').toBeGreaterThan(10);
  await page.touchscreen.tap(box.x + box.width / 2, 10);
}

/** Tipp auf die Mitte des Bottom-Nav-Links „Kontakte“, der unter dem Backdrop liegt. */
async function tapNavContacts(page) {
  const link = await page.locator('.bottom-nav a[href="/contacts"]').boundingBox();
  return () => page.touchscreen.tap(link.x + link.width / 2, link.y + link.height / 2);
}

test('Palette: Tipp außerhalb schließt, ohne auf die Bottom-Nav durchzuklicken', async ({ page }) => {
  await open(page, '/dashboard');
  const tap = await tapNavContacts(page);
  await openPalette(page);
  await tap();
  await expect(palette(page)).toBeHidden();
  await expect(page.locator('[data-action="open-palette"]')).toBeFocused();
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('Palette: Tipp ins Panel schließt nicht', async ({ page }) => {
  await open(page, '/dashboard');
  await openPalette(page);
  await palette(page).locator('input').tap();
  await palette(page).getByText('Navigation', { exact: true }).tap();
  await expect(palette(page)).toBeVisible();
});

test('Kontakt-Dialog: Tipp außerhalb schließt', async ({ page }) => {
  await open(page, '/contacts');
  await openContact(page);
  await tapAbove(page, contactDialog(page));
  await expect(contactDialog(page)).toBeHidden();
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/\/contacts$/);
});

test('Kontakt-Dialog mit Eingabe: Rückfrage, Dialog bleibt offen, Verwerfen schließt', async ({ page }) => {
  await open(page, '/contacts');
  await openContact(page);
  await page.locator('#c-name').fill('Testperson');
  await tapAbove(page, contactDialog(page));
  const ask = contactDialog(page).locator('[data-discard]');
  await expect(ask).toBeVisible();
  await expect(ask).toHaveAttribute('role', 'alert');
  await expect(contactDialog(page)).toBeVisible();
  await ask.getByRole('button', { name: 'Verwerfen' }).tap();
  await expect(contactDialog(page)).toBeHidden();
});

// Im Hochformat füllt der Aufgaben-Dialog den Bildschirm (kein Außenbereich, Schließen per X);
// deshalb wird im iPhone-Querformat geprüft.
test('Aufgaben-Dialog (Querformat): ohne Eingabe schließt der Tipp, mit Eingabe kommt die Rückfrage', async ({ page }) => {
  await page.setViewportSize({ width: 852, height: 393 });
  await guestBoard(page);
  const dialog = page.locator('#task-dialog');
  const newTask = page.locator('[data-action="new-task"]');
  const tapBeside = async () => {
    const box = await dialog.boundingBox();
    expect(box.x, 'Platz neben dem Dialog').toBeGreaterThan(20);
    await page.touchscreen.tap(box.x / 2, box.y + box.height / 2);
  };

  await newTask.tap();
  await expect(dialog.locator('input[name="title"]')).toBeVisible();
  await tapBeside();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/board$/);

  await newTask.tap();
  await dialog.locator('input[name="title"]').fill('Neue Aufgabe');
  await tapBeside();
  await expect(dialog.locator('[data-action="confirm-discard"]')).toBeVisible();
  await expect(dialog).toBeVisible();
});

test('Spalten-Dialog: Tipp außerhalb schließt wie „Abbrechen“', async ({ page }) => {
  await guestBoard(page);
  const column = page.locator('section.column').first();
  const title = await column.locator('h2').textContent();
  await column.locator('[data-column-menu]').tap();
  await column.locator('[data-column-action="rename"]').tap();
  const dialog = page.locator('dialog.column-dialog[open]');
  await expect(dialog).toBeVisible();
  await dialog.locator('input').fill('Verworfen');
  await tapAbove(page, dialog);
  await expect(page.locator('dialog.column-dialog[open]')).toHaveCount(0);
  await expect(column.locator('h2')).toHaveText(title);
});

// Playwright-WebKit kennt keine Wischgeste (die prüft board-touch-scroll.spec.js): hier Scrollbarkeit.
test('Board: horizontal scrollbar bis „Spalte hinzufügen“, Knopf per Tipp bedienbar', async ({ page }) => {
  await guestBoard(page);
  const info = await page.locator('.board').evaluate((board) => {
    const clipped = [];
    for (let el = board.parentElement; el; el = el.parentElement) {
      if (/hidden|clip/.test(getComputedStyle(el).overflowX)) clipped.push(el.tagName);
    }
    const snap = getComputedStyle(board.querySelector('.column-add')).scrollSnapAlign;
    return { overflow: board.scrollWidth - board.clientWidth, x: getComputedStyle(board).overflowX, clipped, snap };
  });
  expect(info.x).toBe('auto');
  expect(info.overflow).toBeGreaterThan(0);
  expect(info.clipped).toEqual([]);
  expect(info.snap).toBe('start');

  const add = page.locator('[data-action="add-column"]');
  await add.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'end' }));
  const box = await add.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width);
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator('.column-add-slot input')).toBeVisible();
});

test.describe('iOS: kein click auf Backdrop', () => {
  // Wie auf dem iPhone: Ein Tipp auf den Backdrop (Ziel ist der Dialog selbst) liefert keinen click.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.addEventListener('click', (ev) => {
        if (ev.target instanceof HTMLDialogElement) ev.stopImmediatePropagation();
      }, true);
    });
  });

  test('Palette schließt trotzdem', async ({ page }) => {
    await open(page, '/dashboard');
    const tap = await tapNavContacts(page);
    await openPalette(page);
    await tap();
    await expect(palette(page)).toBeHidden();
    await page.waitForTimeout(300);
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test('Kontakt-Dialog schließt trotzdem', async ({ page }) => {
    await open(page, '/contacts');
    await openContact(page);
    await tapAbove(page, contactDialog(page));
    await expect(contactDialog(page)).toBeHidden();
  });
});
