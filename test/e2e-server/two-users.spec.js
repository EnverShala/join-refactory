// Zwei Nutzer in getrennten Kontexten, je Engine einzeln ausführbar (D-19 bis D-21, Erfolgskriterium 3):
// Anmeldung samt Cookie, Zuweisen, Verschieben, Versionskonflikt, Löschen beim Verlassen, Abmelden.
import { test, expect } from '@playwright/test';
import de from '../../src/i18n/de.js';
import { RUN, CODE, booted, newUserContext, testUser, apiAs, triggerPoll } from './helpers.js';

test.describe.configure({ mode: 'serial' });

const FEED = /\/api\/changes\?since=/;
const TITLE = `Zu zweit ${RUN}`;
const DOOMED = `Weg beim Verlassen ${RUN}`;
const userA = testUser('duo-a', `Anja Duo ${RUN}`);
const userB = testUser('duo-b', `Benno Duo ${RUN}`);

/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let a;
/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let b;
let base = '';
let taskId = '';
let columnIds = /** @type {string[]} */ ([]);
/** @type {string[]} */
let pageErrors = [];

test.beforeAll(async ({ browser }) => {
  base = /** @type {string} */ (test.info().project.use.baseURL);
  [a, b] = await Promise.all([
    newUserContext(browser, base, { ...userA, code: CODE }),
    newUserContext(browser, base, { ...userB, code: CODE }),
  ]);
  for (const { page } of [a, b]) page.on('pageerror', (err) => pageErrors.push(String(err)));
});

test.afterAll(async () => {
  // B bleibt angemeldet; die Konto-Kontakte beider Nutzer sind verknüpft und bleiben.
  if (b) {
    for (const task of (await apiAs(b, 'GET', '/api/tasks', {}, base)).filter((x) => [TITLE, DOOMED].some((t) => x.title.startsWith(t)))) {
      await apiAs(b, 'DELETE', `/api/tasks/${task.id}?version=${task.version}`, {}, base);
    }
  }
  await Promise.all([a?.context.close(), b?.context.close()]);
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
  pageErrors = [];
});

const dlg = (page) => page.locator('dialog.task-dialog');
const card = (page, title) => page.locator('.card-task', { hasText: title });
const cardItem = (page, id) => page.locator(`li[data-task-id="${id}"]`);
const inColumn = (page, columnId, id) => page.locator(`ul.cards[data-column-id="${columnId}"] > li[data-task-id="${id}"]`);
const sessionCookies = async (user) => (await user.context.cookies()).filter((c) => c.name.endsWith('join_session'));

async function open(page, path = '/board') {
  await page.goto(path);
  await booted(page);
}

async function createTask(page, title, assignee) {
  await page.getByRole('button', { name: de['board.addTask'] }).first().click();
  await dlg(page).locator('#title').fill(title);
  if (assignee) await dlg(page).locator('label.choice-row', { hasText: assignee }).locator('input').check();
  await dlg(page).getByRole('button', { name: de['task.save.new'] }).click();
  await expect(dlg(page)).toBeHidden();
  await expect(card(page, title)).toBeVisible();
}

const taskByTitle = async (user, title) => (await apiAs(user, 'GET', '/api/tasks', {}, base)).find((t) => t.title === title);

async function startEdit(page, title) {
  await card(page, title).getByRole('link').click();
  await dlg(page).locator('[data-action="edit-task"]').click();
  await expect(dlg(page).locator('#title')).toHaveValue(title);
}

test('Signup zweier Nutzer: Sitzungscookie HttpOnly, SameSite=Lax, im Dev ohne Secure und __Host-', async () => {
  for (const user of [a, b]) {
    const cookies = await sessionCookies(user);
    expect(cookies).toHaveLength(1);
    expect(cookies[0]).toMatchObject({ httpOnly: true, sameSite: 'Lax', secure: false, path: '/' });
    expect(cookies[0].name.startsWith('__Host-')).toBe(false);
  }
});

