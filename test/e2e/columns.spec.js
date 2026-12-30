import { test, expect } from '@playwright/test';
import { guestBoard, columnIds, clearAll } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await guestBoard(page);
});

const col = (page, i) => page.locator('section.column').nth(i);
const menuBtn = (page, i) => col(page, i).locator('[data-column-menu]');
async function act(page, i, action) {
  await menuBtn(page, i).click();
  await col(page, i).locator(`[data-column-action="${action}"]`).click();
}
const dlg = (page) => page.locator('dialog.column-dialog[open]');

/** Legt per Quick-Add so viele Aufgaben an, dass Spalte i mindestens min enthält (WR-11: kein Seed-abhängiges Überspringen). */
async function ensureTasks(page, i, min) {
  const cards = col(page, i).locator('li[data-task-id]');
  let n = await cards.count();
  while (n < min) {
    const input = col(page, i).locator('.quick-add input');
    if (!(await input.isVisible())) await col(page, i).locator('[data-quick-open]').first().click();
    await input.fill(`Testaufgabe ${n + 1}`);
    await input.press('Enter');
    await expect(cards).toHaveCount(n + 1);
    n += 1;
  }
  if (await col(page, i).locator('.quick-add input').isVisible()) await col(page, i).locator('.quick-add input').press('Escape');
  return n;
}

test('Umbenennen per Menü, Reload behält den Namen', async ({ page }) => {
  await act(page, 0, 'rename');
  await dlg(page).locator('input').fill('Backlog');
  await dlg(page).getByRole('button', { name: 'Name übernehmen' }).click();
  await expect(col(page, 0).locator('h2')).toHaveText('Backlog');
  await expect(menuBtn(page, 0)).toBeFocused();
  await page.reload();
  await expect(col(page, 0).locator('h2')).toHaveText('Backlog');
});

test('Spalten-Dialoge haben ein Schließen-X, der Fokus geht zurück aufs Spaltenmenü', async ({ page }) => {
  for (const action of ['rename', 'wip']) {
    await act(page, 0, action);
    const close = dlg(page).getByRole('button', { name: 'Dialog schließen' });
    await expect(close).toBeVisible();
    const box = await close.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(24);
    expect(box.height).toBeGreaterThanOrEqual(24);
    await close.click();
    await expect(dlg(page)).toHaveCount(0);
    await expect(menuBtn(page, 0)).toBeFocused();
  }
});

test('Leerer Name zeigt einen Feldfehler', async ({ page }) => {
  await act(page, 0, 'rename');
  await dlg(page).locator('input').fill('  ');
  await dlg(page).getByRole('button', { name: 'Name übernehmen' }).click();
  await expect(dlg(page).locator('input')).toHaveAttribute('aria-invalid', 'true');
  await expect(dlg(page).locator('.field-error')).toBeVisible();
});

test('Spalte hinzufügen: am Ende, Fokus auf der Überschrift, Ansage', async ({ page }) => {
  const before = await columnIds(page);
  await page.locator('[data-action="add-column"]').click();
  await page.locator('#column-add-input').fill('Review');
  await page.getByRole('button', { name: 'Spalte anlegen' }).click();
  await expect(page.locator('section.column')).toHaveCount(before.length + 1);
  const ids = await columnIds(page);
  expect(ids.slice(0, before.length)).toEqual(before);
  await expect(page.locator('section.column').last().locator('h2')).toBeFocused();
  await expect(page.locator('#announcer')).toContainText('angelegt');
});

test('Nach rechts verschieben, Fokus bleibt am Menüknopf, Rand deaktiviert', async ({ page }) => {
  const before = await columnIds(page);
  await menuBtn(page, 0).click();
  await expect(col(page, 0).locator('[data-column-action="left"]')).toHaveAttribute('aria-disabled', 'true');
  await col(page, 0).locator('[data-column-action="right"]').click();
  await expect.poll(() => columnIds(page)).toEqual([before[1], before[0], ...before.slice(2)]);
  await expect(page.locator(`[data-column-menu="${before[0]}"]`)).toBeFocused();
});

test('Löschen mit Aufgaben: Ziel Pflicht, alle Aufgaben wandern, ein Neurendern', async ({ page }) => {
  const n = await ensureTasks(page, 0, 2);
  const total = await page.locator('li[data-task-id]').count();
  const target = await col(page, 1).getAttribute('data-column-id');
  const targetCount = await col(page, 1).locator('li[data-task-id]').count();
  await page.evaluate(() => {
    window.__adds = 0;
    new MutationObserver((ms) => { for (const m of ms) for (const a of m.addedNodes) if (a.matches?.('section.column')) window.__adds++; })
      .observe(document.querySelector('.board'), { childList: true });
  });
  await act(page, 0, 'delete');
  const apply = dlg(page).getByRole('button', { name: 'Spalte löschen' });
  await expect(apply).toBeDisabled();
  await dlg(page).locator('select').selectOption(target);
  await expect(apply).toBeEnabled();
  await apply.click();
  await expect(page.locator(`section.column[data-column-id="${target}"] li[data-task-id]`)).toHaveCount(targetCount + n);
  await expect(page.locator('li[data-task-id]')).toHaveCount(total);
  await expect(page.locator('.toast').first()).toContainText('gelöscht');
  const cols = await page.locator('section.column').count();
  await expect.poll(() => page.evaluate(() => window.__adds)).toBeLessThanOrEqual(cols);
});

