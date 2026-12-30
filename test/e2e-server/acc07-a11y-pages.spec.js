/* global document, window, MutationObserver */
// ACC-07 (D-22): axe über alle neuen Seiten-Zustände, UI-SPEC §10, in allen vier Kombinationen
// DE/EN × Hell/Dunkel. Fehlerzustände sind gemockt, damit die Server-Limits unberührt bleiben.
import { test, expect } from '@playwright/test';
import de from '../../src/i18n/de.js';
import en from '../../src/i18n/en.js';
import { RUN, CODE, PASSWORD, COMBOS, booted, newUserContext, testUser, apiAs, triggerPoll, scan, setPrefs } from './helpers.js';

const BASE = 'http://127.0.0.1:4174';
const FEED = /\/api\/changes/;
const TEXTS = { de, en };

/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let user;
/** Angelegte Aufgaben: Das Board ist mit den anderen Specs geteilt und wird danach wieder geleert. */
const created = [];

test.beforeAll(async ({ browser }) => {
  user = await newUserContext(browser, BASE, { ...testUser('seiten-axe', 'Ada Seitenaxe'), code: CODE });
});
test.afterAll(async () => {
  if (user) {
    for (const record of (await list('tasks')).filter((x) => created.includes(x.id))) {
      await apiAs(user, 'DELETE', `/api/tasks/${record.id}?version=${record.version}`);
    }
  }
  await user?.context.close();
});
test.afterEach(async () => {
  await user.context.setOffline(false);
  await user.page.unrouteAll({ behavior: 'ignoreErrors' });
  await user.page.evaluate(() => window.localStorage.removeItem('join.autoRefresh'));
});

async function list(entity) {
  const body = await apiAs(user, 'GET', `/api/${entity}`);
  return body.data ?? body;
}

/** Seite des angemeldeten Nutzers in der gewünschten Kombination. */
async function open(path, lang, theme) {
  await user.page.goto(path);
  await booted(user.page);
  await setPrefs(user.page, { lang, theme });
  await booted(user.page);
}

/** Nicht angemeldeter Kontext für die Auth-Seiten. */
async function anon(browser, path, lang, theme) {
  const context = await browser.newContext({ baseURL: BASE, viewport: { width: 1280, height: 800 }, locale: 'de-DE' });
  const page = await context.newPage();
  await page.goto(path);
  await setPrefs(page, { lang, theme });
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  return { context, page };
}

/** @param {number} status @param {string} code @param {Record<string, string>} [headers] */
const reply = (status, code, headers = {}) => (route) => route.fulfill({
  status, headers, contentType: 'application/json', body: JSON.stringify({ error: { code } }),
});

async function failedPoll(event) {
  const done = user.page.waitForEvent(event, (r) => FEED.test(r.url()));
  await triggerPoll(user.page);
  await done;
}

