import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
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
  await expect(page.locator('.dash-progress [data-done]')).toHaveText('1');
  await expect(page.locator('.dash-progress [data-total]')).toHaveText('4');
  const bar = page.getByRole('progressbar', { name: '1 von 4 erledigt' });
  await expect(bar).toHaveAttribute('value', '1');
  await expect(bar).toHaveAttribute('max', '4');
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

test('Spaltenkacheln zeigen die Zahl nur einmal und haben einen ganzen Satz als Namen', async ({ page }) => {
  await setup(page, full);
  await page.goto('/dashboard');
  const columns = page.locator('.stat-columns a.stat-tile');
  await expect(columns).toHaveCount(4);
  await expect(page.getByRole('link', { name: /^\s*\d+ Aufgaben? in .+, öffnet gefiltertes Board/ })).toHaveCount(4);
  await expect(columns.nth(0).locator('.stat-value')).toHaveText('1');
  await expect(columns.nth(1).locator('.stat-value')).toHaveText('2');
  const titles = await page.evaluate(async () => {
    const { openPageRepository } = await import('/src/app/page-repo.js');
    const repo = await openPageRepository({ id: 'guest', isGuest: true });
    return (await repo.columns.list()).map((c) => c.title);
  });
  for (const [i, el] of (await columns.all()).entries()) {
    await expect(el.locator('.stat-label')).toHaveText(titles[i]);
    await expect(el.locator('.stat-label')).not.toContainText(/\d/);
  }
});

test('Next-Up-Eintrag oeffnet den Task-Dialog', async ({ page }) => {
  const { ids } = await setup(page, full);
  await page.goto('/dashboard');
  await page.locator(`a.next-up-item[href="/board?task=${ids[0]}"]`).click();
  await expect(page.locator('dialog[open]')).toBeVisible();
  await expect(page.locator('dialog[open]')).toContainText('Dringend Morgen');
});

