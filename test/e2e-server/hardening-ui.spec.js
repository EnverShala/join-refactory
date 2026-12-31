/* global document, window */
// Phase 14: E2E-Nachweise D-04/D-05, 13-IN-09, 13-IN-11 (und 13-IN-03) gegen den echten Server.
// Teil Layout: Task-Fuß auf kleinen Viewports und Abstand zwischen Dialog-Hinweis und Inhalt.
import { test, expect } from '@playwright/test';
import de from '../../src/i18n/de.js';
import en from '../../src/i18n/en.js';
import { RUN, CODE, booted, newUserContext, testUser, apiAs } from './helpers.js';

test.describe.configure({ mode: 'serial' });

const BASE = 'http://127.0.0.1:4174';
const FEED = /\/api\/changes\?since=/;
const FEED_GLOB = '**/api/changes*';
const DESKTOP = { width: 1440, height: 900 };
const SMALL = [{ width: 320, height: 568 }, { width: 375, height: 667 }];
const LANGS = { de, en };

/** @type {Awaited<ReturnType<typeof newUserContext>>} Fremde Änderungen. */
let a;
/** @type {Awaited<ReturnType<typeof newUserContext>>} Geprüfte Seite. */
let b;
/** Angelegte ids: Das Board ist mit den anderen Specs geteilt und wird danach wieder geleert. */
const created = [];

test.beforeAll(async ({ browser }) => {
  [a, b] = await Promise.all([
    newUserContext(browser, BASE, { ...testUser('haerte-a', 'Alma Härte'), code: CODE }),
    newUserContext(browser, BASE, { ...testUser('haerte-b', 'Ben Härte'), code: CODE }),
  ]);
});
test.afterAll(async () => {
  for (const entity of a ? ['tasks', 'columns', 'labels', 'contacts'] : []) {
    for (const record of (await list(`/api/${entity}`)).filter((x) => created.includes(x.id))) {
      await apiAs(a, 'DELETE', `/api/${entity}/${record.id}?version=${record.version}`);
    }
  }
  await Promise.all([a?.context.close(), b?.context.close()]);
});
test.afterEach(async () => {
  await b.context.setOffline(false);
  await b.page.unrouteAll({ behavior: 'ignoreErrors' });
  await b.page.setViewportSize({ width: 1280, height: 800 });
  await b.page.evaluate(() => {
    window.localStorage.removeItem('join.autoRefresh');
    window.localStorage.removeItem('join.lang');
  });
});

const list = async (path) => { const body = await apiAs(a, 'GET', path); return body.data ?? body; };
const columns = async () => (await list('/api/columns')).slice().sort((x, y) => (x.order < y.order ? -1 : 1));
async function record(entity, data) {
  const res = await apiAs(a, 'POST', `/api/${entity}`, data);
  created.push(res.data.id);
  return res.data;
}
const createTask = async (title, extra = {}) => record('tasks', { title, columnId: (await columns())[0].id, ...extra });
const createContact = (tag) => record('contacts', { name: `Hedi ${tag} ${RUN}`, email: `hedi-${tag}-${RUN}@example.de` });
const storedContact = async (id) => (await list('/api/contacts')).find((x) => x.id === id);
const myContactId = async (user) => (await apiAs(user, 'GET', '/api/auth/me')).user.contactId;

/** B soll von der fremden Änderung erst durch die Antwort auf die eigene Aktion erfahren. */
const muteFeed = () => b.page.route(FEED, (route) => route.abort());

async function open(path) {
  await b.page.goto(path);
  await booted(b.page);
}

const taskDialog = () => b.page.locator('#task-dialog');
const contactDialog = () => b.page.locator('#contact-dialog');
const deleteDialog = () => b.page.locator('#contact-delete-dialog');
const notice = (dialog) => dialog.locator('[data-notice="server"]');