for (const [lang, theme] of COMBOS) {
  const texts = TEXTS[lang];
  const combo = `${lang}/${theme}`;

  test.describe(`${theme} / ${lang}`, () => {
    test('Registrierung: Code-Feld leer und mit Fehler', async ({ browser }) => {
      const { context, page } = await anon(browser, '/signup', lang, theme);
      await expect(page.locator('#code')).toBeVisible();
      await scan(page, `Registrierung leer ${combo}`);

      await page.route('**/api/auth/signup', reply(403, 'REGISTRATION_CODE_INVALID'));
      await page.locator('#name').fill('Ada Seitenaxe');
      await page.locator('#email').fill(`seiten-axe-code-${RUN}@example.de`);
      await page.locator('#code').fill('falsch');
      await page.locator('#password').fill(PASSWORD);
      await page.locator('#signup-form input[type="checkbox"]').check();
      await page.locator('#signup-form [type="submit"]').click();
      await expect(page.locator('#code-error')).toBeVisible();
      await expect(page.locator('#code')).toHaveAttribute('aria-invalid', 'true');
      await scan(page, `Registrierung Code-Fehler ${combo}`);
      await context.close();
    });

    test('Login: Sperre 429 und Sitzungsablauf-Hinweis', async ({ browser }) => {
      const { context, page } = await anon(browser, '/login', lang, theme);
      await page.route('**/api/auth/login', reply(429, 'RATE_LIMITED', { 'retry-after': '120' }));
      await page.locator('#email').fill(`seiten-axe-sperre-${RUN}@example.de`);
      await page.locator('#password').fill(PASSWORD);
      await page.locator('#login-form [type="submit"]').click();
      await expect(page.locator('#login-form .error-summary[role="alert"]')).toBeVisible();
      await expect(page.locator('#login-form [type="submit"]')).toHaveAttribute('aria-disabled', 'true');
      await scan(page, `Login-Sperre 429 ${combo}`);

      await page.goto('/login?reason=expired');
      await page.locator('form[data-ready]').waitFor({ state: 'attached' });
      await expect(page.locator('#login-notice')).toContainText(texts['auth.error.sessionExpired']);
      await scan(page, `Sitzungsablauf-Hinweis ${combo}`);
      await context.close();
    });

    for (const [kind, status, headers, polls] of /** @type {const} */ ([
      ['offline', 0, {}, 2],
      ['server', 503, {}, 2],
      ['rate', 429, { 'retry-after': '30' }, 1],
    ])) {
      test(`Board-Banner ${kind}`, async () => {
        const { page } = user;
        await open('/board', lang, theme);
        await page.route(FEED, status ? reply(status, 'X', headers) : (route) => route.abort());
        for (let i = 0; i < polls; i++) await failedPoll(status ? 'requestfinished' : 'requestfailed');
        const banner = page.locator('[data-sync-banner]');
        await expect(banner).toBeVisible();
        await expect(banner).toContainText(texts[`sync.banner.${kind}`].split('{')[0]);
        await scan(page, `Board-Banner ${kind} ${combo}`);
      });
    }

    test('Sync-Popover offen', async () => {
      const { page } = user;
      await open('/board', lang, theme);
      await page.locator('#sync-button').click();
      await expect(page.locator('#sync-menu:popover-open')).toHaveCount(1);
      await scan(page, `Sync-Popover ${combo}`);
    });

    test('Karte mit aktiver Hervorhebung', async () => {
      const { page } = user;
      const column = (await list('columns')).slice().sort((x, y) => (x.order < y.order ? -1 : 1))[0];
      const { data: task } = await apiAs(user, 'POST', '/api/tasks', { title: `Markiert ${lang} ${theme} ${RUN}`, columnId: column.id });
      created.push(task.id);
      await open('/board', lang, theme);
      const card = page.locator(`li[data-task-id="${task.id}"] .card-task`);
      await expect(card).toBeVisible();
      // Die Hervorhebung endet nach 2 s; damit der axe-Lauf sie sicher sieht, wird sie nach dem echten
      // Setzen durch die Seite festgehalten.
      await page.evaluate(() => {
        new MutationObserver((records) => {
          for (const { target, oldValue } of records) {
            const el = /** @type {Element} */ (target);
            if (oldValue?.includes('is-remote-changed') && !el.classList.contains('is-remote-changed')) el.classList.add('is-remote-changed');
          }
        }).observe(document.body, { subtree: true, attributeFilter: ['class'], attributeOldValue: true });
      });
      await apiAs(user, 'PATCH', `/api/tasks/${task.id}`, { title: `Fremd ${lang} ${theme} ${RUN}`, version: task.version });
      await triggerPoll(page);
      await expect(card).toContainText(`Fremd ${lang} ${theme}`);
      await expect(card).toHaveClass(/is-remote-changed/);
      await scan(page, `Hervorhebung ${combo}`);
      await expect(card).toHaveClass(/is-remote-changed/);
    });

    for (const path of ['/board', '/dashboard']) {
      test(`Boot-Fehler ${path}`, async () => {
        const { page } = user;
        await open(path, lang, theme);
        await page.route(/\/api\/tasks(\?|$)/, (route) => route.abort());
        await page.goto(path);
        await expect(page.locator('.boot-error')).toBeVisible();
        await scan(page, `Boot-Fehler ${path} ${combo}`);
      });
    }

    test('Übersicht: Automatik aus und Banner', async () => {
      const { page, context } = user;
      await open('/dashboard', lang, theme);
      await expect(page.locator('[data-sync-line]')).toBeVisible();
      await page.evaluate(() => window.joinSync.setEnabled(false));
      await expect(page.locator('[data-sync-line] [data-action="sync-refresh"]')).toBeVisible();
      await scan(page, `Übersicht Automatik aus ${combo}`);

      await context.setOffline(true);
      await page.evaluate(() => window.dispatchEvent(new Event('offline')));
      await expect(page.locator('[data-sync-banner]')).toBeVisible();
      await scan(page, `Übersicht Banner ${combo}`);
    });

    test('Einstellungen: Daten-Abschnitt im Server-Modus', async () => {
      await open('/settings#daten', lang, theme);
      await expect(user.page.locator('section#daten')).toContainText(texts['data.server.intro']);
      await expect(user.page.locator('section#daten [data-action="delete-account"]')).toBeVisible();
      await scan(user.page, `Einstellungen Daten ${combo}`);
    });
  });
}

// Nach dem Lauf keine Präferenzen zurücklassen.
test('Präferenzen zurücksetzen', async () => {
  await user.page.goto('/board');
  await user.page.evaluate(() => window.localStorage.clear());
});
