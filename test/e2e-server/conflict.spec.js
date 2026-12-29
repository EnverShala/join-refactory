/* global window */
// Konflikt-UX gegen den echten Server (SYNC-02, SYNC-04): B bearbeitet im Dialog, A ändert dieselben
// Daten per API. Ohne ausdrückliche Wahl wird nie überschrieben (D-10).
import { test, expect } from '@playwright/test';
import de from '../../src/i18n/de.js';
import { RUN, CODE, booted, newUserContext, testUser, apiAs, triggerPoll } from './helpers.js';

test.describe.configure({ mode: 'serial' });

const BASE = 'http://127.0.0.1:4174';
const FEED = /\/api\/changes\?since=/;
const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 375, height: 812 };

/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let a;
/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let b;

test.beforeAll(async ({ browser }) => {
  [a, b] = await Promise.all([
    newUserContext(browser, BASE, { ...testUser('konflikt-a', 'Alma Konflikt'), code: CODE }),
    newUserContext(browser, BASE, { ...testUser('konflikt-b', 'Ben Konflikt'), code: CODE }),
  ]);
});
/** Angelegte Aufgaben-ids: Das Board ist mit den anderen Specs geteilt und wird wieder geleert. */
const created = [];
test.afterAll(async () => {
  // Volle Spalten schieben neue Karten aus dem Viewport und stören die Drag-Tests in move-conflict.spec.js.
  const tasks = a ? await list('/api/tasks') : [];
  for (const task of tasks.filter((x) => created.includes(x.id))) {
    await apiAs(a, 'DELETE', `/api/tasks/${task.id}?version=${task.version}`);
  }
  await Promise.all([a?.context.close(), b?.context.close()]);
});
test.afterEach(async () => {
  await b.page.unrouteAll({ behavior: 'ignoreErrors' });
  await b.page.setViewportSize({ width: 1280, height: 800 });
});

const get = (path) => apiAs(a, 'GET', path);
const list = async (path) => { const body = await get(path); return body.data ?? body; };
const firstColumn = async () => (await list('/api/columns')).slice().sort((x, y) => (x.order < y.order ? -1 : 1))[0];
async function createTask(title, extra = {}) {
  const { data } = await apiAs(a, 'POST', '/api/tasks', { title, columnId: (await firstColumn()).id, ...extra });
  created.push(data.id);
  return data;
}
const createContact = async (tag) => (await apiAs(a, 'POST', '/api/contacts', { name: `Carla ${tag} ${RUN}`, email: `carla-${tag}-${RUN}@example.de` })).data;

/** B soll von der fremden Änderung erst durch die Antwort auf sein Speichern erfahren. */
const muteFeed = () => b.page.route(FEED, (route) => route.abort());

async function open(path) {
  await b.page.goto(path);
  await booted(b.page);
}

const taskDialog = () => b.page.locator('#task-dialog');
const contactDialog = () => b.page.locator('#contact-dialog');
const notice = (dialog) => dialog.locator('[data-notice="server"]');
const action = (dialog, key) => notice(dialog).getByRole('button', { name: de[key] });

async function editTask(id) {
  await open(`/board?task=${id}`);
  await taskDialog().locator('[data-action="edit-task"]').click();
  await expect(taskDialog().locator('#title')).toBeFocused();
}

async function editContact(id) {
  await open(`/contacts?contact=${id}`);
  await b.page.locator('#contact-detail [data-action="edit"]').click();
  await expect(contactDialog().locator('#c-name')).toBeFocused();
}

/** Klickt "Speichern" und wartet auf die Ablehnung des Servers. */
async function saveRejected(dialog, path) {
  const response = b.page.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().includes(path));
  await dialog.locator('[type="submit"]').click();
  expect((await response).status()).toBe(409);
}

/** Konflikthinweis: Rolle, Texte, beide Aktionen, sichtbar und mit Fokus auf dem Titel (D-12). */
async function expectConflictNotice(dialog, textKey) {
  const box = notice(dialog);
  await expect(box).toHaveAttribute('role', 'alert');
  await expect(box.locator('.notice-title')).toHaveText(de['conflict.title']);
  await expect(box).toContainText(de[textKey]);
  await expect(box.locator('.notice-actions button')).toHaveText([de['conflict.reapply'], de['conflict.load']]);
  await expect(box.locator('.notice-title')).toBeFocused();
  await expect(box).toBeInViewport();
}

