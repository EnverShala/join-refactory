import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoClean, gotoReady, waitReady } from './helpers.js';

// Hinweis: axe prueft Kontrast auf Glasflaechen nicht zuverlaessig (Pitfall 2).
// Das Gate dafuer ist tools/contrast.mjs (npm run contrast).
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function scan(page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const msg = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`).join('\n');
  expect(violations, msg).toEqual([]);
}

const choose = (page, name, value) => page.locator(`[data-pref="${name}"] label.segmented-option:has(input[value="${value}"])`).click();

for (const theme of ['dark', 'light']) {
  for (const lang of ['de', 'en']) {
    test.describe(`${theme} / ${lang}`, () => {
      test.beforeEach(async ({ page }) => {
        await gotoClean(page, '/styleguide');
        await choose(page, 'theme', theme);
        await choose(page, 'lang', lang);
        await expect(page.locator('html')).toHaveAttribute('lang', lang);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
      });

      test('Styleguide', async ({ page }) => {
        await scan(page);
      });

      test('Styleguide mit offenem Dialog', async ({ page }) => {
        await page.locator('[data-dialog-open="sg-dialog"]').click();
        await expect(page.locator('#sg-dialog')).toHaveAttribute('open', '');
        await page.waitForTimeout(400);
        await scan(page);
      });

      test('Styleguide mit offenem Menü', async ({ page }) => {
        await page.locator('[popovertarget="sg-menu"]').click();
        await expect(page.locator('#sg-menu:popover-open')).toHaveCount(1);
        await page.waitForTimeout(400);
        await scan(page);
      });

      test('Startseite', async ({ page }) => {
        await gotoClean(page, '/');
        await scan(page);
      });
    });
  }
}

// Phase 3: alle App-Seiten in beiden Themes, Sprachen und Viewports.
const PUBLIC_PAGES = ['/login', '/signup', '/imprint.de', '/imprint.en', '/privacy.de', '/privacy.en', '/accessibility.de', '/accessibility.en', '/help.de', '/help.en'];
const APP_PAGES = ['/dashboard', '/board', '/contacts', '/settings'];

async function prepare(page, { theme, lang, width, guest }) {
  await page.setViewportSize({ width, height: 800 });
  await page.addInitScript(([t, l]) => {
    localStorage.setItem('join.theme', t);
    localStorage.setItem('join.lang', l);
  }, [theme, lang]);
  if (guest) {
    // Echter Gast-Login, damit die Demo-Daten gesät sind (sonst nur Leerzustände).
    await gotoReady(page, '/login');
    await page.getByRole('button', { name: /Gast|guest/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.waitForLoadState('networkidle');
  }
}

async function settle(page) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
}

for (const theme of ['dark', 'light']) {
  for (const lang of ['de', 'en']) {
    for (const width of [320, 1280]) {
      test.describe(`Phase 3 ${theme} / ${lang} / ${width}`, () => {
        for (const path of PUBLIC_PAGES) {
          test(`axe ${path}`, async ({ page }) => {
            await prepare(page, { theme, lang, width });
            await gotoClean(page, path);
            await settle(page);
            await scan(page);
          });
        }
        for (const path of APP_PAGES) {
          test(`axe ${path}`, async ({ page }) => {
            await prepare(page, { theme, lang, width, guest: true });
            await gotoClean(page, path);
            await settle(page);
            await scan(page);
          });
        }
      });
    }
  }
}

test.describe('Phase 3 Zustände', () => {
  test('contacts Detail (?contact=id)', async ({ page }) => {
    await prepare(page, { theme: 'dark', lang: 'de', width: 1280, guest: true });
    await gotoClean(page, '/contacts');
    await page.locator('a.contact-row').first().click();
    await expect(page).toHaveURL(/contact=/);
    await settle(page);
    await scan(page);
  });

  test('contacts Dialog offen', async ({ page }) => {
    await prepare(page, { theme: 'light', lang: 'en', width: 320, guest: true });
    await gotoClean(page, '/contacts');
    await page.locator('#contact-new').click();
    await expect(page.locator('#contact-dialog')).toBeVisible();
    await page.waitForTimeout(400);
    await scan(page);
  });

  test('Benutzermenü offen', async ({ page }) => {
    await prepare(page, { theme: 'dark', lang: 'de', width: 1280, guest: true });
    await gotoClean(page, '/dashboard');
    await page.locator('[popovertarget="user-menu"]').click();
    await expect(page.locator('#user-menu:popover-open')).toHaveCount(1);
    await page.waitForTimeout(400);
    await scan(page);
  });

  test('Login mit Fehlerzusammenfassung', async ({ page }) => {
    await prepare(page, { theme: 'dark', lang: 'de', width: 1280 });
    await gotoClean(page, '/login');
    await page.locator('form[data-ready]').waitFor({ state: 'attached' });
    await page.locator('form button[type="submit"]').first().click();
    await expect(page.locator('.error-summary')).toBeVisible();
    await settle(page);
    await scan(page);
  });
});

// Phase 4: Board, Task-Dialog, Lightbox-freie Zustände und Archiv (TSK-07).
for (const theme of ['dark', 'light']) {
  for (const lang of ['de', 'en']) {
    for (const width of [320, 1280]) {
      test.describe(`Board ${theme} / ${lang} / ${width}px`, () => {
        test.beforeEach(async ({ page }) => {
          await page.setViewportSize({ width, height: 800 });
          await page.goto('/login');
          await page.evaluate(([th, lg]) => { localStorage.setItem('join.theme', th); localStorage.setItem('join.lang', lg); }, [theme, lang]);
          await page.reload();
          await waitReady(page);
          await page.locator('button:has-text("Als Gast"), button:has-text("as guest")').first().click();
          await page.waitForURL(/\/dashboard$/);
          await page.goto('/board');
          await expect(page.locator('.board')).not.toHaveAttribute('aria-busy', 'true');
          await waitReady(page);
          await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
        });

        test('Board', async ({ page }) => { await scan(page); });

        test('Task-Dialog (anlegen)', async ({ page }) => {
          await page.locator('[data-action="new-task"]').first().click();
          await expect(page.locator('dialog.task-dialog')).toBeVisible();
          await page.waitForTimeout(400);
          await scan(page);
        });

        test('Task-Dialog (Detail)', async ({ page }) => {
          await page.locator('.card-task a').first().click();
          await expect(page.locator('dialog.task-dialog')).toBeVisible();
          await page.waitForTimeout(400);
          await scan(page);
        });

        test('Archiv', async ({ page }) => {
          await page.goto('/board?archive=1');
          await expect(page.locator('dialog.archive-dialog')).toBeVisible();
          await page.waitForTimeout(400);
          await scan(page);
        });
      });
    }
  }
}

// Phase 5: Verschieben-Menü offen und Karte aufgenommen.
for (const theme of ['dark', 'light']) {
  for (const lang of ['de', 'en']) {
    for (const width of [320, 1280]) {
      test.describe(`Board verschieben ${theme} / ${lang} / ${width}px`, () => {
        test.beforeEach(async ({ page }) => {
          await page.setViewportSize({ width, height: 800 });
          await page.goto('/login');
          await page.evaluate(([th, lg]) => { localStorage.setItem('join.theme', th); localStorage.setItem('join.lang', lg); }, [theme, lang]);
          await page.reload();
          await waitReady(page);
          await page.locator('button:has-text("Als Gast"), button:has-text("as guest")').first().click();
          await page.waitForURL(/\/dashboard$/);
          await page.goto('/board');
          await expect(page.locator('.board')).not.toHaveAttribute('aria-busy', 'true');
          await waitReady(page);
          await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
        });

        test('Board mit offenem Verschieben-Menü', async ({ page }) => {
          await page.locator('button.card-menu-btn').first().click();
          await expect(page.locator('#move-menu:popover-open')).toHaveCount(1);
          await page.waitForTimeout(400);
          await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
          if (width === 320) {
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
          }
          await scan(page);
        });

        test('Board mit aufgenommener Karte', async ({ page }) => {
          await page.locator('.card-task .card-title a').first().focus();
          await page.keyboard.press('Space');
          await expect(page.locator('li[data-grabbed]')).toHaveCount(1);
          await scan(page);
          await page.keyboard.press('Escape');
        });
      });
    }
  }
}

// Phase 6: Filter, Palette, Labels-, Spalten- und Kürzel-Dialog.
for (const theme of ['dark', 'light']) {
  for (const lang of ['de', 'en']) {
    test.describe(`Phase 6 ${theme} / ${lang}`, () => {
      test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.goto('/login');
        await page.evaluate(([th, lg]) => { localStorage.setItem('join.theme', th); localStorage.setItem('join.lang', lg); }, [theme, lang]);
        await page.reload();
        await waitReady(page);
        await page.locator('button:has-text("Als Gast"), button:has-text("as guest")').first().click();
        await page.waitForURL(/\/dashboard$/);
        await page.locator('[data-action="open-palette"]').waitFor();
      });

      const toBoard = async (page, query = '') => {
        await page.goto(`/board${query}`);
        await expect(page.locator('.board')).not.toHaveAttribute('aria-busy', 'true');
        await waitReady(page);
        await page.locator('[data-action="open-palette"]').waitFor();
        await settle(page);
      };

      test('Board mit aktivem Filter', async ({ page }) => {
        await toBoard(page, '?priority=urgent');
        await scan(page);
      });

      test('Board mit offenem Filter-Popover', async ({ page }) => {
        await toBoard(page);
        await page.locator('[popovertarget="filter-priority"]').click();
        await expect(page.locator('#filter-priority:popover-open')).toHaveCount(1);
        await page.waitForTimeout(400);
        await settle(page);
        await scan(page);
      });

      test('Palette mit Eingabe und aktiver Option', async ({ page }) => {
        await toBoard(page);
        await page.keyboard.press('Control+k');
        await expect(page.locator('dialog.palette')).toBeVisible();
        await page.locator('dialog.palette input[role="combobox"]').fill('a');
        await page.keyboard.press('ArrowDown');
        await page.waitForTimeout(400);
        await settle(page);
        await scan(page);
      });

      test('Labels-Dialog', async ({ page }) => {
        await toBoard(page);
        await page.locator('.board-toolbar [data-action="manage-labels"]').click();
        await expect(page.locator('dialog.labels-dialog[open]')).toBeVisible();
        await page.waitForTimeout(400);
        await settle(page);
        await scan(page);
      });

      test('Spalte-löschen-Dialog', async ({ page }) => {
        await toBoard(page);
        const col = page.locator('section.column').first();
        await col.locator('[data-column-menu]').click();
        await col.locator('[data-column-action="delete"]').click();
        await expect(page.locator('dialog.column-dialog[open]')).toBeVisible();
        await page.waitForTimeout(400);
        await settle(page);
        await scan(page);
      });

      test('Kürzel-Dialog', async ({ page }) => {
        await page.keyboard.press('?');
        await expect(page.locator('dialog.shortcut-help')).toBeVisible();
        await page.waitForTimeout(400);
        await settle(page);
        await scan(page);
      });
    });
  }
}

// Phase 7: Hilfe mit allen Aufklapp-Gruppen, Settings-Dialoge (Daten), Export-Erinnerung.
import { makeExport } from '../fixtures/make-export.mjs';

const jsonFile = (name, content) => ({ name, mimeType: 'application/json', buffer: Buffer.from(typeof content === 'string' ? content : JSON.stringify(content)) });

for (const theme of ['dark', 'light']) {
  for (const lang of ['de', 'en']) {
    test.describe(`Phase 7 ${theme} / ${lang}`, () => {
      test(`Hilfe mit offenen details (${lang})`, async ({ page }) => {
        await prepare(page, { theme, lang, width: 320 });
        await gotoClean(page, `/help.${lang}`);
        await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
        await settle(page);
        await scan(page);
      });

      test('Dashboard mit Export-Erinnerung', async ({ page }) => {
        await prepare(page, { theme, lang, width: 1280, guest: true });
        await gotoClean(page, '/dashboard');
        await expect(page.locator('[data-export-reminder]')).toBeVisible();
        await settle(page);
        await scan(page);
      });

      test.describe('Settings Daten', () => {
        test.beforeEach(async ({ page }) => {
          await prepare(page, { theme, lang, width: 1280, guest: true });
          await gotoClean(page, '/settings');
          await page.locator('html[data-ready]').waitFor({ state: 'attached' });
          await settle(page);
        });

        test('Gruppe Daten im Ruhezustand', async ({ page }) => { await scan(page); });

        test('Import-Dialog leer, mit Fehlerbox und mit Zusammenfassung', async ({ page }) => {
          await page.locator('#daten [data-action="import"]').click();
          await expect(page.locator('#import-dialog')).toBeVisible();
          await page.waitForTimeout(400);
          await scan(page);
          await page.locator('#import-file').setInputFiles(jsonFile('kaputt.json', '{ nicht json'));
          await expect(page.locator('#import-dialog .import-error')).toBeVisible();
          await page.waitForTimeout(200);
          await scan(page);
          await page.locator('#import-file').setInputFiles(jsonFile('ok.json', makeExport({ tasks: 2 })));
          await expect(page.locator('#import-dialog [data-import-summary]')).toBeVisible();
          await page.waitForTimeout(200);
          await scan(page);
        });

        test('Alle-löschen- und Konto-löschen-Dialog', async ({ page }) => {
          await page.locator('#daten [data-action="clear-all"]').click();
          await expect(page.locator('#clear-dialog')).toBeVisible();
          await page.waitForTimeout(400);
          await scan(page);
          await page.keyboard.press('Escape');
          await expect(page.locator('#clear-dialog')).toBeHidden();
          await page.locator('#daten [data-action="delete-account"]').click();
          await expect(page.locator('#delete-dialog')).toBeVisible();
          await page.waitForTimeout(400);
          await scan(page);
        });
      });
    });
  }
}

test.describe('Phase 7 Dialoge bei 320 px', () => {
  test('Import-, Löschen- und Konto-Dialog', async ({ page }) => {
    await prepare(page, { theme: 'light', lang: 'de', width: 320, guest: true });
    await gotoClean(page, '/settings');
    await page.locator('html[data-ready]').waitFor({ state: 'attached' });
    await settle(page);
    for (const [btn, dlg] of [['import', '#import-dialog'], ['clear-all', '#clear-dialog'], ['delete-account', '#delete-dialog']]) {
      await page.locator(`#daten [data-action="${btn}"]`).click();
      await expect(page.locator(dlg)).toBeVisible();
      await page.waitForTimeout(400);
      await scan(page);
      await page.keyboard.press('Escape');
      await expect(page.locator(dlg)).toBeHidden();
    }
  });
});
