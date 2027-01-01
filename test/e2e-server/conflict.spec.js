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
/** Angelegte ids: Das Board ist mit den anderen Specs geteilt und wird danach wieder geleert. */
const created = [];
test.afterAll(async () => {
  // Volle Spalten schieben neue Karten aus dem Viewport und stören die Drag-Tests in move-conflict.spec.js.
  for (const entity of a ? ['tasks', 'columns', 'labels', 'contacts'] : []) {
    for (const record of (await list(`/api/${entity}`)).filter((x) => created.includes(x.id))) {
      await apiAs(a, 'DELETE', `/api/${entity}/${record.id}?version=${record.version}`);
    }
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
async function createContact(tag) {
  const { data } = await apiAs(a, 'POST', '/api/contacts', { name: `Carla ${tag} ${RUN}`, email: `carla-${tag}-${RUN}@example.de` });
  created.push(data.id);
  return data;
}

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

/** Wörterbuchtext als Muster: Platzhalter wie {name} passen auf jeden Wert. */
const textPattern = (text) => new RegExp(text.split(/\{\w+\}/).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*?'));

/** Konflikthinweis: Rolle, Texte, beide Aktionen, sichtbar und mit Fokus auf dem Titel (D-12). */
async function expectConflictNotice(dialog, textKey) {
  const box = notice(dialog);
  await expect(box).toHaveAttribute('role', 'alert');
  await expect(box.locator('.notice-title')).toHaveText(de['conflict.title']);
  await expect(box).toContainText(textPattern(de[textKey]));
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
  created.push(label.id);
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

const deleteDialog = () => b.page.locator('#contact-delete-dialog');
const contactRow = (id) => b.page.locator(`.contact-list a.contact-row[data-id="${id}"]`);
const storedContact = async (id) => (await list('/api/contacts')).find((x) => x.id === id);
const detailTitle = () => b.page.locator('#contact-detail-title');

/** B sieht den alten Stand, A ändert den Kontakt, B klickt "Löschen" und wird abgelehnt (D-23). */
async function deleteRejected(tag) {
  await muteFeed();
  const contact = await createContact(tag);
  await open(`/contacts?contact=${contact.id}`);
  await expect(detailTitle()).toHaveText(contact.name);
  const name = `Fremd ${tag} ${RUN}`;
  await apiAs(a, 'PATCH', `/api/contacts/${contact.id}`, { name, version: contact.version });
  await b.page.locator('#contact-detail [data-action="delete"]').click();

  const box = notice(deleteDialog());
  await expect(box).toHaveAttribute('role', 'alert');
  await expect(box.locator('.notice-title')).toHaveText(de['conflict.deleteTitle']);
  await expect(box.locator('.notice-title')).toBeFocused();
  await expect(box).toContainText(de['server.delete.contactConflict']);
  await expect(box.locator('.notice-actions button')).toHaveText([de['conflict.load'], de['conflict.deleteAnyway']]);
  await expect(deleteDialog().locator('.dialog-body > p')).toContainText(name);
  expect((await storedContact(contact.id))?.name).toBe(name);
  return { contact, name };
}

test('Kontakt löschen nach fremder Änderung: "Aktuellen Stand laden" zeigt ihn, nichts wird gelöscht', async () => {
  const { contact, name } = await deleteRejected('del-laden');
  await action(deleteDialog(), 'conflict.load').click();
  await expect(deleteDialog()).toBeHidden();
  await expect(detailTitle()).toHaveText(name);
  await expect(contactRow(contact.id)).toBeFocused();
  await expect(b.page.locator('#toasts')).toContainText(de['conflict.loaded']);
  expect((await storedContact(contact.id))?.name).toBe(name);
});

test('Kontakt löschen nach fremder Änderung: "Trotzdem löschen" löscht mit Rückgängig-Angebot', async () => {
  const { contact } = await deleteRejected('del-trotzdem');
  await action(deleteDialog(), 'conflict.deleteAnyway').click();
  await expect(deleteDialog()).toBeHidden();
  await expect(contactRow(contact.id)).toHaveCount(0);
  await expect(b.page.locator('#toasts').getByRole('button', { name: de['action.undo'] })).toBeVisible();
  expect(await storedContact(contact.id)).toBeUndefined();
});

test('Kontakt löschen nach fremder Änderung: Esc löscht nichts, Fokus bleibt am Kontakt', async () => {
  const { contact, name } = await deleteRejected('del-esc');
  await b.page.keyboard.press('Escape');
  await expect(deleteDialog()).toBeHidden();
  await expect(detailTitle()).toHaveText(name);
  await expect(contactRow(contact.id)).toBeFocused();
  expect((await storedContact(contact.id))?.name).toBe(name);
});

test('Kontakt löschen nach fremder Löschung: server.gone.contact, Liste ohne Kontakt', async () => {
  await muteFeed();
  const contact = await createContact('del-weg');
  await open(`/contacts?contact=${contact.id}`);
  await expect(detailTitle()).toHaveText(contact.name);
  await apiAs(a, 'DELETE', `/api/contacts/${contact.id}?version=${contact.version}`);
  await b.page.locator('#contact-detail [data-action="delete"]').click();
  await expect(b.page.locator('#toasts')).toContainText(de['server.gone.contact']);
  await expect(contactRow(contact.id)).toHaveCount(0);
  await expect(deleteDialog()).toHaveCount(0);
  await expect(b.page.locator('body')).not.toBeFocused();
});

test('Kontakt löschen, inzwischen mit Konto verknüpft: contacts.error.linked ohne Dialog', async () => {
  await muteFeed();
  const contact = await createContact('del-konto');
  await open(`/contacts?contact=${contact.id}`);
  // Bei Konto-Kontakten fehlt der Button (account.spec.js), deshalb wird die Ablehnung nachgestellt.
  await b.page.route(`**/api/contacts/${contact.id}*`, async (route) => {
    if (route.request().method() !== 'DELETE') return route.fallback();
    await route.fulfill({ status: 409, json: { error: { code: 'CONTACT_LINKED' } } });
  });
  await b.page.locator('#contact-detail [data-action="delete"]').click();
  await expect(b.page.locator('#toasts')).toContainText(de['contacts.error.linked']);
  await expect(deleteDialog()).toHaveCount(0);
  await expect(contactRow(contact.id)).toBeFocused();
  expect(await storedContact(contact.id)).toBeDefined();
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
  const stored = (await list('/api/contacts')).filter((c) => c.email === email);
  created.push(...stored.map((c) => c.id));
  expect(stored).toHaveLength(1);
});

async function createLabel(tag) {
  const { data } = await apiAs(a, 'POST', '/api/labels', { name: `${tag} ${RUN}`.slice(0, 24), color: 'cyan' });
  created.push(data.id);
  return data;
}
const storedLabel = async (id) => (await list('/api/labels')).find((x) => x.id === id);

async function createColumn(tag) {
  const { data } = await apiAs(a, 'POST', '/api/columns', { title: `${tag} ${RUN}` });
  created.push(data.id);
  return data;
}
const storedColumn = async (id) => (await list('/api/columns')).find((x) => x.id === id);

const labelsDialog = () => b.page.locator('#labels-dialog');
const labelName = (id) => labelsDialog().locator(`[data-label-id="${id}"] input[type="text"]`);

async function openLabels() {
  await open('/board');
  await b.page.locator('.board-toolbar [data-action="manage-labels"]').click();
  await expect(labelsDialog().locator('#label-new-name')).toBeFocused();
}

async function openColumnDialog(id, name) {
  await b.page.locator(`[data-column-menu="${id}"]`).click();
  await b.page.locator(`section.column[data-column-id="${id}"] [data-column-action="${name}"]`).click();
}

/** Ändert das Namensfeld des Labels und wartet auf die Ablehnung. */
async function renameRejected(id, value) {
  const response = b.page.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().includes(`/api/labels/${id}`));
  await labelName(id).fill(value);
  await labelName(id).press('Tab');
  expect((await response).status()).toBe(409);
}

test('Label umbenennen: Konflikt im Labels-Dialog, "erneut anwenden" und "Stand laden"', async () => {
  await muteFeed();
  const first = await createLabel('Rot');
  const second = await createLabel('Blau');
  await openLabels();
  await apiAs(a, 'PATCH', `/api/labels/${first.id}`, { name: `A1 ${RUN}`, version: first.version });
  await apiAs(a, 'PATCH', `/api/labels/${second.id}`, { name: `A2 ${RUN}`, version: second.version });

  await renameRejected(first.id, `B1 ${RUN}`);
  await expectConflictNotice(labelsDialog(), 'server.conflict.label');
  await expect(b.page.locator('#toasts .toast')).toHaveCount(0);
  await renameRejected(first.id, `B1x ${RUN}`);
  expect((await storedLabel(first.id)).name).toBe(`A1 ${RUN}`);
  await action(labelsDialog(), 'conflict.reapply').click();
  await expect.poll(async () => (await storedLabel(first.id)).name).toBe(`B1x ${RUN}`);

  await renameRejected(second.id, `B2 ${RUN}`);
  await action(labelsDialog(), 'conflict.load').click();
  await expect(labelName(second.id)).toHaveValue(`A2 ${RUN}`);
  await expect(labelName(second.id)).toBeFocused();
  await expect(notice(labelsDialog())).toContainText(de['conflict.loaded']);
  expect((await storedLabel(second.id)).name).toBe(`A2 ${RUN}`);
});

test('Label löschen mit Konflikt: Bestätigung bleibt offen, Fokus auf "Label behalten"', async () => {
  await muteFeed();
  const label = await createLabel('Gelb');
  await openLabels();
  await labelsDialog().locator(`[data-label-id="${label.id}"] [data-action="label-delete"]`).click();
  const confirm = b.page.locator('.labels-confirm');
  await expect(confirm).toBeVisible();
  await apiAs(a, 'PATCH', `/api/labels/${label.id}`, { name: `Neu ${RUN}`, version: label.version });
  await confirm.locator('[data-action="label-confirm"]').click();
  await expect(notice(confirm)).toContainText(de['server.delete.labelConflict']);
  await expect(confirm.getByRole('button', { name: de['label.delete.keep'] })).toBeFocused();
  await expect(confirm.locator('#labels-confirm-title')).toContainText(`Neu ${RUN}`);
  expect((await storedLabel(label.id)).name).toBe(`Neu ${RUN}`);
});

test('zweimal Enter beim Label-Anlegen erzeugt genau ein Label', async () => {
  const name = `Doppelt ${RUN}`.slice(0, 24);
  await openLabels();
  let posts = 0;
  await b.page.route('**/api/labels', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    posts++;
    await new Promise((r) => setTimeout(r, 500));
    await route.continue();
  });
  await labelsDialog().locator('#label-new-name').fill(name);
  await b.page.keyboard.press('Enter');
  await b.page.keyboard.press('Enter');
  await expect(labelsDialog().locator('#label-new-name')).toHaveValue('');
  expect(posts).toBe(1);
  const stored = (await list('/api/labels')).filter((x) => x.name === name);
  created.push(...stored.map((x) => x.id));
  expect(stored).toHaveLength(1);
});

test('Spalte umbenennen 375×812: Dialog bleibt offen, Hinweis am Anfang, beide Aktionen', async () => {
  await b.page.setViewportSize(MOBILE);
  await muteFeed();
  const column = await createColumn('Umben');
  const path = `/api/columns/${column.id}`;
  await open('/board');
  await openColumnDialog(column.id, 'rename');
  const dialog = b.page.locator('#column-rename-dialog');
  const input = dialog.locator('#column-rename-input');
  await input.fill(`Von B ${RUN}`);
  await apiAs(a, 'PATCH', path, { title: `Von A ${RUN}`, version: column.version });

  await saveRejected(dialog, path);
  await expectConflictNotice(dialog, 'server.conflict.column');
  // Der Spalten-Dialog hat einen Kopf mit Schließen-X: Der Hinweis steht direkt dahinter (D-11).
  await expect(dialog.locator('.dialog-header + [data-notice="server"]')).toHaveCount(1);
  await expect(input).toHaveValue(`Von B ${RUN}`);
  await saveRejected(dialog, path);
  expect((await storedColumn(column.id)).title).toBe(`Von A ${RUN}`);
  await action(dialog, 'conflict.reapply').click();
  await expect(dialog).toBeHidden();
  expect((await storedColumn(column.id)).title).toBe(`Von B ${RUN}`);

  const current = await storedColumn(column.id);
  await openColumnDialog(column.id, 'rename');
  await input.fill(`Verworfen ${RUN}`);
  await apiAs(a, 'PATCH', path, { title: `Stand A ${RUN}`, version: current.version });
  await saveRejected(dialog, path);
  await action(dialog, 'conflict.load').click();
  await expect(input).toHaveValue(`Stand A ${RUN}`);
  await expect(input).toBeFocused();
  expect((await storedColumn(column.id)).title).toBe(`Stand A ${RUN}`);
});

test('Spalte löschen mit Konflikt: Dialog offen, Fokus auf "Spalte behalten"', async () => {
  await muteFeed();
  const column = await createColumn('Lösch');
  await open('/board');
  await openColumnDialog(column.id, 'delete');
  const dialog = b.page.locator('#column-delete-dialog');
  await expect(dialog).toBeVisible();
  await apiAs(a, 'PATCH', `/api/columns/${column.id}`, { title: `Behalten ${RUN}`, version: column.version });
  await dialog.locator('[data-apply]').click();
  await expect(notice(dialog)).toContainText(de['server.delete.columnConflict']);
  await expect(dialog.getByRole('button', { name: de['column.delete.keep'] })).toBeFocused();
  await expect(dialog.locator('h2')).toContainText(`Behalten ${RUN}`);
  expect((await storedColumn(column.id)).title).toBe(`Behalten ${RUN}`);
});

test('Busy: während des Speicherns sind weitere Aktivierungen wirkungslos', async () => {
  const column = await createColumn('Busy');
  await open('/board');
  await openColumnDialog(column.id, 'rename');
  const dialog = b.page.locator('#column-rename-dialog');
  let patches = 0;
  await b.page.route('**/api/columns/*', async (route) => {
    if (route.request().method() !== 'PATCH') return route.fallback();
    patches++;
    await new Promise((r) => setTimeout(r, 1000));
    await route.continue();
  });
  await dialog.locator('#column-rename-input').fill(`Busy neu ${RUN}`);
  const ok = dialog.locator('[data-apply]');
  await ok.click();
  await expect(ok).toHaveAttribute('aria-busy', 'true');
  await expect(ok).toHaveAttribute('aria-disabled', 'true');
  // aria-disabled gilt Playwright als gesperrt, der Klick soll trotzdem ankommen.
  await ok.click({ force: true });
  await expect(dialog).toBeHidden();
  expect(patches).toBe(1);
});

/** Toast nach abgelöstem oder geschlossenem Dialog: nennt die Aufgabe (12-IN-09). */
const savedLate = (title) => de['task.savedLate'].replace('{title}', title);

/** Hält das PATCH einer Aufgabe an, bis release() kommt (CR-01). */
async function holdPatch(id) {
  let release;
  const gate = new Promise((r) => { release = r; });
  let hit;
  const entered = new Promise((r) => { hit = r; });
  await b.page.route(`**/api/tasks/${id}`, async (route) => {
    if (route.request().method() !== 'PATCH') return route.fallback();
    hit();
    await gate;
    await route.continue();
  });
  const response = b.page.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().includes(`/api/tasks/${id}`));
  return { entered, release: async () => { release(); return response; } };
}

/** Speichern starten, Verwerfen bestätigen und den Dialog schließen, während das PATCH hängt. */
async function saveThenDiscard(id, title) {
  await editTask(id);
  await taskDialog().locator('#title').fill(title);
  const held = await holdPatch(id);
  await taskDialog().locator('[type="submit"]').click();
  await held.entered;
  await taskDialog().locator('[data-action="close-task"]').click();
  await taskDialog().locator('[data-action="confirm-discard"]').click();
  await expect(taskDialog().locator('[data-action="edit-task"]')).toBeVisible();
  await taskDialog().locator('[data-action="close-task"]').click();
  await expect(taskDialog()).toBeHidden();
  return held;
}

test('CR-01: spätes Speicherergebnis öffnet den verworfenen Dialog nicht wieder', async () => {
  await muteFeed();
  const task = await createTask(`Spät A ${RUN}`);
  const held = await saveThenDiscard(task.id, `Spät A neu ${RUN}`);
  expect((await held.release()).status()).toBe(200);
  await expect(b.page.locator('#toasts')).toContainText(savedLate(`Spät A neu ${RUN}`));
  await expect(taskDialog()).toBeHidden();
  expect(new URL(b.page.url()).searchParams.has('task')).toBe(false);
  expect((await get(`/api/tasks/${task.id}`)).title).toBe(`Spät A neu ${RUN}`);
});

test('CR-01: spätes Speicherergebnis überschreibt den Dialog einer anderen Aufgabe nicht', async () => {
  await muteFeed();
  const taskA = await createTask(`Spät A ${RUN}`);
  const taskB = await createTask(`Spät B ${RUN}`);
  const held = await saveThenDiscard(taskA.id, `Spät A neu ${RUN}`);

  await b.page.locator(`[data-task-id="${taskB.id}"] a`).click();
  await taskDialog().locator('[data-action="edit-task"]').click();
  await expect(taskDialog().locator('#title')).toBeFocused();
  await taskDialog().locator('#title').fill(`B Eingabe ${RUN}`);

  expect((await held.release()).status()).toBe(200);
  await expect(taskDialog().locator('.toast-region')).toContainText(savedLate(`Spät A neu ${RUN}`));
  // Bs Formular, Eingaben und Fokus bleiben; kein Hinweis aus der alten Sitzung.
  await expect(taskDialog()).toHaveAttribute('data-mode', 'edit');
  await expect(taskDialog().locator('#title')).toHaveValue(`B Eingabe ${RUN}`);
  await expect(taskDialog().locator('#title')).toBeFocused();
  await expect(notice(taskDialog())).toHaveCount(0);
  expect(new URL(b.page.url()).searchParams.get('task')).toBe(taskB.id);

  // Bs Speichern trifft B, nicht die zuvor gespeicherte Aufgabe A.
  const saved = b.page.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().includes(`/api/tasks/${taskB.id}`));
  await taskDialog().locator('[type="submit"]').click();
  expect((await saved).status()).toBe(200);
  await expect(taskDialog().locator('[data-action="edit-task"]')).toBeVisible();
  expect((await get(`/api/tasks/${taskB.id}`)).title).toBe(`B Eingabe ${RUN}`);
  expect((await get(`/api/tasks/${taskA.id}`)).title).toBe(`Spät A neu ${RUN}`);
});

test('WR-01: spätes Speicherergebnis nach "Verwerfen" landet in der Ansicht derselben Aufgabe, ohne Schein-Konflikt', async () => {
  await muteFeed();
  const task = await createTask(`Bleibt ${RUN}`);
  await editTask(task.id);
  await taskDialog().locator('#title').fill(`Bleibt neu ${RUN}`);
  const held = await holdPatch(task.id);
  await taskDialog().locator('[type="submit"]').click();
  await held.entered;
  await taskDialog().locator('[data-action="close-task"]').click();
  await taskDialog().locator('[data-action="confirm-discard"]').click();
  const edit = taskDialog().locator('[data-action="edit-task"]');
  await expect(edit).toBeFocused();
  await expect(taskDialog().locator('#task-dialog-title')).toHaveText(`Bleibt ${RUN}`);

  expect((await held.release()).status()).toBe(200);
  await expect(taskDialog().locator('#task-dialog-title')).toHaveText(`Bleibt neu ${RUN}`);
  await expect(taskDialog().locator('.toast-region')).toContainText(savedLate(`Bleibt neu ${RUN}`));
  await expect(edit).toBeFocused();

  await edit.click();
  await expect(taskDialog().locator('#title')).toHaveValue(`Bleibt neu ${RUN}`);
  await taskDialog().locator('#title').fill(`Bleibt zweimal ${RUN}`);
  const saved = b.page.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().includes(`/api/tasks/${task.id}`));
  await taskDialog().locator('[type="submit"]').click();
  expect((await saved).status()).toBe(200);
  await expect(notice(taskDialog())).toHaveCount(0);
  await expect(taskDialog().locator('#task-dialog-title')).toHaveText(`Bleibt zweimal ${RUN}`);
  expect((await get(`/api/tasks/${task.id}`)).title).toBe(`Bleibt zweimal ${RUN}`);
});

