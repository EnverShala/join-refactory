/* global document, indexedDB, MutationObserver, window */
// Abschnitt „Daten“ im Server-Modus: Export, Erinnerung, Import „Hinzufügen“, Rückweg in ein Gast-Board.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import de from '../../src/i18n/de.js';
import en from '../../src/i18n/en.js';
import { buildExport, EXPORT_LIMITS, parseExport } from '../../src/data/export.js';
import { keysBetween } from '../../src/data/fractional-index.js';
import { STORE_DEFS } from '../../src/data/schema.js';
import { RUN, CODE, booted, countRequests, newUserContext, testUser, apiAs, triggerPoll } from './helpers.js';

test.describe.configure({ mode: 'serial' });

const BASE = 'http://127.0.0.1:4174';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
/** Alles, was diese Spec anlegt, trägt die Marke und wird am Ende wieder gelöscht. */
const MARK = `DS-${RUN}`;

const userA = testUser('daten-a', `Dana ${MARK}`);
const userB = testUser('daten-b', `Bodo ${MARK}`);
/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let a;
/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let b;
let contactId = '';
let exportPath = '';

test.beforeAll(async ({ browser }) => {
  [a, b] = await Promise.all([
    newUserContext(browser, BASE, { ...userA, code: CODE }),
    newUserContext(browser, BASE, { ...userB, code: CODE }),
  ]);
});

test.afterAll(async () => {
  const marked = (x) => String(x.title ?? x.name).includes(MARK);
  for (const entity of a ? ['tasks', 'columns', 'labels', 'contacts'] : []) {
    for (const record of (await list(entity)).filter(marked)) {
      // Kontakte der beiden Konten sind verknüpft und bleiben.
      if (entity === 'contacts' && [userA.name, userB.name].includes(record.name)) continue;
      await apiAs(a, 'DELETE', `/api/${entity}/${record.id}?version=${record.version}`);
    }
  }
  await Promise.all([a?.context.close(), b?.context.close()]);
});

const list = (entity) => apiAs(a, 'GET', `/api/${entity}`);
const firstColumn = async () => (await list('columns')).slice().sort((x, y) => (x.order < y.order ? -1 : 1))[0];

/** Über about:blank, damit auch ein gleicher Anker die Seite neu lädt. */
async function open(page, path) {
  await page.goto('about:blank');
  await page.goto(path);
  await booted(page);
}

const section = (page) => page.locator('section#daten');
const exportButton = (page) => section(page).locator('[data-action="export"]');
const importButton = (page) => section(page).locator('[data-action="import"]');
const dialog = (page) => page.locator('#import-dialog');
const confirmButton = (page) => dialog(page).locator('[data-action="import-confirm"]');
const importError = (page) => dialog(page).locator('.import-error[role="alert"]');
const jsonFile = (name, content) => ({ name, mimeType: 'application/json', buffer: Buffer.from(content) });

async function chooseFile(page, file) {
  await importButton(page).click();
  await expect(dialog(page)).toBeVisible();
  await dialog(page).locator('#import-file').setInputFiles(file);
}

/** Sprachwechsel bei offenem Dialog: dieselbe Funktion, die auch die Einstellungen nutzen. */
const switchLocale = (page, lang) => page.evaluate(async (l) => (await import('/src/app/i18n.js')).setLocale(l), lang);

/** Importdatei mit je einer vorhandenen und neuen Spalte und Label, gleicher E-Mail und eigenem Kontakt. */
async function makeImport({ column, label, email }) {
  const ts = '2026-12-01T08:00:00.000Z';
  const rec = (extra) => ({ id: crypto.randomUUID(), version: 1, createdAt: ts, updatedAt: ts, ...extra });
  const [c1, c2] = keysBetween(null, null, 2);
  const columns = [
    rec({ title: column, order: c1, isDone: false, wipLimit: null }),
    rec({ title: `Importspalte ${MARK}`, order: c2, isDone: false, wipLimit: null }),
  ];
  const labels = [rec({ name: label, color: 'cyan' }), rec({ name: `Neu ${MARK}`, color: 'amber' })];
  const contacts = [
    // Nur ein eigener Kontakt mit der Konto-E-Mail wird zusammengeführt (Review CR-01).
    rec({ name: `Ich selbst ${MARK}`, email: userA.email, phone: '' }),
    rec({ name: `Doppelt ${MARK}`, email, phone: '' }),
  ];
  const tasks = columns.map((col, i) => rec({
    title: `Import ${i + 1} ${MARK}`, description: '', columnId: col.id, order: c1, priority: 'medium', dueDate: null,
    labelIds: [labels[i].id], assigneeIds: [contacts[i].id], subtasks: [], archived: false,
  }));
  const attachments = [rec({
    taskId: tasks[0].id, name: 'import.png', type: 'image/png', size: PNG.length, blob: new Blob([PNG], { type: 'image/png' }),
  })];
  return JSON.stringify(await buildExport({ columns, labels, contacts, tasks, attachments, meta: { selfContactId: contacts[0].id } }));
}

