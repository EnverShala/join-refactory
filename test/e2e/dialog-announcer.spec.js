// Ansagen bei offenem modalem Dialog (D-06, UI-SPEC §7): Text in der Dialog-Region, sonst in #announcer.
import { test, expect } from '@playwright/test';
import { clearAll, waitReady } from './helpers.js';

/** Kleinstes gültiges PNG (1x1). */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

const dlg = (page) => page.locator('dialog.task-dialog');
const region = (page) => page.locator('dialog[open] [data-announcer]');
const outside = (page) => page.locator('#announcer');

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await waitReady(page);
  await page.getByRole('button', { name: 'Als Gast fortfahren' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/board');
  await expect(page.locator('.board')).not.toHaveAttribute('aria-busy', 'true');
  await waitReady(page);
});

async function openTaskWithSubtask(page, title) {
  await page.getByRole('button', { name: 'Aufgabe anlegen' }).first().click();
  await dlg(page).locator('#title').fill(title);
  await dlg(page).locator('#subtask-new').fill('Schritt');
  await dlg(page).locator('#subtask-new').press('Enter');
  await dlg(page).getByRole('button', { name: 'Aufgabe speichern' }).click();
  await expect(dlg(page)).toBeHidden();
  await page.getByRole('link', { name: title, exact: true }).click();
  await expect(dlg(page)).toBeVisible();
}

async function toggleByKeyboard(page) {
  await dlg(page).getByLabel('Schritt', { exact: true }).focus();
  await page.keyboard.press('Space');
}

test('offener Dialog: Unteraufgabe und Bild werden in der Dialog-Region angesagt, auch nach Neurendern', async ({ page }) => {
  await openTaskWithSubtask(page, 'Ansage im Dialog');

  await toggleByKeyboard(page);
  await expect(region(page)).toContainText('1 von 1');
  await expect(outside(page)).not.toContainText('1 von 1');

  // Neurendern des Inhalts (Ansicht zu Bearbeiten): die Region bleibt bzw. entsteht genau einmal.
  await dlg(page).getByRole('button', { name: 'Aufgabe bearbeiten' }).click();
  await dlg(page).locator('#attach-input').setInputFiles({ name: 'punkt.png', mimeType: 'image/png', buffer: PNG });
  await expect(region(page)).toContainText('hinzugefügt');
  await expect(region(page)).toHaveCount(1);
  await expect(outside(page)).not.toContainText('hinzugefügt');

  // Zurück zur Ansicht: nach erneutem Neurendern weiterhin genau eine Region mit der neuen Ansage.
  await dlg(page).getByRole('button', { name: 'Änderungen speichern' }).click();
  await expect(dlg(page).getByRole('button', { name: 'Aufgabe bearbeiten' })).toBeVisible();
  await toggleByKeyboard(page);
  await expect(region(page)).toContainText('0 von 1');
  await expect(region(page)).toHaveCount(1);
  await expect(outside(page)).not.toContainText('0 von 1');
});

test('ohne offenen Dialog landet die Ansage in #announcer', async ({ page }) => {
  await openTaskWithSubtask(page, 'Ansage danach');
  await page.keyboard.press('Escape');
  await expect(dlg(page)).toBeHidden();

  await page.getByRole('link', { name: 'Ansage danach', exact: true }).focus();
  await page.keyboard.press('Space');
  await expect(outside(page)).toContainText('Ansage danach aufgenommen');
  await page.keyboard.press('Escape');
});

test('schließt der Dialog vor dem Einfügen, landet die Ansage in #announcer', async ({ page }) => {
  await openTaskWithSubtask(page, 'Ansage beim Schließen');
  // Im selben Task ansagen und schließen: das Ziel wird erst im Einfüge-Timer bestimmt.
  await page.evaluate(async () => {
    const { announce } = await import('/src/ui/announcer.js');
    announce('Probeansage');
    /** @type {HTMLDialogElement} */ (document.querySelector('dialog.task-dialog')).close();
  });
  await expect(outside(page)).toContainText('Probeansage');
});
