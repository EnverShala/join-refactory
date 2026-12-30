/* global document, window, MutationObserver, getComputedStyle, StorageEvent */
// Sync- und Fehler-UX (SYNC-06): Banner, Statuszeile, Jetzt aktualisieren, Automatik-Schalter, Lese- und Boot-Fehler.
import { test, expect } from '@playwright/test';
import de from '../../src/i18n/de.js';
import { RUN, CODE, booted, newUserContext, testUser, apiAs, triggerPoll, setHidden, countRequests, pollRounds, waitTakts, flushAnnouncements, roundTrip } from './helpers.js';

test.describe.configure({ mode: 'serial' });

const BASE = 'http://127.0.0.1:4174';
const FEED = /\/api\/changes/;
const FEED_GLOB = '**/api/changes*';

/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let user;

test.beforeAll(async ({ browser }) => {
  user = await newUserContext(browser, BASE, { ...testUser('sync-err', 'Erik Fehler'), code: CODE });
});
test.afterAll(async () => {
  await user?.context.close();
});
test.afterEach(async () => {
  await user.context.setOffline(false);
  await user.page.unrouteAll({ behavior: 'ignoreErrors' });
  await user.page.evaluate(() => window.localStorage.removeItem('join.autoRefresh'));
});

const banner = (page) => page.locator('[data-sync-banner]');
const bannerButton = (page) => banner(page).locator('[data-action="sync-refresh"]');
const line = (page) => page.locator('[data-sync-line]');

async function open(path = '/board', page = user.page) {
  await page.goto(path);
  await booted(page);
}

/** Merkt jeden Text, der in der Live-Region erscheint. */
const watchAnnouncer = (page) => page.evaluate(() => {
  window.__said = [];
  const region = document.getElementById('announcer');
  new MutationObserver(() => { if (region.textContent) window.__said.push(region.textContent); })
    .observe(region, { childList: true, subtree: true, characterData: true });
});
/** Hängt die Region des offenen Dialogs an denselben Mitschnitt (D-06). */
const watchDialog = (page) => page.evaluate(async () => {
  const { ensureDialogAnnouncer } = await import('/src/ui/announcer.js');
  const region = ensureDialogAnnouncer(/** @type {HTMLDialogElement} */ (document.querySelector('dialog[open]')));
  new MutationObserver(() => { if (region.textContent) window.__said.push(region.textContent); })
    .observe(region, { childList: true, subtree: true, characterData: true });
});
const said = (page, text) => page.evaluate((text) => window.__said.filter((s) => s === text).length, text);

/** Ein Abruf, der im Netz scheitert bzw. beantwortet wird; erst danach geht es weiter. */
async function pollAndWait(page, event = 'requestfailed') {
  const done = page.waitForEvent(event, (r) => FEED.test(r.url()));
  await triggerPoll(page);
  await done;
}

const answer = (status, headers = {}) => (route) => route.fulfill({
  status, headers, contentType: 'application/json', body: '{"error":{"code":"X"}}',
});

test('offline: Banner nach zwei Netzfehlern, je eine Ansage, Entwarnung beim ersten Erfolg', async () => {
  const { page } = user;
  await open();
  await expect(banner(page)).toBeHidden();
  await expect(line(page)).toContainText(de['sync.line.updated'].split('{time}')[0]);
  await watchAnnouncer(page);
  await page.route(FEED_GLOB, (route) => route.abort());
  await pollAndWait(page);
  await pollAndWait(page);
  await expect(banner(page)).toBeVisible();
  await expect(banner(page)).toContainText(de['sync.banner.offline']);
  await expect.poll(() => said(page, de['sync.banner.offline'])).toBe(1);
  await pollAndWait(page);
  // Der vierte Abruf startet erst, wenn der dritte Fehler verarbeitet ist.
  await pollAndWait(page);
  await flushAnnouncements(page);
  expect(await said(page, de['sync.banner.offline'])).toBe(1);
  await page.unroute(FEED_GLOB);
  await triggerPoll(page);
  await expect(banner(page)).toBeHidden();
  await expect.poll(() => said(page, de['sync.announce.restored'])).toBe(1);
  await pollRounds(page);
  await flushAnnouncements(page);
  expect(await said(page, de['sync.announce.restored'])).toBe(1);
});

test('offline-Ereignis: Banner sofort; bei offenem Dialog wartet die Ansage bis zum Schließen', async () => {
  const { page, context } = user;
  await open();
  await watchAnnouncer(page);
  await page.locator('[data-action="new-task"]').click();
  await expect(page.locator('#task-dialog')).toBeVisible();
  await context.setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await expect(banner(page)).toBeVisible();
  // Die Marke landet in der Dialog-Region; eine nicht zurückgehaltene Ansage stünde vorher dort.
  await watchDialog(page);
  await flushAnnouncements(page);
  expect(await said(page, de['sync.banner.offline'])).toBe(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('#task-dialog')).toBeHidden();
  await expect.poll(() => said(page, de['sync.banner.offline'])).toBe(1);
  await context.setOffline(false);
  await expect(banner(page)).toBeHidden();
});