test('Daten-Abschnitt: sichtbar und fokussiert, ohne Alles-Löschen und Ersetzen', async () => {
  const { page } = a;
  await open(page, '/settings#daten');
  await expect(section(page)).toBeVisible();
  await expect(page.locator('#set-data')).toBeFocused();
  await expect(section(page).getByText(de['data.server.intro'])).toBeVisible();
  await expect(section(page).locator('h3')).toHaveText(
    [de['data.backup.title'], de['data.server.add.title'], de['data.server.account.title']],
  );
  await expect(section(page).locator('[data-action="delete-account"]')).toBeVisible();
  await expect(page.locator('[data-action="clear-all"], #clear-dialog, [data-action="clear-confirm"]')).toHaveCount(0);
  await expect(page.locator('#delete-dialog > *:not(.toast-region)')).toHaveCount(0);
  await expect(page.locator('[data-import-summary], [data-i18n="data.import.warn"], [data-i18n="data.import.confirm"], [data-i18n="data.backup.hint"]')).toHaveCount(0);
  await expect(dialog(page).locator('input[type="radio"], select')).toHaveCount(0);
});

test('Export: Erinnerung, „Letzter Export“ und Dateiinhalt', async () => {
  const { page } = a;
  contactId = (await apiAs(a, 'GET', '/api/auth/me')).user.contactId;
  const { data: task } = await apiAs(a, 'POST', '/api/tasks', { title: `Export ${MARK}`, columnId: (await firstColumn()).id });
  const upload = await page.request.post(`${BASE}/api/attachments?taskId=${task.id}&name=export.png&id=${crypto.randomUUID()}`, {
    headers: { origin: BASE, 'content-type': 'image/png' }, data: PNG,
  });
  expect(upload.ok(), await upload.text()).toBe(true);

  await open(page, '/dashboard');
  const reminder = page.locator('[data-export-reminder]');
  await expect(reminder).toBeVisible();
  await expect(reminder.locator('a[href="/settings#daten"]')).toBeVisible();

  await open(page, '/settings#daten');
  const lastExport = section(page).locator('[data-last-export]');
  await expect(lastExport).toHaveText(de['data.noExport']);
  const [download] = await Promise.all([page.waitForEvent('download'), exportButton(page).click()]);
  exportPath = test.info().outputPath(download.suggestedFilename());
  await download.saveAs(exportPath);
  const today = new Intl.DateTimeFormat('de', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date());
  const expected = de['data.lastExport'].replace('{date}', today);
  await expect(lastExport).toHaveText(expected);
  await expect(exportButton(page)).toHaveText(de['data.export.button']);
  await page.reload();
  await booted(page);
  await expect(lastExport).toHaveText(expected);

  const text = readFileSync(exportPath, 'utf8');
  const doc = JSON.parse(text);
  expect(doc.format).toBe('join-export');
  expect(doc.schemaVersion).toBe(1);
  const parsed = await parseExport(text);
  expect(parsed.data.meta.selfContactId).toBe(contactId);
  const attached = parsed.data.attachments.find((x) => x.taskId === task.id);
  expect(attached.blob.size).toBe(PNG.length);

  await open(page, '/dashboard');
  await expect(page.locator('.stats a.stat-tile').first()).toBeVisible();
  await expect(reminder).toBeHidden();
});

