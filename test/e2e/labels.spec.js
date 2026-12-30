import { test, expect } from '@playwright/test';
import { guestBoard, clearAll } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await guestBoard(page);
});

const dlg = (page) => page.locator('dialog.labels-dialog[open]');
const openManage = (page) => page.locator('.board-toolbar [data-action="manage-labels"]').click();

async function addLabel(page, name, color) {
  await dlg(page).locator('#label-new-name').fill(name);
  if (color) await dlg(page).locator(`.label-create input[value="${color}"]`).check({ force: true });
  await dlg(page).getByRole('button', { name: 'Label anlegen' }).click();
}

test('Label mit Farbe Violett anlegen', async ({ page }) => {
  await openManage(page);
  await addLabel(page, 'Release', 'violet');
  const row = dlg(page).locator('.label-row').filter({ hasText: 'Release' });
  await expect(row.locator('.label-pill[data-color="violet"]')).toBeVisible();
});

test('Doppelter Name zeigt Feldfehler', async ({ page }) => {
  await openManage(page);
  await addLabel(page, 'Release', 'violet');
  await addLabel(page, 'release');
  await expect(dlg(page).locator('#label-new-name')).toHaveAttribute('aria-invalid', 'true');
  await expect(dlg(page).locator('.field-error')).toBeVisible();
});

test('Umbenennen per Feld und Tab speichert mit Ansage', async ({ page }) => {
  await openManage(page);
  await addLabel(page, 'Release', 'violet');
  const target = dlg(page).locator('.label-row').filter({ hasText: 'Release' }).locator('input[type="text"]');
  await target.fill('Launch');
  await target.press('Tab');
  // Auch das Anlegen sagt "… gespeichert" an: erst die Ansage zum neuen Namen belegt das Umbenennen.
  await expect(dlg(page).locator('[role="status"]:not(.toast-region):not([data-announcer])')).toContainText('Label Launch gespeichert');
  await page.keyboard.press('Escape');
  await page.reload();
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  await openManage(page);
  await expect.poll(() => dlg(page).locator('.label-row input[type="text"]').evaluateAll((els) => els.map((e) => e.value))).toContain('Launch');
});

test('Farbwechsel per Pfeiltaste speichert', async ({ page }) => {
  await openManage(page);
  await addLabel(page, 'Release', 'violet');
  const row = dlg(page).locator('.label-row').filter({ hasText: 'Release' });
  await row.locator('input[type="radio"]:checked').focus();
  await page.keyboard.press('ArrowRight');
  await expect(dlg(page).locator('[role="status"]:not(.toast-region):not([data-announcer])')).toContainText('gespeichert');
  await expect(row.locator('.label-pill')).not.toHaveAttribute('data-color', 'violet');
});

test('Karte zeigt Label-Pille, Löschen mit Bestätigung entfernt sie', async ({ page }) => {
  await openManage(page);
  await addLabel(page, 'Release', 'violet');
  await page.keyboard.press('Escape');
  await page.locator('[data-action="new-task"]').first().click();
  await page.locator('#title').fill('Mit Label');
  await page.locator('.task-form .label-pill', { hasText: 'Release' }).click();
  await page.locator('.task-form button[type="submit"]').click();
  await expect(page.locator('.card-task .label-pill', { hasText: 'Release' })).toBeVisible();

  await openManage(page);
  await dlg(page).locator('.label-row').filter({ hasText: 'Release' }).locator('[data-action="label-delete"]').click();
  const confirm = page.locator('dialog.labels-confirm[open]');
  await expect(confirm).toContainText('1 Aufgabe');
  await expect(confirm.getByRole('button', { name: 'Label behalten' })).toBeFocused();
  await confirm.getByRole('button', { name: 'Label löschen' }).click();
  await expect(dlg(page).locator('#label-new-name')).toBeFocused(); // WR-08
  await page.keyboard.press('Escape');
  await expect(page.locator('.card-task .label-pill', { hasText: 'Release' })).toHaveCount(0);
});

test('Im Task-Formular Labels verwalten, Auswahl bleibt, Fokus zurück', async ({ page }) => {
  await page.locator('[data-action="new-task"]').first().click();
  await page.locator('#title').fill('Formular');
  const first = page.locator('.task-form [name="labelIds"]').first();
  await first.check();
  const chosenId = await first.getAttribute('value'); // stabil, die Liste wird nach dem Anlegen neu sortiert
  const chosen = page.locator(`.task-form [name="labelIds"][value="${chosenId}"]`);
  const btn = page.locator('.task-form [data-action="manage-labels"]');
  await btn.click();
  await addLabel(page, 'Neu', 'teal');
  await page.keyboard.press('Escape');
  await expect(page.locator('.task-form .label-pill', { hasText: 'Neu' })).toBeVisible();
  await expect(chosen).toBeChecked();
  await expect(page.locator('.task-form [data-action="manage-labels"]')).toBeFocused();
});

test('Farbfelder sind mindestens 24px groß und beschriftet', async ({ page }) => {
  await openManage(page);
  const swatches = dlg(page).locator('.label-create .label-swatch');
  await expect(swatches).toHaveCount(10);
  for (const s of await swatches.all()) {
    const box = await s.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(24);
    expect(box.height).toBeGreaterThanOrEqual(24);
    await expect(s.locator('input')).toHaveAttribute('aria-label', /.+/);
  }
});

test('WR-05: Label im offenen Bearbeiten-Dialog löschen, Speichern ohne Konflikt', async ({ page }) => {
  await openManage(page);
  await addLabel(page, 'Release', 'violet');
  await page.keyboard.press('Escape');
  await page.locator('[data-action="new-task"]').first().click();
  await page.locator('#title').fill('Versionstest');
  await page.locator('.task-form .label-pill', { hasText: 'Release' }).click();
  await page.locator('.task-form button[type="submit"]').click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.locator('.card-task', { hasText: 'Versionstest' }).locator('.card-title a').click();
  await page.locator('dialog[open] [data-action="edit-task"]').click();
  await page.locator('#title').fill('Versionstest neu');
  await page.locator('.task-form [data-action="manage-labels"]').click();
  await dlg(page).locator('.label-row').filter({ hasText: 'Release' }).locator('[data-action="label-delete"]').click();
  await page.locator('dialog.labels-confirm[open]').getByRole('button', { name: 'Label löschen' }).click();
  await expect(dlg(page).locator('.label-row').filter({ hasText: 'Release' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.locator('.task-form button[type="submit"]').click();
  await expect(page.locator('.task-form')).toHaveCount(0);
  await expect(page.locator('.card-task', { hasText: 'Versionstest neu' })).toBeVisible();
});
