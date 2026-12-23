import { test, expect } from '@playwright/test';
import { clearAll, guestBoard, cardOrder, columnIds } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await guestBoard(page);
});

const btnOf = (page, id) => page.locator(`li[data-task-id="${id}"] .card-menu-btn`);
const menu = (page) => page.locator('#move-menu');

async function firstCard(page, col = 0) {
  const ids = await columnIds(page);
  const order = await cardOrder(page);
  return { ids, order, id: order[ids[col]][0] };
}

test('Tab-Reihenfolge: Link, dann Menü-Knopf mit Label', async ({ page }) => {
  const { id } = await firstCard(page);
  await page.locator(`li[data-task-id="${id}"] a`).focus();
  await page.keyboard.press('Tab');
  const b = btnOf(page, id);
  await expect(b).toBeFocused();
  await expect(b).toHaveAttribute('aria-label', /^Aufgabe .+: Aktionen$/);
});

test('Zielgröße 40 px Desktop und 44 px mobil', async ({ page }) => {
  const { id } = await firstCard(page);
  let box = await btnOf(page, id).boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(40);
  expect(box.height).toBeGreaterThanOrEqual(40);
  await page.setViewportSize({ width: 390, height: 800 });
  box = await btnOf(page, id).boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
});

test('Menü per Enter: Fokus, aktuelle Spalte und Rand deaktiviert', async ({ page }) => {
  const { id } = await firstCard(page);
  await btnOf(page, id).focus();
  await page.keyboard.press('Enter');
  await expect(menu(page)).toBeVisible();
  await expect(menu(page)).toHaveAttribute('role', 'menu');
  const cur = menu(page).locator('[data-move-column][aria-disabled="true"]');
  await expect(cur).toContainText('(aktuell)');
  await expect(menu(page).locator('[data-move="up"]')).toHaveAttribute('aria-disabled', 'true');
  await expect(menu(page).locator('[data-move-column]:not([aria-disabled])').first()).toBeFocused();
});

test('Pfeiltasten, Home, End und Esc mit Fokus-Rückgabe', async ({ page }) => {
  const { id } = await firstCard(page);
  await btnOf(page, id).focus();
  await page.keyboard.press('Enter');
  const all = menu(page).locator('.menu-item');
  await page.keyboard.press('End');
  await expect(all.last()).toBeFocused();
  await page.keyboard.press('Home');
  await expect(all.first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(all.nth(1)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu(page)).toBeHidden();
  await expect(btnOf(page, id)).toBeFocused();
});

test('Auswahl verschiebt, fokussiert Knopf, Toast und Undo', async ({ page }) => {
  const { id, ids, order } = await firstCard(page);
  await btnOf(page, id).click();
  await menu(page).getByRole('menuitem', { name: 'In Arbeit' }).click();
  await expect(menu(page)).toBeHidden();
  await expect(page.locator('#toasts')).toContainText('Aufgabe in In Arbeit verschoben.');
  const after = await cardOrder(page);
  expect(after[ids[1]].at(-1)).toBe(id);
  await expect(btnOf(page, id)).toBeFocused();
  await page.locator('#toasts').getByRole('button', { name: 'Rückgängig' }).click();
  await expect.poll(() => cardOrder(page)).toEqual(order);
});

test('Nach unten tauscht ohne Toast und kündigt an', async ({ page }) => {
  const ids = await columnIds(page);
  const order = await cardOrder(page);
  const col = ids.find((c) => order[c].length >= 2);
  const [a, b] = order[col];
  await btnOf(page, a).click();
  await menu(page).locator('[data-move="down"]').click();
  await expect(page.locator('#announcer')).toContainText('abgelegt');
  await expect.poll(async () => (await cardOrder(page))[col].slice(0, 2)).toEqual([b, a]);
  await expect(page.locator('#toasts .toast')).toHaveCount(0);
});

test('aria-disabled Eintrag bewirkt nichts', async ({ page }) => {
  const { id, order } = await firstCard(page);
  await btnOf(page, id).click();
  await menu(page).locator('[data-move="up"]').click({ force: true });
  await menu(page).locator('[data-move-column][aria-disabled="true"]').click({ force: true });
  await expect(menu(page)).toBeVisible();
  expect(await cardOrder(page)).toEqual(order);
});

test('Dialog: Verschieben bleibt im Dialog, Fokus am Button', async ({ page }) => {
  const { id, ids } = await firstCard(page);
  await page.locator(`li[data-task-id="${id}"] a`).click();
  const dlg = page.locator('#task-dialog');
  await expect(dlg).toHaveAttribute('open', '');
  await dlg.getByRole('button', { name: 'Verschieben nach …' }).click();
  await expect(menu(page)).toBeVisible();
  await menu(page).getByRole('menuitem', { name: 'In Arbeit' }).click();
  await expect(dlg).toHaveAttribute('open', '');
  await expect(dlg.locator('.task-facts')).toContainText('In Arbeit');
  await expect(dlg.locator('[data-action="move-task"]')).toBeFocused();
  await dlg.getByRole('button', { name: 'Schließen' }).first().click();
  expect((await cardOrder(page))[ids[1]]).toContain(id);
});

test('Esc im Menü im Dialog schließt nur das Menü', async ({ page }) => {
  const { id } = await firstCard(page);
  await page.locator(`li[data-task-id="${id}"] a`).click();
  const dlg = page.locator('#task-dialog');
  await dlg.locator('[data-action="move-task"]').click();
  await expect(menu(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu(page)).toBeHidden();
  await expect(dlg).toHaveAttribute('open', '');
  await expect(dlg.locator('[data-action="move-task"]')).toBeFocused();
});

test('Verschiebung per Menü ist nach Reload persistent', async ({ page }) => {
  const { id } = await firstCard(page);
  await btnOf(page, id).click();
  await menu(page).getByRole('menuitem', { name: 'Warten auf Feedback' }).click();
  await expect(page.locator('#toasts')).toContainText('verschoben');
  const after = await cardOrder(page);
  await page.reload();
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  expect(await cardOrder(page)).toEqual(after);
});

test('Speicherfehler rollt zurück und zeigt Fehler-Toast', async ({ page }) => {
  const { id, order } = await firstCard(page);
  await page.evaluate(() => { window.joinBoard.repo.moveTask = async () => { throw new Error('boom'); }; });
  await btnOf(page, id).click();
  await menu(page).getByRole('menuitem', { name: 'In Arbeit' }).click();
  await expect(page.locator('#toasts')).toContainText('konnte nicht verschoben werden');
  expect(await cardOrder(page)).toEqual(order);
});

test('WR-06: Verschieben ohne gerenderte Karte gibt einen Hinweis', async ({ page }) => {
  const { id } = await firstCard(page);
  await page.evaluate((taskId) => {
    document.querySelector(`li[data-task-id="${taskId}"]`)?.remove();
    window.joinBoard.moveMenu.open(taskId, document.body);
  }, id);
  await expect(page.locator('#announcer')).toContainText('nicht sichtbar');
  await expect(menu(page)).toBeHidden();
});

test('WR-08: Tab aus dem Menü schließt es', async ({ page }) => {
  const { id } = await firstCard(page);
  await btnOf(page, id).focus();
  await page.keyboard.press('Enter');
  await expect(menu(page)).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(menu(page)).toBeHidden();
  await expect(btnOf(page, id)).toHaveAttribute('aria-expanded', 'false');
  // Fokus geht vom Auslöser aus weiter, nicht verloren.
  expect(await page.evaluate(() => document.activeElement !== document.body && !document.activeElement?.closest('#move-menu'))).toBe(true);
});
