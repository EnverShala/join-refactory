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

const dlg = (page) => page.locator('dialog.task-dialog');
const idbTitles = (page) => page.evaluate(async () => {
  const dbs = (await indexedDB.databases()).filter((d) => d.name?.startsWith('join'));
  const out = [];
  for (const d of dbs) {
    await new Promise((resolve) => {
      const req = indexedDB.open(d.name);
      req.onsuccess = () => {
        if (!req.result.objectStoreNames.contains('tasks')) { req.result.close(); return resolve(); }
        const g = req.result.transaction('tasks').objectStore('tasks').getAll();
        g.onsuccess = () => { out.push(...g.result.map((x) => x.title)); req.result.close(); resolve(); };
      };
    });
  }
  return out;
});

async function createTask(page, title) {
  await page.getByRole('button', { name: 'Aufgabe anlegen' }).first().click();
  await dlg(page).locator('#title').fill(title);
  await dlg(page).getByRole('button', { name: 'Aufgabe speichern' }).click();
  await expect(dlg(page)).toBeHidden();
}

test('create', async ({ page }) => {
  await page.getByRole('button', { name: 'Aufgabe anlegen' }).first().click();
  await expect(dlg(page)).toBeVisible();
  await dlg(page).getByRole('button', { name: 'Aufgabe speichern' }).click();
  await expect(dlg(page).locator('.error-summary')).toBeVisible();
  await dlg(page).locator('#title').fill('Voll befüllt');
  await dlg(page).locator('#description').fill('Beschreibung');
  await dlg(page).locator('#dueDate').fill('2030-01-15');
  await dlg(page).locator('input[name="priority"][value="urgent"]').check();
  const people = dlg(page).locator('input[name="assigneeIds"]');
  await people.nth(0).check();
  if (await people.count() > 1) await people.nth(1).check();
  const labels = dlg(page).locator('input[name="labelIds"]');
  await labels.nth(0).check();
  await labels.nth(1).check();
  for (const s of ['Eins', 'Zwei']) {
    await dlg(page).locator('#subtask-new').fill(s);
    await dlg(page).locator('#subtask-new').press('Enter');
  }
  await dlg(page).getByRole('button', { name: 'Aufgabe speichern' }).click();
  await expect(dlg(page)).toBeHidden();
  const card = page.locator('.card-task', { hasText: 'Voll befüllt' });
  await expect(card).toBeVisible();
  await expect(card).toContainText('0/2');
});

test('deep link', async ({ page }) => {
  const doneId = await page.locator('section.column').last().getAttribute('data-column-id');
  await page.goto(`/board?new=1&column=${doneId}`);
  await expect(dlg(page)).toBeVisible();
  await dlg(page).locator('#title').fill('In Erledigt');
  await dlg(page).getByRole('button', { name: 'Aufgabe speichern' }).click();
  await expect(page.locator(`section.column[data-column-id="${doneId}"] .card-task`, { hasText: 'In Erledigt' })).toBeVisible();
  await page.goto('/board?task=00000000-0000-4000-8000-000000000000');
  await expect(page.locator('.toast')).toContainText('gibt es nicht');
  await expect(page).toHaveURL(/\/board$/);
});

test('edit', async ({ page }) => {
  await createTask(page, 'Alt');
  await page.getByRole('link', { name: 'Alt', exact: true }).click();
  await dlg(page).getByRole('button', { name: 'Aufgabe bearbeiten' }).click();
  await dlg(page).locator('#title').fill('Neu');
  await dlg(page).locator('#description').fill('Neuer Text');
  await dlg(page).locator('input[name="priority"][value="low"]').check();
  await dlg(page).getByRole('button', { name: 'Änderungen speichern' }).click();
  await expect(dlg(page).locator('#task-dialog-title')).toHaveText('Neu');
  await page.reload();
  await expect(dlg(page).locator('#task-dialog-title')).toHaveText('Neu');
  await expect(dlg(page)).toContainText('Neuer Text');
});

test('subtask', async ({ page }) => {
  await page.getByRole('button', { name: 'Aufgabe anlegen' }).first().click();
  await dlg(page).locator('#title').fill('Mit Subs');
  for (const s of ['A', 'B']) { await dlg(page).locator('#subtask-new').fill(s); await dlg(page).locator('#subtask-new').press('Enter'); }
  await dlg(page).getByRole('button', { name: 'Aufgabe speichern' }).click();
  await page.getByRole('link', { name: 'Mit Subs', exact: true }).click();
  await dlg(page).getByLabel('A', { exact: true }).check();
  await expect(dlg(page).locator('[data-announcer]')).toContainText('1 von 2');
  await expect(dlg(page).locator('progress')).toHaveAttribute('value', '1');
});

test('dirty', async ({ page }) => {
  await page.getByRole('button', { name: 'Aufgabe anlegen' }).first().click();
  await dlg(page).locator('#title').fill('Ungespeichert');
  await page.keyboard.press('Escape');
  await expect(dlg(page).locator('.inline-notice')).toBeVisible();
  await dlg(page).getByRole('button', { name: 'Weiter bearbeiten' }).click();
  await expect(dlg(page).locator('#title')).toBeFocused();
  await expect(dlg(page)).toBeVisible();
});

test('delete undo', async ({ page }) => {
  await createTask(page, 'Weg damit');
  const before = await page.locator('.card-task').count();
  await page.getByRole('link', { name: 'Weg damit', exact: true }).click();
  await dlg(page).getByRole('button', { name: 'Aufgabe löschen' }).click();
  await expect(page.locator('.card-task')).toHaveCount(before - 1);
  await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.locator('.card-task')).toHaveCount(before);
  await expect(page.getByRole('link', { name: 'Weg damit', exact: true })).toBeFocused();
});