test('Serverfehler: zwei 503 zeigen den Server-Banner; Banner-Button wiederholt und gibt den Fokus weiter', async () => {
  const { page } = user;
  await page.setViewportSize({ width: 375, height: 812 });
  await open();
  await watchAnnouncer(page);
  await page.route(FEED_GLOB, answer(503));
  await pollAndWait(page, 'requestfinished');
  await pollAndWait(page, 'requestfinished');
  await expect(banner(page)).toContainText(de['sync.banner.server']);
  await expect.poll(() => said(page, de['sync.banner.server'])).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await bannerButton(page).click();
  await expect.poll(() => said(page, de['sync.banner.server'])).toBe(2);
  await expect(bannerButton(page)).toBeFocused();
  await page.unroute(FEED_GLOB);
  await bannerButton(page).click();
  await expect(banner(page)).toBeHidden();
  await expect(page.locator('#sync-button')).toBeFocused();
  await expect.poll(() => said(page, de['sync.announce.refreshed'])).toBe(1);
  await page.setViewportSize({ width: 1280, height: 800 });
});

test('429: Banner sofort mit Wartezeit aus Retry-After, Button gesperrt', async () => {
  const { page } = user;
  await open();
  await page.route(FEED_GLOB, answer(429, { 'retry-after': '30' }));
  await pollAndWait(page, 'requestfinished');
  await expect(banner(page)).toContainText('30 Sekunden');
  await expect(bannerButton(page)).toHaveAttribute('aria-disabled', 'true');
  const count = countRequests(page, FEED);
  await bannerButton(page).click({ force: true });
  await roundTrip(page);
  expect(count()).toBe(0);
});

test('Jetzt aktualisieren im Popover: Fokus bleibt, genau eine Ansage; Fehler zeigt den Banner sofort', async () => {
  const { page } = user;
  await open();
  await watchAnnouncer(page);
  await page.locator('#sync-button').click();
  const refresh = page.locator('#sync-menu [data-action="sync-refresh"]');
  await refresh.click();
  await expect.poll(() => said(page, de['sync.announce.refreshed'])).toBe(1);
  await expect(refresh).toBeFocused();
  await expect(refresh).not.toHaveAttribute('aria-busy', 'true');
  await flushAnnouncements(page);
  expect(await said(page, de['sync.announce.refreshed'])).toBe(1);
  await page.route(FEED_GLOB, (route) => route.abort());
  await refresh.click();
  await expect(banner(page)).toContainText(de['sync.banner.offline']);
  await expect.poll(() => said(page, de['sync.banner.offline'])).toBe(1);
});

test('Automatik aus: keine Abrufe, Tab-Abgleich, Einstellungen und Wiedereinschalten', async ({ browser }) => {
  test.setTimeout(90000);
  const { page, context } = user;
  // Vergleichs-Tab mit eigener Sitzung und eingeschalteter Automatik; sein Takt ersetzt feste Pausen.
  const control = await newUserContext(browser, BASE, { ...testUser('sync-takt', 'Tina Takt'), code: CODE });
  await open();
  const second = await context.newPage();
  // Der Anmelde-Marker liegt im sessionStorage des ersten Tabs.
  const marker = await page.evaluate(() => ({ ...sessionStorage }));
  await second.addInitScript((entries) => {
    for (const [key, value] of Object.entries(entries)) sessionStorage.setItem(key, value);
  }, marker);
  await open('/board', second);
  await expect(second.locator('#sync-button')).toHaveText(de['sync.button.on']);

  await page.locator('#sync-button').click();
  await page.getByRole('switch', { name: de['sync.auto.label'] }).uncheck();
  await expect(page.locator('#sync-button')).toHaveText(de['sync.button.off']);
  await expect(line(page)).toContainText(de['sync.line.off']);
  await expect(second.locator('#sync-button')).toHaveText(de['sync.button.off']);

  const count = countRequests(page, FEED);
  await page.evaluate(() => {
    window.dispatchEvent(new Event('focus'));
    window.dispatchEvent(new Event('online'));
  });
  await setHidden(page, true);
  await setHidden(page, false);
  await waitTakts(control.page);
  expect(count()).toBe(0);
  await page.locator('#sync-menu [data-action="sync-refresh"]').click();
  await expect(page.locator('#announcer')).toContainText(de['sync.announce.refreshed']);
  expect(count()).toBe(1);

  const settings = await context.newPage();
  await settings.addInitScript((entries) => {
    for (const [key, value] of Object.entries(entries)) sessionStorage.setItem(key, value);
  }, marker);
  await open('/settings', settings);
  await expect(settings.locator('#sync-section')).toBeVisible();
  await expect(settings.locator('#settings-auto-refresh')).not.toBeChecked();
  await expect(settings.locator('#sync-section [data-switch-state]')).toHaveText(de['settings.state.off']);

  await setHidden(second, true);
  const secondCount = countRequests(second, FEED);
  const before = count();
  await page.getByRole('switch', { name: de['sync.auto.label'] }).check();
  await expect.poll(() => count() - before, { timeout: 1000 }).toBe(1);
  await expect(settings.locator('#settings-auto-refresh')).toBeChecked();
  await expect(second.locator('#sync-button')).toHaveText(de['sync.button.on']);
  // Derselbe Wert noch einmal: kein zusätzlicher Abruf.
  await page.evaluate(() => {
    window.joinSync.setEnabled(true);
    window.dispatchEvent(new StorageEvent('storage', { key: 'join.autoRefresh', newValue: 'on' }));
  });
  await roundTrip(page);
  expect(count() - before).toBe(1);
  await waitTakts(control.page);
  expect(secondCount()).toBe(0);
  await setHidden(second, false);
  await expect.poll(secondCount, { timeout: 1000 }).toBe(1);

  await settings.locator('#settings-auto-refresh').uncheck();
  await expect(page.locator('#sync-button')).toHaveText(de['sync.button.off']);
  await Promise.all([second.close(), settings.close(), control.context.close()]);
});

