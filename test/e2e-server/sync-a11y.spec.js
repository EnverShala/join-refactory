/* global document, window, MutationObserver */
// axe auf allen neuen Zuständen der Phase 12 (ACC-07-Anteil, D-08, D-11, D-17), UI-SPEC §11.
// Alle Zustände laufen in hell/dunkel × DE/EN. Ausnahme zur Laufzeitbegrenzung: die vier
// Konflikt-Dialoge nur in DE+hell und EN+dunkel. Sie teilen sich Markup und Styles (.dialog-notice);
// die beiden Läufe decken jedes Theme und jede Sprache einmal ab.
// Hinweis wie in a11y.spec.js: Kontrast auf Glasflächen prüft zuverlässig nur `npm run contrast`.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import de from '../../src/i18n/de.js';
import en from '../../src/i18n/en.js';
import { RUN, CODE, booted, newUserContext, testUser, apiAs, triggerPoll } from './helpers.js';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const BASE = 'http://127.0.0.1:4174';
const FEED = /\/api\/changes/;
const FEED_POLL = /\/api\/changes\?since=/;
const TEXTS = { de, en };
const CONFLICT_COMBOS = ['light/de', 'dark/en'];

/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let user;
let serial = 0;
/** Angelegte ids: Das Board ist mit den anderen Specs geteilt und wird danach wieder geleert. */
const created = [];

test.beforeAll(async ({ browser }) => {
  user = await newUserContext(browser, BASE, { ...testUser('sync-axe', 'Ada Axe'), code: CODE });
});
test.afterAll(async () => {
  for (const entity of user ? ['tasks', 'columns', 'labels', 'contacts'] : []) {
    for (const record of (await list(entity)).filter((x) => created.includes(x.id))) {
      await apiAs(user, 'DELETE', `/api/${entity}/${record.id}?version=${record.version}`);
    }
  }
  await user?.context.close();
});
test.afterEach(async () => {
  await user.page.unrouteAll({ behavior: 'ignoreErrors' });
});

