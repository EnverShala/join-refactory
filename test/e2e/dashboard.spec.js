import { test, expect } from '@playwright/test';
import { asGuestSession, clearAll, guestBoard } from './helpers.js';

const iso = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Auf dem Board: alle Tasks löschen, dann die angegebenen anlegen. Spalte per Index (3 = Erledigt). */
async function setup(page, specs) {
  return page.evaluate(async (list) => {
    const r = window.joinBoard.repo;
    for (const t of await r.tasks.list()) await r.tasks.delete(t.id, { version: t.version });
    const cols = await r.columns.list();
    const ids = [];
    for (const s of list) {
      const c = await r.tasks.create({
        title: s.title, columnId: cols[s.col ?? 0].id, priority: s.priority ?? 'medium', dueDate: s.dueDate ?? null,
      });
      if (s.archived) await r.tasks.update(c.id, { archived: true, version: c.version });
      ids.push(c.id);
    }
    await window.joinBoard.settled();
    return { ids, cols: cols.map((c) => c.id) };
  }, specs);
}

const full = [
  { title: 'Dringend Morgen', priority: 'urgent', dueDate: iso(1) },
  { title: 'Dringend Offen', priority: 'urgent', col: 1 },
  { title: 'Ueberfaellig Eins', dueDate: iso(-3), col: 1 },
  { title: 'Fertig Eins', col: 3 },
  { title: 'Archiviert Eins', priority: 'urgent', archived: true },
];

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await guestBoard(page);
});

const tile = (page, text) => page.locator('a.stat-tile').filter({ hasText: text });

test('Leeres Konto zeigt Leerzustand mit Link Aufgabe anlegen', async ({ page }) => {
  await setup(page, []);
  await page.goto('/dashboard');
  await expect(page.locator('.empty-state')).toContainText('Noch keine Aufgaben');
  await expect(page.getByRole('link', { name: 'Aufgabe anlegen' })).toHaveAttribute('href', '/board?new=1');
});

for (const [hour, text] of [[8, 'Guten Morgen'], [13, 'Guten Tag'], [20, 'Guten Abend']]) {
  test(`Begruessung um ${hour} Uhr: ${text}`, async ({ page }) => {
    const d = new Date();
    d.setHours(hour, 0, 0, 0);
    await page.clock.setFixedTime(d);
    await page.goto('/dashboard');
    await expect(page.locator('#greeting')).toContainText(text);
    await expect(page.locator('#greeting')).toContainText('Gast');
  });
}

test('Kachelwerte stimmen, archivierte Tasks zaehlen nicht', async ({ page }) => {
  await setup(page, full);
  await page.goto('/dashboard');
  await expect(tile(page, 'dringend, nächste Frist')).toContainText(/^\s*2/);
  await expect(tile(page, '1 überfällig')).toContainText(/^\s*1/);
  await expect(tile(page, 'Aufgaben gesamt')).toContainText(/^\s*4/);
  await expect(tile(page, '1 erledigt')).toContainText(/^\s*1/);
  const date = await page.evaluate((s) => new Intl.DateTimeFormat('de', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(`${s}T00:00:00`)), iso(1));
  await expect(tile(page, 'dringend, nächste Frist')).toContainText(date);
});

test('Klick auf Dringend oeffnet gefiltertes Board', async ({ page }) => {
  await setup(page, full);
  await page.goto('/dashboard');
  await tile(page, 'dringend, nächste Frist').click();
  await expect(page).toHaveURL(/\/board\?priority=urgent/);
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  await expect(page.locator('li[data-task-id]:visible')).toHaveCount(2);
  await expect(page.locator('[popovertarget="filter-priority"]')).toContainText('Priorität (1)');
});

test('Klick auf Ueberfaellig zeigt nur die ueberfaellige Karte', async ({ page }) => {
  await setup(page, full);
  await page.goto('/dashboard');
  await tile(page, '1 überfällig').click();
  await expect(page).toHaveURL(/due=overdue/);
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  await expect(page.locator('li[data-task-id]:visible')).toHaveCount(1);
  await expect(page.locator('li[data-task-id]:visible')).toContainText('Ueberfaellig Eins');
});