test('Übersicht: ohne Automatik bleibt Jetzt aktualisieren; nach dem Banner liegt der Fokus auf der h1', async () => {
  const { page } = user;
  await open('/dashboard');
  await page.evaluate(() => window.joinSync.setEnabled(false));
  await expect(line(page)).toContainText(de['sync.line.off']);
  await page.route(FEED_GLOB, (route) => route.abort());
  await line(page).locator('[data-action="sync-refresh"]').click();
  await expect(banner(page)).toContainText(de['sync.banner.offline']);
  await page.unroute(FEED_GLOB);
  await bannerButton(page).click();
  await expect(banner(page)).toBeHidden();
  await expect(page.locator('#greeting')).toBeFocused();
});

test('Lesefehler zeigt server.error.read', async () => {
  const { page } = user;
  const columns = await apiAs(user, 'GET', '/api/columns');
  const column = (columns.data ?? columns)[0];
  const task = (await apiAs(user, 'POST', '/api/tasks', { title: `Lesefehler ${RUN}`, columnId: column.id })).data;
  await page.route(new RegExp(`/api/tasks/${task.id}$`), (route) => route.abort());
  await open(`/board?task=${task.id}`);
  await expect(page.getByText(de['server.error.read'])).toBeVisible();
  await expect(page.getByText(de['server.error.unreachable'])).toHaveCount(0);
});

test('Boot-Fehler: gerahmte Meldung mit Erneut-versuchen-Button', async () => {
  const { page } = user;
  await open();
  await page.route(/\/api\/tasks(\?|$)/, (route) => route.abort());
  await page.goto('/board');
  const box = page.locator('.boot-error');
  await expect(box).toBeVisible();
  expect(await box.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe('2px');
  await expect(page.getByRole('button', { name: de['auth.error.retry'] })).toBeVisible();
});

test('401 aus dem Poll führt zur Anmeldung, ohne Banner und Fehleransage', async ({ browser }) => {
  const other = await newUserContext(browser, BASE, { ...testUser('sync-401', 'Ulla Ablauf'), code: CODE });
  const { page } = other;
  await open('/board', page);
  await page.evaluate(() => {
    const log = () => {
      const text = document.getElementById('announcer')?.textContent ?? '';
      const visible = !document.querySelector('[data-sync-banner]').hidden;
      if (text || visible) sessionStorage.setItem('__noise', `${visible} ${text}`);
    };
    new MutationObserver(log).observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
  });
  await page.route('**/api/auth/me', answer(401));
  await page.route(FEED_GLOB, (route) => route.fulfill({ status: 401, contentType: 'application/json', body: '{"error":{"code":"UNAUTHENTICATED"}}' }));
  await triggerPoll(page);
  await expect(page).toHaveURL(/\/login/);
  expect(await page.evaluate(() => sessionStorage.getItem('__noise'))).toBeNull();
  await other.context.close();
});

test('Gast: keine Sync-Anzeige und kein Abruf des Feeds', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: BASE, viewport: { width: 1280, height: 800 }, locale: 'de-DE' });
  const page = await context.newPage();
  const count = countRequests(page, FEED);
  await page.goto('/login');
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  await page.getByRole('button', { name: de['auth.guest'] }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await open('/board', page);
  await expect(page.locator('#sync-button')).toBeHidden();
  await expect(line(page)).toBeHidden();
  await expect(banner(page)).toBeHidden();
  await triggerPoll(page);
  await roundTrip(page);
  expect(count()).toBe(0);
  await context.close();
});
