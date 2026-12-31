import { test, expect } from '@playwright/test';
import { clearAll } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  await page.getByRole('button', { name: 'Als Gast fortfahren' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/settings');
  // Steuerelemente sind statisches Markup: erst nach dem Boot (Listener, Zustand) bedienen.
  await page.locator('html[data-ready]').waitFor({ state: 'attached' });
});

test('Dichte kompakt wirkt sofort und ueberlebt Reload', async ({ page }) => {
  await page.getByLabel('Kompakt').check({ force: true });
  await expect(page.locator('html')).toHaveAttribute('data-density', 'compact');
  await expect(page.locator('#announcer')).toContainText('Einstellung gespeichert');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-density', 'compact');
  await expect(page.getByLabel('Kompakt')).toBeChecked();
});

test('Dichte-Gruppe beschreibt die kompakte Ansicht', async ({ page }) => {
  const group = page.locator('[data-density-settings]');
  await expect(group).toHaveAttribute('aria-describedby', 'settings-density-desc');
  await expect(page.locator('#settings-density-desc')).toContainText('Kompakt zeigt auf Karten nur Titel');
});

test('Kuerzel-Schalter: Standard an, aus wird gespeichert', async ({ page }) => {
  await expect(page.locator('#settings-shortcuts')).toBeChecked();
  expect(await page.evaluate(() => localStorage.getItem('join.shortcuts'))).toBeNull();
  await page.locator('#settings-shortcuts').uncheck();
  expect(await page.evaluate(() => localStorage.getItem('join.shortcuts'))).toBe('off');
  await expect(page.locator('#settings-shortcuts ~ [data-switch-state]')).toHaveText('Aus');
  await page.reload();
  await expect(page.locator('#settings-shortcuts')).not.toBeChecked();
});

test('Theme Hell synchron mit Benutzermenue', async ({ page }) => {
  await page.locator('input[name="settings-theme"][value="light"]').check({ force: true });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('input[name="theme"][value="light"]')).toBeChecked({ timeout: 2000 });
});

test('Sprache EN auf Settings', async ({ page }) => {
  await page.locator('input[name="settings-lang"][value="en"]').check({ force: true });
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('h1')).toHaveText('Settings');
});

test('Einzeltasten aus: n tut nichts, Strg+K öffnet die Palette weiterhin', async ({ page }) => {
  await page.locator('#settings-shortcuts').uncheck();
  await page.goto('/board');
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  await page.locator('[data-action="open-palette"]').waitFor();
  await page.locator('html[data-ready]').waitFor({ state: 'attached' });
  await page.keyboard.press('n');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.keyboard.press('Control+k');
  await expect(page.locator('dialog.palette')).toBeVisible();
});

test('Alle Kürzel anzeigen öffnet die Hilfe und gibt den Fokus zurück', async ({ page }) => {
  const btn = page.locator('[data-action="show-shortcuts"]');
  await btn.click();
  const help = page.locator('dialog.shortcut-help');
  await expect(help).toBeVisible();
  await help.getByRole('button', { name: 'Kürzel-Hilfe schließen' }).click();
  await expect(help).toBeHidden();
  await expect(btn).toBeFocused();
});
