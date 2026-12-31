import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { clearAll, waitReady } from './helpers.js';

const pal = (page) => page.locator('dialog.palette');
const combo = (page) => page.locator('dialog.palette input[role="combobox"]');

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await waitReady(page);
  await page.getByRole('button', { name: 'Als Gast fortfahren' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.locator('[data-action="open-palette"]').waitFor();
});

async function openPalette(page) {
  await page.keyboard.press('Control+k');
  await expect(pal(page)).toBeVisible();
}

async function toBoard(page) {
  await page.goto('/board');
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  await page.locator('[data-action="open-palette"]').waitFor();
}

test('Strg+K öffnet die Palette als Combobox', async ({ page }) => {
  await openPalette(page);
  await expect(combo(page)).toBeFocused();
  await expect(combo(page)).toHaveAttribute('aria-expanded', 'true');
  const ctl = await combo(page).getAttribute('aria-controls');
  await expect(page.locator(`#${ctl}[role="listbox"]`)).toBeAttached();
});

test('Strg+K funktioniert auch aus dem Suchfeld des Boards', async ({ page }) => {
  await toBoard(page);
  await page.locator('#board-search').focus();
  await openPalette(page);
  await expect(combo(page)).toBeFocused();
});

test('Pfeiltasten setzen aria-activedescendant mit Rundlauf, Fokus bleibt im Feld', async ({ page }) => {
  await openPalette(page);
  const opts = pal(page).locator('[role="option"]');
  const count = await opts.count();
  expect(count).toBeGreaterThan(3);
  const first = await opts.first().getAttribute('id');
  await expect(combo(page)).toHaveAttribute('aria-activedescendant', first);
  await page.keyboard.press('ArrowDown');
  const second = await combo(page).getAttribute('aria-activedescendant');
  expect(second).not.toBe(first);
  await expect(page.locator(`#${second}`)).toHaveAttribute('aria-selected', 'true');
  await expect(combo(page)).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(page.locator(`#${await combo(page).getAttribute('aria-activedescendant')}`)).toHaveText(await opts.last().innerText());
  await page.keyboard.press('Home');
  await expect(combo(page)).toHaveAttribute('aria-activedescendant', first);
  await page.keyboard.press('End');
  await expect(page.locator(`#${await combo(page).getAttribute('aria-activedescendant')}`)).toHaveText(await opts.last().innerText());
});

test('Eingabe "kon" und Enter navigiert zu den Kontakten', async ({ page }) => {
  await openPalette(page);
  await page.keyboard.type('kon');
  await expect(pal(page).locator('[role="option"]').first()).toContainText('Zu den Kontakten wechseln');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/contacts$/);
});

test('Task-Suche ignoriert Umlaute und öffnet den Task-Dialog', async ({ page }) => {
  await toBoard(page);
  await page.evaluate(async () => {
    const b = window.joinBoard;
    const cols = await b.repo.columns.list();
    await b.repo.tasks.create({ title: 'Übergabe planen', columnId: cols[0].id });
    await b.settled();
  });
  await openPalette(page);
  await page.keyboard.type('uberg');
  const group = pal(page).locator('[role="group"]').filter({ hasText: 'Aufgaben' });
  await expect(group.locator('[role="option"]')).toContainText('Übergabe planen');
  await expect(group.locator('.palette-extra')).not.toBeEmpty();
  await page.keyboard.press('Enter');
  await expect(page.locator('#task-dialog[open], dialog.task-dialog[open]').first()).toBeVisible();
  await expect(page.locator('dialog[open]').filter({ hasText: 'Übergabe planen' })).toBeVisible();
});

