/* global document, window, MutationObserver, getComputedStyle */
// Zwei Nutzer, ein Board (SYNC-04, SYNC-06): B sieht die Änderungen von A ohne Neuladen.
import { test, expect } from '@playwright/test';
import de from '../../src/i18n/de.js';
import { RUN, CODE, booted, newUserContext, testUser, apiAs, triggerPoll, setHidden, countRequests, pollRounds, waitTakts, flushAnnouncements } from './helpers.js';

test.describe.configure({ mode: 'serial' });

const BASE = 'http://127.0.0.1:4174';
const FEED = /\/api\/changes/;
/** Nur der Takt trägt einen Cursor; der Start-Cursor wird ohne since geholt. */
const POLL = /\/api\/changes\?since=/;

/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let a;
/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let b;

test.beforeAll(async ({ browser }) => {
  [a, b] = await Promise.all([
    newUserContext(browser, BASE, { ...testUser('sync-a', 'Anna Sync'), code: CODE }),
    newUserContext(browser, BASE, { ...testUser('sync-b', 'Bernd Sync'), code: CODE }),
  ]);
});
test.afterAll(async () => {
  await Promise.all([a?.context.close(), b?.context.close()]);
});

async function open(path) {
  await b.page.goto(path);
  await booted(b.page);
}

async function createTask(title) {
  const columns = await apiAs(a, 'GET', '/api/columns');
  const first = (columns.data ?? columns).slice().sort((x, y) => (x.order < y.order ? -1 : 1))[0];
  return (await apiAs(a, 'POST', '/api/tasks', { title, columnId: first.id })).data;
}

const card = (id) => b.page.locator(`li[data-task-id="${id}"] .card-task`);

/** Merkt jeden Text, der in der Live-Region erscheint. */
const watchAnnouncer = () => b.page.evaluate(() => {
  window.__said = [];
  const region = document.getElementById('announcer');
  new MutationObserver(() => { if (region.textContent) window.__said.push(region.textContent); })
    .observe(region, { childList: true, subtree: true, characterData: true });
});

test('neue Aufgabe erscheint ohne Neuladen, kurz hervorgehoben und genau einmal angesagt', async () => {
  await open('/board');
  await watchAnnouncer();
  const task = await createTask(`Sync neu ${RUN}`);
  await triggerPoll(b.page);
  await expect(card(task.id)).toContainText(`Sync neu ${RUN}`);
  await expect(card(task.id)).toHaveClass(/is-remote-changed/);
  await expect(card(task.id)).not.toHaveClass(/is-remote-changed/, { timeout: 3000 });
  const summaries = () => b.page.evaluate((prefix) => window.__said.filter((s) => s.startsWith(prefix)), de['sync.announce.board.other'].split('{n}')[0]);
  await expect.poll(summaries).toHaveLength(1);
  // Weitere Runden und eine Marke am Ende der Warteschlange: Eine zweite Sammelansage käme davor.
  await pollRounds(b.page);
  await flushAnnouncements(b.page);
  expect(await summaries()).toHaveLength(1);
});

test('verborgener Tab: keine Abrufe, bei Rückkehr sofort einer (setHidden)', async () => {
  await open('/board');
  await setHidden(b.page, true);
  const count = countRequests(b.page, FEED);
  await waitTakts(a.page);
  expect(count()).toBe(0);
  await setHidden(b.page, false);
  await expect.poll(count, { timeout: 1000 }).toBe(1);
});

test('verborgener Tab beim Laden: nur der Start-Cursor, kein Takt, bis der Tab sichtbar wird', async () => {
  const page = await b.context.newPage();
  // Der Anmelde-Marker liegt im sessionStorage des ersten Tabs.
  const marker = await b.page.evaluate(() => ({ ...window.sessionStorage }));
  await page.addInitScript((entries) => {
    for (const [key, value] of Object.entries(entries)) window.sessionStorage.setItem(key, value);
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
  }, marker);
  const all = countRequests(page, FEED);
  const polls = countRequests(page, POLL);
  await page.goto('/board');
  await booted(page);
  await waitTakts(a.page);
  expect(polls()).toBe(0);
  expect(all()).toBe(1);
  await setHidden(page, false);
  await expect.poll(polls, { timeout: 1000 }).toBe(1);
  await page.close();
});

test('reducedMotion: die Hervorhebung wird nicht überblendet', async () => {
  await b.page.emulateMedia({ reducedMotion: 'reduce' });
  await open('/board');
  const task = await createTask(`Sync ruhig ${RUN}`);
  await triggerPoll(b.page);
  await expect(card(task.id)).toHaveClass(/is-remote-changed/);
  const durations = await card(task.id).evaluate((el) => getComputedStyle(el).transitionDuration.split(',').map((d) => d.trim()));
  expect(durations.every((d) => d === '0s')).toBe(true);
  await b.page.emulateMedia({ reducedMotion: null });
});

test('Kontakte (/contacts): fremde Änderung aktualisiert und hebt die Zeile hervor', async () => {
  const contact = (await apiAs(a, 'POST', '/api/contacts', { name: `Kira Kontakt ${RUN}`, email: `kira-${RUN}@example.de` })).data;
  await open('/contacts');
  const row = b.page.locator(`a.contact-row[data-id="${contact.id}"]`);
  await expect(row).toContainText(`Kira Kontakt ${RUN}`);
  await apiAs(a, 'PATCH', `/api/contacts/${contact.id}`, { name: `Kira Neu ${RUN}`, version: contact.version });
  await triggerPoll(b.page);
  await expect(row).toContainText(`Kira Neu ${RUN}`);
  await expect(row).toHaveClass(/is-remote-changed/);
});

test('Übersicht (/dashboard): die Zahlen steigen ohne Neuladen', async () => {
  await open('/dashboard');
  const total = b.page.locator('.stats a.stat-tile[href="/board"] .stat-value');
  const before = Number(await total.textContent());
  await createTask(`Sync Zahl ${RUN}`);
  await triggerPoll(b.page);
  await expect(total).toHaveText(String(before + 1));
  await expect(b.page.locator('.is-remote-changed')).toHaveCount(0);
});

test('Einstellungen (/settings) fragen den Feed nicht ab', async () => {
  const count = countRequests(b.page, FEED);
  await open('/settings');
  await triggerPoll(b.page);
  await waitTakts(a.page);
  expect(count()).toBe(0);
});
