/* global getComputedStyle, document, innerWidth, innerHeight */
// D-03: Dialog-Fehler über dem Fuß sichtbar (WCAG 2.4.11): Konto löschen und Import.
import { test, expect } from '@playwright/test';
import de from '../../src/i18n/de.js';
import en from '../../src/i18n/en.js';
import { buildExport, EXPORT_LIMITS } from '../../src/data/export.js';
import { keysBetween } from '../../src/data/fractional-index.js';
import { CODE, booted, newUserContext, testUser } from './helpers.js';

test.describe.configure({ mode: 'serial' });

const BASE = 'http://127.0.0.1:4174';
const VIEWPORTS = [{ width: 320, height: 568 }, { width: 375, height: 667 }, { width: 1440, height: 900 }];
const DICTS = { de, en };
const ROUTE = '**/api/auth/delete-account';
/** Mindestabstand zur Fuß-Oberkante; 1 px Spielraum für gebrochene Layoutmaße. */
const GAP = 8 - 1;

/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let user;

test.beforeAll(async ({ browser }) => {
  user = await newUserContext(browser, BASE, { ...testUser('dialogfehler', 'Frieda Fehler'), code: CODE });
});
test.afterAll(async () => { await user?.context.close(); });
test.afterEach(async () => {
  await user.page.unrouteAll({ behavior: 'ignoreErrors' });
  await user.page.evaluate(() => localStorage.removeItem('join.lang'));
  await user.page.setViewportSize({ width: 1280, height: 800 });
});

const dialog = (page) => page.locator('#delete-dialog');
const password = (page) => dialog(page).locator('#delete-password');
const confirmButton = (page) => dialog(page).locator('[type="submit"]');
const exportButton = (page) => dialog(page).locator('[data-action="export"]');
const field = (page) => dialog(page).locator('.field');
const errorBox = (page) => dialog(page).locator('.import-error[role="alert"]');

/** Maße von Element, klebendem Fuß, Dialog und klebendem Hinweis; dazu der Treffer in der Elementmitte. */
const measure = (locator) => locator.evaluate((el) => {
  const host = el.closest('dialog');
  const sticky = (/** @type {Element | null} */ node) => node && getComputedStyle(node).position === 'sticky';
  const footer = host.querySelector('.dialog-footer');
  const notice = host.querySelector('.dialog-notice');
  const rect = el.getBoundingClientRect();
  const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
  return {
    top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right,
    width: innerWidth, height: innerHeight,
    footerTop: sticky(footer) ? footer.getBoundingClientRect().top : null,
    minTop: sticky(notice) ? notice.getBoundingClientRect().bottom : host.getBoundingClientRect().top,
    hit: el.contains(hit),
  };
});

/** Das Element liegt ganz im Viewport, im Dialog und mindestens 8 px über dem klebenden Fuß. */
async function expectAboveFooter(locator) {
  await expect(locator).toBeVisible();
  const m = await measure(locator);
  expect(m.left).toBeGreaterThanOrEqual(0);
  expect(m.right).toBeLessThanOrEqual(m.width);
  expect(m.top).toBeGreaterThanOrEqual(Math.max(0, m.minTop) - 1);
  expect(m.bottom).toBeLessThanOrEqual(m.height);
  expect(m.footerTop, 'klebender Fuß vorhanden').not.toBeNull();
  expect(m.bottom).toBeLessThanOrEqual(m.footerTop - GAP);
  expect(m.hit, 'Elementmitte ist nicht verdeckt').toBe(true);
}

/** @param {import('@playwright/test').Page} page @param {'de' | 'en'} lang */
async function openDeleteDialog(page, lang) {
  await page.evaluate((l) => localStorage.setItem('join.lang', l), lang);
  await page.goto('about:blank');
  await page.goto('/settings#daten');
  await booted(page);
  await page.locator('#daten [data-action="delete-account"]').click();
  await expect(dialog(page)).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', lang);
}

/** Absenden mit dem Dialog am Anfang: Nur die App darf die Meldung ins Bild holen. */
async function submit(page, value) {
  await password(page).fill(value);
  await dialog(page).evaluate((el) => { el.scrollTop = 0; });
  await confirmButton(page).click();
}

