/* global window */
// axe auf allen neuen Oberflächen der Phase 13 (ACC-07-Anteil, D-05, D-09, D-16, D-23), UI-SPEC §10.
// Alle Zustände laufen in allen vier Kombinationen DE/EN × Hell/Dunkel (D-22).
import { test, expect } from '@playwright/test';
import de from '../../src/i18n/de.js';
import en from '../../src/i18n/en.js';
import { buildExport } from '../../src/data/export.js';
import { keysBetween } from '../../src/data/fractional-index.js';
import { RUN, CODE, COMBOS, booted, newUserContext, testUser, apiAs, scan, setPrefs } from './helpers.js';

const BASE = 'http://127.0.0.1:4174';
const FEED_POLL = /\/api\/changes\?since=/;
const TEXTS = { de, en };
const MARK = `AX-${RUN}`;

/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let user;
/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let other;
let otherContactId = '';
let serial = 0;
/** Angelegte Kontakte; die Konto-Kontakte bleiben im geteilten Board. */
const created = [];

test.beforeAll(async ({ browser }) => {
  user = await newUserContext(browser, BASE, { ...testUser('daten-axe', 'Ada Datenaxe'), code: CODE });
  other = await newUserContext(browser, BASE, { ...testUser('daten-axe-2', 'Bo Datenaxe'), code: CODE });
  otherContactId = (await apiAs(other, 'GET', '/api/auth/me')).user.contactId;
});
test.afterAll(async () => {
  if (user) {
    for (const record of (await apiAs(user, 'GET', '/api/contacts')).filter((x) => created.includes(x.id))) {
      await apiAs(user, 'DELETE', `/api/contacts/${record.id}?version=${record.version}`);
    }
  }
  await Promise.all([user?.context.close(), other?.context.close()]);
});
test.afterEach(async () => {
  await user.page.unrouteAll({ behavior: 'ignoreErrors' });
});

async function open(path) {
  // Über about:blank, damit auch ein gleicher Anker die Seite neu lädt.
  await user.page.goto('about:blank');
  await user.page.goto(path);
  await booted(user.page);
}

/** Gültige Exportdatei mit neuer Spalte, neuem Label, Kontakt und Aufgabe. Sie wird nie bestätigt. */
async function importFile() {
  const ts = '2026-12-01T08:00:00.000Z';
  const rec = (extra) => ({ id: crypto.randomUUID(), version: 1, createdAt: ts, updatedAt: ts, ...extra });
  const [order] = keysBetween(null, null, 1);
  const column = rec({ title: `Axespalte ${MARK}`, order, isDone: false, wipLimit: null });
  const label = rec({ name: `Axe ${MARK}`.slice(0, 24), color: 'cyan' });
  const contact = rec({ name: `Axe Import ${MARK}`, email: `axe-import-${RUN}@example.test`, phone: '' });
  const task = rec({
    title: `Axe Aufgabe ${MARK}`, description: '', columnId: column.id, order, priority: 'medium', dueDate: null,
    labelIds: [label.id], assigneeIds: [contact.id], subtasks: [], archived: false,
  });
  const doc = await buildExport({
    columns: [column], labels: [label], contacts: [contact], tasks: [task], attachments: [], meta: { selfContactId: contact.id },
  });
  return { name: 'axe.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)) };
}

for (const [lang, theme] of COMBOS) {
  const texts = TEXTS[lang];
  const combo = `${lang}/${theme}`;

  test.describe(`${theme} / ${lang}`, () => {
    test.beforeEach(async () => {
      await open('/settings#daten');
      await setPrefs(user.page, { lang, theme });
      await booted(user.page);
      await expect(user.page.locator('section#daten [data-action="delete-account"]')).toBeVisible();
    });

    test('Daten-Abschnitt im Server-Modus', async () => {
      await expect(user.page.locator('section#daten')).toContainText(texts['data.server.intro']);
      await scan(user.page, `Daten-Abschnitt ${combo}`);
    });

    test('Import-Dialog: leer, Fehler, Vorschau', async () => {
      const { page } = user;
      await page.locator('section#daten [data-action="import"]').click();
      const dialog = page.locator('#import-dialog');
      await expect(dialog).toBeVisible();
      await scan(page, `Import leer ${combo}`);

      await dialog.locator('#import-file').setInputFiles({
        name: 'kaputt.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"etwas"}'),
      });
      await expect(dialog.locator('.import-error[role="alert"]')).toHaveText(texts['data.server.import.error.invalid']);
      await scan(page, `Import Fehler ${combo}`);

      await dialog.locator('#import-file').setInputFiles(await importFile());
      await expect(dialog.locator('[data-import-preview] dl')).toBeVisible();
      await scan(page, `Import Vorschau ${combo}`);
    });

    test('Konto-löschen-Dialog: leer und mit Feldfehler', async () => {
      const { page } = user;
      await page.locator('section#daten [data-action="delete-account"]').click();
      const dialog = page.locator('#delete-dialog');
      await expect(dialog.locator('ul > li')).toHaveCount(5);
      await scan(page, `Konto löschen leer ${combo}`);

      // Gemockt, damit die vier Kombinationen das Login-Limit nicht erreichen.
      await page.route('**/api/auth/delete-account', (route) => route.fulfill({
        status: 403, contentType: 'application/json', body: '{"error":{"code":"INVALID_PASSWORD"}}',
      }));
      await dialog.locator('#delete-password').fill('ganz-falsches-passwort');
      await dialog.locator('[type="submit"]').click();
      await expect(dialog.locator('.field-error')).toHaveText(texts['data.server.delete.error.password']);
      await scan(page, `Konto löschen Feldfehler ${combo}`);
    });

    test('verknüpfter Kontakt', async () => {
      const { page } = user;
      await open(`/contacts?contact=${otherContactId}`);
      const detail = page.locator('#contact-detail');
      await expect(detail).toContainText(texts['contacts.linkedNote'].replace('{name}', 'Bo Datenaxe'));
      await expect(detail.locator('[data-action="delete"]')).toHaveCount(0);
      await scan(page, `verknüpfter Kontakt ${combo}`);
    });

    test('Kontakt-Konflikt-Dialog', async () => {
      const { page } = user;
      await page.route(FEED_POLL, (route) => route.abort());
      const n = ++serial;
      const { data: contact } = await apiAs(user, 'POST', '/api/contacts', {
        name: `Carla Datenaxe ${n} ${MARK}`, email: `daten-axe-${n}-${RUN}@example.de`,
      });
      created.push(contact.id);
      await open(`/contacts?contact=${contact.id}`);
      await expect(page.locator('#contact-detail-title')).toHaveText(contact.name);
      await apiAs(user, 'PATCH', `/api/contacts/${contact.id}`, { name: `Fremd Datenaxe ${n} ${MARK}`, version: contact.version });
      await page.locator('#contact-detail [data-action="delete"]').click();
      const dialog = page.locator('#contact-delete-dialog');
      await expect(dialog.locator('[data-notice="server"] .notice-title')).toHaveText(texts['conflict.deleteTitle']);
      await scan(page, `Kontakt-Lösch-Konflikt ${combo}`);
    });
  });
}

// Nach dem Lauf keine Präferenzen zurücklassen.
test('Präferenzen zurücksetzen', async () => {
  await user.page.evaluate(() => window.localStorage.clear());
});
