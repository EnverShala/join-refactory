import { test, expect } from '@playwright/test';
import { clearAll, guestBoard } from './helpers.js';

// settled() heißt: Laden UND Neurendern nach Repository-Änderungen sind abgeschlossen.
// Die DOM-Prüfungen laufen bewusst synchron im selben evaluate, direkt nach settled().

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await guestBoard(page);
});

test('nach create und settled() steht die neue Karte sofort im DOM', async ({ page }) => {
  const present = await page.evaluate(async () => {
    const b = window.joinBoard;
    const cols = await b.repo.columns.list();
    const task = await b.repo.tasks.create({ title: 'Neue Karte', columnId: cols[0].id });
    await b.settled();
    return !!document.querySelector(`li[data-task-id="${task.id}"]`);
  });
  expect(present).toBe(true);
});

test('nach update und settled() zeigt die Karte sofort den neuen Titel', async ({ page }) => {
  const text = await page.evaluate(async () => {
    const b = window.joinBoard;
    const cols = await b.repo.columns.list();
    const task = await b.repo.tasks.create({ title: 'Alter Titel', columnId: cols[0].id });
    await b.settled();
    await b.repo.tasks.update(task.id, { title: 'Neuer Titel', version: task.version });
    await b.settled();
    return document.querySelector(`li[data-task-id="${task.id}"] .card-title`)?.textContent ?? '';
  });
  expect(text).toContain('Neuer Titel');
});

test('mehrere Änderungen hintereinander sind nach einem settled() alle sichtbar', async ({ page }) => {
  const present = await page.evaluate(async () => {
    const b = window.joinBoard;
    const cols = await b.repo.columns.list();
    const ids = [];
    for (const title of ['Eins', 'Zwei', 'Drei']) {
      ids.push((await b.repo.tasks.create({ title, columnId: cols[0].id })).id);
    }
    await b.settled();
    return ids.map((id) => !!document.querySelector(`li[data-task-id="${id}"]`));
  });
  expect(present).toEqual([true, true, true]);
});