for (const [label, viewport] of [['1440×900', DESKTOP], ['375×812', MOBILE]]) {
  test(`Aufgabe ${label}: zweimal Speichern überschreibt nicht, erst "erneut anwenden" schreibt`, async () => {
    await b.page.setViewportSize(viewport);
    await muteFeed();
    const task = await createTask(`Konflikt Aufgabe ${label} ${RUN}`);
    await editTask(task.id);
    await taskDialog().locator('#title').fill(`Von B ${label} ${RUN}`);
    await apiAs(a, 'PATCH', `/api/tasks/${task.id}`, { title: `Von A ${label} ${RUN}`, version: task.version });

    const path = `/api/tasks/${task.id}`;
    await saveRejected(taskDialog(), path);
    await expectConflictNotice(taskDialog(), 'server.conflict.task');
    await expect(taskDialog().locator('.dialog-header + [data-notice="server"]')).toHaveCount(1);
    await expect(taskDialog().locator('#title')).toHaveValue(`Von B ${label} ${RUN}`);
    for (let i = 0; i < 2; i++) {
      await saveRejected(taskDialog(), path);
      await expectConflictNotice(taskDialog(), 'server.conflict.task');
    }
    expect((await get(path)).title).toBe(`Von A ${label} ${RUN}`);
    await expect(taskDialog().locator('#title')).toHaveValue(`Von B ${label} ${RUN}`);

    await action(taskDialog(), 'conflict.reapply').click();
    await expect(b.page.locator('#task-dialog-title')).toHaveText(`Von B ${label} ${RUN}`);
    expect((await get(path)).title).toBe(`Von B ${label} ${RUN}`);
  });

  test(`Aufgabe ${label}: "Aktuellen Stand laden" übernimmt den Serverstand`, async () => {
    await b.page.setViewportSize(viewport);
    await muteFeed();
    const task = await createTask(`Laden Aufgabe ${label} ${RUN}`);
    await editTask(task.id);
    await taskDialog().locator('#title').fill('Meine Eingabe');
    await apiAs(a, 'PATCH', `/api/tasks/${task.id}`, { title: `Serverstand ${label} ${RUN}`, version: task.version });
    await saveRejected(taskDialog(), `/api/tasks/${task.id}`);
    await action(taskDialog(), 'conflict.load').click();
    await expect(taskDialog().locator('#title')).toHaveValue(`Serverstand ${label} ${RUN}`);
    await expect(notice(taskDialog())).toContainText(de['conflict.loaded']);
    await expect(taskDialog().locator('#title')).toBeFocused();
    expect((await get(`/api/tasks/${task.id}`)).title).toBe(`Serverstand ${label} ${RUN}`);
  });
}

test('Label-Löschen aus dem Bearbeiten-Formular ohne Schein-Konflikt', async () => {
  const name = `Weg ${RUN}`.slice(0, 24);
  const label = (await apiAs(a, 'POST', '/api/labels', { name, color: 'cyan' })).data;
  const task = await createTask(`Label raus ${RUN}`, { labelIds: [label.id] });
  await editTask(task.id);
  await taskDialog().locator('#title').fill(`Label raus neu ${RUN}`);
  await taskDialog().locator('[data-action="manage-labels"]').click();
  const labels = b.page.locator('#labels-dialog');
  await labels.locator(`[data-label-id="${label.id}"] [data-action="label-delete"]`).click();
  await b.page.locator('.labels-confirm [data-action="label-confirm"]').click();
  await expect(labels.locator(`[data-label-id="${label.id}"]`)).toHaveCount(0);
  await labels.locator('[data-dialog-close]').click();
  await expect(labels).toBeHidden();
  await expect(taskDialog().locator(`[name="labelIds"][value="${label.id}"]`)).toHaveCount(0);

  await taskDialog().locator('[type="submit"]').click();
  await expect(b.page.locator('#task-dialog-title')).toHaveText(`Label raus neu ${RUN}`);
  await expect(notice(taskDialog())).toHaveCount(0);
  const stored = await get(`/api/tasks/${task.id}`);
  expect(stored.title).toBe(`Label raus neu ${RUN}`);
  expect(stored.labelIds).toEqual([]);
});

test('fremde Änderung bei offener Aufgabe: Hinweis ohne Fokuswechsel (sync.dialog.changedTask)', async () => {
  const task = await createTask(`Offen ${RUN}`);
  await editTask(task.id);
  await taskDialog().locator('#title').fill('Ungespeichert');
  await apiAs(a, 'PATCH', `/api/tasks/${task.id}`, { title: `Offen fremd ${RUN}`, version: task.version });
  await triggerPoll(b.page);
  const box = notice(taskDialog());
  await expect(box).toContainText(de['sync.dialog.changedTask']);
  await expect(box).toContainText(de['sync.dialog.discardHint']);
  await expect(box).toHaveAttribute('role', 'status');
  await expect(taskDialog().locator('#title')).toBeFocused();
  await expect(taskDialog().locator('#title')).toHaveValue('Ungespeichert');
});

