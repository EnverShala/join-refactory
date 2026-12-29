/* global document */
// Zwei Nutzer auf demselben Server-Board (strenge Instanz, Port 4174): SYNC-01, SYNC-07, SYNC-08.
import { test, expect } from '@playwright/test';
import de from '../../src/i18n/de.js';
import { RUN, CODE, booted, newUserContext, testUser } from './helpers.js';

test.describe.configure({ mode: 'serial' });

const BASE = 'http://127.0.0.1:4174';
const COLUMN_TITLES = ['todo', 'inProgress', 'awaitFeedback', 'done'].map((k) => de[`column.default.${k}`]);
const LABEL_NAMES = ['feature', 'bug', 'technical', 'design'].map((k) => de[`label.default.${k}`]);

/** @typedef {{ context: import('@playwright/test').BrowserContext, page: import('@playwright/test').Page }} User */
/** @type {User} */
let a;
/** @type {User} */
let b;
/** @type {string[]} */
let pageErrors = [];

test.beforeAll(async ({ browser }) => {
  // Nach einem Fehlschlag startet Playwright den Worker neu; RUN ist dann neu, die Adressen auch.
  [a, b] = await Promise.all([
    newUserContext(browser, BASE, { ...testUser('anna', 'Anna Zwei'), code: CODE }),
    newUserContext(browser, BASE, { ...testUser('bernd', 'Bernd Zwei'), code: CODE }),
  ]);
  for (const { page } of [a, b]) page.on('pageerror', (err) => pageErrors.push(String(err)));
});

test.afterAll(async () => {
  await Promise.all([a?.context.close(), b?.context.close()]);
});

test.beforeEach(() => {
  pageErrors = [];
});
test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

const dlg = (page) => page.locator('dialog.task-dialog');
const card = (page, title) => page.locator('.card-task', { hasText: title });
const row = (page, name) => page.locator('a.contact-row', { hasText: name });

async function open(page, path) {
  await page.goto(path);
  await booted(page);
}

/** GET braucht keinen CSRF-Nachweis; das Cookie kommt aus dem Kontext. */
async function apiGet(user, path) {
  const res = await user.page.request.get(path);
  return { status: res.status(), body: res.ok() ? await res.json() : null };
}

async function taskByTitle(user, title) {
  const { body } = await apiGet(user, '/api/tasks');
  return body.find((t) => t.title === title);
}

/** Echtes PNG aus einem Canvas: Die strenge Instanz prüft die Magic Bytes. */
async function pngBuffer(page) {
  const b64 = await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 40;
    c.height = 30;
    c.getContext('2d').fillRect(0, 0, 40, 30);
    const bytes = new Uint8Array(await (await new Promise((res) => c.toBlob(res, 'image/png'))).arrayBuffer());
    return btoa(String.fromCharCode(...bytes));
  });
  return Buffer.from(b64, 'base64');
}

async function createTask(page, title, { image = false } = {}) {
  await page.getByRole('button', { name: 'Aufgabe anlegen' }).first().click();
  await dlg(page).locator('#title').fill(title);
  if (image) {
    await dlg(page).locator('#attach-input').setInputFiles({ name: 'bild.png', mimeType: 'image/png', buffer: await pngBuffer(page) });
    await expect(dlg(page).locator('.thumb')).toHaveCount(1);
  }
  await dlg(page).getByRole('button', { name: de['task.save.new'] }).click();
  await expect(dlg(page)).toBeHidden();
  await expect(card(page, title)).toBeVisible();
}

async function openTask(page, title) {
  await card(page, title).getByRole('link').click();
  await expect(dlg(page)).toBeVisible();
}

async function startEdit(page, title) {
  await openTask(page, title);
  await dlg(page).locator('[data-action="edit-task"]').click();
  await expect(dlg(page).locator('#title')).toHaveValue(title);
}

const deleteToast = (page) => page.locator('.toast', { hasText: de['toast.taskDeleted'] });