test('Esc schließt und gibt den Fokus zurück', async ({ page }) => {
  const btn = page.locator('[data-action="open-palette"]');
  await btn.focus();
  await page.keyboard.press('Control+k');
  await expect(pal(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(pal(page)).toBeHidden();
  await expect(btn).toBeFocused();
});

test('Theme- und Sprachbefehl wirken', async ({ page }) => {
  await openPalette(page);
  await page.keyboard.type('design');
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-theme', /dark|light/);
  await openPalette(page);
  await page.keyboard.type('englisch');
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('Unsinn-Eingabe zeigt "Keine Treffer"', async ({ page }) => {
  await openPalette(page);
  await page.keyboard.type('qqzzxx');
  await expect(pal(page).locator('[role="status"]:not(.toast-region):not([data-announcer])')).toContainText('Keine Treffer für „qqzzxx“');
});

test('"Aufgabe anlegen" auf den Kontakten führt zum Anlegen-Dialog auf dem Board', async ({ page }) => {
  await page.goto('/contacts');
  await page.locator('[data-action="open-palette"]').waitFor();
  await openPalette(page);
  await page.keyboard.type('aufgabe anl');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/board\?new=1/);
  await expect(page.locator('dialog[open]').first()).toBeVisible();
});

test('Kopf-Button öffnet die Palette, Optionen sind mindestens 44px hoch', async ({ page }) => {
  await page.getByRole('button', { name: /Befehle öffnen/ }).click();
  await expect(pal(page)).toBeVisible();
  const box = await pal(page).locator('[role="option"]').first().boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(44);
});

test('n öffnet auf dem Board den Dialog, im Suchfeld wird nur n getippt', async ({ page }) => {
  await toBoard(page);
  await page.keyboard.press('n');
  await expect(page.locator('dialog[open]').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.locator('#board-search').focus();
  await page.keyboard.press('n');
  await expect(page.locator('#board-search')).toHaveValue('n');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

test('/ fokussiert die Suche, auf dem Dashboard führt es zum Board', async ({ page }) => {
  await toBoard(page);
  await page.keyboard.press('/');
  await expect(page.locator('#board-search')).toBeFocused();
  await page.goto('/dashboard');
  await page.locator('[data-action="open-palette"]').waitFor();
  await page.keyboard.press('/');
  await expect(page).toHaveURL(/\/board$/);
  await expect(page.locator('#board-search')).toBeFocused();
});

test('? öffnet die Kürzel-Hilfe mit Tabelle', async ({ page }) => {
  await page.keyboard.press('?');
  const help = page.locator('dialog.shortcut-help');
  await expect(help).toBeVisible();
  await expect(help.locator('th[scope="col"]').first()).toBeVisible();
  await expect(help.locator('th[scope="row"]').first()).toBeVisible();
  expect(await help.locator('kbd').count()).toBeGreaterThan(4);
  await page.keyboard.press('Escape');
  await expect(help).toBeHidden();
});

test('bei offenem Dialog löst n nichts aus', async ({ page }) => {
  await toBoard(page);
  await page.locator('[data-action="new-task"]').click();
  const dlg = page.locator('dialog[open]');
  await expect(dlg).toHaveCount(1);
  await page.locator('dialog[open] [data-dialog-close], dialog[open] button').first().focus();
  await page.keyboard.press('n');
  await expect(dlg).toHaveCount(1);
});

test('Strg+K stapelt sich nicht über einen Task-Dialog mit Eingaben (CR-01)', async ({ page }) => {
  await toBoard(page);
  await page.locator('[data-action="new-task"]').click();
  const title = page.locator('dialog[open] #title');
  await title.fill('Ungespeichert');
  await page.keyboard.press('Control+k');
  await expect(pal(page)).toBeHidden();
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await expect(title).toHaveValue('Ungespeichert');
});

// Quick 261231-d7c: Auf Touch ohne Tastatur gibt es kein Esc, Backdrop-Tap und X müssen schließen.
test.describe('Mobil mit Touch', () => {
  test.use({ hasTouch: true });

  const opener = (page) => page.locator('[data-action="open-palette"]');

  async function tapOpen(page) {
    await opener(page).tap();
    await expect(pal(page)).toBeVisible();
  }

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
  });

  test('Tap auf den Backdrop schließt, ohne durchzuklicken', async ({ page }) => {
    const link = await page.locator('.bottom-nav a[href="/contacts"]').boundingBox();
    await tapOpen(page);
    await page.touchscreen.tap(link.x + link.width / 2, link.y + link.height / 2);
    await expect(pal(page)).toBeHidden();
    await expect(opener(page)).toBeFocused();
    await page.waitForTimeout(300);
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test('Tap in die Palette und Ziehen nach außen schließen nicht', async ({ page }) => {
    await tapOpen(page);
    await combo(page).tap();
    await pal(page).getByText('Navigation', { exact: true }).tap();
    await expect(pal(page)).toBeVisible();
    const box = await combo(page).boundingBox();
    await page.mouse.move(box.x + 20, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(5, 820);
    await page.mouse.up();
    await expect(pal(page)).toBeVisible();
  });

  test('X-Knopf ist benannt (DE/EN), groß genug und schließt', async ({ page }) => {
    await tapOpen(page);
    const close = pal(page).getByRole('button', { name: 'Befehlspalette schließen' });
    await expect(close).toBeVisible();
    const box = await close.boundingBox();
    const outer = await pal(page).boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(24);
    expect(box.height).toBeGreaterThanOrEqual(24);
    expect(box.x).toBeGreaterThanOrEqual(outer.x);
    expect(box.x + box.width).toBeLessThanOrEqual(outer.x + outer.width);
    expect(box.y).toBeGreaterThanOrEqual(outer.y);
    await close.tap();
    await expect(pal(page)).toBeHidden();
    await expect(opener(page)).toBeFocused();
    await tapOpen(page);
    await pal(page).getByRole('option', { name: 'Sprache auf Englisch wechseln' }).tap();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await tapOpen(page);
    await pal(page).getByRole('button', { name: 'Close command palette' }).tap();
    await expect(pal(page)).toBeHidden();
  });

  test('axe: offene Palette mobil ohne Verstöße', async ({ page }) => {
    await tapOpen(page);
    await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    const msg = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`).join('\n');
    expect(violations, msg).toEqual([]);
  });
});
