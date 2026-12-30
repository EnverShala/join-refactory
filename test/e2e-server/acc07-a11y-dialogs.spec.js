/* global window */
// ACC-07 (D-22): axe über alle neuen Dialog-Zustände, UI-SPEC §10, in allen vier Kombinationen
// DE/EN × Hell/Dunkel. Zustände eines Dialogs werden nacheinander im selben geöffneten Dialog geprüft.
// Import (Duplikat, Erfolg) und Konto-löschen-Fehler sind gemockt: Das geteilte Board bleibt unberührt
// und das Login-Limit wird nicht erreicht.
import { test, expect } from '@playwright/test';
import de from '../../src/i18n/de.js';
import en from '../../src/i18n/en.js';
import { buildExport } from '../../src/data/export.js';
import { keysBetween } from '../../src/data/fractional-index.js';
import { RUN, CODE, COMBOS, booted, newUserContext, testUser, apiAs, triggerPoll, scan, setPrefs } from './helpers.js';

const BASE = 'http://127.0.0.1:4174';
const FEED_POLL = /\/api\/changes\?since=/;
const TEXTS = { de, en };

/** @type {Awaited<ReturnType<typeof newUserContext>>} Geprüfte Seite. */
let user;
/** @type {Awaited<ReturnType<typeof newUserContext>>} Zweites Konto für den verknüpften Kontakt. */
let other;
let ownContactId = '';
let otherContactId = '';
let serial = 0;
/** Angelegte Datensätze je Test: Das Board ist mit den anderen Specs geteilt. */
let created = [];

test.beforeAll(async ({ browser }) => {
  user = await newUserContext(browser, BASE, { ...testUser('dialog-axe', 'Ada Dialogaxe'), code: CODE });
  other = await newUserContext(browser, BASE, { ...testUser('dialog-axe-2', 'Bo Dialogaxe'), code: CODE });
  ownContactId = (await apiAs(user, 'GET', '/api/auth/me')).user.contactId;
  otherContactId = (await apiAs(other, 'GET', '/api/auth/me')).user.contactId;
});
test.afterAll(async () => {
  await cleanup();
  await Promise.all([user?.context.close(), other?.context.close()]);
});
test.afterEach(async () => {
  await user.page.unrouteAll({ behavior: 'ignoreErrors' });
  await cleanup();
});

async function list(entity) {
  const body = await apiAs(user, 'GET', `/api/${entity}`);
  return body.data ?? body;
}
async function cleanup() {
  if (!user || !created.length) return;
  const ids = new Set(created);
  created = [];
  // Aufgaben zuerst, damit die Spalten leer sind.
  for (const entity of ['tasks', 'columns', 'labels', 'contacts']) {
    for (const record of (await list(entity)).filter((x) => ids.has(x.id))) {
      await apiAs(user, 'DELETE', `/api/${entity}/${record.id}?version=${record.version}`);
    }
  }
}
async function create(entity, data) {
  const record = (await apiAs(user, 'POST', `/api/${entity}`, data)).data;
  created.push(record.id);
  return record;
}
const unique = (tag) => `${tag} ${++serial} ${RUN}`.slice(0, 24);
async function createTask(tag) {
  const columns = (await list('columns')).slice().sort((x, y) => (x.order < y.order ? -1 : 1));
  return create('tasks', { title: unique(tag), columnId: columns[0].id });
}
const createContact = () => {
  const n = ++serial;
  return create('contacts', { name: `Carla Dialogaxe ${n}`, email: `dialog-axe-${n}-${RUN}@example.de` });
};
/** Fremde Änderung per API (eigene Instanz-Kennung). */
const change = (entity, record, data) => apiAs(user, 'PATCH', `/api/${entity}/${record.id}`, { ...data, version: record.version });

/** Der Takt meldet "nichts Neues": erst die 409-Antwort berichtet von der fremden Änderung, ohne Banner. */
const quietFeed = () => user.page.route(FEED_POLL, (route) => {
  const since = Number(new URL(route.request().url()).searchParams.get('since'));
  return route.fulfill({ json: { cursor: since, changes: [] } });
});

async function open(path) {
  await user.page.goto(path);
  await booted(user.page);
}

const notice = (dialog) => dialog.locator('[data-notice="server"]');