/** Löschen über den Dialog; das Schließen des Hinweises löst den verzögerten Commit aus. */
async function deleteTask(user, title) {
  const { id } = await taskByTitle(user, title);
  await openTask(user.page, title);
  await dlg(user.page).locator('[data-action="delete-task"]').click();
  await deleteToast(user.page).getByRole('button', { name: de['toast.dismiss'] }).click();
  await expect.poll(async () => (await apiGet(user, `/api/tasks/${id}`)).status).toBe(404);
  return id;
}

async function createContact(page, { name, email }) {
  await page.locator('#contact-new').click();
  await page.locator('#c-name').fill(name);
  await page.locator('#c-email').fill(email);
  await page.locator('#contact-dialog').getByRole('button', { name: de['contacts.create'] }).click();
  await expect(page.locator('#contact-dialog')).toBeHidden();
  await expect(row(page, name)).toBeVisible();
}

async function deleteSelectedContact(page) {
  await page.locator('#contact-detail').getByRole('button', { name: de['contacts.delete'] }).click();
}

test('beide sehen dieselben Standardspalten und Standard-Labels genau einmal', async () => {
  await Promise.all([open(a.page, '/board'), open(b.page, '/board')]);
  for (const { page } of [a, b]) {
    await expect(page.locator('.column-head h2')).toHaveText(COLUMN_TITLES);
  }
  for (const user of [a, b]) {
    const columns = (await apiGet(user, '/api/columns')).body;
    expect(columns.map((c) => c.title).sort()).toEqual([...COLUMN_TITLES].sort());
    const labels = (await apiGet(user, '/api/labels')).body;
    expect(labels.map((l) => l.name).sort()).toEqual([...LABEL_NAMES].sort());
  }
});

test('Anlegen und Bearbeiten des einen sind beim anderen nach Neuladen sichtbar', async () => {
  const title = `Gemeinsame Aufgabe ${RUN}`;
  const renamed = `Von Bernd geändert ${RUN}`;
  await open(a.page, '/board');
  await createTask(a.page, title);

  await open(b.page, '/board');
  await startEdit(b.page, title);
  await dlg(b.page).locator('#title').fill(renamed);
  await dlg(b.page).getByRole('button', { name: de['task.save.edit'] }).click();
  await expect(dlg(b.page).locator('#task-dialog-title')).toHaveText(renamed);

  await open(a.page, '/board');
  await expect(card(a.page, renamed)).toBeVisible();
  await expect(card(a.page, title)).toHaveCount(0);
});

test('Kontakt von A erscheint bei B', async () => {
  const contact = { name: 'Gustav Geteilt', email: `gustav-${RUN}@example.de` };
  await open(a.page, '/contacts');
  await createContact(a.page, contact);
  await open(b.page, '/contacts');
  await row(b.page, contact.name).filter({ hasText: contact.email }).click();
  await expect(b.page.locator('#contact-detail')).toContainText(contact.email);
});

test('parallele Updates mit derselben Version: genau einer gewinnt, der andere erhält 409', async () => {
  const title = `Wettlauf ${RUN}`;
  await open(a.page, '/board');
  await createTask(a.page, title);
  const task = await taskByTitle(a, title);
  const patch = (user, value) => user.page.request.patch(`/api/tasks/${task.id}`, {
    headers: { origin: BASE, 'x-join-instance': crypto.randomUUID() },
    data: { title: value, version: task.version },
  });
  const results = await Promise.all([patch(a, `${title} A`), patch(b, `${title} B`)]);
  expect(results.map((r) => r.status()).sort()).toEqual([200, 409]);
  const winner = results[0].status() === 200 ? `${title} A` : `${title} B`;
  expect((await apiGet(b, `/api/tasks/${task.id}`)).body).toMatchObject({ title: winner, version: task.version + 1 });
});