async function editContact(id) {
  await open(`/contacts?contact=${id}`);
  await b.page.locator('#contact-detail [data-action="edit"]').click();
  await expect(contactDialog().locator('#c-name')).toBeFocused();
}

async function openColumnDialog(id, name) {
  await b.page.locator(`[data-column-menu="${id}"]`).click();
  await b.page.locator(`section.column[data-column-id="${id}"] [data-column-action="${name}"]`).click();
}

/** Abstand zwischen Unterkante des Hinweises und erstem sichtbaren Inhalt in .dialog-body. */
const noticeGap = (dialog) => dialog.evaluate((host) => {
  host.scrollTop = 0;
  const box = host.querySelector('[data-notice="server"]');
  const first = [...host.querySelectorAll('.dialog-body > *')].find((el) => el !== box && el.checkVisibility() && el.getBoundingClientRect().height > 0);
  return first.getBoundingClientRect().top - box.getBoundingClientRect().bottom;
});

async function expectGap16(dialog, label) {
  await expect(notice(dialog).locator('.notice-title')).toBeVisible();
  await expect.poll(async () => Math.abs(await noticeGap(dialog) - 16), { message: `Abstand ${label}` }).toBeLessThanOrEqual(1);
}

/** Kein Button-Inhalt läuft über, der Fuß ist höchstens 72 px hoch, Deko-Icons sind aus (D-04). */
async function expectTaskFooter(dialog, dict, done) {
  const footer = dialog.locator('.dialog-footer');
  await expect(footer.locator('[data-action="edit-task"]')).toHaveText(dict['task.edit']);
  const m = await footer.evaluate((el) => ({
    height: el.offsetHeight,
    buttons: [...el.querySelectorAll(':scope > .btn')].map((btn) => ({
      action: btn.getAttribute('data-action'), scrollWidth: btn.scrollWidth, clientWidth: btn.clientWidth,
    })),
  }));
  expect(m.buttons).toHaveLength(done ? 4 : 3);
  expect(m.height, JSON.stringify(m)).toBeLessThanOrEqual(72);
  for (const btn of m.buttons) expect(btn.scrollWidth, `${btn.action} läuft über`).toBeLessThanOrEqual(btn.clientWidth);
  for (const action of ['edit-task', 'move-task']) await expect(footer.locator(`[data-action="${action}"] svg`)).toBeHidden();
  for (const action of done ? ['delete-task', 'archive-task'] : ['delete-task']) {
    const box = await footer.locator(`[data-action="${action}"]`).boundingBox();
    expect(box.width, action).toBeGreaterThanOrEqual(44);
    expect(box.height, action).toBeGreaterThanOrEqual(44);
  }
}

for (const viewport of SMALL) {
  for (const [lang, dict] of Object.entries(LANGS)) {
    test(`Task-Fuß ${viewport.width}×${viewport.height} ${lang}: kein Überlauf, höchstens 72 px`, async () => {
      await open('/board');
      await b.page.evaluate((value) => window.localStorage.setItem('join.lang', value), lang);
      await b.page.setViewportSize(viewport);
      const done = (await columns()).find((c) => c.isDone);
      const title = `Ein sehr langer Aufgabentitel für die Messung am Fuß ${viewport.width} ${lang} ${RUN}`;
      for (const isDone of [false, true]) {
        const task = await createTask(title, isDone ? { columnId: done.id } : {});
        await open(`/board?task=${task.id}`);
        await expectTaskFooter(taskDialog(), dict, isDone);
      }
    });
  }
}