test('Import: Vorschau, Bestätigen, Meldung; das Team sieht die Daten', async () => {
  const { page } = a;
  const column = (await firstColumn()).title;
  const label = `Vorhanden ${MARK}`;
  const email = `doppelt-${RUN}@example.test`;
  await apiAs(a, 'POST', '/api/labels', { name: label, color: 'teal' });
  await apiAs(a, 'POST', '/api/contacts', { name: `Schon da ${MARK}`, email });
  await open(b.page, '/board');

  await open(page, '/settings#daten');
  await chooseFile(page, jsonFile('team.json', await makeImport({ column, label, email })));
  await expect(dialog(page).locator('[data-import-status]')).toHaveText(de['data.server.import.ready'].replace('{file}', 'team.json'));
  const preview = dialog(page).locator('[data-import-preview]');
  // „Labels“ zählt nur neue Labels (eines der zwei ist schon vorhanden).
  await expect(preview.locator('dd')).toHaveText(['2', '1', '1', '1']);
  await expect(preview).toContainText(de['data.server.preview.columnsMatched'].replace('{names}', column));
  await expect(preview).toContainText(de['data.server.preview.columnsNew'].replace('{names}', `Importspalte ${MARK}`));
  await expect(preview).toContainText(de['data.server.preview.labelsMatched'].replace('{names}', label));
  await expect(preview).toContainText(de['data.server.preview.labelsNew'].replace('{names}', `Neu ${MARK}`));
  await expect(preview).toContainText(de['data.server.preview.self']);
  await expect(preview).toContainText(de['data.server.preview.sameEmail.one']);
  await expect(preview).toContainText(de['data.server.preview.estimate']);
  // Tastatur, weil WebKit Knöpfe beim Mausklick nicht fokussiert. press() wartet nicht auf „aktiv“.
  await expect(confirmButton(page)).toBeEnabled();
  await confirmButton(page).press('Enter');

  await expect(dialog(page)).toBeHidden();
  await expect(importButton(page)).toBeFocused();
  const summary = new Intl.ListFormat('de').format(['2 Aufgaben', '1 Kontakt', '1 neue Spalte', '1 neues Label', '1 Anhang']);
  await expect(page.locator('#toasts .toast')).toHaveCount(1);
  await expect(page.locator('#toasts .toast p')).toHaveText(de['data.server.import.success'].replace('{summary}', summary));
  const imported = (await list('tasks')).find((t) => t.title === `Import 1 ${MARK}`);
  expect(imported.assigneeIds).toEqual([contactId]);

  await triggerPoll(b.page);
  await expect(b.page.locator('.card-task', { hasText: `Import 1 ${MARK}` })).toBeVisible();
  await expect(b.page.locator('.card-task', { hasText: `Import 2 ${MARK}` })).toBeVisible();
});

test('Import: ungültige Datei, verlorene Antwort und bereits ausgeführter Import', async () => {
  const { page } = a;
  await open(page, '/settings#daten');
  await chooseFile(page, jsonFile('kaputt.json', '{"format":"etwas"}'));
  await expect(importError(page)).toHaveText(de['data.server.import.error.invalid']);
  await expect(confirmButton(page)).toBeDisabled();

  const file = await makeImport({ column: (await firstColumn()).title, label: `Vorhanden ${MARK}`, email: `doppelt-${RUN}@example.test` });
  // Der Server führt den Import aus, die Antwort geht verloren.
  await page.route('**/api/import*', async (route) => {
    await route.fetch();
    await route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":{"code":"INTERNAL"}}' });
  }, { times: 1 });
  await dialog(page).locator('#import-file').setInputFiles(jsonFile('nochmal.json', file));
  // Tastatur, weil WebKit Knöpfe beim Mausklick nicht fokussiert. press() wartet nicht auf „aktiv“.
  await expect(confirmButton(page)).toBeEnabled();
  await confirmButton(page).press('Enter');
  await expect(importError(page)).toHaveText(de['data.server.import.error.unknown']);
  await expect(confirmButton(page)).toBeFocused();
  await expect(dialog(page).locator('[data-import-preview]')).toBeVisible();
  const count = async () => (await list('tasks')).filter((t) => t.title === `Import 2 ${MARK}`).length;
  const before = await count();

  await confirmButton(page).press('Enter');
  await expect(importError(page)).toHaveText(de['data.server.import.error.duplicate']);
  await expect(importError(page)).toContainText('24 Stunden');
  await expect(dialog(page).locator('#import-file')).toBeFocused();
  await expect(dialog(page).locator('[data-import-preview]')).toBeHidden();
  await expect(dialog(page).locator('[data-import-preview] > *')).toHaveCount(0);
  await expect(dialog(page).locator('[data-import-status]')).toHaveText('');
  await expect(confirmButton(page)).toBeDisabled();
  expect(await count()).toBe(before);

  // Ein Sprachwechsel übersetzt die Meldung und bringt die Vorschau nicht zurück.
  await switchLocale(page, 'en');
  await expect(importError(page)).toHaveText(en['data.server.import.error.duplicate']);
  await expect(importError(page)).toContainText('24 hours');
  await expect(dialog(page).locator('[data-import-preview]')).toBeHidden();
  await expect(confirmButton(page)).toBeDisabled();
});