/** Hält die ersten `count` GET /api/contacts einzeln an (Lookups von renderView); gates[i]() gibt Anfrage i frei. */
async function holdContactLists(count) {
  /** @type {Array<() => void>} */
  const gates = [];
  /** @type {Array<() => void>} */
  const waiters = [];
  await b.page.route((url) => url.pathname === '/api/contacts', async (route) => {
    if (route.request().method() !== 'GET' || gates.length >= count) return route.fallback();
    const gate = new Promise((r) => { gates.push(() => r(undefined)); });
    waiters.splice(0).forEach((w) => w());
    await gate;
    await route.continue();
  });
  const entered = async (n) => {
    while (gates.length < n) await new Promise((r) => { waiters.push(() => r(undefined)); });
  };
  return { gates, entered };
}

test('WR-01 (Iteration 3): "Verwerfen" rendert den alten Stand erst nach dem Speicherergebnis, die Ansicht übernimmt trotzdem den eigenen', async () => {
  await muteFeed();
  const task = await createTask(`Wettlauf ${RUN}`);
  await editTask(task.id);
  await taskDialog().locator('#title').fill(`Wettlauf neu ${RUN}`);
  const held = await holdPatch(task.id);
  await taskDialog().locator('[type="submit"]').click();
  await held.entered;

  // backToView liest den alten Stand und hängt danach in den Lookups (Anfrage 1).
  const lists = await holdContactLists(2);
  await taskDialog().locator('[data-action="close-task"]').click();
  await taskDialog().locator('[data-action="confirm-discard"]').click();
  await lists.entered(1);
  // Das Speicherergebnis kommt, persist hängt jetzt ebenfalls in den Lookups (Anfrage 2).
  expect((await held.release()).status()).toBe(200);
  await lists.entered(2);
  // Erst rendert backToView den alten Stand, danach kommt das Rendern von persist zu spät.
  lists.gates[0]();
  await expect(taskDialog().locator('#task-dialog-title')).toHaveText(`Wettlauf ${RUN}`);
  lists.gates[1]();
  await expect(taskDialog().locator('#task-dialog-title')).toHaveText(`Wettlauf neu ${RUN}`);
  await expect(taskDialog().locator('.toast-region')).toContainText(de['task.saved']);

  await taskDialog().locator('[data-action="edit-task"]').click();
  await expect(taskDialog().locator('#title')).toHaveValue(`Wettlauf neu ${RUN}`);
  await taskDialog().locator('#title').fill(`Wettlauf zweimal ${RUN}`);
  const saved = b.page.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().includes(`/api/tasks/${task.id}`));
  await taskDialog().locator('[type="submit"]').click();
  expect((await saved).status()).toBe(200);
  await expect(notice(taskDialog())).toHaveCount(0);
  expect((await get(`/api/tasks/${task.id}`)).title).toBe(`Wettlauf zweimal ${RUN}`);
});

