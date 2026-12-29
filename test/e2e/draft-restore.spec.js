// Entwurf nach Sitzungsablauf (AUTH-14), lokal nachgestellt: expireSession() läuft in der Seite wie
// bei der ersten 401, danach wird der Gast-Marker wieder gesetzt und das next-Ziel geöffnet.
import { test, expect } from '@playwright/test';
import { clearAll, guestBoard, cardOrder, columnIds, gotoReady, waitReady } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await guestBoard(page);
});

/** Lässt die Sitzung ablaufen und liefert das next-Ziel der Anmeldeseite. */
async function expire(page) {
  await page.evaluate(async () => (await import('/src/app/session-expiry.js')).expireSession());
  await page.waitForURL(/\/login\?.*reason=expired/);
  await waitReady(page);
  return new URL(page.url()).searchParams.get('next');
}

async function comeBack(page, next) {
  await page.evaluate(() => sessionStorage.setItem('join.session', JSON.stringify({ accountId: 'guest' })));
  await gotoReady(page, next);
}

async function firstTaskId(page) {
  const columns = await columnIds(page);
  return (await cardOrder(page))[columns[0]][0];
}

async function editFirstTask(page) {
  const id = await firstTaskId(page);
  await page.locator(`li[data-task-id="${id}"] h3 a`).click();
  await page.locator('#task-dialog [data-action="edit-task"]').click();
  await page.locator('#task-dialog #title').fill('Mein Entwurf');
  return id;
}

const draftEntry = (page) => page.evaluate(() => sessionStorage.getItem('join.draft'));
const taskNotice = (page) => page.locator('#task-dialog [data-notice="server"]');

test('Login-Hinweis: sichtbar ohne Fokuswechsel, folgt der Sprache, weicht der Fehlerzusammenfassung', async ({ page }) => {
  await page.evaluate(() => sessionStorage.clear());
  await gotoReady(page, '/login?reason=expired');
  const notice = page.locator('#login-notice .inline-notice');
  await expect(notice).toContainText('Deine Sitzung ist abgelaufen.');
  expect(await page.evaluate(() => !!document.activeElement?.closest('#login-notice'))).toBe(false);
  await page.locator('[popovertarget="appearance-menu"]').click();
  await page.locator('label.segmented-option:has(input[value="en"])').click();
  await expect(notice).toContainText('Your session has expired.');
  await page.keyboard.press('Escape');
  await page.locator('#login-form [type="submit"]').click();
  await expect(page.locator('#login-form .error-summary')).toBeVisible();
  await expect(notice).toHaveCount(0);
});

test('Task bearbeiten: Entwurf kommt im Bearbeiten-Modus zurück, Verwerfen zeigt den gespeicherten Stand', async ({ page }) => {
  const id = await editFirstTask(page);
  const before = await page.locator(`li[data-task-id="${id}"] h3 a`).textContent();
  await comeBack(page, await expire(page));

  await expect(page.locator('#task-dialog #title')).toHaveValue('Mein Entwurf');
  await expect(page.locator('#task-dialog #title')).toBeFocused();
  await expect(taskNotice(page)).toContainText('Entwurf wiederhergestellt.');
  expect(await draftEntry(page)).toBeNull();

  await page.locator('#task-dialog [data-action="close-task"]').click();
  await page.locator('#task-dialog [data-action="confirm-discard"]').click();
  await expect(page.locator('#task-dialog-title')).toHaveText(before.trim());
});

test('Neue Aufgabe: Entwurf kommt im Anlegen-Dialog zurück und lässt sich speichern', async ({ page }) => {
  await page.locator('[data-action="new-task"]').first().click();
  await page.locator('#task-dialog #title').fill('Neu aus Entwurf');
  await page.locator('#task-dialog #subtask-new').fill('Teilschritt');
  await page.locator('#task-dialog [data-action="subtask-add"]').click();
  await comeBack(page, await expire(page));

  await expect(page.locator('#task-dialog')).toHaveAttribute('data-mode', 'create');
  await expect(page.locator('#task-dialog #title')).toHaveValue('Neu aus Entwurf');
  await expect(page.locator('#task-dialog [data-subtask-title]')).toHaveValue('Teilschritt');
  await page.locator('#task-dialog [type="submit"]').click();
  await expect(page.locator('#task-dialog')).not.toBeVisible();
  await expect(page.getByRole('link', { name: 'Neu aus Entwurf' })).toBeVisible();
});

test('Gelöschte Aufgabe: Entwurf steht als neue Aufgabe bereit', async ({ page }) => {
  const id = await editFirstTask(page);
  const next = await expire(page);
  await page.evaluate(async (taskId) => {
    const db = await new Promise((res) => { const r = indexedDB.open('join-guest'); r.onsuccess = () => res(r.result); });
    await new Promise((res) => {
      const tx = db.transaction('tasks', 'readwrite');
      tx.objectStore('tasks').delete(taskId);
      tx.oncomplete = res;
    });
    db.close();
  }, id);
  await comeBack(page, next);

  await expect(page.locator('#task-dialog')).toHaveAttribute('data-mode', 'create');
  await expect(page.locator('#task-dialog #title')).toHaveValue('Mein Entwurf');
  await expect(taskNotice(page)).toContainText('Die Aufgabe wurde inzwischen gelöscht.');
});

test('Kontakt: Entwurf kommt zurück, ohne Änderung entsteht keiner', async ({ page }) => {
  await gotoReady(page, '/contacts');
  await page.locator('#contact-new').click();
  await page.locator('#contact-dialog [name="name"]').fill('Erika Entwurf');
  await page.locator('#contact-dialog [name="email"]').fill('erika@example.de');
  await comeBack(page, await expire(page));

  await expect(page.locator('#contact-dialog [name="name"]')).toHaveValue('Erika Entwurf');
  await expect(page.locator('#contact-dialog [name="name"]')).toBeFocused();
  await expect(page.locator('#contact-dialog [name="email"]')).toHaveValue('erika@example.de');
  await expect(page.locator('#contact-dialog [data-notice="server"]')).toContainText('Entwurf wiederhergestellt.');

  await gotoReady(page, '/contacts');
  await page.locator('#contact-new').click();
  await page.evaluate(async () => (await import('/src/app/session-expiry.js')).expireSession());
  await page.waitForURL(/reason=expired/);
  expect(await draftEntry(page)).toBeNull();
});

test('Abmelden verwirft einen vorhandenen Entwurf', async ({ page }) => {
  await page.evaluate(() => sessionStorage.setItem('join.draft', JSON.stringify({ kind: 'task', accountId: 'guest', path: '/board' })));
  await page.locator('[popovertarget="user-menu"]').click();
  await page.locator('button[data-action="logout"]').click();
  await page.waitForURL(/\/login$/);
  expect(await draftEntry(page)).toBeNull();
});
