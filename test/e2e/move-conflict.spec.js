// Konflikt, Fremdlöschung und Serialisierung beim Verschieben (SYNC-03, SYNC-07), lokal mit IndexedDB:
// Die Datenbank wird an der Repository-Schicht vorbei geändert, das Board erfährt davon nichts.
import { test, expect } from '@playwright/test';
import { clearAll, guestBoard, cardOrder, columnIds } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await guestBoard(page);
});

const menu = (page) => page.locator('#move-menu');
const toasts = (page) => page.locator('#toasts');

/** Ändert einen Datensatz direkt in IndexedDB; ohne patch wird er gelöscht. */
function tamper(page, store, id, patch) {
  return page.evaluate(async ({ store, id, patch }) => {
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open('join-guest');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    await new Promise((res, rej) => {
      const tx = db.transaction(store, 'readwrite');
      const s = tx.objectStore(store);
      if (!patch) s.delete(id);
      else {
        const get = s.get(id);
        get.onsuccess = () => s.put({ ...get.result, ...patch, version: get.result.version + 1 });
      }
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  }, { store, id, patch });
}

async function firstCard(page) {
  const ids = await columnIds(page);
  const order = await cardOrder(page);
  return { ids, order, id: order[ids[0]][0] };
}

async function moveByMenu(page, id, column) {
  await page.locator(`li[data-task-id="${id}"] .card-menu-btn`).click();
  await menu(page).getByRole('menuitem', { name: column }).click();
}

test('schnelle Folgen auf derselben Karte erzeugen keinen Schein-Konflikt', async ({ page }) => {
  const { id, ids } = await firstCard(page);
  const results = await page.evaluate(async ({ id, to }) => {
    const { mover, repo } = window.joinBoard;
    const original = repo.moveTask.bind(repo);
    repo.moveTask = async (...args) => { await new Promise((r) => setTimeout(r, 150)); return original(...args); };
    const step = (columnId) => mover.applyMove(id, { columnId, index: 0 },
      { origin: mover.captureOrigin(document.querySelector(`li[data-task-id="${id}"]`)), source: 'keyboard', focus: 'link' });
    const first = step(to[0]);
    await new Promise((r) => setTimeout(r, 30));
    return Promise.all([first, step(to[1])]);
  }, { id, to: [ids[1], ids[2]] });
  expect(results).toEqual(['moved', 'moved']);
  await expect(toasts(page)).not.toContainText('inzwischen geändert');
  const after = await cardOrder(page);
  expect(after[ids[2]][0]).toBe(id);
  expect(after[ids[0]]).not.toContain(id);
});

test('Versionskonflikt: neu laden, Fokus auf der Karte, Meldung genau einmal', async ({ page }) => {
  const { id, ids } = await firstCard(page);
  await tamper(page, 'tasks', id, { title: 'Fremd geändert' });
  await moveByMenu(page, id, 'In Arbeit');
  await expect(toasts(page).getByText('die Aufgabe wurde inzwischen geändert')).toHaveCount(1);
  await expect(page.locator(`li[data-task-id="${id}"] a`)).toBeFocused();
  await expect(page.locator(`li[data-task-id="${id}"] a`)).toContainText('Fremd geändert');
  expect((await cardOrder(page))[ids[0]]).toContain(id);
  // Nach dem Neuladen gilt die neue version.
  await moveByMenu(page, id, 'In Arbeit');
  await expect.poll(async () => (await cardOrder(page))[ids[1]]).toContain(id);
});

test('gelöschte Aufgabe: neu laden, Meldung, Fokus im Board', async ({ page }) => {
  const { id } = await firstCard(page);
  await tamper(page, 'tasks', id);
  await moveByMenu(page, id, 'In Arbeit');
  await expect(toasts(page)).toContainText('Diese Aufgabe wurde bereits von jemand anderem gelöscht.');
  await expect(page.locator(`li[data-task-id="${id}"]`)).toHaveCount(0);
  await expect(page.locator('.board :focus')).toHaveCount(1);
});

test('Konflikt im Task-Dialog: Hinweis steht im Dialog', async ({ page }) => {
  const { id } = await firstCard(page);
  await page.locator(`li[data-task-id="${id}"] a`).click();
  const dlg = page.locator('#task-dialog');
  await expect(dlg).toHaveAttribute('open', '');
  await tamper(page, 'tasks', id, { title: 'Fremd geändert' });
  await dlg.locator('[data-action="move-task"]').click();
  await menu(page).getByRole('menuitem', { name: 'In Arbeit' }).click();
  await expect(dlg.locator('[data-notice="server"]')).toContainText('inzwischen geändert');
  await expect(toasts(page)).not.toContainText('inzwischen geändert');
});

test('gelöschte Spalte beim Umbenennen: Meldung und Neuladen', async ({ page }) => {
  const ids = await columnIds(page);
  await tamper(page, 'columns', ids[1]);
  await page.locator(`[data-column-menu="${ids[1]}"]`).click();
  await page.locator(`section.column[data-column-id="${ids[1]}"] [data-column-action="rename"]`).click();
  await page.locator('#column-rename-input').fill('Neu');
  await page.locator('#column-rename-dialog [data-apply]').click();
  await expect(toasts(page)).toContainText('Diese Spalte wurde bereits von jemand anderem gelöscht.');
  await expect(page.locator(`section.column[data-column-id="${ids[1]}"]`)).toHaveCount(0);
  await expect(page.locator(`[data-column-menu="${ids[0]}"]`)).toBeFocused();
});

test('gelöschtes Label im Verwalten-Dialog: Hinweis im Dialog, Fokus bleibt darin', async ({ page }) => {
  await page.locator('[data-action="manage-labels"]').first().click();
  const dlg = page.locator('#labels-dialog');
  await expect(dlg).toHaveAttribute('open', '');
  const rows = dlg.locator('.label-row');
  const count = await rows.count();
  const labelId = await rows.first().getAttribute('data-label-id');
  await tamper(page, 'labels', labelId);
  await rows.first().locator('input[type="text"]').fill('Anders');
  await rows.first().locator('input[type="text"]').press('Tab');
  await expect(dlg.locator('[data-notice="server"]')).toContainText('Dieses Label wurde bereits');
  await expect(rows).toHaveCount(count - 1);
  await expect(dlg.locator(':focus')).toHaveCount(1);
});