test('Sprachwechsel bei offener Vorschau und Fehlerbox: neu gezeichnet, ohne Anfrage', async () => {
  const { page } = a;
  await open(page, '/settings#daten');
  // Beide Labels gibt es schon: Die Zeile „Labels“ zeigt 0.
  const file = await makeImport({ column: (await firstColumn()).title, label: `Vorhanden ${MARK}`, email: 'sprache@example.test' });
  await chooseFile(page, jsonFile('sprache.json', file));
  const preview = dialog(page).locator('[data-import-preview]');
  const status = dialog(page).locator('[data-import-status]');
  await expect(preview.locator('dd')).toHaveText(['2', '1', '0', '1']);
  await confirmButton(page).focus();

  // Der Abruf des Änderungs-Feeds läuft im Takt weiter und zählt nicht.
  const requests = countRequests(page, /\/api\/(?!changes)/);
  await status.evaluate((el) => {
    window.liveLog = [];
    new MutationObserver(() => window.liveLog.push(el.getAttribute('aria-live')))
      .observe(el, { attributes: true, attributeFilter: ['aria-live'] });
  });
  await switchLocale(page, 'en');

  await expect(preview.locator('h3')).toHaveText(en['data.server.preview.title']);
  await expect(preview.locator('dt').nth(0)).toHaveText(en['data.server.preview.tasks']);
  await expect(preview.locator('dd')).toHaveText(['2', '1', '0', '1']);
  await expect(preview).toContainText(en['data.server.preview.estimate']);
  await expect(status).toHaveText(en['data.server.import.ready'].replace('{file}', 'sprache.json'));
  await expect(confirmButton(page)).toHaveText(en['data.server.import.confirm']);
  await expect(confirmButton(page)).toBeFocused();
  await expect(confirmButton(page)).toBeEnabled();
  // Stumm während des Neuzeichnens, danach wieder wie vorher.
  await expect(status).not.toHaveAttribute('aria-live');
  expect(await page.evaluate(() => window.liveLog[0])).toBe('off');
  expect(requests()).toBe(0);

  const big = JSON.parse(file);
  const bytes = Buffer.alloc(EXPORT_LIMITS.attachmentBytes + 1);
  bytes.set(PNG.subarray(0, 8));
  Object.assign(big.data.attachments[0], { data: `data:image/png;base64,${bytes.toString('base64')}`, size: bytes.length });
  await dialog(page).locator('#import-file').setInputFiles(jsonFile('gross.json', JSON.stringify(big)));
  const message = (dict) => dict['data.server.import.error.attachmentSize']
    .replace('{file}', 'import.png').replace('{title}', `Import 1 ${MARK}`);
  await expect(importError(page)).toHaveText(message(en));
  await switchLocale(page, 'de');
  await expect(importError(page)).toHaveText(message(de));
  await expect(preview).toBeHidden();
});