for (const viewport of [SMALL[1], DESKTOP]) {
  test(`Kontakt-Konflikt-Dialog ${viewport.width}×${viewport.height}: 16 px zwischen Hinweis und Inhalt`, async () => {
    await b.page.setViewportSize(viewport);
    await muteFeed();
    const contact = await createContact(`abstand-${viewport.width}`);
    await editContact(contact.id);
    await contactDialog().locator('#c-name').fill('Meine Eingabe');
    await apiAs(a, 'PATCH', `/api/contacts/${contact.id}`, { name: `Fremd ${viewport.width} ${RUN}`, version: contact.version });
    await contactDialog().locator('[type="submit"]').click();
    await expectGap16(contactDialog(), 'Kontakt');
  });

  test(`Spalten-Dialog ${viewport.width}×${viewport.height}: 16 px zwischen Hinweis und Inhalt`, async () => {
    await b.page.setViewportSize(viewport);
    await muteFeed();
    const column = await record('columns', { title: `Abstand ${viewport.width} ${RUN}` });
    await open('/board');
    await openColumnDialog(column.id, 'rename');
    const dialog = b.page.locator('#column-rename-dialog');
    await dialog.locator('#column-rename-input').fill(`Von B ${viewport.width} ${RUN}`);
    await apiAs(a, 'PATCH', `/api/columns/${column.id}`, { title: `Von A ${viewport.width} ${RUN}`, version: column.version });
    await dialog.locator('[type="submit"]').click();
    await expectGap16(dialog, 'Spalte');
  });
}

// --- Boot-Fehler (D-05) ---

/** Tabt durch die Seite, bis ein Link der Hauptnavigation den Fokus trägt. */
async function expectNavReachable(page) {
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => Boolean(document.activeElement?.closest('nav a')))) return;
  }
  throw new Error('Kein Navigationslink per Tab erreichbar');
}

async function expectBootBlock(page, dict) {
  const block = page.locator('main :is(h1, .page-head) + .boot-error-block');
  await expect(block).toBeVisible();
  await expect(block.getByRole('alert')).toHaveText(dict['auth.error.network']);
  await expect(block.getByRole('button', { name: dict['auth.error.retry'] })).toBeVisible();
}

/** Sichtbare Kinder von main außer Überschrift, Meldung und Rechtslinks, dazu Aktionen im Seitenkopf. */
const leftovers = (page) => page.evaluate(() => [...document.querySelectorAll('main > *, main > .page-head > *')]
  .filter((el) => !el.matches('h1, .page-head, .boot-error-block, .legal-foot') && el.checkVisibility())
  .map((el) => el.className || el.tagName));

for (const path of ['/board', '/dashboard']) {
  test(`Boot-Fehler ${path}: Block nach der Überschrift, Inhalte verborgen, Navigation bedienbar, Sprachwechsel`, async () => {
    const { page } = b;
    await page.route('**/api/**', (r) => r.abort());
    await page.goto(path);
    await expectBootBlock(page, de);
    expect(await leftovers(page)).toEqual([]);
    for (const selector of ['.board', '.board-toolbar', '.stats', '.page-head .board-controls']) {
      await expect(page.locator(selector).first()).toBeHidden();
    }
    if (path === '/dashboard') await expect(page.locator('main h1')).toHaveText(de['nav.dashboard']);
    await expectNavReachable(page);

    await page.locator('[popovertarget="user-menu"]').click();
    await page.locator('#user-menu label:has(input[value="en"])').click();
    await expectBootBlock(page, en);
    if (path === '/dashboard') await expect(page.locator('main h1')).toHaveText(en['nav.dashboard']);
  });
}

test('Boot-Fehler /login: Formular sichtbar und gesperrt, Block nach der Überschrift', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: BASE, locale: 'de-DE' });
  const page = await context.newPage();
  await page.route('**/api/**', (r) => r.abort());
  await page.goto('/login');
  await expectBootBlock(page, de);
  const form = page.locator('main form').first();
  await expect(form).toBeVisible();
  const controls = await form.locator('input, button').all();
  expect(controls.length).toBeGreaterThan(0);
  for (const control of controls) await expect(control).toBeDisabled();
  await context.close();
});

// --- Übersicht: „Jetzt aktualisieren“ (D-05, UI-SPEC §5) ---

