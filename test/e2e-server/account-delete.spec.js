/* global document, indexedDB */
// Kontolöschung im Server-Modus (ACC-04): Dialog, Passwortfehler, Aufräumen, Folgen für das Team.
import { test, expect } from '@playwright/test';
import de from '../../src/i18n/de.js';
import { RUN, CODE, booted, newUserContext, testUser, apiAs, triggerPoll } from './helpers.js';

test.describe.configure({ mode: 'serial' });

const BASE = 'http://127.0.0.1:4174';
const MARK = `AD-${RUN}`;
const TITLE = `Gemeinsam ${MARK}`;

const userA = testUser('loesch-a', `Alma ${MARK}`);
const userB = testUser('loesch-b', `Bruno ${MARK}`);
/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let a;
/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let b;
/** @type {{ id: string, contactId: string }} */
let me;
let taskId = '';

test.beforeAll(async ({ browser }) => {
  a = await newUserContext(browser, BASE, { ...userA, code: CODE });
  b = await newUserContext(browser, BASE, { ...userB, code: CODE });
  me = (await apiAs(a, 'GET', '/api/auth/me')).user;
  const columns = await apiAs(b, 'GET', '/api/columns');
  const column = columns.slice().sort((x, y) => (x.order < y.order ? -1 : 1))[0];
  taskId = (await apiAs(b, 'POST', '/api/tasks', { title: TITLE, columnId: column.id, assigneeIds: [me.contactId] })).data.id;
});

test.afterAll(async () => {
  const task = b && (await apiAs(b, 'GET', '/api/tasks')).find((t) => t.id === taskId);
  if (task) await apiAs(b, 'DELETE', `/api/tasks/${task.id}?version=${task.version}`);
  await Promise.all([a?.context.close(), b?.context.close()]);
});

const dialog = (page) => page.locator('#delete-dialog');
const trigger = (page) => page.locator('#daten [data-action="delete-account"]');
const password = (page) => dialog(page).locator('#delete-password');
const confirmButton = (page) => dialog(page).locator('[type="submit"]');
const keepButton = (page) => dialog(page).locator('.dialog-footer [data-dialog-close]');
const fieldError = (page) => dialog(page).locator('.field-error');
const boxError = (page) => dialog(page).locator('.import-error[role="alert"]');

async function openDeleteDialog(page) {
  await page.goto('about:blank');
  await page.goto('/settings#daten');
  await booted(page);
  await trigger(page).click();
  await expect(dialog(page)).toBeVisible();
}

