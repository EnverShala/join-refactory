/* global document, window */
// "Nichts springt" (SYNC-05): Fremde Änderungen warten auf Drag, Dialog und Eingaben; Fokus und Scroll bleiben.
import { test, expect } from '@playwright/test';
import de from '../../src/i18n/de.js';
import { RUN, CODE, booted, newUserContext, testUser, apiAs, triggerPoll, pollRounds } from './helpers.js';

test.describe.configure({ mode: 'serial' });

const BASE = 'http://127.0.0.1:4174';

/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let a;
/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let b;
/** @type {string[]} */
let columns;

test.beforeAll(async ({ browser }) => {
  [a, b] = await Promise.all([
    newUserContext(browser, BASE, { ...testUser('busy-a', 'Alba Busy'), code: CODE }),
    newUserContext(browser, BASE, { ...testUser('busy-b', 'Bodo Busy'), code: CODE }),
  ]);
  await b.page.goto('/board');
  await booted(b.page);
  columns = await b.page.locator('section.column').evaluateAll((els) => els.map((s) => s.dataset.columnId));
});
test.afterAll(async () => {
  await Promise.all([a?.context.close(), b?.context.close()]);
});
test.afterEach(async () => {
  await b.page.unrouteAll({ behavior: 'ignoreErrors' });
  await b.page.setViewportSize({ width: 1280, height: 800 });
});

const card = (id) => b.page.locator(`li[data-task-id="${id}"]`);
const link = (id) => card(id).locator('.card-title a');
const inColumn = (columnId, id) => b.page.locator(`ul.cards[data-column-id="${columnId}"] > li[data-task-id="${id}"]`);
const focusedCard = () => b.page.evaluate(() => document.activeElement?.closest('li[data-task-id]')?.getAttribute('data-task-id') ?? document.activeElement?.tagName);
const toast = (key) => b.page.locator('#toasts').getByText(de[key]);

const createTask = async (title, columnId = columns[0]) => (await apiAs(a, 'POST', '/api/tasks', { title, columnId })).data;
const rename = async (task, title) => (await apiAs(a, 'PATCH', `/api/tasks/${task.id}`, { title, version: task.version })).data;

/** B lädt das Board mit den bis dahin angelegten Aufgaben. */
async function reload() {
  await b.page.goto('/board');
  await booted(b.page);
}

async function grab(id) {
  await link(id).focus();
  await b.page.keyboard.press('Space');
  await expect(card(id)).toHaveAttribute('data-grabbed', '');
}

async function moveRight(id) {
  await grab(id);
  await b.page.keyboard.press('ArrowRight');
  await b.page.keyboard.press('Space');
}

/** Eine fremde Runde, die B vollständig übernimmt. */
async function appliedRound(label) {
  const other = await createTask(`Runde ${label} ${RUN}`, columns[2]);
  await triggerPoll(b.page);
  await expect(card(other.id)).toHaveCount(1);
}

test('Tippen im Quick-Add: Eingabe und Fokus bleiben, die Karte kommt nach dem Verlassen', async () => {
  await reload();
  await b.page.locator(`section[data-column-id="${columns[0]}"] .column-head [data-quick-open]`).click();
  const input = b.page.locator(`#quick-${columns[0]}`);
  await input.pressSequentially('Halb getippt');
  const task = await createTask(`Beim Tippen ${RUN}`);
  await pollRounds(b.page);
  await expect(input).toHaveValue('Halb getippt');
  await expect(input).toBeFocused();
  await expect(card(task.id)).toHaveCount(0);
  await b.page.keyboard.press('Tab');
  await expect(card(task.id)).toHaveCount(1);
});