/** @param {{ status: number, code: string }} response */
const reply = ({ status, code }) => (route) => route.fulfill({
  status, contentType: 'application/json', body: JSON.stringify({ error: { code } }),
});

const FAILURES = [
  { name: '429', key: 'rate', handler: reply({ status: 429, code: 'RATE_LIMITED' }) },
  { name: '500', key: 'unknown', handler: reply({ status: 500, code: 'INTERNAL' }) },
  { name: 'Netzabbruch', key: 'unknown', handler: (route) => route.abort() },
];

for (const viewport of VIEWPORTS) {
  for (const lang of /** @type {const} */ (['de', 'en'])) {
    const size = `${viewport.width}x${viewport.height} ${lang.toUpperCase()}`;
    const dict = DICTS[lang];

    test(`Konto löschen ${size}: 429, 500, Netzabbruch, falsches und leeres Passwort`, async () => {
      const { page } = user;
      await page.setViewportSize(viewport);
      await openDeleteDialog(page, lang);

      for (const { name, key, handler } of FAILURES) {
        await test.step(name, async () => {
          await page.route(ROUTE, handler, { times: 1 });
          await submit(page, 'irgendein-passwort');
          await expect(errorBox(page)).toHaveText(dict[`data.server.delete.error.${key}`]);
          await expect(password(page)).toBeFocused();
          await expectAboveFooter(errorBox(page));
          // Auch bei 320x568 bleibt vom fokussierten Feld ein Teil über dem Fuß.
          const input = await measure(password(page));
          expect(input.top).toBeLessThan(input.footerTop);
          expect(input.bottom).toBeGreaterThan(input.minTop);
        });
      }

      // Gemockt, damit das Login-Limit unberührt bleibt.
      await test.step('falsches Passwort (403)', async () => {
        await page.route(ROUTE, reply({ status: 403, code: 'INVALID_PASSWORD' }), { times: 1 });
        await submit(page, 'ganz-falsches-passwort');
        await expect(field(page).locator('.field-error')).toHaveText(dict['data.server.delete.error.password']);
        await expect(password(page)).toBeFocused();
        await expectAboveFooter(field(page));
      });

      await test.step('leeres Passwort', async () => {
        await submit(page, '');
        await expect(field(page).locator('.field-error')).toHaveText(dict['error.required']);
        await expect(password(page)).toBeFocused();
        await expectAboveFooter(field(page));
      });
    });
  }
}

for (const lang of /** @type {const} */ (['de', 'en'])) {
  test(`„Vorher exportieren“ bleibt nach dem Toast sichtbar (320x568 ${lang.toUpperCase()})`, async () => {
    const { page } = user;
    await page.setViewportSize(VIEWPORTS[0]);
    await openDeleteDialog(page, lang);
    await dialog(page).evaluate((el) => { el.scrollTop = 0; });
    // Tastatur, weil WebKit Knöpfe beim Mausklick nicht fokussiert.
    const [download] = await Promise.all([page.waitForEvent('download'), exportButton(page).press('Enter')]);
    await expect(dialog(page).locator('.toast-region .toast p'))
      .toHaveText(DICTS[lang]['data.export.ready'].replace('{file}', download.suggestedFilename()));
    await expect(exportButton(page)).toBeFocused();
    await expectAboveFooter(exportButton(page));
  });
}

const importDialog = (page) => page.locator('#import-dialog');
const importFileInput = (page) => importDialog(page).locator('#import-file');
const importConfirm = (page) => importDialog(page).locator('[data-action="import-confirm"]');
const importErrorBox = (page) => importDialog(page).locator('.import-error[role="alert"]');
const jsonFile = (name, content) => ({ name, mimeType: 'application/json', buffer: Buffer.from(content) });