test('delete commit', async ({ page }) => {
  await createTask(page, 'Erste');
  await createTask(page, 'Zweite');
  await page.getByRole('link', { name: 'Erste', exact: true }).click();
  await dlg(page).getByRole('button', { name: 'Aufgabe löschen' }).click();
  await page.getByRole('link', { name: 'Zweite', exact: true }).click();
  await dlg(page).getByRole('button', { name: 'Aufgabe löschen' }).click();
  await expect.poll(() => idbTitles(page)).not.toContain('Erste');
  // Erste wird schon in schedule() festgeschrieben, BEVOR der Toast fuer Zweite existiert:
  // erst auf beide Loesch-Toasts warten, sonst trifft .last() den Toast von Erste.
  const deleted = page.locator('.toast', { hasText: 'Aufgabe gelöscht.' });
  await expect(deleted).toHaveCount(2);
  await deleted.last().getByRole('button', { name: 'Meldung schließen' }).click();
  await expect.poll(() => idbTitles(page)).not.toContain('Zweite');
});

test('focus', async ({ page }) => {
  await createTask(page, 'Fokus');
  const link = page.getByRole('link', { name: 'Fokus', exact: true });
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(dlg(page)).toBeVisible();
  await expect(page).toHaveURL(/task=/);
  await expect(dlg(page).locator('#task-dialog-title')).toBeFocused();
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => !!document.activeElement.closest('dialog'))).toBe(true);
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  expect(await page.evaluate(() => !!document.activeElement.closest('dialog'))).toBe(true);
  expect(await page.evaluate(() => { document.querySelector('.card-task a').focus(); return !!document.activeElement.closest('dialog'); })).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dlg(page)).toBeHidden();
  await expect(link).toBeFocused();
  await expect(page).toHaveURL(/\/board$/);
  await link.click();
  await expect(page).toHaveURL(/task=/);
  await page.goBack();
  await expect(dlg(page)).toBeHidden();
  await expect(page).toHaveURL(/\/board$/);
});

test('Zeichenzähler für Titel', async ({ page }) => {
  await page.getByRole('button', { name: 'Aufgabe anlegen' }).first().click();
  await dlg(page).locator('#title').fill('Abc');
  await expect(dlg(page).locator('#title-count')).toContainText('3 von 120');
  await expect(dlg(page).locator('#title')).toHaveAttribute('aria-describedby', /title-count/);
  await expect(dlg(page).locator('#description-count')).toContainText('0 von 2000');
});

test('Fälligkeit in der Vergangenheit: Hinweis, Speichern möglich', async ({ page }) => {
  await page.getByRole('button', { name: 'Aufgabe anlegen' }).first().click();
  await dlg(page).locator('#title').fill('Alt');
  const d = new Date(Date.now() - 86400000);
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  await expect(dlg(page).locator('#dueDate-past')).toBeHidden();
  await dlg(page).locator('#dueDate').fill(iso);
  await expect(dlg(page).locator('#dueDate-past')).toBeVisible();
  await expect(dlg(page).locator('#dueDate')).not.toHaveAttribute('aria-invalid', 'true');
  await dlg(page).getByRole('button', { name: 'Aufgabe speichern' }).click();
  await expect(dlg(page)).toBeHidden();
});

test('Unteraufgaben-Limit wird sichtbar und angesagt', async ({ page }) => {
  await page.getByRole('button', { name: 'Aufgabe anlegen' }).first().click();
  const input = dlg(page).locator('#subtask-new');
  for (let i = 1; i <= 20; i += 1) {
    await input.fill(`Schritt ${i}`);
    await input.press('Enter');
  }
  await expect(dlg(page).locator('.subtask-list li')).toHaveCount(20);
  await expect(dlg(page).locator('#subtask-limit')).toBeHidden();
  await input.fill('Schritt 21');
  await input.press('Enter');
  await expect(dlg(page).locator('#subtask-limit')).toBeVisible();
  await expect(dlg(page).locator('.subtask-list li')).toHaveCount(20);
  await expect(dlg(page).locator('[data-announcer]')).toContainText('Höchstens 20 Unteraufgaben');
});

for (const vp of [{ width: 1280, height: 600 }, { width: 390, height: 844 }]) {
  test(`Detailansicht: Leertext Anhänge und opake Aktionsleiste (${vp.width}px)`, async ({ page }) => {
    await createTask(page, 'Ohne Anhang');
    await page.setViewportSize(vp);
    await page.locator('.card-task', { hasText: 'Ohne Anhang' }).first().click();
    await expect(dlg(page)).toBeVisible();
    await expect(dlg(page).getByText('Keine Anhänge.')).toBeVisible();
    const footer = dlg(page).locator('.task-footer');
    await dlg(page).evaluate((el) => { el.scrollTop = 0; });
    const bg = await footer.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bg).not.toMatch(/\/ 0\.|rgba\(.*,\s*0?\.\d+\)|rgba\(.*,\s*0\)/);
    const f = await footer.boundingBox();
    const d = await dlg(page).boundingBox();
    expect(Math.abs(f.x - d.x)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(f.x + f.width - (d.x + d.width))).toBeLessThanOrEqual(1.5);
    expect(Math.abs(f.y + f.height - (d.y + d.height))).toBeLessThanOrEqual(1.5);
  });
}