test('fremde Löschung bei offener Aufgabe: server.gone.task, Eingaben bleiben', async () => {
  const task = await createTask(`Offen weg ${RUN}`);
  await editTask(task.id);
  await taskDialog().locator('#title').fill('Ungespeichert');
  await apiAs(a, 'DELETE', `/api/tasks/${task.id}?version=${task.version}`);
  await triggerPoll(b.page);
  await expect(notice(taskDialog())).toContainText(de['server.gone.task']);
  await expect(notice(taskDialog())).toHaveAttribute('role', 'status');
  await expect(taskDialog().locator('#title')).toBeFocused();
  await expect(taskDialog().locator('#title')).toHaveValue('Ungespeichert');
});

test('Kontakt 375×812: Konflikt ohne stilles Überschreiben, "erneut anwenden" schreibt', async () => {
  await b.page.setViewportSize(MOBILE);
  await muteFeed();
  const contact = await createContact('mobil');
  const path = `/api/contacts/${contact.id}`;
  await editContact(contact.id);
  await contactDialog().locator('#c-name').fill(`Von B ${RUN}`);
  await apiAs(a, 'PATCH', path, { name: `Von A ${RUN}`, version: contact.version });
  await saveRejected(contactDialog(), path);
  await expectConflictNotice(contactDialog(), 'server.conflict.contact');
  for (let i = 0; i < 2; i++) await saveRejected(contactDialog(), path);
  expect((await get(path)).name).toBe(`Von A ${RUN}`);
  await expect(contactDialog().locator('#c-name')).toHaveValue(`Von B ${RUN}`);
  await action(contactDialog(), 'conflict.reapply').click();
  await expect(contactDialog()).toBeHidden();
  expect((await get(path)).name).toBe(`Von B ${RUN}`);
});

test('Kontakt 1440×900: "Aktuellen Stand laden" übernimmt den Serverstand', async () => {
  await b.page.setViewportSize(DESKTOP);
  await muteFeed();
  const contact = await createContact('laden');
  const path = `/api/contacts/${contact.id}`;
  await editContact(contact.id);
  await contactDialog().locator('#c-name').fill('Meine Eingabe');
  await apiAs(a, 'PATCH', path, { name: `Serverstand ${RUN}`, version: contact.version });
  await saveRejected(contactDialog(), path);
  await expectConflictNotice(contactDialog(), 'server.conflict.contact');
  await action(contactDialog(), 'conflict.load').click();
  await expect(contactDialog().locator('#c-name')).toHaveValue(`Serverstand ${RUN}`);
  await expect(notice(contactDialog())).toContainText(de['conflict.loaded']);
  await expect(contactDialog().locator('#c-name')).toBeFocused();
  expect((await get(path)).name).toBe(`Serverstand ${RUN}`);
});

test('fremde Änderung bei offenem Kontakt: sync.dialog.changedContact ohne Fokuswechsel', async () => {
  const contact = await createContact('offen');
  await editContact(contact.id);
  await contactDialog().locator('#c-name').fill('Ungespeichert');
  await apiAs(a, 'PATCH', `/api/contacts/${contact.id}`, { name: `Fremd ${RUN}`, version: contact.version });
  await triggerPoll(b.page);
  const box = notice(contactDialog());
  await expect(box).toContainText(de['sync.dialog.changedContact']);
  await expect(box).toContainText(de['sync.dialog.discardHint']);
  await expect(box).toHaveAttribute('role', 'status');
  await expect(contactDialog().locator('#c-name')).toBeFocused();
  await expect(contactDialog().locator('#c-name')).toHaveValue('Ungespeichert');
});

test('IN-10: nach verlorener Antwort meldet die eigene Anlage keine vergebene E-Mail', async () => {
  const email = `in10-${RUN}@example.de`;
  await open('/contacts');
  let lost = false;
  await b.page.route('**/api/contacts', async (route) => {
    if (route.request().method() !== 'POST' || lost) return route.fallback();
    lost = true;
    // Der Server legt an, die Antwort erreicht den Client nicht (wie nach einem Timeout).
    await route.fetch();
    await route.abort();
  });
  await b.page.locator('#contact-new').click();
  await contactDialog().locator('#c-name').fill(`Ida In ${RUN}`);
  await contactDialog().locator('#c-email').fill(email);
  await contactDialog().locator('[type="submit"]').click();
  await expect(notice(contactDialog())).toBeVisible();
  // Die angekommene Anlage steht jetzt in der Liste hinter dem Dialog.
  expect(await b.page.evaluate(() => window.joinSync.refresh())).toBe(true);
  await expect(b.page.locator('.contact-list')).toContainText(email);

  await contactDialog().locator('[type="submit"]').click();
  await expect(contactDialog()).toBeHidden();
  await expect(b.page.locator('#toasts')).toContainText(de['toast.contactSaved']);
  expect((await list('/api/contacts')).filter((c) => c.email === email)).toHaveLength(1);
});