test('A legt eine Aufgabe an und weist B zu, B sieht sie nach dem Poll', async () => {
  await open(b.page);
  await open(a.page);
  await createTask(a.page, TITLE, userB.name);
  const task = await taskByTitle(a, TITLE);
  taskId = task.id;
  const bContact = (await apiAs(b, 'GET', '/api/auth/me', {}, base)).user.contactId;
  expect(task.assigneeIds).toEqual([bContact]);

  await triggerPoll(b.page);
  await expect(card(b.page, TITLE)).toBeVisible();
  await expect(card(b.page, TITLE)).toContainText(userB.name);
});

test('B verschiebt per Tastatur, A sieht die Verschiebung nach dem Poll', async () => {
  columnIds = await b.page.locator('section.column').evaluateAll((els) => els.map((s) => s.dataset.columnId));
  const [first, second] = columnIds;
  await expect(inColumn(a.page, first, taskId)).toHaveCount(1);

  await cardItem(b.page, taskId).locator('.card-title a').focus();
  await b.page.keyboard.press('Space');
  await expect(cardItem(b.page, taskId)).toHaveAttribute('data-grabbed', '');
  await b.page.keyboard.press('ArrowRight');
  await b.page.keyboard.press('Space');
  await expect.poll(async () => (await taskByTitle(b, TITLE)).columnId).toBe(second);

  await triggerPoll(a.page);
  await expect(inColumn(a.page, second, taskId)).toHaveCount(1);
  await expect(inColumn(a.page, first, taskId)).toHaveCount(0);
});

test('gleichzeitiges Bearbeiten: B speichert zuerst, A erhält den conflict-Hinweis', async () => {
  // A soll von Bs Speichern erst durch die Ablehnung erfahren, also ruht der Takt des Feeds.
  await a.page.route(FEED, (route) => route.abort());
  await open(a.page);
  await open(b.page);
  await startEdit(a.page, TITLE);
  await startEdit(b.page, TITLE);
  await dlg(a.page).locator('#title').fill(`${TITLE} von A`);
  await dlg(b.page).locator('#title').fill(`${TITLE} von B`);
  await dlg(b.page).getByRole('button', { name: de['task.save.edit'] }).click();
  await expect(dlg(b.page).locator('#task-dialog-title')).toHaveText(`${TITLE} von B`);

  await dlg(a.page).getByRole('button', { name: de['task.save.edit'] }).click();
  const notice = dlg(a.page).locator('[data-notice="server"]');
  await expect(notice.locator('.notice-title')).toHaveText(de['conflict.title']);
  await expect(dlg(a.page).locator('#title')).toHaveValue(`${TITLE} von A`);
  expect((await apiAs(b, 'GET', `/api/tasks/${taskId}`, {}, base)).title).toBe(`${TITLE} von B`);
  await a.page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('D-21: Löschen und sofort die Seite verlassen entfernt die Aufgabe serverseitig (keepalive)', async () => {
  await open(a.page);
  await createTask(a.page, DOOMED);
  const task = await taskByTitle(a, DOOMED);
  await card(a.page, DOOMED).getByRole('link').click();
  await dlg(a.page).locator('[data-action="delete-task"]').click();
  await expect(card(a.page, DOOMED)).toHaveCount(0);
  // Noch läuft die Rückgängig-Frist: Ohne das Verlassen gäbe es die Aufgabe weiterhin.
  expect((await taskByTitle(b, DOOMED))?.id).toBe(task.id);
  await a.page.goto('about:blank');
  await expect.poll(async () => (await b.page.request.get(`${base}/api/tasks/${task.id}`)).status()).toBe(404);
});

test('Logout: Cookie entfernt, der alte Wert liefert 401', async ({ playwright }) => {
  const [{ name, value }] = await sessionCookies(a);
  const stale = await playwright.request.newContext({ baseURL: base });
  const me = () => stale.get('/api/auth/me', { headers: { cookie: `${name}=${value}` } });
  expect((await me()).status()).toBe(200);

  await open(a.page, '/dashboard');
  await a.page.locator('[popovertarget="user-menu"]').click();
  await a.page.locator('button[data-action="logout"]').click();
  await expect(a.page).toHaveURL(/\/login$/);
  expect(await sessionCookies(a)).toEqual([]);
  expect((await me()).status()).toBe(401);
  await stale.dispose();
});