test('CR-01 (Iteration 2): spätes Unteraufgaben-Ergebnis schreibt nicht in den Dialog einer anderen Aufgabe', async () => {
  await muteFeed();
  const taskA = await createTask(`Sub A ${RUN}`, { subtasks: [{ title: `Schritt ${RUN}`, done: false }] });
  const taskB = await createTask(`Sub B ${RUN}`);
  await open(`/board?task=${taskA.id}`);
  const held = await holdPatch(taskA.id);
  await taskDialog().locator('[data-subtask-toggle]').check();
  await held.entered;
  // Die Ansicht ist nicht dirty: Esc schließt sofort.
  await b.page.keyboard.press('Escape');
  await expect(taskDialog()).toBeHidden();

  await b.page.locator(`[data-task-id="${taskB.id}"] a`).click();
  await taskDialog().locator('[data-action="edit-task"]').click();
  await expect(taskDialog().locator('#title')).toBeFocused();
  await taskDialog().locator('#title').fill(`B Eingabe Sub ${RUN}`);

  expect((await held.release()).status()).toBe(200);
  // Positives Signal: Das Board zeigt die abgehakte Unteraufgabe von A.
  await expect(b.page.locator(`[data-task-id="${taskA.id}"] .card-progress-text`)).toHaveText('1/1 Unteraufgaben');
  await expect(taskDialog()).toHaveAttribute('data-mode', 'edit');
  await expect(taskDialog().locator('#title')).toHaveValue(`B Eingabe Sub ${RUN}`);
  await expect(taskDialog().locator('#title')).toBeFocused();
  await expect(notice(taskDialog())).toHaveCount(0);

  const saved = b.page.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().includes(`/api/tasks/${taskB.id}`));
  await taskDialog().locator('[type="submit"]').click();
  expect((await saved).status()).toBe(200);
  await expect(taskDialog().locator('[data-action="edit-task"]')).toBeVisible();
  expect((await get(`/api/tasks/${taskB.id}`)).title).toBe(`B Eingabe Sub ${RUN}`);
  const storedA = await get(`/api/tasks/${taskA.id}`);
  expect(storedA.title).toBe(`Sub A ${RUN}`);
  expect(storedA.subtasks.map((s) => s.done)).toEqual([true]);
});