test('von B gelöschter Task: A erhält beim Speichern server.gone.task, die Eingaben bleiben', async () => {
  const title = `Fremd gelöscht ${RUN}`;
  await open(a.page, '/board');
  await createTask(a.page, title);
  await startEdit(a.page, title);
  await dlg(a.page).locator('#title').fill(`${title} neu`);

  await open(b.page, '/board');
  await deleteTask(b, title);

  await dlg(a.page).getByRole('button', { name: de['task.save.edit'] }).click();
  await expect(dlg(a.page).locator('[data-notice="server"]')).toContainText(de['server.gone.task']);
  await expect(dlg(a.page)).toBeVisible();
  await expect(dlg(a.page).locator('#title')).toHaveValue(`${title} neu`);

  await open(a.page, '/board');
  await expect(card(a.page, title)).toHaveCount(0);
});

test('von B gelöschter Kontakt: A erhält beim Löschen server.gone.contact, Fokus bleibt', async () => {
  const contact = { name: 'Frieda Fremd', email: `frieda-${RUN}@example.de` };
  await open(a.page, '/contacts');
  await createContact(a.page, contact);
  await row(a.page, contact.name).filter({ hasText: contact.email }).click();
  await expect(a.page.locator('#contact-detail')).toContainText(contact.email);

  await open(b.page, '/contacts');
  await row(b.page, contact.name).filter({ hasText: contact.email }).click();
  await deleteSelectedContact(b.page);
  await expect(row(b.page, contact.name).filter({ hasText: contact.email })).toHaveCount(0);

  await deleteSelectedContact(a.page);
  await expect(a.page.locator('#toasts')).toContainText(de['server.gone.contact']);
  await expect(row(a.page, contact.name).filter({ hasText: contact.email })).toHaveCount(0);
  await expect.poll(() => a.page.evaluate(() => document.activeElement?.tagName)).not.toBe('BODY');
});

test('Anhang: für beide sichtbar, ohne Sitzung 401, nach dem Löschen des Tasks weg', async ({ playwright }) => {
  const title = `Mit Bild ${RUN}`;
  await open(a.page, '/board');
  await createTask(a.page, title, { image: true });
  const task = await taskByTitle(a, title);
  const [attachment] = (await apiGet(a, `/api/attachments?taskId=${task.id}`)).body;
  const content = `/api/attachments/${attachment.id}/content`;

  await open(b.page, '/board');
  await openTask(b.page, title);
  const img = dlg(b.page).locator('.thumb img');
  await expect(img).toHaveAttribute('src', /^blob:/);
  await expect.poll(() => img.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);

  const anonymous = await playwright.request.newContext({ baseURL: BASE });
  expect((await anonymous.get(content)).status()).toBe(401);
  await anonymous.dispose();
  expect((await a.page.request.get(content)).status()).toBe(200);

  await open(a.page, '/board');
  await deleteTask(a, title);
  expect((await a.page.request.get(content)).status()).toBe(404);
});

test('Undo: Rückgängig stellt Task und Anhang für beide wieder her', async () => {
  const title = `Rückgängig ${RUN}`;
  await open(a.page, '/board');
  await createTask(a.page, title, { image: true });
  const task = await taskByTitle(a, title);
  const [attachment] = (await apiGet(a, `/api/attachments?taskId=${task.id}`)).body;

  await openTask(a.page, title);
  await dlg(a.page).locator('[data-action="delete-task"]').click();
  await expect(card(a.page, title)).toHaveCount(0);
  await deleteToast(a.page).getByRole('button', { name: de['action.undo'] }).click();
  await expect(card(a.page, title)).toBeVisible();
  await expect(a.page.locator('#announcer')).toContainText(de['toast.restored']);

  expect((await apiGet(a, `/api/tasks/${task.id}`)).status).toBe(200);
  expect((await a.page.request.get(`/api/attachments/${attachment.id}/content`)).status()).toBe(200);
  await open(b.page, '/board');
  await openTask(b.page, title);
  await expect(dlg(b.page).locator('.thumb')).toHaveCount(1);
});