async function editTask(task) {
  await open(`/board?task=${task.id}`);
  const dialog = user.page.locator('#task-dialog');
  await dialog.locator('[data-action="edit-task"]').click();
  await expect(dialog.locator('#title')).toBeFocused();
  return dialog;
}

async function openColumnDialog(id, name) {
  await user.page.locator(`[data-column-menu="${id}"]`).click();
  await user.page.locator(`section.column[data-column-id="${id}"] [data-column-action="${name}"]`).click();
}

/** Gültige Exportdatei mit neuer Spalte, neuem Label, Kontakt und Aufgabe. Sie wird nie angewendet. */
async function importFile() {
  const ts = '2026-12-01T08:00:00.000Z';
  const rec = (extra) => ({ id: crypto.randomUUID(), version: 1, createdAt: ts, updatedAt: ts, ...extra });
  const [order] = keysBetween(null, null, 1);
  const column = rec({ title: `Dialogspalte ${RUN}`, order, isDone: false, wipLimit: null });
  const label = rec({ name: `Dia ${RUN}`.slice(0, 24), color: 'cyan' });
  const contact = rec({ name: `Dialog Import ${RUN}`, email: `dialog-import-${RUN}@example.test`, phone: '' });
  const task = rec({
    title: `Dialog Aufgabe ${RUN}`, description: '', columnId: column.id, order, priority: 'medium', dueDate: null,
    labelIds: [label.id], assigneeIds: [contact.id], subtasks: [], archived: false,
  });
  const doc = await buildExport({
    columns: [column], labels: [label], contacts: [contact], tasks: [task], attachments: [], meta: { selfContactId: contact.id },
  });
  return { name: 'dialog.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)) };
}

/** @param {number} status @param {object} body */
const reply = (status, body) => (route) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

for (const [lang, theme] of COMBOS) {
  const texts = TEXTS[lang];
  const combo = `${lang}/${theme}`;

  test.describe(`${theme} / ${lang}`, () => {
    test.beforeEach(async () => {
      await open('/board');
      await setPrefs(user.page, { lang, theme });
      await booted(user.page);
    });

    test('Task-Dialog: Versionskonflikt', async () => {
      await quietFeed();
      const task = await createTask('Konflikt');
      const dialog = await editTask(task);
      await dialog.locator('#title').fill('Meine Eingabe');
      await change('tasks', task, { title: unique('Fremd') });
      await dialog.locator('[type="submit"]').click();
      await expect(notice(dialog).locator('.notice-title')).toHaveText(texts['conflict.title']);
      await scan(user.page, `Task-Konflikt ${combo}`);
    });

    test('Task-Dialog: fremde Änderung, danach gelöscht', async () => {
      const task = await createTask('Offen');
      const dialog = await editTask(task);
      await dialog.locator('#title').fill('Ungespeichert');
      const changed = (await change('tasks', task, { title: unique('Fremd') })).data;
      await triggerPoll(user.page);
      await expect(notice(dialog)).toContainText(texts['sync.dialog.changedTask']);
      await scan(user.page, `Task fremde Änderung ${combo}`);

      await apiAs(user, 'DELETE', `/api/tasks/${task.id}?version=${changed.version}`);
      await triggerPoll(user.page);
      await expect(notice(dialog)).toContainText(texts['server.gone.task']);
      await scan(user.page, `Task gelöscht ${combo}`);
    });

    test('Task-Dialog: Toast im Dialog', async () => {
      const { page } = user;
      await quietFeed();
      const task = await createTask('Toast');
      const dialog = await editTask(task);
      // Spätes Speicherergebnis nach "Verwerfen": Die Meldung erscheint im noch offenen Dialog.
      let release;
      const gate = new Promise((resolve) => { release = resolve; });
      let hit;
      const entered = new Promise((resolve) => { hit = resolve; });
      await page.route(`**/api/tasks/${task.id}`, async (route) => {
        if (route.request().method() !== 'PATCH') return route.fallback();
        hit();
        await gate;
        await route.continue();
      });
      await dialog.locator('#title').fill(unique('Neu'));
      await dialog.locator('[type="submit"]').click();
      await entered;
      await dialog.locator('[data-action="close-task"]').click();
      await dialog.locator('[data-action="confirm-discard"]').click();
      await expect(dialog.locator('[data-action="edit-task"]')).toBeFocused();
      release();
      await expect(dialog.locator('.toast-region .toast')).toBeVisible();
      await scan(page, `Task Toast im Dialog ${combo}`);
    });

    test('Labels-Dialog: Konflikt und Lösch-Konflikt', async () => {
      const { page } = user;
      await quietFeed();
      const first = await create('labels', { name: unique('Label'), color: 'cyan' });
      const second = await create('labels', { name: unique('Weg'), color: 'teal' });
      await open('/board');
      await page.locator('.board-toolbar [data-action="manage-labels"]').click();
      const dialog = page.locator('#labels-dialog');
      const input = dialog.locator(`[data-label-id="${first.id}"] input[type="text"]`);
      await expect(input).toBeVisible();
      await change('labels', first, { name: unique('Fremd') });
      await input.fill(unique('Meins'));
      await input.press('Tab');
      await expect(notice(dialog).locator('.notice-title')).toHaveText(texts['conflict.title']);
      await scan(page, `Labels-Konflikt ${combo}`);

      await dialog.locator(`[data-label-id="${second.id}"] [data-action="label-delete"]`).click();
      const confirm = page.locator('.labels-confirm');
      await expect(confirm).toBeVisible();
      await change('labels', second, { name: unique('Neu') });
      await confirm.locator('[data-action="label-confirm"]').click();
      await expect(notice(confirm)).toContainText(texts['server.delete.labelConflict']);
      await scan(page, `Label-Lösch-Konflikt ${combo}`);
    });

    test('Spalten-Dialog: Konflikt und Lösch-Konflikt', async () => {
      const { page } = user;
      await quietFeed();
      const first = await create('columns', { title: unique('Spalte') });
      const second = await create('columns', { title: unique('Weg') });
      await open('/board');
      await openColumnDialog(first.id, 'rename');
      const rename = page.locator('#column-rename-dialog');
      await rename.locator('#column-rename-input').fill(unique('Meins'));
      await change('columns', first, { title: unique('Fremd') });
      await rename.locator('[type="submit"]').click();
      await expect(notice(rename).locator('.notice-title')).toHaveText(texts['conflict.title']);
      await scan(page, `Spalten-Konflikt ${combo}`);

      await open('/board');
      await openColumnDialog(second.id, 'delete');
      const remove = page.locator('#column-delete-dialog');
      await expect(remove).toBeVisible();
      await change('columns', second, { title: unique('Bleibt') });
      await remove.locator('[data-apply]').click();
      await expect(notice(remove)).toContainText(texts['server.delete.columnConflict']);
      await scan(page, `Spalten-Lösch-Konflikt ${combo}`);
    });

    test('Kontakt-Detail: eigener, verknüpfter, freier Kontakt', async () => {
      const { page } = user;
      const free = await createContact();
      const detail = page.locator('#contact-detail');

      await open(`/contacts?contact=${ownContactId}`);
      await expect(detail).toContainText(texts['contacts.selfNoteServer']);
      await scan(page, `eigener Kontakt ${combo}`);

      await open(`/contacts?contact=${otherContactId}`);
      await expect(detail).toContainText(texts['contacts.linkedNote'].replace('{name}', 'Bo Dialogaxe'));
      await scan(page, `verknüpfter Kontakt ${combo}`);

      await open(`/contacts?contact=${free.id}`);
      await expect(detail.locator('[data-action="delete"]')).toBeVisible();
      await scan(page, `freier Kontakt ${combo}`);
    });

    test('Kontakt-Dialog: Konflikt beim Speichern', async () => {
      const { page } = user;
      await quietFeed();
      const contact = await createContact();
      await open(`/contacts?contact=${contact.id}`);
      await page.locator('#contact-detail [data-action="edit"]').click();
      const dialog = page.locator('#contact-dialog');
      await dialog.locator('#c-name').fill('Meine Eingabe');
      await change('contacts', contact, { name: `Fremd Dialogaxe ${serial}` });
      await dialog.locator('[type="submit"]').click();
      await expect(notice(dialog).locator('.notice-title')).toHaveText(texts['conflict.title']);
      await scan(page, `Kontakt-Konflikt ${combo}`);
    });

    test('Kontakt-Dialog: CONTACT_LINKED beim Speichern', async () => {
      const { page } = user;
      // Die Seite hält den Konto-Kontakt für frei; die Ablehnung kommt danach echt vom Server.
      await page.route('**/api/contacts/linked', (route) => route.fulfill({ json: { ids: [] } }));
      await open(`/contacts?contact=${otherContactId}`);
      await page.locator('#contact-detail [data-action="edit"]').click();
      const dialog = page.locator('#contact-dialog');
      await dialog.locator('#c-email').fill(`anders-${lang}-${theme}-${RUN}@example.de`);
      await dialog.locator('[type="submit"]').click();
      await expect(notice(dialog)).toContainText(texts['contacts.error.linkedSave']);
      await scan(page, `CONTACT_LINKED ${combo}`);
    });

    test('Kontakt-Lösch-Konflikt-Dialog', async () => {
      const { page } = user;
      await quietFeed();
      const contact = await createContact();
      await open(`/contacts?contact=${contact.id}`);
      await expect(page.locator('#contact-detail-title')).toHaveText(contact.name);
      await change('contacts', contact, { name: `Fremd weg ${serial}` });
      await page.locator('#contact-detail [data-action="delete"]').click();
      const dialog = page.locator('#contact-delete-dialog');
      await expect(notice(dialog).locator('.notice-title')).toHaveText(texts['conflict.deleteTitle']);
      await scan(page, `Kontakt-Lösch-Konflikt ${combo}`);
    });

    test('Import-Dialog: leer, Fehler, Vorschau, Duplikat, Erfolg', async () => {
      const { page } = user;
      await open('/settings#daten');
      await page.locator('section#daten [data-action="import"]').click();
      const dialog = page.locator('#import-dialog');
      const input = dialog.locator('#import-file');
      const confirm = dialog.locator('[data-action="import-confirm"]');
      const error = dialog.locator('.import-error[role="alert"]');
      const preview = dialog.locator('[data-import-preview] dl');
      await expect(dialog).toBeVisible();
      await scan(page, `Import leer ${combo}`);

      await input.setInputFiles({ name: 'kaputt.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"etwas"}') });
      await expect(error).toHaveText(texts['data.server.import.error.invalid']);
      await scan(page, `Import Fehler ${combo}`);

      const file = await importFile();
      await input.setInputFiles(file);
      await expect(preview).toBeVisible();
      await scan(page, `Import Vorschau ${combo}`);

      await page.route('**/api/import*', reply(409, { error: { code: 'IMPORT_DUPLICATE' } }), { times: 1 });
      await confirm.click();
      await expect(error).toHaveText(texts['data.server.import.error.duplicate']);
      await scan(page, `Import Duplikat ${combo}`);

      await input.setInputFiles([]);
      await input.setInputFiles(file);
      await expect(preview).toBeVisible();
      const counts = { tasks: 1, contacts: 1, columns: 1, labels: 1, attachments: 0 };
      await page.route('**/api/import*', reply(200, { data: counts, events: [] }), { times: 1 });
      await confirm.click();
      await expect(dialog).toBeHidden();
      await expect(page.locator('#toasts .toast')).toBeVisible();
      await scan(page, `Import Erfolg ${combo}`);
    });

    test('Konto-löschen-Dialog: leer, Feldfehler, Serverfehler', async () => {
      const { page } = user;
      await open('/settings#daten');
      await page.locator('section#daten [data-action="delete-account"]').click();
      const dialog = page.locator('#delete-dialog');
      await expect(dialog.locator('ul > li')).toHaveCount(5);
      await scan(page, `Konto löschen leer ${combo}`);

      const route = '**/api/auth/delete-account';
      await page.route(route, reply(403, { error: { code: 'INVALID_PASSWORD' } }), { times: 1 });
      await dialog.locator('#delete-password').fill('ganz-falsches-passwort');
      await dialog.locator('[type="submit"]').click();
      await expect(dialog.locator('.field-error')).toHaveText(texts['data.server.delete.error.password']);
      await scan(page, `Konto löschen Feldfehler ${combo}`);

      await page.route(route, reply(500, { error: { code: 'INTERNAL' } }), { times: 1 });
      await dialog.locator('#delete-password').fill('irgendein-passwort');
      await dialog.locator('[type="submit"]').click();
      await expect(dialog.locator('.import-error[role="alert"]')).toHaveText(texts['data.server.delete.error.unknown']);
      await scan(page, `Konto löschen Serverfehler ${combo}`);
    });
  });
}

// Nach dem Lauf keine Präferenzen zurücklassen.
test('Präferenzen zurücksetzen', async () => {
  await open('/board');
  await user.page.evaluate(() => window.localStorage.clear());
});