async function list(entity) {
  const body = await apiAs(user, 'GET', `/api/${entity}`);
  return body.data ?? body;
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
/** Fremde Änderung per API (eigene Instanz-Kennung, gilt für die Seite als "von anderen"). */
const change = (entity, record, data) => apiAs(user, 'PATCH', `/api/${entity}/${record.id}`, { ...data, version: record.version });

async function open(path) {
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

/** Der Takt meldet "nichts Neues": erst die 409-Antwort berichtet von der fremden Änderung, ohne Banner. */
const quietFeed = () => user.page.route(FEED_POLL, (route) => {
  const since = Number(new URL(route.request().url()).searchParams.get('since'));
  return route.fulfill({ json: { cursor: since, changes: [] } });
});

async function failedPoll(event) {
  const done = user.page.waitForEvent(event, (r) => FEED.test(r.url()));
  await triggerPoll(user.page);
  await done;
}

async function expectConflict(dialog, texts) {
  await expect(dialog.locator('[data-notice="server"] .notice-title')).toHaveText(texts['conflict.title']);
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
        await open('/board');
        await expect(user.page.locator('html')).toHaveAttribute('lang', lang);
        await expect(user.page.locator('html')).toHaveAttribute('data-theme', theme);
      });

      for (const [kind, status, headers, polls] of /** @type {const} */ ([
        ['offline', 0, {}, 2],
        ['server', 503, {}, 2],
        ['rate', 429, { 'retry-after': '30' }, 1],
      ])) {
        test(`Banner ${kind}`, async () => {
          const { page } = user;
          await page.route(FEED, (route) => (status
            ? route.fulfill({ status, headers, contentType: 'application/json', body: '{"error":{"code":"X"}}' })
            : route.abort()));
          for (let i = 0; i < polls; i++) await failedPoll(status ? 'requestfinished' : 'requestfailed');
          const banner = page.locator('[data-sync-banner]');
          await expect(banner).toBeVisible();
          const wanted = texts[`sync.banner.${kind}`].split('{')[0];
          await expect(banner).toContainText(wanted);
          await scan();
        });
      }

      test('Sync-Popover offen', async () => {
        await user.page.locator('#sync-button').click();
        await expect(user.page.locator('#sync-menu:popover-open')).toHaveCount(1);
        await scan();
      });

      test('Toast "Rückgängig" im Archiv-Dialog', async () => {
        const { page } = user;
        const task = await createTask('Archiv');
        await change('tasks', task, { archived: true });
        await open('/board');
        await page.locator('[data-action="open-archive"]').click();
        const dialog = page.locator('#archive-dialog');
        await dialog.locator(`.archive-row[data-task-id="${task.id}"] [data-action="delete-forever"]`).click();
        const undo = dialog.locator('.toast-region').getByRole('button', { name: texts['action.undo'] });
        await expect(undo).toBeVisible();
        await scan();
        await expect(undo).toBeVisible();
      });

      test('Karte mit aktiver Hervorhebung', async () => {
        const { page } = user;
        const task = await createTask('Markiert');
        const card = page.locator(`li[data-task-id="${task.id}"] .card-task`);
        // Die Hervorhebung endet nach 2 s; damit der axe-Lauf sie sicher sieht, wird sie nach dem
        // echten Setzen durch die Seite festgehalten.
        await page.evaluate(() => {
          new MutationObserver((records) => {
            for (const { target, oldValue } of records) {
              const el = /** @type {Element} */ (target);
              if (oldValue?.includes('is-remote-changed') && !el.classList.contains('is-remote-changed')) el.classList.add('is-remote-changed');
            }
          }).observe(document.body, { subtree: true, attributeFilter: ['class'], attributeOldValue: true });
        });
        await triggerPoll(page);
        await expect(card).toHaveClass(/is-remote-changed/);
        await scan();
        await expect(card).toHaveClass(/is-remote-changed/);
      });

      test('Boot-Fehler', async () => {
        const { page } = user;
        await page.route(/\/api\/tasks(\?|$)/, (route) => route.abort());
        await page.goto('/board');
        await expect(page.locator('.boot-error')).toBeVisible();
        await scan();
      });

      test('Einstellungen mit Sync-Abschnitt', async () => {
        await open('/settings');
        await expect(user.page.locator('#sync-section')).toBeVisible();
        await scan();
      });

      if (!CONFLICT_COMBOS.includes(`${theme}/${lang}`)) return;

      test('Task-Dialog mit Konflikt-Hinweis', async () => {
        const { page } = user;
        await quietFeed();
        const task = await createTask('Konflikt');
        await open(`/board?task=${task.id}`);
        const dialog = page.locator('#task-dialog');
        await dialog.locator('[data-action="edit-task"]').click();
        await dialog.locator('#title').fill('Meine Eingabe');
        await change('tasks', task, { title: unique('Fremd') });
        await dialog.locator('[type="submit"]').click();
        await expectConflict(dialog, texts);
        await scan();
      });

      test('Kontakt-Dialog mit Konflikt-Hinweis', async () => {
        const { page } = user;
        await quietFeed();
        const n = ++serial;
        const contact = await create('contacts', { name: `Carla Axe ${n}`, email: `axe-${n}-${RUN}@example.de` });
        await open(`/contacts?contact=${contact.id}`);
        await page.locator('#contact-detail [data-action="edit"]').click();
        const dialog = page.locator('#contact-dialog');
        await dialog.locator('#c-name').fill('Meine Eingabe');
        await change('contacts', contact, { name: `Fremd Axe ${n}` });
        await dialog.locator('[type="submit"]').click();
        await expectConflict(dialog, texts);
        await scan();
      });

      test('Labels-Dialog mit Konflikt-Hinweis', async () => {
        const { page } = user;
        await quietFeed();
        const label = await create('labels', { name: unique('Label'), color: 'cyan' });
        await open('/board');
        await page.locator('.board-toolbar [data-action="manage-labels"]').click();
        const dialog = page.locator('#labels-dialog');
        const input = dialog.locator(`[data-label-id="${label.id}"] input[type="text"]`);
        await expect(input).toBeVisible();
        await change('labels', label, { name: unique('Fremd') });
        await input.fill(unique('Meins'));
        await input.press('Tab');
        await expectConflict(dialog, texts);
        await scan();
      });

      test('Spalten-Dialog mit Konflikt-Hinweis', async () => {
        const { page } = user;
        await quietFeed();
        const column = await create('columns', { title: unique('Spalte') });
        await open('/board');
        await page.locator(`[data-column-menu="${column.id}"]`).click();
        await page.locator(`section.column[data-column-id="${column.id}"] [data-column-action="rename"]`).click();
        const dialog = page.locator('#column-rename-dialog');
        await dialog.locator('#column-rename-input').fill(unique('Meins'));
        await change('columns', column, { title: unique('Fremd') });
        await dialog.locator('[type="submit"]').click();
        await expectConflict(dialog, texts);
        await scan();
      });
    });
  }
}

// Nach dem Lauf keine Präferenzen zurücklassen.
test('Präferenzen zurücksetzen', async () => {
  await user.page.evaluate(() => window.localStorage.clear());
});