test('Spaltenkachel fuehrt zur hervorgehobenen Spalte', async ({ page }) => {
  const { cols } = await setup(page, full);
  await page.goto('/dashboard');
  await page.locator(`a.stat-tile[href="/board?column=${cols[1]}"]`).click();
  await expect(page).toHaveURL(new RegExp(`column=${cols[1]}`));
  await expect(page.locator(`section.column[data-column-id="${cols[1]}"]`)).toHaveAttribute('data-highlight', '');
});

test('Kachel Naechste Frist oeffnet den Task-Dialog', async ({ page }) => {
  const { ids } = await setup(page, full);
  await page.goto('/dashboard');
  await page.locator(`a.stat-tile[href="/board?task=${ids[0]}"]`).click();
  await expect(page.locator('dialog[open]')).toBeVisible();
  await expect(page.locator('dialog[open]')).toContainText('Dringend Morgen');
});

test('Ohne Erledigt-Spalte gibt es einen Hinweis statt Link', async ({ page }) => {
  await setup(page, full);
  await page.evaluate(async () => { await window.joinBoard.repo.setDoneColumn(null); });
  await page.goto('/dashboard');
  await expect(page.locator('.stat-tile .stat-note')).toHaveText('Keine Erledigt-Spalte');
  await expect(page.locator('div.stat-tile')).toHaveCount(1);
});

test('Kacheln haben zugaengliche Namen und genug Hoehe', async ({ page }) => {
  await setup(page, full);
  await page.goto('/dashboard');
  const tiles = page.locator('a.stat-tile');
  await expect(tiles.first()).toContainText(/öffnet gefiltertes Board/);
  for (const el of await tiles.all()) {
    expect((await el.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
});

test('Aenderung aus zweitem Tab aktualisiert die Kennzahlen', async ({ page, context }) => {
  await setup(page, full);
  await page.goto('/dashboard');
  await expect(tile(page, 'Aufgaben gesamt')).toContainText(/^\s*4/);
  const other = await context.newPage();
  await asGuestSession(other);
  await other.goto('/board');
  await other.locator('.board:not([aria-busy="true"])').waitFor();
  await other.evaluate(async () => {
    const r = window.joinBoard.repo;
    const cols = await r.columns.list();
    await r.tasks.create({ title: 'Aus Tab zwei', columnId: cols[0].id });
  });
  await expect(tile(page, 'Aufgaben gesamt')).toContainText(/^\s*5/);
});

test.describe('Export-Erinnerung', () => {
  const daysAgo = (n) => new Date(Date.now() - n * 86_400_000).toISOString();
  const reminder = (page) => page.locator('[data-export-reminder]');

  test('ohne Export sichtbar, ohne Fokusraub und ohne Live-Region', async ({ page }) => {
    await setup(page, full);
    await page.goto('/dashboard');
    await expect(reminder(page)).toBeVisible();
    await expect(reminder(page)).toContainText('noch keinen Export');
    await expect(reminder(page)).not.toHaveAttribute('role', /.+/);
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
    await expect(reminder(page).getByRole('link', { name: 'Zu den Datensicherungen' })).toHaveAttribute('href', '/settings#daten');
  });

  test('Export vor 10 Tagen: keine Erinnerung', async ({ page }) => {
    await setup(page, full);
    await page.evaluate((v) => localStorage.setItem('join.lastExport.guest', v), daysAgo(10));
    await page.goto('/dashboard');
    await expect(page.locator('.stats a.stat-tile').first()).toBeVisible();
    await expect(reminder(page)).toBeHidden();
  });

  test('Export vor 40 Tagen: Erinnerung nennt 40 Tage', async ({ page }) => {
    await setup(page, full);
    await page.evaluate((v) => localStorage.setItem('join.lastExport.guest', v), daysAgo(40));
    await page.goto('/dashboard');
    await expect(reminder(page)).toContainText('40 Tage');
  });

  test('Ausblenden bleibt nach Reload und setzt Fokus auf h1', async ({ page }) => {
    await setup(page, full);
    await page.goto('/dashboard');
    await reminder(page).getByRole('button', { name: 'Erinnerung ausblenden' }).click();
    await expect(reminder(page)).toBeHidden();
    await expect(page.locator('#greeting')).toBeFocused();
    await page.reload();
    await expect(page.locator('.stats a.stat-tile').first()).toBeVisible();
    await expect(reminder(page)).toBeHidden();
  });
});