test('Übersicht: nie zwei sichtbare Knöpfe „Jetzt aktualisieren“, Fokus geht auf die h1', async () => {
  const { page, context } = b;
  const lineButton = page.locator('[data-sync-line] [data-action="sync-refresh"]');
  const banner = page.locator('[data-sync-banner]');
  const buttons = page.getByRole('button', { name: de['sync.refresh'] });
  await open('/dashboard');

  // Automatik an: kein Knopf.
  await expect(page.locator('[data-sync-line]')).toBeVisible();
  await expect(lineButton).toBeHidden();
  await expect(buttons).toHaveCount(0);

  // Automatik aus: nur der Knopf der Statuszeile.
  await page.evaluate(() => window.joinSync.setEnabled(false));
  await expect(lineButton).toBeVisible();
  await expect(buttons).toHaveCount(1);

  // Banner: nur der Banner-Knopf, der fokussierte Zeilen-Knopf gibt den Fokus an die h1 ab.
  await lineButton.focus();
  await context.setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await expect(banner).toBeVisible();
  await expect(lineButton).toBeHidden();
  await expect(banner.locator('[data-action="sync-refresh"]')).toBeVisible();
  await expect(buttons).toHaveCount(1);
  await expect(page.locator('main h1')).toBeFocused();
});

test('Übersicht mit Automatik an: Banner zeigt genau einen Knopf', async () => {
  const { page } = b;
  await open('/dashboard');
  await page.route(FEED_GLOB, (route) => route.fulfill({
    status: 429, headers: { 'retry-after': '30' }, contentType: 'application/json', body: '{"error":{"code":"X"}}',
  }));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.locator('[data-sync-banner]')).toBeVisible();
  await expect(page.getByRole('button', { name: de['sync.refresh'] })).toHaveCount(1);
  await expect(page.locator('[data-sync-banner] [data-action="sync-refresh"]')).toBeVisible();
});

// --- Beschriftungen ---

for (const [lang, dict] of Object.entries(LANGS)) {
  test(`Spalten-Dialoge ${lang}: Sekundärknopf „${dict['column.dialog.cancel']}“`, async () => {
    const column = await record('columns', { title: `Knopf ${lang} ${RUN}` });
    await open('/board');
    await b.page.evaluate((value) => window.localStorage.setItem('join.lang', value), lang);
    await open('/board');
    for (const [action, id] of [['rename', '#column-rename-dialog'], ['wip', '#column-wip-dialog']]) {
      await openColumnDialog(column.id, action);
      const cancel = b.page.locator(`${id} .dialog-footer [data-dialog-close]`);
      await expect(cancel).toHaveText(dict['column.dialog.cancel']);
      await cancel.click();
      await expect(b.page.locator(id)).toBeHidden();
    }
  });
}

test('Label-Konflikt: der Hinweis nennt den Labelnamen', async () => {
  await muteFeed();
  const label = await record('labels', { name: `Marke ${RUN}`.slice(0, 24), color: 'cyan' });
  await open('/board');
  await b.page.locator('.board-toolbar [data-action="manage-labels"]').click();
  const dialog = b.page.locator('#labels-dialog');
  await expect(dialog.locator('#label-new-name')).toBeFocused();
  await apiAs(a, 'PATCH', `/api/labels/${label.id}`, { name: `A ${RUN}`.slice(0, 24), version: label.version });
  const input = dialog.locator(`[data-label-id="${label.id}"] input[type="text"]`);
  await input.fill(`B ${RUN}`.slice(0, 24));
  await input.press('Tab');
  await expect(notice(dialog)).toContainText(de['server.conflict.label'].replace('{name}', label.name));
});

// --- Kontakte (13-IN-09, 13-IN-03, 13-IN-11) ---