test('WR-02 (Iteration 3): spätes Unteraufgaben-Ergebnis im wieder geöffneten Dialog lässt den Fokus auf dem Titel', async () => {
  await muteFeed();
  const task = await createTask(`Fokus ${RUN}`, { subtasks: [{ title: `Schritt ${RUN}`, done: false }] });
  await open(`/board?task=${task.id}`);
  const held = await holdPatch(task.id);
  await taskDialog().locator('[data-subtask-toggle]').check();
  await held.entered;
  await b.page.keyboard.press('Escape');
  await expect(taskDialog()).toBeHidden();
  await b.page.locator(`[data-task-id="${task.id}"] a`).click();
  await expect(taskDialog().locator('#task-dialog-title')).toBeFocused();
  await expect(taskDialog().locator('[data-subtask-toggle]')).not.toBeChecked();

  expect((await held.release()).status()).toBe(200);
  // Positives Signal: Die Ansicht hat den eigenen Stand übernommen.
  await expect(taskDialog().locator('[data-subtask-toggle]')).toBeChecked();
  await expect(taskDialog().locator('#task-dialog-title')).toBeFocused();
});

test('WR-03 (Iteration 3): "Bearbeiten" während des Unteraufgaben-Umschaltens wartet auf dessen Ergebnis', async () => {
  await muteFeed();
  const task = await createTask(`Warten ${RUN}`, { subtasks: [{ title: `Schritt ${RUN}`, done: false }] });
  await open(`/board?task=${task.id}`);
  const held = await holdPatch(task.id);
  await taskDialog().locator('[data-subtask-toggle]').check();
  await held.entered;
  await taskDialog().locator('[data-action="edit-task"]').click();
  expect((await held.release()).status()).toBe(200);

  await expect(taskDialog()).toHaveAttribute('data-mode', 'edit');
  await expect(taskDialog().locator('[data-subtask-done]')).toBeChecked();
  await taskDialog().locator('#title').fill(`Warten neu ${RUN}`);
  const saved = b.page.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().includes(`/api/tasks/${task.id}`));
  await taskDialog().locator('[type="submit"]').click();
  expect((await saved).status()).toBe(200);
  await expect(taskDialog().locator('[data-action="edit-task"]')).toBeVisible();
  await expect(notice(taskDialog())).toHaveCount(0);
  const stored = await get(`/api/tasks/${task.id}`);
  expect(stored.title).toBe(`Warten neu ${RUN}`);
  expect(stored.subtasks.map((s) => s.done)).toEqual([true]);
});