test('Next-Up: ueberfaellige zuerst, hoechstens drei, ohne Erledigte und Archivierte', async ({ page }) => {
  const { ids } = await setup(page, [
    { title: 'Spaet', dueDate: iso(20) },
    { title: 'Bald', dueDate: iso(1) },
    { title: 'Alt', dueDate: iso(-9) },
    { title: 'Gestern', dueDate: iso(-1), col: 1 },
    { title: 'Fertig', dueDate: iso(-30), col: 3 },
    { title: 'Weg', dueDate: iso(-30), archived: true },
  ]);
  await page.goto('/dashboard');
  const items = page.locator('a.next-up-item');
  await expect(items.locator('.next-up-title')).toHaveText(['Alt', 'Gestern', 'Bald']);
  await expect(items.first()).toHaveAttribute('href', `/board?task=${ids[2]}`);
  const badge = items.first().locator('.badge[data-due="overdue"]');
  await expect(badge.locator('svg.icon use')).toHaveAttribute('href', /#triangle-alert$/);
  const date = await page.evaluate((s) => new Intl.DateTimeFormat('de', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(`${s}T00:00:00`)), iso(-9));
  await expect(badge.locator('time')).toHaveText(date);
  await expect(badge.locator('.visually-hidden')).toHaveText(', überfällig');
  await expect(items.nth(2).locator('.badge[data-due="overdue"]')).toHaveCount(0);
  // Idee 4: Next-Up zeigt auch bei "Bald"/"Heute" das Datum (Karten bleiben beim Wort).
  const soonDate = await page.evaluate((s) => new Intl.DateTimeFormat('de', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(`${s}T00:00:00`)), iso(1));
  await expect(items.nth(2).locator('.badge[data-due="soon"] time')).toHaveText(`Bald, ${soonDate}`);
});

test('Next-Up leer: Hinweis mit Handlung Aufgabe anlegen', async ({ page }) => {
  await setup(page, [{ title: 'Ohne Datum' }]);
  await page.goto('/dashboard');
  await expect(page.locator('.next-up-empty')).toContainText('Keine offenen Aufgaben mit Fälligkeitsdatum.');
  await expect(page.locator('.next-up-empty').getByRole('link', { name: 'Aufgabe anlegen' })).toHaveAttribute('href', '/board?new=1');
});

test('Ohne Erledigt-Spalte gibt es einen Hinweis statt Link', async ({ page }) => {
  await setup(page, full);
  await page.evaluate(async () => { await window.joinBoard.repo.setDoneColumn(null); });
  await page.goto('/dashboard');
  await expect(page.locator('.dash-progress .stat-note')).toHaveText('Keine Erledigt-Spalte');
  await expect(page.locator('.dash-progress [data-total]')).toHaveText('4');
  await expect(page.getByRole('progressbar')).toHaveCount(0);
});

test('Kacheln haben zugaengliche Namen und genug Hoehe', async ({ page }) => {
  await setup(page, full);
  await page.goto('/dashboard');
  const tiles = page.locator('a.stat-tile, a.next-up-item');
  await expect(page.locator('a.stat-tile').first()).toContainText(/öffnet gefiltertes Board/);
  for (const el of await tiles.all()) {
    expect((await el.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
});

test('Aenderung aus zweitem Tab aktualisiert die Kennzahlen', async ({ page, context }) => {
  await setup(page, full);
  await page.goto('/dashboard');
  await expect(page.locator('.dash-progress [data-total]')).toHaveText('4');
  const other = await context.newPage();
  await asGuestSession(other);
  await other.goto('/board');
  await other.locator('.board:not([aria-busy="true"])').waitFor();
  await other.evaluate(async () => {
    const r = window.joinBoard.repo;
    const cols = await r.columns.list();
    await r.tasks.create({ title: 'Aus Tab zwei', columnId: cols[0].id });
  });
  await expect(page.locator('.dash-progress [data-total]')).toHaveText('5');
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

// Quick 270101-kiq Plan 03: Satz zu heute fälligen Aufgaben im Untertitel (zwei Sätze).
test.describe('Heute faellig', () => {
  const due = (page) => page.locator('.dashboard-subtitle [data-due-today]');
  /** Mittag des heutigen Tages, damit iso(0) im Browser sicher "heute" ist. */
  async function noon(page) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    await page.clock.setFixedTime(d);
  }

  test('nichts heute faellig', async ({ page }) => {
    await setup(page, [{ title: 'Morgen', dueDate: iso(1) }, { title: 'Gestern', dueDate: iso(-1) }]);
    await noon(page);
    await page.goto('/dashboard');
    await expect(due(page)).toHaveText('Heute ist nichts fällig.');
    await expect(page.locator('.dashboard-subtitle')).toHaveText('2 offene Aufgaben. Heute ist nichts fällig.');
  });

  test('eine Aufgabe heute faellig', async ({ page }) => {
    await setup(page, [{ title: 'Heute Eins', dueDate: iso(0) }, { title: 'Morgen', dueDate: iso(1) }]);
    await noon(page);
    await page.goto('/dashboard');
    await expect(due(page)).toHaveText('1 Aufgabe ist heute fällig.');
  });

  const three = [
    { title: 'Heute A', dueDate: iso(0) },
    { title: 'Heute B', dueDate: iso(0), col: 1 },
    { title: 'Heute C', dueDate: iso(0), priority: 'urgent' },
    { title: 'Heute archiviert', dueDate: iso(0), archived: true },
    { title: 'Heute erledigt', dueDate: iso(0), col: 3 },
  ];

  test('drei heute faellig, archivierte und erledigte zaehlen nicht', async ({ page }) => {
    await setup(page, three);
    await noon(page);
    await page.goto('/dashboard');
    await expect(due(page)).toHaveText('3 Aufgaben sind heute fällig.');
    await expect(page.locator('.dashboard-subtitle')).toHaveText('3 offene Aufgaben. 3 Aufgaben sind heute fällig.');
  });

  test('EN nach Neuladen: 3 tasks are due today', async ({ page }) => {
    await setup(page, three);
    await noon(page);
    // Die Übersicht rendert bei localechange nicht neu: Sprache setzen und neu laden.
    await page.evaluate(() => localStorage.setItem('join.lang', 'en'));
    await page.goto('/dashboard');
    await expect(due(page)).toHaveText('3 tasks are due today.');
    await expect(page.locator('.dashboard-subtitle')).toHaveText('3 open tasks. 3 tasks are due today.');
  });
});

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test.describe('Mobil 390x844', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
  });

  /** Positionen bei scrollY 0: Kacheln, Next-Up, Container und Oberkante der Bottom-Nav. */
  async function boxes(page) {
    await page.goto('/dashboard');
    await expect(page.locator('.stat-columns a.stat-tile')).toHaveCount(4);
    await page.evaluate(() => document.fonts.ready);
    return page.evaluate(() => {
      const box = (el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, width: r.width }; };
      return {
        scrollY,
        tiles: [...document.querySelectorAll('.stat-columns a.stat-tile')].map(box),
        next: box(document.querySelector('.next-up')),
        stats: box(document.querySelector('.stats')),
        nav: box(document.querySelector('.bottom-nav')),
      };
    });
  }

  test('Spaltenkarten im 2x2-Raster unter Next-Up, alles ohne Scrollen sichtbar', async ({ page }) => {
    await page.evaluate(() => localStorage.setItem('join.lastExport.guest', new Date().toISOString()));
    const { scrollY, tiles: [a, b, c, d], next, stats, nav } = await boxes(page);
    await expect(page.locator('[data-export-reminder]')).toBeHidden();
    expect(scrollY).toBe(0);
    expect(Math.abs(a.top - b.top)).toBeLessThanOrEqual(2);
    expect(Math.abs(c.top - d.top)).toBeLessThanOrEqual(2);
    expect(b.left).toBeGreaterThan(a.left);
    expect(Math.abs(c.left - a.left)).toBeLessThanOrEqual(2);
    expect(c.top).toBeGreaterThanOrEqual(a.bottom);
    expect(next.bottom).toBeLessThanOrEqual(a.top);
    expect(Math.abs(next.width - stats.width)).toBeLessThanOrEqual(1);
    expect(d.bottom).toBeLessThanOrEqual(nav.top);
  });

  test('auch mit sichtbarer Export-Erinnerung endet die vierte Spaltenkarte ueber der Bottom-Navigation', async ({ page }) => {
    const { tiles, nav } = await boxes(page);
    await expect(page.locator('[data-export-reminder]')).toBeVisible();
    expect(tiles[3].bottom).toBeLessThanOrEqual(nav.top);
    for (const el of await page.locator('[data-export-reminder]').locator('a, button').all()) {
      expect((await el.boundingBox()).height).toBeGreaterThanOrEqual(44);
    }
  });

  for (const theme of ['dark', 'light']) {
    for (const [name, specs, marker] of [
      ['mit ueberfaelligem Eintrag', full, 'a.next-up-item .badge[data-due="overdue"]'],
      ['mit leerem Next-Up', [{ title: 'Ohne Datum' }], '.next-up-empty'],
    ]) {
      test(`axe ${theme}: Uebersicht ${name}`, async ({ page }) => {
        await setup(page, specs);
        await page.addInitScript((t) => localStorage.setItem('join.theme', t), theme);
        await page.goto('/dashboard');
        await expect(page.locator(marker)).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await page.evaluate(() => document.getAnimations().forEach((x) => x.finish()));
        const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
        expect(violations, violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`).join('\n')).toEqual([]);
      });
    }
  }
});
