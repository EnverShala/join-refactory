/* global document, MutationObserver */
// Sitzungsablauf mit ungespeichertem Dialog gegen den echten Server (AUTH-14). Der Ablauf wird mit
// context.clearCookies() nachgestellt: Die nächste API-Anfrage bekommt 401.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import de from '../../src/i18n/de.js';
import en from '../../src/i18n/en.js';
import { RUN, CODE, booted, newUserContext, testUser } from './helpers.js';

test.describe.configure({ mode: 'serial' });

const BASE = 'http://127.0.0.1:4174';
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const anna = { ...testUser('expiry-a', 'Alma Ablauf'), code: CODE };
const bert = { ...testUser('expiry-b', 'Bert Ablauf'), code: CODE };

/** @typedef {Awaited<ReturnType<typeof newUserContext>>} User */
/** Zweiter Nutzer für fremde Änderungen. @type {User} */
let other;

test.beforeAll(async ({ browser }) => {
  const [first, second] = await Promise.all([newUserContext(browser, BASE, anna), newUserContext(browser, BASE, bert)]);
  other = second;
  await first.context.close();
});
test.afterAll(async () => {
  await other?.context.close();
});

async function api(user, method, path, data = {}) {
  const res = await user.page.request.fetch(path, {
    method,
    headers: { origin: BASE, 'x-join-instance': crypto.randomUUID() },
    data: method === 'GET' ? undefined : data,
  });
  expect(res.ok(), `${method} ${path}: ${res.status()}`).toBe(true);
  return res.json();
}

const dlg = (page) => page.locator('#task-dialog');
const contactDlg = (page) => page.locator('#contact-dialog');
const taskNotice = (page) => dlg(page).locator('[data-notice="server"]');
const contactNotice = (page) => contactDlg(page).locator('[data-notice="server"]');
const draftEntry = (page) => page.evaluate(() => sessionStorage.getItem('join.draft'));
/** Jeder Hinweis, der seit Beginn des Tabs als Toast erschien, auch auf verlassenen Seiten. */
const seenToasts = (page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('e2e.toasts') ?? '[]'));

async function open(page, path) {
  await page.goto(path);
  await booted(page);
}

async function fillLogin(page, user) {
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  await page.locator('#email').fill(user.email);
  await page.locator('#password').fill(user.password);
  await page.locator('#login-form [type="submit"]').click();
  // Erst die Zielseite abwarten: Auch die Anmeldeseite trägt data-ready.
  await page.waitForURL((url) => url.pathname !== '/login');
  await booted(page);
}

async function logIn(page, user) {
  await page.goto('/login');
  await fillLogin(page, user);
  await expect(page).toHaveURL(/\/dashboard$/);
}

/** Frischer Kontext von Alma; Toasts werden seitenübergreifend mitgeschrieben. */
async function session(browser, { lang = 'de' } = {}) {
  const context = await browser.newContext({ baseURL: BASE, viewport: { width: 1280, height: 800 } });
  await context.addInitScript((l) => {
    localStorage.setItem('join.lang', l);
    new MutationObserver((mutations) => {
      for (const node of mutations.flatMap((m) => [...m.addedNodes])) {
        if (node.nodeType !== 1 || !node.matches('.toast')) continue;
        const seen = JSON.parse(sessionStorage.getItem('e2e.toasts') ?? '[]');
        sessionStorage.setItem('e2e.toasts', JSON.stringify([...seen, node.textContent]));
      }
    }).observe(document, { childList: true, subtree: true });
  }, lang);
  const page = await context.newPage();
  await logIn(page, anna);
  return { context, page };
}

/** Wartet auf die Anmeldeseite nach dem Ablauf und prüft next und reason. */
async function expectExpiredLogin(page, next) {
  await page.waitForURL(/\/login\?.*reason=expired/);
  const params = new URL(page.url()).searchParams;
  expect(params.get('next')).toBe(next);
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
}

async function createTask(user, title) {
  const columns = await api(user, 'GET', '/api/columns');
  const { data } = await api(user, 'POST', '/api/tasks', { title, columnId: columns[0].id });
  return data;
}

