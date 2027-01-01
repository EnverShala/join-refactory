// Leerzustände (Quick 261231-l5w, Idee 9): Illustration, Handlung und axe in beiden Themes bei 390 px.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { asGuestSession, gotoClean, guestBoard, waitReady } from './helpers.js';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function scan(page, theme) {
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations, violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`).join('\n')).toEqual([]);
}

/** Die Illustration ist sichtbar, 64 px groß und rein dekorativ. */
async function expectIllustration(scope, name) {
  const svg = scope.locator(`svg:has(use[href$="#${name}"])`);
  await expect(svg).toHaveAttribute('aria-hidden', 'true');
  const box = await svg.boundingBox();
  expect(box.width).toBeCloseTo(64, 0);
  expect(box.height).toBeCloseTo(64, 0);
}

/**
 * Zielgröße im Ruhezustand: Der Blur Fade der Übersicht (270101-rt8) verschiebt per translate. Mitten darin
 * liefert boundingBox() Float-Rauschen (43.99997 statt 44 px), obwohl das Layout 44 px hoch ist.
 */
async function expectTarget(locator) {
  await locator.page().evaluate(() => document.getAnimations().forEach((a) => a.finish()));
  const box = await locator.boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
}

/** Auf dem Board alle Aufgaben löschen. */
const removeTasks = (page) => page.evaluate(async () => {
  const r = window.joinBoard.repo;
  for (const t of await r.tasks.list()) await r.tasks.delete(t.id, { version: t.version });
  await window.joinBoard.settled();
});

for (const theme of ['dark', 'light']) {
  test.describe(theme, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.addInitScript((t) => localStorage.setItem('join.theme', t), theme);
    });

    test('leere Spalte: Illustration und Aufgabe hinzufügen', async ({ page }) => {
      await guestBoard(page);
      await removeTasks(page);
      const column = page.locator('section.column').first();
      const empty = column.locator('li.empty');
      await expect(empty).toBeVisible();
      await expectIllustration(empty, 'illu-tasks');
      const add = empty.getByRole('button', { name: 'Aufgabe hinzufügen' });
      await expectTarget(add);
      await scan(page, theme);
      await add.click();
      await expect(column.locator('form input').first()).toBeFocused();
    });

    test('leere Suche: Filter zurücksetzen zeigt wieder alle Karten', async ({ page }) => {
      await guestBoard(page);
      const cards = page.locator('li[data-task-id]:not([hidden])');
      await expect(cards.first()).toBeVisible();
      const total = await cards.count();
      await page.locator('#board-search').fill('xyzzy-ohne-treffer');
      await expect(cards).toHaveCount(0);
      const none = page.locator('section.column').first().locator('li.no-matches');
      await expectIllustration(none, 'illu-search');
      const reset = none.getByRole('button', { name: 'Filter zurücksetzen' });
      await expectTarget(reset);
      await scan(page, theme);
      await reset.click();
      await expect(page.locator('#board-search')).toHaveValue('');
      await expect(page.locator('#board-search')).toBeFocused();
      await expect(cards).toHaveCount(total);
      await expect(page.locator('li.no-matches')).toHaveCount(0);
      expect(new URL(page.url()).search).toBe('');
    });

    test('leere Kontaktliste: Kontakt hinzufügen öffnet den Dialog', async ({ page }) => {
      await asGuestSession(page);
      await gotoClean(page, '/contacts');
      await waitReady(page);
      // Der eigene Gast-Kontakt ist nicht löschbar über die UI, deshalb direkt im Speicher leeren.
      await page.evaluate(() => new Promise((resolve, reject) => {
        indexedDB.databases().then((dbs) => {
          const req = indexedDB.open(dbs.find((d) => d.name.startsWith('join')).name);
          req.onerror = () => reject(req.error);
          req.onsuccess = () => {
            const tx = req.result.transaction('contacts', 'readwrite');
            tx.objectStore('contacts').clear();
            tx.oncomplete = () => { req.result.close(); resolve(); };
          };
        });
      }));
      await page.reload();
      await waitReady(page);
      const empty = page.locator('.contact-list .empty-state');
      await expect(empty).toContainText('Noch keine Kontakte');
      await expectIllustration(empty, 'illu-contacts');
      const add = empty.getByRole('button', { name: 'Kontakt hinzufügen' });
      await expectTarget(add);
      await scan(page, theme);
      await add.click();
      await expect(page.locator('#contact-dialog')).toHaveAttribute('open', '');
      await expect(page.locator('#contact-dialog input[name="name"]')).toBeFocused();
    });

    test('leere Übersicht und leeres Next-Up', async ({ page }) => {
      await guestBoard(page);
      await removeTasks(page);
      await page.goto('/dashboard');
      await waitReady(page);
      const empty = page.locator('.empty-state');
      await expectIllustration(empty, 'illu-tasks');
      const create = empty.getByRole('link', { name: 'Aufgabe anlegen' });
      await expectTarget(create);
      await expect(create).toHaveAttribute('href', '/board?new=1');
      await scan(page, theme);

      // Eine Aufgabe ohne Datum: Kennzahlen da, Next-Up leer.
      await page.goto('/board');
      await waitReady(page);
      await page.evaluate(async () => {
        const r = window.joinBoard.repo;
        const [column] = await r.columns.list();
        await r.tasks.create({ title: 'Ohne Datum', columnId: column.id, priority: 'medium', dueDate: null });
        await window.joinBoard.settled();
      });
      await page.goto('/dashboard');
      await waitReady(page);
      const nextUp = page.locator('.next-up-empty');
      await expectIllustration(nextUp, 'illu-calendar');
      await expectTarget(nextUp.getByRole('link', { name: 'Aufgabe anlegen' }));
      await scan(page, theme);
    });
  });
}