/** Reflow 320 px (1.4.10): Der Dialog läuft nicht in die Breite. */
async function expectNoDialogOverflow(dialog) {
  const m = await dialog.evaluate((el) => [el.scrollWidth, el.clientWidth]);
  expect(m[0], JSON.stringify(m)).toBeLessThanOrEqual(m[1]);
}

test('Label-Konflikt 320 px: ein langer Name ohne Leerzeichen bricht um', async () => {
  await muteFeed();
  const label = await record('labels', { name: 'W'.repeat(24), color: 'cyan' });
  await b.page.setViewportSize({ width: 320, height: 568 });
  await open('/board');
  await b.page.locator('.board-toolbar [data-action="manage-labels"]').click();
  const dialog = b.page.locator('#labels-dialog');
  await expect(dialog.locator('#label-new-name')).toBeFocused();
  await apiAs(a, 'PATCH', `/api/labels/${label.id}`, { name: 'M'.repeat(24), version: label.version });
  const input = dialog.locator(`[data-label-id="${label.id}"] input[type="text"]`);
  await input.fill('Q'.repeat(24));
  await input.press('Tab');
  await expect(notice(dialog)).toContainText('W'.repeat(24));
  await expectNoDialogOverflow(dialog);
});

test('Import 320 px im Servermodus: langer Dateiname bricht um', async () => {
  await b.page.setViewportSize({ width: 320, height: 568 });
  await open('/settings#daten');
  await b.page.locator('[data-action="import"]').click();
  const dialog = b.page.locator('#import-dialog');
  await expect(dialog).toBeVisible();
  const name = `IMG_20261230_101532_HDR_PORTRAIT_edited_${'x'.repeat(40)}.json`;
  await dialog.locator('#import-file').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(dialog.locator('.import-error')).toBeVisible();
  await dialog.locator('[data-import-error]').evaluate((el, value) => { el.textContent = value; }, name);
  await expectNoDialogOverflow(dialog);
});

test('CONTACT_LINKED beim Speichern: Hinweis, E-Mail readonly mit Serverwert, erneutes Speichern gelingt', async () => {
  const id = await myContactId(a);
  const before = await storedContact(id);
  // Die Seite hält den Konto-Kontakt für frei; die Ablehnung kommt danach echt vom Server.
  await b.page.route('**/api/contacts/linked', (route) => route.fulfill({ json: { ids: [] } }));
  await editContact(id);
  const email = contactDialog().locator('#c-email');
  await expect(email).not.toHaveAttribute('readonly', '');
  const name = `Alma Verknüpft ${RUN}`.slice(0, 60);
  await contactDialog().locator('#c-name').fill(name);
  await email.fill(`anders-${RUN}@example.de`);
  const rejected = b.page.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().includes(`/api/contacts/${id}`));
  await contactDialog().locator('[type="submit"]').click();
  const response = await rejected;
  expect(response.status()).toBe(409);
  expect((await response.json()).error.code).toBe('CONTACT_LINKED');

  const box = notice(contactDialog());
  await expect(box).toContainText(de['contacts.error.linkedSave']);
  await expect(box).toHaveAttribute('role', 'alert');
  await expect(box.locator('.notice-title')).toBeFocused();
  await expect(box.locator('.notice-actions button')).toHaveCount(0);
  await expect(email).toHaveAttribute('readonly', '');
  await expect(email).toHaveValue(before.email);
  await expect(email).toHaveAttribute('aria-describedby', 'c-email-note');
  await expect(contactDialog().locator('#c-email-note')).toHaveText(de['contacts.emailReadonlyLinked']);
  await expect(contactDialog().locator('#c-name')).toHaveValue(name);
  await expect(contactDialog()).toBeVisible();

  await contactDialog().locator('[type="submit"]').click();
  await expect(contactDialog()).toBeHidden();
  expect((await storedContact(id)).name).toBe(name);
});