/** Kleine gültige Sicherung; `bytes` hängt ein PNG dieser Größe an die Aufgabe. @param {number} [bytes] */
async function importContent(bytes) {
  const ts = '2026-12-01T08:00:00.000Z';
  const rec = (extra) => ({ id: crypto.randomUUID(), version: 1, createdAt: ts, updatedAt: ts, ...extra });
  const [order] = keysBetween(null, null, 1);
  const column = rec({ title: 'Fehlerspalte', order, isDone: false, wipLimit: null });
  const task = rec({
    title: 'Fehleraufgabe', description: '', columnId: column.id, order, priority: 'medium', dueDate: null,
    labelIds: [], assigneeIds: [], subtasks: [], archived: false,
  });
  const attachments = [];
  if (bytes) {
    const data = new Uint8Array(bytes);
    data.set([0x89, 0x50, 0x4e, 0x47]);
    attachments.push(rec({
      taskId: task.id, name: 'riesig.png', type: 'image/png', size: bytes, blob: new Blob([data], { type: 'image/png' }),
    }));
  }
  return JSON.stringify(await buildExport({ columns: [column], labels: [], contacts: [], tasks: [task], attachments, meta: {} }));
}

/** @param {import('@playwright/test').Page} page @param {'de' | 'en'} lang */
async function openImportDialog(page, lang) {
  await page.evaluate((l) => localStorage.setItem('join.lang', l), lang);
  await page.goto('about:blank');
  await page.goto('/settings#daten');
  await booted(page);
  await page.locator('#daten [data-action="import"]').click();
  await expect(importDialog(page)).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', lang);
}

const IMPORT_FAILURES = [
  { name: '429', key: 'data.server.import.error.rate', handler: reply({ status: 429, code: 'RATE_LIMITED' }) },
  { name: '500', key: 'data.server.import.error.unknown', handler: reply({ status: 500, code: 'INTERNAL' }) },
  { name: 'Netzabbruch', key: 'data.server.import.error.unknown', handler: (route) => route.abort() },
  {
    name: '422 too_large',
    key: 'data.server.import.error.attachmentSizeGeneric',
    handler: (route) => route.fulfill({
      status: 422,
      contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'VALIDATION', fields: [{ field: 'attachments', code: 'too_large' }] } }),
    }),
  },
];

for (const viewport of VIEWPORTS) {
  for (const lang of /** @type {const} */ (['de', 'en'])) {
    const size = `${viewport.width}x${viewport.height} ${lang.toUpperCase()}`;
    const dict = DICTS[lang];

    test(`Import ${size}: Fehler beim Lesen und nach „Daten hinzufügen“`, async () => {
      const { page } = user;
      await page.setViewportSize(viewport);
      await openImportDialog(page, lang);

      await test.step('ungültige Datei', async () => {
        await importFileInput(page).setInputFiles(jsonFile('kaputt.json', '{"format":"etwas"}'));
        await expect(importErrorBox(page)).toHaveText(dict['data.server.import.error.invalid']);
        await expect(importFileInput(page)).toBeFocused();
        await expectAboveFooter(importErrorBox(page));
      });

      await test.step('zu großer Anhang (lokale Prüfung)', async () => {
        const content = await importContent(EXPORT_LIMITS.attachmentBytes + 1);
        await importFileInput(page).setInputFiles(jsonFile('gross.json', content));
        await expect(importErrorBox(page)).toHaveText(dict['data.server.import.error.attachmentSize']
          .replace('{file}', 'riesig.png').replace('{title}', 'Fehleraufgabe'));
        await expect(importFileInput(page)).toBeFocused();
        await expectAboveFooter(importErrorBox(page));
      });

      await importFileInput(page).setInputFiles(jsonFile('gut.json', await importContent()));
      await expect(importDialog(page).locator('[data-import-preview] dl')).toBeVisible();
      await expect(importConfirm(page)).toBeEnabled();

      for (const { name, key, handler } of IMPORT_FAILURES) {
        await test.step(name, async () => {
          await page.route('**/api/import*', handler, { times: 1 });
          // Tastatur, weil WebKit Knöpfe beim Mausklick nicht fokussiert.
          await importConfirm(page).focus();
          await importDialog(page).evaluate((el) => { el.scrollTop = 0; });
          await page.keyboard.press('Enter');
          await expect(importErrorBox(page)).toHaveText(dict[key]);
          await expect(importConfirm(page)).toBeFocused();
          await expectAboveFooter(importErrorBox(page));
        });
      }
    });
  }
}
