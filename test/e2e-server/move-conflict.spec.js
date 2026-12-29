/* global document, requestAnimationFrame */
// Verschieben mit Versionskonflikt gegen den echten Server (SYNC-03, SYNC-07): Nutzer B ändert oder
// löscht per API, A hat das Board schon geladen und erfährt davon nichts.
import { test, expect } from '@playwright/test';
import de from '../../src/i18n/de.js';
import { RUN, CODE, booted, newUserContext, testUser } from './helpers.js';

test.describe.configure({ mode: 'serial' });

const BASE = 'http://127.0.0.1:4174';

/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let a;
/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let b;

test.beforeAll(async ({ browser }) => {
  [a, b] = await Promise.all([
    newUserContext(browser, BASE, { ...testUser('move-a', 'Mara Move'), code: CODE }),
    newUserContext(browser, BASE, { ...testUser('move-b', 'Boris Move'), code: CODE }),
  ]);
});
test.afterAll(async () => {
  await Promise.all([a?.context.close(), b?.context.close()]);
});
test.afterEach(async () => {
  await a.page.unrouteAll({ behavior: 'ignoreErrors' });
});

/** Schreibender API-Aufruf mit CSRF-Nachweis, wie ihn die App sendet. */
async function api(user, method, path, data = {}) {
  const res = await user.page.request.fetch(path, {
    method,
    headers: { origin: BASE, 'x-join-instance': crypto.randomUUID() },
    data: method === 'GET' ? undefined : data,
  });
  expect(res.ok(), `${method} ${path}: ${res.status()}`).toBe(true);
  return res.json();
}

const card = (page, id) => page.locator(`li[data-task-id="${id}"]`);
const link = (page, id) => card(page, id).locator('.card-title a');
const cardsOf = (page, columnId) => page.locator(`ul.cards[data-column-id="${columnId}"] > li[data-task-id]`);
const inColumn = (page, columnId, id) => cardsOf(page, columnId).and(card(page, id));
const columnIds = (page) => page.locator('section.column').evaluateAll((els) => els.map((s) => s.dataset.columnId));
const toast = (page, key) => page.locator('#toasts').getByText(de[key]);
const focusedCard = (page) => page.evaluate(() => document.activeElement?.closest('li[data-task-id]')?.getAttribute('data-task-id') ?? document.activeElement?.tagName);

/** A legt eine Aufgabe in der ersten Spalte an und hat das Board danach geladen. */
async function setup(title) {
  // A soll von fremden Änderungen nichts erfahren, also ruht der Takt des Feeds.
  await a.page.route(/\/api\/changes\?since=/, (route) => route.abort());
  await a.page.goto('/board');
  await booted(a.page);
  const columns = await columnIds(a.page);
  const { data } = await api(a, 'POST', '/api/tasks', { title, columnId: columns[0] });
  await a.page.reload();
  await booted(a.page);
  await expect(inColumn(a.page, columns[0], data.id)).toHaveCount(1);
  return { columns, id: data.id, version: data.version };
}

const changeByB = (task) => api(b, 'PATCH', `/api/tasks/${task.id}`, { title: `Fremd geändert ${RUN}`, version: task.version });

async function moveRightByKeyboard(page, id) {
  await link(page, id).focus();
  await page.keyboard.press('Space');
  await expect(card(page, id)).toHaveAttribute('data-grabbed', '');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
}

async function dragTo(page, id, columnId) {
  const from = await card(page, id).locator('.card-task').boundingBox();
  const to = await page.locator(`ul.cards[data-column-id="${columnId}"]`).boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + 20, { steps: 12 });
  // zwei Frames, damit der rAF-Loop das Ziel verarbeitet
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.mouse.up();
}

/** Rollback auf den Serverstand, Ansage genau einmal, Fokus auf derselben Karte. */
async function expectConflict(task) {
  await expect(toast(a.page, 'move.error.conflict')).toHaveCount(1);
  await expect(link(a.page, task.id)).toHaveText(`Fremd geändert ${RUN}`);
  await expect(inColumn(a.page, task.columns[0], task.id)).toHaveCount(1);
  await expect(link(a.page, task.id)).toBeFocused();
  expect(await focusedCard(a.page)).toBe(task.id);
  await expect(toast(a.page, 'move.error.conflict')).toHaveCount(1);
  expect((await api(a, 'GET', `/api/tasks/${task.id}`)).columnId).toBe(task.columns[0]);
}

