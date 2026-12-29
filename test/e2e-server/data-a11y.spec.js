/* global document, window */
// axe auf allen neuen Oberflächen der Phase 13 (ACC-07-Anteil, D-05, D-09, D-16, D-23), UI-SPEC §10.
// Der Daten-Abschnitt läuft in hell/dunkel × DE/EN. Ausnahme zur Laufzeitbegrenzung: die Dialog- und
// Kontakt-Zustände nur in DE+hell und EN+dunkel. Die beiden Läufe decken jedes Theme und jede Sprache
// einmal ab, Markup und Tokens sind in allen vier Kombinationen dieselben.
// Hinweis wie in a11y.spec.js: Kontrast auf Glasflächen prüft zuverlässig nur `npm run contrast`.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import de from '../../src/i18n/de.js';
import en from '../../src/i18n/en.js';
import { buildExport } from '../../src/data/export.js';
import { keysBetween } from '../../src/data/fractional-index.js';
import { RUN, CODE, booted, newUserContext, testUser, apiAs } from './helpers.js';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const BASE = 'http://127.0.0.1:4174';
const FEED_POLL = /\/api\/changes\?since=/;
const TEXTS = { de, en };
const DIALOG_COMBOS = ['light/de', 'dark/en'];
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

async function scan() {
  const { page } = user;
  // Einblendungen beenden, sonst misst axe halbtransparente Farben.
  await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const msg = violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} (${n.failureSummary})`).join(' | ')}`).join('\n');
  expect(violations, msg).toEqual([]);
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

for (const theme of ['light', 'dark']) {
  for (const lang of ['de', 'en']) {
    const texts = TEXTS[lang];

    test.describe(`${theme} / ${lang}`, () => {
      test.beforeEach(async () => {
        await user.page.evaluate(([t, l]) => {
          localStorage.setItem('join.theme', t);
          localStorage.setItem('join.lang', l);
        }, [theme, lang]);
        await open('/settings#daten');
        await expect(user.page.locator('html')).toHaveAttribute('lang', lang);
        await expect(user.page.locator('html')).toHaveAttribute('data-theme', theme);
        await expect(user.page.locator('section#daten [data-action="delete-account"]')).toBeVisible();
      });

      test('Daten-Abschnitt im Server-Modus', async () => {
        await expect(user.page.locator('section#daten')).toContainText(texts['data.server.intro']);
        await scan();
      });

      if (!DIALOG_COMBOS.includes(`${theme}/${lang}`)) return;

      test('Import-Dialog: leer, Fehler, Vorschau', async () => {
        const { page } = user;
        await page.locator('section#daten [data-action="import"]').click();
        const dialog = page.locator('#import-dialog');
        await expect(dialog).toBeVisible();
        await scan();

        await dialog.locator('#import-file').setInputFiles({
          name: 'kaputt.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"etwas"}'),
        });
        await expect(dialog.locator('.import-error[role="alert"]')).toHaveText(texts['data.server.import.error.invalid']);
        await scan();

        await dialog.locator('#import-file').setInputFiles(await importFile());
        await expect(dialog.locator('[data-import-preview] dl')).toBeVisible();
        await scan();
      });

      test('Konto-löschen-Dialog: leer und mit Feldfehler', async () => {
        const { page } = user;
        await page.locator('section#daten [data-action="delete-account"]').click();
        const dialog = page.locator('#delete-dialog');
        await expect(dialog.locator('ul > li')).toHaveCount(5);
        await scan();

        // Genau ein Fehlversuch je Lauf, damit das Login-Limit nicht erreicht wird.
        await dialog.locator('#delete-password').fill('ganz-falsches-passwort');
        await dialog.locator('[type="submit"]').click();
        await expect(dialog.locator('.field-error')).toHaveText(texts['data.server.delete.error.password']);
        await scan();
      });

      test('verknüpfter Kontakt', async () => {
        const { page } = user;
        await open(`/contacts?contact=${otherContactId}`);
        const detail = page.locator('#contact-detail');
        await expect(detail).toContainText(texts['contacts.linkedNote'].replace('{name}', 'Bo Datenaxe'));
        await expect(detail.locator('[data-action="delete"]')).toHaveCount(0);
        await scan();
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
        await scan();
      });
    });
  }
}

// Nach dem Lauf keine Präferenzen zurücklassen.
test('Präferenzen zurücksetzen', async () => {
  await user.page.evaluate(() => window.localStorage.clear());
});