test('Import-Dialog: volle Breite bis 640 px, sonst 480 px', async () => {
  const { page } = a;
  for (const [viewport, expected] of [[{ width: 320, height: 568 }, 320], [{ width: 375, height: 667 }, 375], [{ width: 1440, height: 900 }, 480]]) {
    await page.setViewportSize(viewport);
    await open(page, '/settings#daten');
    await importButton(page).click();
    await expect(dialog(page)).toBeVisible();
    expect(await dialog(page).evaluate((el) => el.offsetWidth), `${viewport.width}px`).toBe(expected);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
});

test('Import-Dialog bei 320 px: kompakter Fuß ohne horizontales Scrollen', async () => {
  const { page } = a;
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page, '/settings#daten');
  const file = await makeImport({ column: (await firstColumn()).title, label: `Vorhanden ${MARK}`, email: 'fuss@example.test' });
  await chooseFile(page, jsonFile('fuss.json', file));
  await expect(dialog(page).locator('[data-import-preview] dl')).toBeVisible();
  const footer = dialog(page).locator('.dialog-footer');
  expect((await footer.boundingBox()).height).toBeLessThanOrEqual(72);
  for (const button of await footer.locator('> .btn').all()) {
    expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(24);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  expect(await dialog(page).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.setViewportSize({ width: 1280, height: 800 });
});

const newContext = (browser) => browser.newContext({ baseURL: BASE, viewport: { width: 1280, height: 800 }, locale: 'de-DE' });

async function continueAsGuest(page, beforeClick) {
  await page.goto('/login');
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  await beforeClick?.();
  await page.locator('#guest-btn').click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await booted(page);
}

test('Anmeldung nach dem Gast-Modus bietet keinen Upload an', async ({ browser }) => {
  const context = await newContext(browser);
  const page = await context.newPage();
  const imports = [];
  page.on('request', (r) => { if (r.url().includes('/api/import')) imports.push(r.url()); });
  await continueAsGuest(page);
  await page.locator('[popovertarget="user-menu"]').click();
  await page.locator('button[data-action="logout"]').click();
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  await page.getByLabel('E-Mail').fill(userB.email);
  await page.locator('#password').fill(userB.password);
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await booted(page);
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await open(page, '/settings');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  expect(imports).toEqual([]);
  await context.close();
});

test('Rückweg: Server-Export lässt sich im Gast-Board per Ersetzen einspielen', async ({ browser, browserName }) => {
  // Wie repository-idb.spec.js: Der Gast-Import schreibt den Anhang als Blob nach IndexedDB.
  test.skip(browserName === 'webkit', 'Playwright-WebKit (Windows-Build, kein echtes Safari) kann keine Blobs in IndexedDB ablegen');
  const exported = (await parseExport(readFileSync(exportPath, 'utf8'))).data;
  const context = await newContext(browser);
  const page = await context.newPage();
  const calls = [];
  await continueAsGuest(page, () => context.route('**/api/**', (route) => {
    calls.push(route.request().url());
    return route.abort();
  }));
  await open(page, '/settings#daten');
  await chooseFile(page, exportPath);
  await confirmButton(page).click();
  await expect(page.locator('#toasts')).toContainText('Import abgeschlossen');

  const local = await page.evaluate(async (stores) => {
    const db = await new Promise((ok, fail) => {
      const req = indexedDB.open('join-guest');
      req.onsuccess = () => ok(req.result);
      req.onerror = () => fail(req.error);
    });
    const out = {};
    for (const name of stores) {
      const rows = await new Promise((ok, fail) => {
        const req = db.transaction(name).objectStore(name).getAll();
        req.onsuccess = () => ok(req.result);
        req.onerror = () => fail(req.error);
      });
      out[name] = rows.map((r) => ({ title: r.title, name: r.name, email: r.email, size: r.blob?.size }));
    }
    db.close();
    return out;
  }, Object.keys(STORE_DEFS).filter((s) => s !== 'meta'));

  const sorted = (rows, pick) => rows.map(pick).sort();
  expect(sorted(local.tasks, (r) => r.title)).toEqual(sorted(exported.tasks, (r) => r.title));
  expect(sorted(local.columns, (r) => r.title)).toEqual(sorted(exported.columns, (r) => r.title));
  expect(sorted(local.labels, (r) => r.name)).toEqual(sorted(exported.labels, (r) => r.name));
  expect(sorted(local.contacts, (r) => `${r.name} ${r.email}`)).toEqual(sorted(exported.contacts, (r) => `${r.name} ${r.email}`));
  expect(local.attachments).toHaveLength(exported.attachments.length);
  expect(sorted(local.attachments, (r) => `${r.name} ${r.size}`)).toEqual(sorted(exported.attachments, (r) => `${r.name} ${r.blob.size}`));
  expect(local.attachments.map((r) => `${r.name} ${r.size}`)).toContain(`export.png ${PNG.length}`);
  expect(await page.evaluate(() => localStorage.getItem('join.lastExport.guest'))).toBeNull();
  expect(calls).toEqual([]);
  await context.close();
});