/** Bearbeiten-Dialog mit Änderungen, Sitzung abläuft beim Speichern. Endet auf der Anmeldeseite. */
async function expireWhileEditing({ context, page }, task) {
  await open(page, `/board?task=${task.id}`);
  await dlg(page).locator('[data-action="edit-task"]').click();
  await dlg(page).locator('#title').fill(`Entwurf ${task.title}`);
  await dlg(page).locator('#description').fill('Noch nicht gespeicherte Beschreibung');
  await context.clearCookies();
  await dlg(page).locator('[type="submit"]').click();
  await expectExpiredLogin(page, `/board?task=${task.id}`);
}

async function createContact(user, name) {
  const { data } = await api(user, 'POST', '/api/contacts', { name, email: `${name.split(' ')[0].toLowerCase()}-${RUN}@example.de` });
  return data;
}

/** Kontakt-Dialog mit Namensänderung, Sitzung läuft beim Speichern ab. */
async function expireWhileEditingContact({ context, page }, contact, name) {
  await open(page, '/contacts');
  await page.locator('a.contact-row', { hasText: contact.name }).click();
  await page.locator('#contact-detail').getByRole('button', { name: de['contacts.edit'] }).click();
  await contactDlg(page).locator('#c-name').fill(name);
  await context.clearCookies();
  await contactDlg(page).locator('[type="submit"]').click();
  await page.waitForURL(/\/login\?.*reason=expired/);
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  return new URL(page.url()).searchParams.get('next');
}