test('Tastatur: fremd geänderte Version führt zu Rollback, Neuladen und move.error.conflict', async () => {
  const task = await setup(`Konflikt Tastatur ${RUN}`);
  await changeByB(task);
  await moveRightByKeyboard(a.page, task.id);
  await expectConflict(task);
});

test('Drag: fremd geänderte Version führt zu Rollback, Neuladen und move.error.conflict', async () => {
  const task = await setup(`Konflikt Drag ${RUN}`);
  await changeByB(task);
  await dragTo(a.page, task.id, task.columns[1]);
  await expectConflict(task);
});

test('viermal Tastatur-Verschieben direkt nacheinander: kein Schein-Konflikt, version + 4', async () => {
  const task = await setup(`Schnelle Tastatur ${RUN}`);
  await link(a.page, task.id).focus();
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowRight']) {
    // Während eines laufenden Schreibvorgangs ist Greifen gesperrt: so früh wie möglich erneut greifen.
    await expect(async () => {
      await a.page.keyboard.press('Space');
      await expect(card(a.page, task.id)).toHaveAttribute('data-grabbed', '', { timeout: 50 });
    }).toPass({ intervals: [10] });
    await a.page.keyboard.press(key);
    await a.page.keyboard.press('Space');
  }
  await expect.poll(async () => (await api(a, 'GET', `/api/tasks/${task.id}`)).version).toBe(task.version + 4);
  await expect(toast(a.page, 'move.error.conflict')).toHaveCount(0);
  await a.page.reload();
  await booted(a.page);
  await expect(inColumn(a.page, task.columns[2], task.id)).toHaveCount(1);
});

test('vier Menü-Verschiebungen per Tastatur, während die erste noch läuft: nacheinander und ohne Konflikt', async () => {
  const task = await setup(`Schnelles Menü ${RUN}`);
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const sent = [];
  await a.page.route('**/api/tasks/*/move', async (route) => {
    sent.push(route.request().postDataJSON().version);
    await gate;
    await route.continue();
  });
  for (const target of [1, 2, 1, 2]) {
    const title = await a.page.locator(`section.column[data-column-id="${task.columns[target]}"] .column-head h2`).textContent();
    await card(a.page, task.id).locator('.card-menu-btn').focus();
    await a.page.keyboard.press('Enter');
    await a.page.locator('#move-menu').getByRole('menuitem', { name: title.trim() }).focus();
    await a.page.keyboard.press('Enter');
    await expect(inColumn(a.page, task.columns[target], task.id)).toHaveCount(1);
  }
  expect(sent).toEqual([task.version]);
  release();
  await expect.poll(async () => (await api(a, 'GET', `/api/tasks/${task.id}`)).version).toBe(task.version + 4);
  // Jeder Auftrag liest die Version erst, wenn der vorige beantwortet ist.
  expect(sent).toEqual([0, 1, 2, 3].map((n) => task.version + n));
  await expect(toast(a.page, 'move.error.conflict')).toHaveCount(0);
  await a.page.reload();
  await booted(a.page);
  await expect(inColumn(a.page, task.columns[2], task.id)).toHaveCount(1);
});

test('von B gelöschte Karte: A erhält server.gone.task, der Fokus bleibt im Board', async () => {
  const task = await setup(`Fremd weg ${RUN}`);
  await api(b, 'DELETE', `/api/tasks/${task.id}?version=${task.version}`);
  await moveRightByKeyboard(a.page, task.id);
  await expect(toast(a.page, 'server.gone.task')).toHaveCount(1);
  await expect(card(a.page, task.id)).toHaveCount(0);
  await expect.poll(() => a.page.evaluate(() => !!document.activeElement?.closest('.board'))).toBe(true);
});
