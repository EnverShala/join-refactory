import { test, expect } from '@playwright/test';
import { clearAll, waitReady } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await waitReady(page);
  await page.getByRole('button', { name: 'Als Gast fortfahren' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/board');
  await expect(page.locator('.board')).not.toHaveAttribute('aria-busy', 'true');
});

const done = (page) => page.locator('section.column[data-done]');
const arch = (page) => page.locator('dialog.archive-dialog');

async function archiveAll(page) {
  await done(page).locator('[data-column-menu]').click();
  await page.locator('[data-action="archive-done"]').click();
  // archiveAllDone schreibt Task für Task: Erst mit leerer Erledigt-Spalte ist alles archiviert,
  // sonst bricht eine sofortige Navigation die Schleife ab (Rennen im Test, nicht in der App).
  await expect(done(page).locator('li[data-task-id]')).toHaveCount(0);
}

/** Gespeicherte Aufgaben in der Gast-Datenbank. */
const storedTasks = (page) => page.evaluate(() => new Promise((resolve, reject) => {
  const open = indexedDB.open('join-guest');
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const count = open.result.transaction('tasks').objectStore('tasks').count();
    count.onsuccess = () => { open.result.close(); resolve(count.result); };
  };
}));

test('Alle Erledigten archivieren mit Undo', async ({ page }) => {
  const before = await done(page).locator('li[data-task-id]').count();
  test.skip(before === 0, 'Demo-Board ohne erledigte Aufgaben');
  await archiveAll(page);
  await expect(done(page).locator('li[data-task-id]')).toHaveCount(0);
  await expect(page.locator('.toast').first()).toContainText(/archiviert/);
  await page.locator('.toast').first().getByRole('button', { name: 'Rückgängig' }).click();
  await expect(done(page).locator('li[data-task-id]')).toHaveCount(before);
});

test('Archiv per Button, Wiederherstellen, Zurück-Taste', async ({ page }) => {
  const before = await done(page).locator('li[data-task-id]').count();
  test.skip(before === 0, 'Demo-Board ohne erledigte Aufgaben');
  await archiveAll(page);
  await page.getByRole('button', { name: 'Archiv', exact: true }).click();
  await expect(arch(page)).toBeVisible();
  await expect(page).toHaveURL(/archive=1/);
  const rows = arch(page).locator('.archive-row');
  await expect(rows).toHaveCount(before);
  await rows.first().locator('[data-action="restore"]').click();
  await expect(rows).toHaveCount(before - 1);
  await expect(done(page).locator('li[data-task-id]')).toHaveCount(1);
  await page.goBack();
  await expect(arch(page)).toBeHidden();
});

test('Archiv per URL, Endgültig löschen entfernt nach Toast-Ende', async ({ page }) => {
  const before = await done(page).locator('li[data-task-id]').count();
  test.skip(before === 0, 'Demo-Board ohne erledigte Aufgaben');
  await archiveAll(page);
  await page.goto('/board?archive=1');
  await expect(arch(page)).toBeVisible();
  const rows = arch(page).locator('.archive-row');
  const stored = await storedTasks(page);
  await rows.first().locator('[data-action="delete-forever"]').click();
  await expect(rows).toHaveCount(before - 1);
  await page.keyboard.press('Escape');
  // Die verzögerte Löschung läuft asynchron an: Erst wenn sie gespeichert ist, darf navigiert werden.
  await expect.poll(() => storedTasks(page)).toBe(stored - 1);
  await page.goto('/board?archive=1');
  await expect(arch(page).locator('.archive-row')).toHaveCount(before - 1);
});

test('Leeres Archiv: das fokussierte Sprungziel hat keinen Rahmen', async ({ page }) => {
  await page.goto('/board?archive=1');
  const empty = arch(page).locator('[data-archive-empty]');
  await expect(empty).toBeVisible();
  await empty.focus();
  await expect(empty).toBeFocused();
  expect(await empty.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('none');
});

test('WR-10: Hinweis bei leerer Erledigt-Spalte hängt per aria-describedby am Menüeintrag', async ({ page }) => {
  if (await done(page).locator('li[data-task-id]').count()) {
    await archiveAll(page);
    await expect(done(page).locator('li[data-task-id]')).toHaveCount(0);
  }
  await done(page).locator('[data-column-menu]').click();
  const item = page.locator('[data-action="archive-done"]');
  await expect(item).toHaveAttribute('aria-disabled', 'true');
  await expect(item).toHaveAccessibleDescription('Keine erledigten Aufgaben.');
  const menu = done(page).locator('[role="menu"]');
  await expect(menu.locator('p:not([aria-hidden="true"])')).toHaveCount(0);
});