test('Dialog: Folgenliste, Fokus auf „Konto behalten“, Passwortfeld, Fuß bei 320 px', async () => {
  const { page } = a;
  await openDeleteDialog(page);
  await expect(dialog(page).locator('ul > li')).toHaveText(
    ['sessions', 'account', 'assignments', 'kept', 'final'].map((k) => de[`data.server.delete.${k}`]),
  );
  await expect(dialog(page)).toHaveAttribute('aria-describedby', 'delete-text');
  await expect(dialog(page).locator('#delete-text')).toHaveText(de['data.server.delete.intro']);
  await expect(keepButton(page)).toBeFocused();
  await expect(password(page)).toHaveAttribute('autocomplete', 'current-password');
  await expect(dialog(page).locator('input[autocomplete="username"]')).toHaveValue(userA.email);
  await expect(dialog(page).locator('input[autocomplete="username"]')).toBeHidden();
  await expect(fieldError(page)).toBeHidden();
  await expect(boxError(page)).toBeHidden();

  await page.setViewportSize({ width: 320, height: 568 });
  await password(page).focus();
  await expect(password(page)).toBeInViewport();
  const footer = dialog(page).locator('.dialog-footer');
  expect((await footer.boundingBox()).height).toBeLessThanOrEqual(72);
  for (const button of await footer.locator('> .btn').all()) {
    expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(24);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  expect(await dialog(page).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.setViewportSize({ width: 1280, height: 800 });
});

test('Leeres und falsches Passwort: Feldfehler, kein Abmelden; Schließen räumt auf', async () => {
  const { page } = a;
  await openDeleteDialog(page);
  await confirmButton(page).click();
  await expect(fieldError(page)).toHaveText(de['error.required']);
  await expect(password(page)).toBeFocused();

  await password(page).fill('ganz-falsches-passwort');
  await password(page).press('Enter');
  await expect(fieldError(page)).toHaveText(de['data.server.delete.error.password']);
  await expect(password(page)).toHaveValue('');
  await expect(password(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(password(page)).toHaveAttribute('aria-describedby', 'delete-password-error');
  await expect(password(page)).toBeFocused();
  await expect(dialog(page)).toBeVisible();
  expect((await page.request.get(`${BASE}/api/auth/me`)).status()).toBe(200);

  await password(page).fill('halb getippt');
  await dialog(page).locator('[data-pw-toggle]').click();
  await expect(password(page)).toHaveAttribute('type', 'text');
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await expect(trigger(page)).toBeFocused();
  await trigger(page).click();
  await expect(password(page)).toHaveValue('');
  await expect(password(page)).toHaveAttribute('type', 'password');
  await expect(password(page)).not.toHaveAttribute('aria-invalid', 'true');
  await expect(fieldError(page)).toBeHidden();
});

test('429 und Serverfehler stehen im Dialog, das Feld wird geleert', async () => {
  const { page } = a;
  await openDeleteDialog(page);
  for (const [status, code, key] of [[429, 'RATE_LIMITED', 'rate'], [500, 'INTERNAL', 'unknown']]) {
    await page.route('**/api/auth/delete-account', (route) => route.fulfill({
      status, contentType: 'application/json', body: JSON.stringify({ error: { code } }),
    }), { times: 1 });
    await password(page).fill(userA.password);
    await confirmButton(page).click();
    await expect(boxError(page)).toHaveText(de[`data.server.delete.error.${key}`]);
    await expect(password(page)).toHaveValue('');
    await expect(dialog(page)).toBeVisible();
  }
});

test('„Vorher exportieren“ lädt herunter, der Dialog bleibt offen', async () => {
  const { page } = a;
  await openDeleteDialog(page);
  const exportButton = dialog(page).locator('[data-action="export"]');
  const [download] = await Promise.all([page.waitForEvent('download'), exportButton.click()]);
  expect(download.suggestedFilename()).toMatch(/\.json$/);
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page).locator('.toast-region .toast p'))
    .toHaveText(de['data.export.ready'].replace('{file}', download.suggestedFilename()));
  await expect(exportButton).toHaveText(de['data.server.delete.export']);
  await expect(page.locator('#daten [data-last-export]')).not.toHaveText(de['data.noExport']);
});

test('Richtiges Passwort: gesperrt während der Anfrage, aufgeräumt, weiter zum Login', async () => {
  const { page } = a;
  await open(b.page, '/board');
  const card = b.page.locator('.card-task', { hasText: TITLE });
  await expect(card.locator('.avatar-stack')).toBeVisible();

  await openDeleteDialog(page);
  // Reste, wie sie ein früherer Stand in diesem Browser hinterlassen haben kann.
  await page.evaluate(async (id) => {
    await new Promise((resolve, reject) => {
      const request = indexedDB.open(`join-${id}`);
      request.onsuccess = () => { request.result.close(); resolve(); };
      request.onerror = () => reject(request.error);
    });
    localStorage.setItem(`join.lastExport.${id}`, new Date().toISOString());
    localStorage.setItem(`join.exportReminder.${id}`, new Date().toISOString());
    sessionStorage.setItem('join.draft', '{}');
  }, me.id);
  const databases = () => page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
  const before = await databases();
  expect(before).toContain(`join-${me.id}`);
  expect(before).not.toContain('join-accounts');

  let requests = 0;
  let release;
  const released = new Promise((resolve) => { release = resolve; });
  await page.route('**/api/auth/delete-account', async (route) => {
    requests += 1;
    await released;
    await route.continue();
  });
  await password(page).fill(userA.password);
  await confirmButton(page).click();
  await expect(confirmButton(page)).toHaveText(de['data.server.delete.busy']);
  for (const button of await dialog(page).locator('button').all()) {
    await expect(button).toHaveAttribute('aria-disabled', 'true');
  }
  await password(page).press('Enter');
  await keepButton(page).click({ force: true });
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeVisible();
  release();

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator('#toasts .toast p')).toHaveText(de['auth.accountDeleted']);
  expect(requests).toBe(1);
  const after = await databases();
  expect(after).not.toContain(`join-${me.id}`);
  expect(after).not.toContain('join-accounts');
  const left = await page.evaluate((id) => [
    localStorage.getItem(`join.lastExport.${id}`), localStorage.getItem(`join.exportReminder.${id}`),
    sessionStorage.getItem('join.draft'), sessionStorage.getItem('join.session'), localStorage.getItem('join.session'),
  ], me.id);
  expect(left).toEqual([null, null, null, null, null]);
});

async function open(page, path) {
  await page.goto(path);
  await booted(page);
}

test('Team: Aufgabe bleibt, Zuweisung und Kontakt sind weg, Anmeldung scheitert', async () => {
  const { page } = b;
  await triggerPoll(page);
  const card = page.locator('.card-task', { hasText: TITLE });
  await expect(card.locator('.avatar-stack')).toHaveCount(0);
  await expect(card).toBeVisible();
  const task = (await apiAs(b, 'GET', '/api/tasks')).find((t) => t.id === taskId);
  expect(task.assigneeIds).toEqual([]);

  await open(page, '/contacts');
  await expect(page.locator('a.contact-row', { hasText: userB.name })).toBeVisible();
  await expect(page.locator('a.contact-row', { hasText: userA.name })).toHaveCount(0);

  const login = await a.page.request.post(`${BASE}/api/auth/login`, {
    headers: { origin: BASE }, data: { email: userA.email, password: userA.password },
  });
  expect(login.status()).toBe(401);
});
