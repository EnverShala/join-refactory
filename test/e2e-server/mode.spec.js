/* global indexedDB */
// Genau eine Datenquelle pro Sitzung (SYNC-09): Gast nur lokal ohne /api, Konto nur Server ohne join-*.
import { test, expect } from '@playwright/test';
import de from '../../src/i18n/de.js';
import { RUN, CODE, booted, signupUser, testUser } from './helpers.js';

test.describe.configure({ mode: 'serial' });

const PAGES = ['/dashboard', '/board', '/contacts', '/settings', '/help'];
const VIEWPORT = { width: 1280, height: 800 };

const dlg = (page) => page.locator('dialog.task-dialog');
const card = (page, title) => page.locator('.card-task', { hasText: title });
const row = (page, name) => page.locator('a.contact-row', { hasText: name });
const joinDbs = (page) => page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name).filter((n) => n.startsWith('join-')));

async function open(page, path) {
  await page.goto(path);
  await booted(page);
}

async function createTask(page, title) {
  await open(page, '/board');
  await page.getByRole('button', { name: 'Aufgabe anlegen' }).first().click();
  await dlg(page).locator('#title').fill(title);
  await dlg(page).getByRole('button', { name: de['task.save.new'] }).click();
  await expect(dlg(page)).toBeHidden();
  await expect(card(page, title)).toBeVisible();
}

async function createContact(page, name) {
  await open(page, '/contacts');
  await page.locator('#contact-new').click();
  await page.locator('#c-name').fill(name);
  await page.locator('#c-email').fill(`kontakt-${RUN}@example.de`);
  await page.locator('#contact-dialog').getByRole('button', { name: de['contacts.create'] }).click();
  await expect(page.locator('#contact-dialog')).toBeHidden();
  await expect(row(page, name)).toBeVisible();
}

/** Besucht alle Seiten. Die Hilfe ist statisch und hat kein Boot-Signal. */
async function visitAll(page) {
  for (const path of PAGES) {
    if (path !== '/help') await open(page, path);
    else {
      await page.goto(path);
      await expect(page.locator('main h1')).toBeVisible();
    }
  }
}

/** Öffnet /login, wartet den Boot samt Server-Probe ab und klickt "Als Gast fortfahren". */
async function continueAsGuest(page, beforeClick) {
  await page.goto('/login');
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  await beforeClick?.();
  await page.locator('#guest-btn').click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await booted(page);
}

/** Ab jetzt ist jede /api-Anfrage ein Fehler: mitzählen und abbrechen. */
async function forbidApi(context) {
  const calls = [];
  await context.route('**/api/**', (route) => {
    calls.push(`${route.request().method()} ${new URL(route.request().url()).pathname}`);
    return route.abort();
  });
  return calls;
}

async function logOut(page) {
  await page.locator('[popovertarget="user-menu"]').click();
  await page.locator('button[data-action="logout"]').click();
  await expect(page).toHaveURL(/\/login$/);
}

async function logIn(page, user) {
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  await page.getByLabel('E-Mail').fill(user.email);
  await page.locator('#password').fill(user.password);
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await booted(page);
}

const newContext = (browser) => browser.newContext({ viewport: VIEWPORT, locale: 'de-DE' });

async function serverTitles(page) {
  const res = await page.request.get('/api/tasks');
  expect(res.status()).toBe(200);
  return (await res.json()).map((t) => t.title);
}

test('Gast: nach "Als Gast fortfahren" geht auf keiner Seite ein /api-Request raus', async ({ browser }) => {
  const context = await newContext(browser);
  const page = await context.newPage();
  let calls = [];
  await continueAsGuest(page, async () => { calls = await forbidApi(context); });
  await visitAll(page);
  await createTask(page, `Gast-Aufgabe ${RUN}`);
  await createContact(page, 'Gisela Gast');
  await visitAll(page);
  expect(calls).toEqual([]);
  expect(await joinDbs(page)).toContain('join-guest');
  await context.close();
});

test('Konto: nach Anmeldung und allen Seiten gibt es keine join-*-IndexedDB', async ({ browser }) => {
  const context = await newContext(browser);
  const page = await context.newPage();
  // Gleicher Origin ohne App-Code: der Stand, bevor irgendeine Seite lief.
  await page.goto('/api/health');
  expect(await joinDbs(page)).toEqual([]);

  await signupUser(page, { ...testUser('mode-konto', 'Kai Konto'), code: CODE });
  await visitAll(page);
  await createTask(page, `Server-Aufgabe ${RUN}`);
  await visitAll(page);
  expect(await joinDbs(page)).toEqual([]);
  await context.close();
});

test('Wechsel Gast, Konto, Gast, Konto verändert keine der beiden Datenquellen', async ({ browser }) => {
  const user = testUser('mode-wechsel', 'Wanda Wechsel');
  const guestTitle = `Nur lokal ${RUN}`;
  const serverTitle = `Nur Server ${RUN}`;
  // Konto in einem eigenen Kontext anlegen, damit der Prüfkontext als Gast beginnt.
  const setup = await newContext(browser);
  await signupUser(await setup.newPage(), { ...user, code: CODE });
  await setup.close();

  const context = await newContext(browser);
  const page = await context.newPage();
  await continueAsGuest(page);
  await createTask(page, guestTitle);
  await logOut(page);

  await logIn(page, user);
  await open(page, '/board');
  await expect(card(page, guestTitle)).toHaveCount(0);
  expect(await serverTitles(page)).not.toContain(guestTitle);
  await createTask(page, serverTitle);
  await logOut(page);

  await continueAsGuest(page);
  await open(page, '/board');
  await expect(card(page, guestTitle)).toHaveCount(1);
  await expect(card(page, serverTitle)).toHaveCount(0);
  await logOut(page);

  await logIn(page, user);
  await open(page, '/board');
  await expect(card(page, serverTitle)).toHaveCount(1);
  await expect(card(page, guestTitle)).toHaveCount(0);
  const titles = await serverTitles(page);
  expect(titles).toContain(serverTitle);
  expect(titles).not.toContain(guestTitle);
  await context.close();
});

test('Server nicht erreichbar: Hinweis mit Erneut-versuchen statt lokalem Rückfall', async ({ browser }) => {
  const context = await newContext(browser);
  const page = await context.newPage();
  await signupUser(page, { ...testUser('mode-offline', 'Olaf Offline'), code: CODE });
  await open(page, '/board');

  await context.route('**/api/**', (route) => route.abort());
  await page.reload();
  await expect(page.locator('.boot-error[role="alert"]')).toContainText(de['auth.error.network']);
  await expect(page.getByRole('button', { name: de['auth.error.retry'] })).toBeVisible();
  await expect(page).toHaveURL(/\/board$/);
  await expect(page.locator('.card-task')).toHaveCount(0);
  expect(await joinDbs(page)).toEqual([]);

  // Antwortet die Anmeldung, aber die Daten fehlen: Fehlerzustand des Boards, kein lokaler Rückfall.
  await context.unroute('**/api/**');
  await context.route('**/api/columns*', (route) => route.abort());
  await page.reload();
  const boardError = page.locator('.board [role="alert"]');
  await expect(boardError).toContainText(de['board.loadError']);
  await expect(boardError.getByRole('button', { name: de['board.reload'] })).toBeVisible();
  await expect(page.locator('.card-task')).toHaveCount(0);
  expect(await joinDbs(page)).toEqual([]);
  await context.close();
});