test('offener Dialog: das Board dahinter bleibt, nach dem Schließen kommt die Karte', async () => {
  const own = await createTask(`Dialog offen ${RUN}`);
  await reload();
  await link(own.id).click();
  await expect(b.page.locator('#task-dialog')).toBeVisible();
  const task = await createTask(`Hinter dem Dialog ${RUN}`);
  await pollRounds(b.page);
  await expect(card(task.id)).toHaveCount(0);
  await b.page.locator('#task-dialog [data-action="close-task"]').click();
  await expect(card(task.id)).toHaveCount(1);
  await expect(link(own.id)).toBeFocused();
});

test('Tastatur-Drag: keine Neuzeichnung, nach dem Ablegen übernommen', async () => {
  const held = await createTask(`Aufgenommen ${RUN}`);
  const other = await createTask(`Daneben ${RUN}`);
  await reload();
  await grab(held.id);
  const node = await card(other.id).elementHandle();
  await rename(other, `Daneben neu ${RUN}`);
  await pollRounds(b.page);
  expect(await node.evaluate((el) => el.isConnected)).toBe(true);
  await expect(link(other.id)).toHaveText(`Daneben ${RUN}`);
  await b.page.keyboard.press('Space');
  await expect(link(other.id)).toHaveText(`Daneben neu ${RUN}`);
});

test('verzögerte Antwort: ein während des Ladens begonnener Drag verhindert den Tausch', async () => {
  const held = await createTask(`Spät aufgenommen ${RUN}`);
  const other = await createTask(`Langsam ${RUN}`);
  await reload();
  await b.page.route('**/api/tasks', async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  await rename(other, `Langsam neu ${RUN}`);
  const loading = b.page.waitForRequest((r) => /\/api\/tasks(\?|$)/.test(r.url()));
  const loaded = b.page.waitForResponse((r) => /\/api\/tasks(\?|$)/.test(r.url()));
  await triggerPoll(b.page);
  await loading;
  await grab(held.id);
  const node = await card(other.id).elementHandle();
  // Erst die verzögerte Antwort, dann weitere Runden: Die Seite hatte Gelegenheit zu tauschen.
  await (await loaded).finished();
  await pollRounds(b.page);
  expect(await node.evaluate((el) => el.isConnected)).toBe(true);
  await expect(link(other.id)).toHaveText(`Langsam ${RUN}`);
  await b.page.keyboard.press('Space');
  await expect(link(other.id)).toHaveText(`Langsam neu ${RUN}`);
});

for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
  test(`Fokus und scrollTop bleiben bei fremder Änderung (${viewport.width}px)`, async () => {
    const made = [];
    for (let i = 0; i < 8; i++) made.push(await createTask(`Scroll ${viewport.width}-${i} ${RUN}`, columns[1]));
    await b.page.setViewportSize(viewport);
    await reload();
    await link(made[7].id).focus();
    const positions = () => b.page.evaluate((id) => {
      const section = document.querySelector(`section.column[data-column-id="${id}"]`);
      return { section: section.scrollTop, list: section.querySelector('ul.cards').scrollTop, page: window.scrollY, board: document.querySelector('.board').scrollLeft };
    }, columns[1]);
    const before = await positions();
    expect(before.section + before.list + before.page).toBeGreaterThan(0);
    await rename(made[0], `Scroll neu ${viewport.width} ${RUN}`);
    await triggerPoll(b.page);
    await expect(link(made[0].id)).toHaveText(`Scroll neu ${viewport.width} ${RUN}`);
    expect(await focusedCard()).toBe(made[7].id);
    expect(await positions()).toEqual(before);
  });
}

test('fremd gelöschte fokussierte Karte: Fokus auf der Nachbarkarte, Ansage sync.focus.taskGone', async () => {
  const gone = await createTask(`Gleich weg ${RUN}`);
  await createTask(`Nachbar ${RUN}`);
  await reload();
  await link(gone.id).focus();
  await apiAs(a, 'DELETE', `/api/tasks/${gone.id}?version=${gone.version}`);
  await triggerPoll(b.page);
  await expect(card(gone.id)).toHaveCount(0);
  await expect.poll(() => b.page.evaluate(() => !!document.activeElement?.closest('li[data-task-id]'))).toBe(true);
  await expect(b.page.locator('#announcer')).toContainText(de['sync.focus.taskGone']);
});

