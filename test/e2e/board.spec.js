import { test, expect } from '@playwright/test';
import { clearAll, collectNetwork, gotoReady } from './helpers.js';

const USER = { name: 'Anna Beispiel', email: 'anna@example.de', password: 'geheim1234' };

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
});

async function guest(page) {
  await gotoReady(page, '/login');
  await page.getByRole('button', { name: 'Als Gast fortfahren' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/board');
  await expect(page.locator('.board')).not.toHaveAttribute('aria-busy', 'true');
}

async function signUp(page) {
  await page.goto('/signup');
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  await page.getByLabel('Name', { exact: true }).fill(USER.name);
  await page.getByLabel('E-Mail').fill(USER.email);
  await page.locator('#password').fill(USER.password);
  await page.getByLabel(/Datenschutzerklärung/).check();
  await page.getByRole('button', { name: 'Konto erstellen' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/board');
  await expect(page.locator('.board')).not.toHaveAttribute('aria-busy', 'true');
}

async function idbLabels(page) {
  return page.evaluate(async () => {
    const dbs = (await indexedDB.databases()).filter((d) => d.name?.startsWith('join'));
    const out = [];
    for (const d of dbs) {
      await new Promise((resolve) => {
        const req = indexedDB.open(d.name);
        req.onsuccess = () => {
          if (!req.result.objectStoreNames.contains('labels')) { req.result.close(); return resolve(); }
          const g = req.result.transaction('labels').objectStore('labels').getAll();
          g.onsuccess = () => { out.push(...g.result.map((l) => l.name)); req.result.close(); resolve(); };
        };
      });
    }
    return out;
  });
}

test('board columns', async ({ page }) => {
  const net = await collectNetwork(page);
  await guest(page);
  const heads = await page.locator('.column h2').allTextContents();
  expect(heads).toHaveLength(4);
  expect(heads[0]).toBe('To do');
  expect(heads[1]).toBe('In Arbeit');
  expect(heads[3]).toBe('Erledigt');
  expect(await page.locator('ul.cards[data-column-id] > li[data-task-id][data-version]').count()).toBeGreaterThan(0);
  await net.finish();
  expect(net.foreign).toEqual([]);
});

test('board card', async ({ page }) => {
  await guest(page);
  const card = page.locator('li[data-task-id] .card-task').first();
  await expect(card.locator('[data-priority]')).toContainText(/Dringend|Mittel|Niedrig/);
  await expect(page.locator('.badge[data-due]').first()).toContainText(/\S/);
  await expect(card.locator('a')).toHaveAttribute('href', /^\/board\?task=[0-9a-f-]{36}$/);
});

test('empty', async ({ page }) => {
  await signUp(page);
  await expect(page.locator('ul.cards > li.empty')).toHaveCount(4);
  await expect(page.locator('li.empty button').first()).toHaveText('Aufgabe hinzufügen');
  const labels = await idbLabels(page);
  expect(labels).toEqual(expect.arrayContaining(['Feature', 'Bug', 'Technik', 'Design']));
});

test('quick', async ({ page }) => {
  await signUp(page);
  const plus = page.getByRole('button', { name: 'Aufgabe zu To do hinzufügen' });
  await plus.click();
  await expect(plus).toHaveAttribute('aria-expanded', 'true');
  const input = page.getByLabel('Titel der neuen Aufgabe');
  await input.fill('Erste');
  await input.press('Enter');
  await expect(page.locator('li[data-task-id]')).toHaveCount(1);
  await expect(input).toBeFocused();
  await input.fill('Zweite');
  await input.press('Enter');
  await expect(page.locator('li[data-task-id]')).toHaveCount(2);
  await expect(input).toBeFocused();
  await expect(page.locator('#announcer')).toContainText('Aufgabe Zweite in To do angelegt.');
  await input.press('Enter');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await input.press('Escape');
  await expect(plus).toBeFocused();
  await expect(plus).toHaveAttribute('aria-expanded', 'false');
});

test('density', async ({ page }) => {
  await guest(page);
  await page.getByLabel('Kompakt').check({ force: true });
  await expect(page.locator('.board')).toHaveAttribute('data-density', 'compact');
  expect(await page.evaluate(() => localStorage.getItem('join.density'))).toBe('compact');
  await page.reload();
  await expect(page.locator('.board')).toHaveAttribute('data-density', 'compact');
});

test('mobile scroll-snap', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await guest(page);
  const snap = await page.locator('.board').evaluate((el) => getComputedStyle(el).scrollSnapType);
  expect(snap).toContain('x');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
});