test('Archiv: "Rückgängig" nach endgültigem Löschen ist im Dialog bedienbar und endet mit ihm', async () => {
  const task = await createTask(`Archiv ${RUN}`);
  await apiAs(a, 'PATCH', `/api/tasks/${task.id}`, { archived: true, version: task.version });
  await open('/board');
  await b.page.locator('[data-action="open-archive"]').click();
  const dialog = b.page.locator('#archive-dialog');
  const row = dialog.locator(`.archive-row[data-task-id="${task.id}"]`);
  const undo = dialog.locator('.toast-region').getByRole('button', { name: de['action.undo'] });

  await row.locator('[data-action="delete-forever"]').click();
  await expect(row).toHaveCount(0);
  await expect(undo).toBeVisible();
  await expect(async () => {
    await b.page.keyboard.press('Tab');
    await expect(undo).toBeFocused({ timeout: 50 });
  }).toPass({ intervals: [10] });
  await b.page.keyboard.press('Enter');
  await expect(row).toHaveCount(1);
  expect((await get(`/api/tasks/${task.id}`)).id).toBe(task.id);

  await row.locator('[data-action="delete-forever"]').click();
  await expect(undo).toBeVisible();
  await dialog.locator('[data-action="close-archive"]').click();
  await expect(dialog).toBeHidden();
  await expect(b.page.locator('#toasts').getByRole('button', { name: de['action.undo'] })).toHaveCount(0);
  // Schließen übernimmt die Löschung.
  await expect.poll(async () => (await a.page.request.get(`${BASE}/api/tasks/${task.id}`)).status()).toBe(404);
});