async function expectNoViolations(page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const msg = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`).join('\n');
  expect(violations, msg).toEqual([]);
}

test('Task-Dialog: Ablauf beim Speichern, Anmeldung, Entwurf zurück und speicherbar', async ({ browser }) => {
  const user = await session(browser);
  const { page } = user;
  const task = await createTask(user, `Ablauf ${RUN}`);
  await expireWhileEditing(user, task);

  await expect(page.locator('#login-notice')).toContainText(de['auth.error.sessionExpired']);
  expect(await seenToasts(page)).toEqual([]);

  await fillLogin(page, anna);
  await expect(page).toHaveURL(`${BASE}/board?task=${task.id}`);
  await expect(dlg(page).locator('#title')).toHaveValue(`Entwurf ${task.title}`);
  await expect(dlg(page).locator('#description')).toHaveValue('Noch nicht gespeicherte Beschreibung');
  await expect(dlg(page).locator('#title')).toBeFocused();
  await expect(taskNotice(page)).toContainText(de['draft.restored']);
  expect(await draftEntry(page)).toBeNull();

  await dlg(page).locator('[type="submit"]').click();
  await expect(dlg(page).locator('#task-dialog-title')).toHaveText(`Entwurf ${task.title}`);
  expect(await api(user, 'GET', `/api/tasks/${task.id}`)).toMatchObject({
    title: `Entwurf ${task.title}`, description: 'Noch nicht gespeicherte Beschreibung', version: task.version + 1,
  });
  await user.context.close();
});

test('Fremdänderung vor der Rückkehr: Speichern zeigt server.conflict.task, Eingaben bleiben', async ({ browser }) => {
  const user = await session(browser);
  const { page } = user;
  const task = await createTask(user, `Konflikt ${RUN}`);
  await expireWhileEditing(user, task);
  await api(other, 'PATCH', `/api/tasks/${task.id}`, { title: 'Von Bert geändert', version: task.version });

  await fillLogin(page, anna);
  await expect(taskNotice(page)).toContainText(de['draft.restored']);
  await dlg(page).locator('[type="submit"]').click();
  await expect(taskNotice(page)).toContainText(de['server.conflict.task']);
  await expect(dlg(page).locator('#title')).toHaveValue(`Entwurf ${task.title}`);
  await expect(dlg(page).locator('#description')).toHaveValue('Noch nicht gespeicherte Beschreibung');
  expect((await api(other, 'GET', `/api/tasks/${task.id}`)).title).toBe('Von Bert geändert');
  await user.context.close();
});

test('Gelöschte Aufgabe: Anlegen-Dialog mit Entwurfswerten und draft.taskGone', async ({ browser }) => {
  const user = await session(browser);
  const { page } = user;
  const task = await createTask(user, `Gelöscht ${RUN}`);
  await expireWhileEditing(user, task);
  await api(other, 'DELETE', `/api/tasks/${task.id}?version=${task.version}`);

  await fillLogin(page, anna);
  await expect(dlg(page)).toHaveAttribute('data-mode', 'create');
  await expect(dlg(page).locator('#title')).toHaveValue(`Entwurf ${task.title}`);
  await expect(dlg(page).locator('#description')).toHaveValue('Noch nicht gespeicherte Beschreibung');
  await expect(taskNotice(page)).toContainText(de['draft.taskGone']);
  // Genau ein Hinweis zur Löschung (UI-SPEC §1), nicht zusätzlich "bereits gelöscht".
  expect(await seenToasts(page)).toEqual([]);
  await user.context.close();
});

test('Kontakt-Dialog: Ablauf, Rückkehr, Entwurf mit Fokus auf dem Namen', async ({ browser }) => {
  const user = await session(browser);
  const { page } = user;
  const contact = await createContact(user, `Konrad ${RUN}`);
  const next = await expireWhileEditingContact(user, contact, `Konrad Neu ${RUN}`);
  expect(next).toMatch(/^\/contacts/);
  await expect(page.locator('#login-notice')).toContainText(de['auth.error.sessionExpired']);

  await fillLogin(page, anna);
  await expect(page).toHaveURL(`${BASE}${next}`);
  await expect(contactDlg(page).locator('#c-name')).toHaveValue(`Konrad Neu ${RUN}`);
  await expect(contactDlg(page).locator('#c-name')).toBeFocused();
  await expect(contactNotice(page)).toContainText(de['draft.restored']);
  expect(await draftEntry(page)).toBeNull();
  await contactDlg(page).locator('[type="submit"]').click();
  await expect(contactDlg(page)).toBeHidden();
  expect((await api(user, 'GET', `/api/contacts/${contact.id}`)).name).toBe(`Konrad Neu ${RUN}`);
  await user.context.close();
});

test('Anderes Konto: Entwurf wird verworfen, kein Dialog und kein Hinweis', async ({ browser }) => {
  const user = await session(browser);
  const { page } = user;
  const contact = await createContact(user, `Kurt ${RUN}`);
  await expireWhileEditingContact(user, contact, `Geheimer Entwurf ${RUN}`);
  expect(await draftEntry(page)).not.toBeNull();

  await fillLogin(page, bert);
  await expect(page).toHaveURL(/\/contacts/);
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('[data-notice="server"]')).toHaveCount(0);
  expect(await draftEntry(page)).toBeNull();
  await expect(page.locator('body')).not.toContainText('Geheimer Entwurf');
  await user.context.close();
});

test('Fremdes next wird abgelehnt: Anmeldung landet auf der eigenen Übersicht', async ({ browser }) => {
  for (const next of ['https://example.org/', '//example.org']) {
    const context = await browser.newContext({ baseURL: BASE });
    const external = [];
    await context.route((url) => url.hostname === 'example.org', (route) => {
      external.push(route.request().url());
      return route.abort();
    });
    const page = await context.newPage();
    await page.goto(`/login?next=${encodeURIComponent(next)}&reason=expired`);
    await fillLogin(page, anna);
    await expect(page).toHaveURL(`${BASE}/dashboard`);
    expect(external).toEqual([]);
    await context.close();
  }
});

for (const [lang, messages] of [['de', de], ['en', en]]) {
  test(`axe ohne Verstöße in ${lang}: Login mit Sitzungshinweis und Task-Dialog mit Server-Hinweis`, async ({ browser }) => {
    const user = await session(browser, { lang });
    const { page } = user;
    const task = await createTask(user, `axe ${lang} ${RUN}`);
    await expireWhileEditing(user, task);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('#login-notice')).toContainText(messages['auth.error.sessionExpired']);
    await expectNoViolations(page);

    await fillLogin(page, anna);
    await expect(taskNotice(page)).toContainText(messages['draft.restored']);
    // Erst nach dem Einblenden messen, sonst rechnet axe mit halbtransparentem Text.
    await expect(dlg(page)).toHaveCSS('opacity', '1');
    await expectNoViolations(page);
    await user.context.close();
  });
}
