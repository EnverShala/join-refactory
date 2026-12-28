import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { clearAll, gotoReady } from './helpers.js';
import { makeExport } from '../fixtures/make-export.mjs';

const EXPORT_BTN = '#daten > .settings-sub [data-action="export"]';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
});

async function guestLogin(page) {
  await gotoReady(page, '/login');
  await page.getByRole('button', { name: 'Als Gast fortfahren' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

async function openSettings(page) {
  await page.goto('/settings');
  await page.locator('html[data-ready]').waitFor({ state: 'attached' });
}

async function openBoard(page) {
  await page.goto('/board');
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  await page.locator('html[data-ready]').waitFor({ state: 'attached' });
}

/** Aufgaben und Spalten des Boards als vergleichbare Struktur. */
async function boardState(page) {
  await openBoard(page);
  return page.evaluate(async () => {
    const snap = await window.joinBoard.repo.exportSnapshot();
    const byId = (a, b) => (a.id < b.id ? -1 : 1);
    return {
      tasks: snap.tasks.map(({ id, title, columnId, assigneeIds }) => ({ id, title, columnId, assigneeIds })).sort(byId),
      columns: snap.columns.map(({ id, title }) => ({ id, title })),
    };
  });
}

async function downloadExport(page, testInfo) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator(EXPORT_BTN).click()]);
  const path = testInfo.outputPath(download.suggestedFilename());
  await download.saveAs(path);
  return { download, path };
}

async function importFile(page, file) {
  await page.locator('#daten [data-action="import"]').click();
  await expect(page.locator('#import-dialog')).toBeVisible();
  await page.locator('#import-file').setInputFiles(file);
}

const jsonFile = (name, content) => ({ name, mimeType: 'application/json', buffer: Buffer.from(typeof content === 'string' ? content : JSON.stringify(content)) });

test('Export: Dateiname, Inhalt ohne Zugangsdaten, Letzter Export, Toast', async ({ page }, testInfo) => {
  await guestLogin(page);
  const state = await boardState(page);
  await openSettings(page);
  await expect(page.locator('[data-last-export]')).toHaveText('Noch kein Export');
  const { download, path } = await downloadExport(page, testInfo);
  // Sofort nach dem Download prüfen: der Toast läuft ab, Dateiarbeit darf nicht davor liegen.
  await expect(page.locator('#toasts')).toContainText('Export bereit');
  await expect(page.locator('[data-last-export]')).toContainText('Letzter Export:');
  expect(download.suggestedFilename()).toMatch(/^join-export-\d{4}-\d{2}-\d{2}\.json$/);
  const text = readFileSync(path, 'utf8');
  const doc = JSON.parse(text);
  expect(doc.format).toBe('join-export');
  expect(doc.schemaVersion).toBe(1);
  expect(doc.data.tasks.length).toBe(state.tasks.length);
  expect(text).not.toMatch(/"(hash|salt|session)"/);
});

test('Round-Trip: Export, Alle Daten löschen, Import ergibt denselben Stand', async ({ page }, testInfo) => {
  await guestLogin(page);
  const before = await boardState(page);
  expect(before.tasks.length).toBeGreaterThan(0);
  await openSettings(page);
  const { path } = await downloadExport(page, testInfo);

  await page.locator('#daten [data-action="clear-all"]').click();
  const dialog = page.locator('#clear-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Daten behalten' })).toBeFocused();
  const confirm = dialog.locator('[data-action="clear-confirm"]');
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel(/Ich möchte alle meine Aufgaben/).check();
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await page.locator('html[data-ready]').waitFor({ state: 'attached' });
  await expect(page.locator('#toasts')).toContainText('Alle Daten wurden gelöscht');
  const cleared = await boardState(page);
  expect(cleared.tasks).toHaveLength(0);
  expect(cleared.columns).toHaveLength(4);

  await openSettings(page);
  await importFile(page, path);
  await expect(page.locator('[data-import-summary]')).toContainText(`${before.tasks.length} Aufgaben`);
  await page.locator('#import-dialog [data-action="import-confirm"]').click();
  await page.locator('html[data-ready]').waitFor({ state: 'attached' });
  await expect(page.locator('#toasts')).toContainText('Import abgeschlossen');
  const after = await boardState(page);
  expect(after).toEqual(before);
});

test('Import Fehler: Hinweis, Ersetzen bleibt gesperrt, Daten unverändert', async ({ page }) => {
  await guestLogin(page);
  const before = await boardState(page);
  await openSettings(page);
  const err = page.locator('#import-dialog .import-error');
  const replace = page.locator('#import-dialog [data-action="import-confirm"]');

  await importFile(page, jsonFile('x.json', { foo: 1 }));
  await expect(err).toBeVisible();
  await expect(err).toContainText('keine gültige Join-Sicherung');
  await expect(replace).toBeDisabled();

  const newer = makeExport({ tasks: 2 });
  newer.schemaVersion = 99;
  await page.locator('#import-file').setInputFiles(jsonFile('neu.json', newer));
  await expect(err).toContainText('neueren Version');
  await expect(replace).toBeDisabled();

  await page.locator('#import-file').setInputFiles(jsonFile('kaputt.json', '{ nicht json'));
  await expect(err).toContainText('keine gültige Join-Sicherung');
  await expect(replace).toBeDisabled();

  await page.keyboard.press('Escape');
  const after = await boardState(page);
  expect(after.tasks.length).toBe(before.tasks.length);
});