test('Verschiebe-Konflikt nach übernommener fremder Runde: Rollback wird sichtbar getauscht', async () => {
  const first = await createTask(`Erst fremd ${RUN}`);
  const second = await createTask(`Dann Konflikt ${RUN}`);
  await reload();
  await rename(first, `Erst fremd neu ${RUN}`);
  await triggerPoll(b.page);
  await expect(link(first.id)).toHaveText(`Erst fremd neu ${RUN}`);
  // Der Takt soll die zweite Änderung nicht vorher übernehmen.
  await b.page.route('**/api/changes*', (route) => route.abort());
  await rename(second, `Konflikt fremd ${RUN}`);
  await moveRight(second.id);
  await expect(toast('move.error.conflict')).toHaveCount(1);
  await expect(link(second.id)).toHaveText(`Konflikt fremd ${RUN}`);
  await expect(inColumn(columns[0], second.id)).toHaveCount(1);
  await expect(link(second.id)).toBeFocused();
});

test('Spalten-Konflikt nach übernommener fremder Runde: "Stand laden" zeigt den neuen Titel auch hinter dem Dialog', async () => {
  await reload();
  await appliedRound('Spalte');
  await b.page.route('**/api/changes*', (route) => route.abort());
  const all = await apiAs(a, 'GET', '/api/columns');
  const column = (all.data ?? all).find((c) => c.id === columns[0]);
  const foreign = `Fremd ${RUN}`.slice(0, 30);
  const renamed = await apiAs(a, 'PATCH', `/api/columns/${column.id}`, { title: foreign, version: column.version });
  await b.page.locator(`[data-column-menu="${column.id}"]`).click();
  await b.page.locator('[data-column-action="rename"]:visible').click();
  const dialog = b.page.locator('#column-rename-dialog');
  await dialog.locator('#column-rename-input').fill('Meine Spalte');
  await dialog.getByRole('button', { name: de['column.rename.apply'] }).click();
  await expect(dialog.locator('[data-notice="server"]')).toContainText(de['server.conflict.column']);
  await dialog.getByRole('button', { name: de['conflict.load'] }).click();
  // "Stand laden" lädt das Board neu, auch hinter dem offenen Dialog.
  await expect(b.page.locator(`section[data-column-id="${column.id}"] .column-head h2`)).toContainText(foreign);
  await expect(dialog.locator('#column-rename-input')).toHaveValue(foreign);
  const version = (renamed.data ?? renamed).version;
  await apiAs(a, 'PATCH', `/api/columns/${column.id}`, { title: column.title, version });
});

test('eingereihtes Rückgängig: läuft nach der laufenden Verschiebung, nichts geht verloren', async () => {
  const one = await createTask(`Undo eins ${RUN}`);
  const two = await createTask(`Undo zwei ${RUN}`);
  await reload();
  await moveRight(one.id);
  const undo = b.page.locator('#toasts').getByRole('button', { name: de['move.undo'] });
  await expect(undo).toBeVisible();
  await expect.poll(async () => (await apiAs(a, 'GET', `/api/tasks/${one.id}`)).columnId).toBe(columns[1]);
  let started = 0;
  await b.page.route('**/api/tasks/*/move', async (route) => {
    started++;
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  await moveRight(two.id);
  await expect.poll(() => started).toBe(1);
  await undo.click();
  await expect.poll(async () => (await apiAs(a, 'GET', `/api/tasks/${one.id}`)).columnId, { timeout: 8000 }).toBe(columns[0]);
  expect((await apiAs(a, 'GET', `/api/tasks/${two.id}`)).columnId).toBe(columns[1]);
  await expect(inColumn(columns[0], one.id)).toHaveCount(1);
  await expect(inColumn(columns[1], two.id)).toHaveCount(1);
});