test('Eigener Kontakt umbenannt: Kopfzeile zeigt den neuen Namen ohne Neuladen', async () => {
  const id = await myContactId(b);
  await editContact(id);
  let navigations = 0;
  const count = (frame) => { if (frame === b.page.mainFrame()) navigations++; };
  b.page.on('framenavigated', count);
  const name = `Zora Neu ${RUN}`.slice(0, 60);
  await contactDialog().locator('#c-name').fill(name);
  await contactDialog().locator('[type="submit"]').click();
  await expect(contactDialog()).toBeHidden();
  const trigger = b.page.locator('[popovertarget="user-menu"]');
  await expect(trigger.locator('[data-user-name]')).toHaveText(name);
  await expect(trigger.locator('[data-avatar]')).toHaveText('ZN');
  await expect(trigger).toHaveAccessibleName(new RegExp(name));
  // framenavigated meldet Neuladen und Verlaufsänderungen; beim Speichern darf es beides nicht geben.
  expect(navigations).toBe(0);
  b.page.off('framenavigated', count);
});

/** Kontakt anzeigen, A ändert ihn (v+1), B klickt "Löschen"; vor dem Nachladen ändert A erneut (v+2). */
async function conflictedDelete(tag) {
  await muteFeed();
  const contact = await createContact(tag);
  const path = `/api/contacts/${contact.id}`;
  await open(`/contacts?contact=${contact.id}`);
  await expect(b.page.locator('#contact-detail-title')).toHaveText(contact.name);
  const first = (await apiAs(a, 'PATCH', path, { name: `Eins ${tag} ${RUN}`, version: contact.version })).data;
  const name = `Zwei ${tag} ${RUN}`;
  let shown;
  await b.page.route(`**${path}?*`, async (route) => {
    if (route.request().method() !== 'DELETE' || shown) return route.fallback();
    const response = await route.fetch();
    expect(response.status()).toBe(409);
    expect((await response.json()).error.currentVersion).toBe(first.version);
    shown = (await apiAs(a, 'PATCH', path, { name, version: first.version })).data;
    await route.fulfill({ response });
  });
  await b.page.locator('#contact-detail [data-action="delete"]').click();
  await expect(notice(deleteDialog()).locator('.notice-title')).toHaveText(de['conflict.deleteTitle']);
  await expect(deleteDialog().locator('.dialog-body > p')).toContainText(name);
  return { contact, path, shown };
}

const deleteRequest = (path) => b.page.waitForRequest((r) => r.method() === 'DELETE' && r.url().includes(path));
const deleteAnyway = () => notice(deleteDialog()).getByRole('button', { name: de['conflict.deleteAnyway'] });

test('„Trotzdem löschen“ löscht gegen die angezeigte Version', async () => {
  const { contact, path, shown } = await conflictedDelete('angezeigt');
  const request = deleteRequest(path);
  await deleteAnyway().click();
  expect(new URL((await request).url()).searchParams.get('version')).toBe(String(shown.version));
  await expect(deleteDialog()).toBeHidden();
  await expect(b.page.locator(`.contact-list a.contact-row[data-id="${contact.id}"]`)).toHaveCount(0);
  expect(await storedContact(contact.id)).toBeUndefined();
});

test('„Trotzdem löschen“ nach weiterer Änderung: neuer Konflikt statt Löschung', async () => {
  const { contact, path, shown } = await conflictedDelete('erneut');
  const name = `Drei ${RUN}`;
  await apiAs(a, 'PATCH', path, { name, version: shown.version });
  const rejected = b.page.waitForResponse((r) => r.request().method() === 'DELETE' && r.url().includes(path));
  await deleteAnyway().click();
  expect((await rejected).status()).toBe(409);
  await expect(deleteDialog().locator('.dialog-body > p')).toContainText(name);
  await expect(notice(deleteDialog()).locator('.notice-title')).toHaveText(de['conflict.deleteTitle']);
  await expect(deleteAnyway()).toBeVisible();
  expect((await storedContact(contact.id))?.name).toBe(name);
});