test('Import ersetzt nach Bestätigung', async ({ page }) => {
  await guestLogin(page);
  await openSettings(page);
  await importFile(page, jsonFile('dreissig.json', makeExport({ tasks: 30 })));
  await expect(page.locator('[data-import-summary]')).toContainText('30 Aufgaben');
  await page.locator('#import-dialog [data-action="import-confirm"]').click();
  await page.locator('html[data-ready]').waitFor({ state: 'attached' });
  await expect(page.locator('#toasts')).toContainText('Import abgeschlossen');
  const after = await boardState(page);
  expect(after.tasks).toHaveLength(30);
});

test('Konto löschen: E-Mail bestätigen, Login-Seite mit Hinweis, Daten weg', async ({ page }) => {
  const user = { name: 'Lena Löscht', email: `lena${Date.now()}@example.de`, password: 'geheim1234' };
  await page.goto('/signup');
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  await page.getByLabel('Name', { exact: true }).fill(user.name);
  await page.getByLabel('E-Mail').fill(user.email);
  await page.locator('#password').fill(user.password);
  await page.getByLabel(/Datenschutzerklärung/).check();
  await page.getByRole('button', { name: 'Konto erstellen' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  const session = await page.evaluate(() => sessionStorage.getItem('join.session'));
  const accountId = JSON.parse(session).accountId;
  const second = await page.context().newPage();
  await second.addInitScript((s) => sessionStorage.setItem('join.session', s), session);
  await openBoard(second);

  await openSettings(page);
  await page.locator('#daten [data-action="delete-account"]').click();
  const dialog = page.locator('#delete-dialog');
  await expect(dialog.getByRole('button', { name: 'Konto behalten' })).toBeFocused();
  const confirm = dialog.locator('[data-action="delete-confirm"]');
  await expect(confirm).toBeDisabled();
  await dialog.locator('#delete-input').fill('falsch@example.de');
  await expect(confirm).toBeDisabled();
  await dialog.locator('#delete-input').fill(`  ${user.email.toUpperCase()} `);
  await expect(confirm).toBeEnabled();
  await confirm.click();

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator('#toasts')).toContainText('Dein Konto wurde gelöscht.');
  const dbs = await page.evaluate(async () => (indexedDB.databases ? (await indexedDB.databases()).map((d) => d.name) : null));
  if (dbs) expect(dbs.some((n) => n.includes(accountId))).toBe(false);
  await second.close();

  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  await page.getByLabel('E-Mail').fill(user.email);
  await page.locator('#password').fill(user.password);
  await page.getByRole('button', { name: /Anmelden/ }).first().click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator('.error-summary, [role="alert"]').first()).toBeVisible();
});

test('Gastkonto löschen: LÖSCHEN bestätigen, danach wieder Demo-Daten', async ({ page }) => {
  await guestLogin(page);
  await openSettings(page);
  await page.locator('#daten [data-action="delete-account"]').click();
  const dialog = page.locator('#delete-dialog');
  await expect(dialog.locator('label[for="delete-input"]')).toContainText('LÖSCHEN');
  await dialog.locator('#delete-input').fill('löschen');
  await dialog.locator('[data-action="delete-confirm"]').click();
  await expect(page).toHaveURL(/\/login$/);
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  await page.getByRole('button', { name: 'Als Gast fortfahren' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  const state = await boardState(page);
  expect(state.tasks.length).toBeGreaterThan(0);
});

test('Anderer Tab nach Import: Hinweis mit Neu laden', async ({ page }) => {
  await guestLogin(page);
  const session = await page.evaluate(() => sessionStorage.getItem('join.session'));
  const other = await page.context().newPage();
  await other.addInitScript((s) => sessionStorage.setItem('join.session', s), session);
  await openBoard(other);

  await openSettings(page);
  await importFile(page, jsonFile('zehn.json', makeExport({ tasks: 10 })));
  await page.locator('#import-dialog [data-action="import-confirm"]').click();
  await page.locator('html[data-ready]').waitFor({ state: 'attached' });
  await expect(page.locator('#toasts')).toContainText('Import abgeschlossen');

  await other.getByRole('button', { name: 'Aufgabe zu To do hinzufügen' }).click();
  const input = other.getByLabel('Titel der neuen Aufgabe');
  await input.fill('Nach dem Import');
  await input.press('Enter');
  await expect(other.locator('#toasts')).toContainText('in einem anderen Tab aktualisiert');
  await expect(other.locator('#toasts').getByRole('button', { name: 'Neu laden' })).toBeVisible();
});