test('Letzte verbleibende Spalte ist nicht löschbar', async ({ page }) => {
  let left = await page.locator('section.column').count();
  while (left > 1) {
    await act(page, 0, 'delete');
    await dlg(page).locator('[data-apply]').waitFor();
    const select = dlg(page).locator('select');
    if (await select.count()) {
      const first = await select.locator('option:not([value=""])').first().getAttribute('value');
      await select.selectOption(first);
    }
    await dlg(page).getByRole('button', { name: 'Spalte löschen' }).click();
    await expect(dlg(page)).toHaveCount(0);
    left -= 1;
    await expect(page.locator('section.column')).toHaveCount(left);
  }
  await menuBtn(page, 0).click();
  await expect(page.getByRole('menuitem', { name: 'Spalte löschen (letzte Spalte)' })).toHaveAttribute('aria-disabled', 'true');
});

test('Erledigt-Markierung wechselt die Spalte', async ({ page }) => {
  await expect(page.locator('section.column[data-done]')).toHaveCount(1);
  const first = await col(page, 0).getAttribute('data-column-id');
  await act(page, 0, 'done');
  await expect(page.locator('section.column[data-done]')).toHaveCount(1);
  await expect(page.locator(`section.column[data-done][data-column-id="${first}"]`)).toHaveCount(1);
  await page.reload();
  await expect(page.locator(`section.column[data-done][data-column-id="${first}"]`)).toHaveCount(1);
});

test('WIP-Limit: Badge, Ansage, nie blockierend, entfernbar, Validierung', async ({ page }) => {
  const n = await ensureTasks(page, 0, 2);
  await ensureTasks(page, 1, 1);
  await act(page, 0, 'wip');
  await dlg(page).locator('input').fill('100');
  await dlg(page).getByRole('button', { name: 'Limit übernehmen' }).click();
  await expect(dlg(page).locator('input')).toHaveAttribute('aria-invalid', 'true');
  await dlg(page).locator('input').fill('1');
  await dlg(page).getByRole('button', { name: 'Limit übernehmen' }).click();
  await expect(col(page, 0).locator('.wip-badge[data-over]')).toContainText('Limit überschritten');
  // Weitere Karte hinein verschieben ist nicht blockiert.
  const card = col(page, 1).locator('li[data-task-id]').first();
  await card.locator('.card-menu-btn').click();
  const colTitle = await col(page, 0).locator('h2').innerText();
  await page.getByRole('menuitem', { name: colTitle }).first().click();
  await expect(col(page, 0).locator('li[data-task-id]')).toHaveCount(n + 1);
  // Die Karte steht sofort am Ziel, das Abgleich-Neurendern folgt erst nach dem Paint (INP) und ersetzt
  // die Spalte samt Menü: erst danach das Spaltenmenü öffnen.
  await page.evaluate(() => window.joinBoard.settled());
  // Entfernen per leerem Feld.
  await act(page, 0, 'wip');
  await dlg(page).locator('input').fill('');
  await dlg(page).getByRole('button', { name: 'Limit übernehmen' }).click();
  await expect(col(page, 0).locator('.wip-badge')).toHaveCount(0);
});

test('WIP-Ansage bei Überschreitung durch Nutzeraktion', async ({ page }) => {
  const n = await col(page, 0).locator('li[data-task-id]').count();
  await act(page, 0, 'wip');
  await dlg(page).locator('input').fill(String(n || 1));
  await dlg(page).getByRole('button', { name: 'Limit übernehmen' }).click();
  await expect(col(page, 0).locator('.wip-badge')).toBeVisible();
  await expect(col(page, 0).locator('.wip-badge[data-over]')).toHaveCount(0);
  await col(page, 0).locator('[data-quick-open]').first().click();
  await col(page, 0).locator('.quick-add input').fill('Ueber dem Limit');
  await page.keyboard.press('Enter');
  await expect(col(page, 0).locator('.wip-badge[data-over]')).toBeVisible();
  await expect(page.locator('#announcer')).toContainText('überschreitet das Limit', { timeout: 4000 });
});

test('Tastatur: Menü per Enter, ArrowDown, Esc gibt den Fokus zurück', async ({ page }) => {
  await menuBtn(page, 0).focus();
  await page.keyboard.press('Enter');
  const items = col(page, 0).locator('.menu-item');
  await expect(items.first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(items.nth(1)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(col(page, 0).locator('.menu')).toBeHidden();
  await expect(menuBtn(page, 0)).toBeFocused();
});

test('WIP-Limit nimmt nur Ziffern an', async ({ page }) => {
  await act(page, 0, 'wip');
  const input = dlg(page).locator('input');
  await input.focus();
  await input.fill('');
  await page.keyboard.type('1e+');
  await expect(input).toHaveValue('1');
  await expect(page.locator('#column-wip-input-filter-hint')).toBeVisible();
  await expect(input).toHaveAttribute('aria-describedby', /column-wip-input-filter-hint/);
});

test('Doppelter Spaltenname zeigt Fehler, Umbenennen auf eigenen Namen bleibt erlaubt', async ({ page }) => {
  await page.locator('[data-action="add-column"]').click();
  await page.locator('#column-add-input').fill('in arbeit');
  await page.getByRole('button', { name: 'Spalte anlegen' }).click();
  await expect(page.locator('#column-add-input')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#column-add-input-err')).toContainText('gibt es schon');
  const before = await page.locator('section.column').count();
  await act(page, 0, 'rename');
  const own = await dlg(page).locator('input').inputValue();
  await dlg(page).locator('input').fill(own.toUpperCase());
  await dlg(page).getByRole('button', { name: 'Name übernehmen' }).click();
  await expect(dlg(page)).toHaveCount(0);
  await expect(page.locator('section.column')).toHaveCount(before);
});
