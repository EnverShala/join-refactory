import { test, expect } from '@playwright/test';
import { clearAll, guestBoard, cardOrder, columnIds } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await guestBoard(page);
});

const card = (page, title) => page.locator('li[data-task-id]').filter({ hasText: title });
const search = (page) => page.locator('#board-search');
const chip = (page, cat) => page.locator(`[popovertarget="filter-${cat}"]`);

/** Legt Tasks direkt über das Repository an und wartet auf das Neurendern. */
async function mk(page, spec) {
  const id = await page.evaluate(async (s) => {
    const b = window.joinBoard;
    const cols = await b.repo.columns.list();
    const labels = await b.repo.labels.list();
    const labelIds = (s.labels ?? []).map((n) => labels.find((l) => l.name.toLowerCase() === n).id);
    const created = await b.repo.tasks.create({
      title: s.title, columnId: cols[s.col ?? 0].id, priority: s.priority ?? 'medium', dueDate: s.dueDate ?? null,
      description: s.description ?? '', labelIds,
    });
    await b.settled();
    return created.id;
  }, spec);
  // settled() wartet nicht auf das Neurendern nach Task-Änderungen: erst die Karte im DOM zählt.
  await page.locator(`li[data-task-id="${id}"]`).waitFor({ state: 'attached' });
  return id;
}

const iso = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

async function pick(page, cat, name) {
  await chip(page, cat).click();
  await page.locator(`#filter-${cat}`).getByLabel(name, { exact: true }).check();
  await page.keyboard.press('Escape');
}

test('Suche ignoriert Diakritika, entprellt, steht in der URL und wird angesagt', async ({ page }) => {
  await mk(page, { title: 'Ärger im Build' });
  await mk(page, { title: 'Zebra Notiz' });
  await search(page).fill('arger');
  await expect(card(page, 'Zebra Notiz')).toBeHidden();
  await expect(card(page, 'Ärger im Build')).toBeVisible();
  await expect(page).toHaveURL(/[?&]q=arger/);
  await expect(page.locator('#announcer')).toContainText('1 Aufgabe gefunden', { timeout: 3000 });
  await expect(page.locator('.filter-result')).toContainText('1 Aufgabe gefunden');
});

test('Priorität ODER, Kategorien UND, Chip zeigt Anzahl', async ({ page }) => {
  await mk(page, { title: 'Alpha Eins', priority: 'urgent', labels: ['design'] });
  await mk(page, { title: 'Beta Zwei', priority: 'low', labels: ['entwicklung'] });
  await mk(page, { title: 'Gamma Drei', priority: 'medium' });
  await pick(page, 'priority', 'Dringend');
  await pick(page, 'priority', 'Niedrig');
  await expect(card(page, 'Alpha Eins')).toBeVisible();
  await expect(card(page, 'Beta Zwei')).toBeVisible();
  await expect(card(page, 'Gamma Drei')).toBeHidden();
  await expect(chip(page, 'priority')).toContainText('Priorität (2)');
  await expect(chip(page, 'priority')).toHaveAttribute('data-active', '');
  await expect(chip(page, 'priority')).not.toHaveAttribute('aria-pressed'); // WR-07
  await expect(chip(page, 'priority')).not.toHaveAttribute('aria-haspopup');
  await pick(page, 'label', 'Design');
  await expect(card(page, 'Alpha Eins')).toBeVisible();
  await expect(card(page, 'Beta Zwei')).toBeHidden();
});

test('Fällig: Überfällig und Ohne Datum', async ({ page }) => {
  await mk(page, { title: 'Alt Aufgabe', dueDate: iso(-5) });
  await mk(page, { title: 'Spaet Aufgabe', dueDate: iso(30) });
  await mk(page, { title: 'Ohne Termin' });
  await pick(page, 'due', 'Überfällig');
  await expect(card(page, 'Alt Aufgabe')).toBeVisible();
  await expect(card(page, 'Spaet Aufgabe')).toBeHidden();
  await expect(card(page, 'Ohne Termin')).toBeHidden();
  await pick(page, 'due', 'Ohne Datum');
  await expect(card(page, 'Ohne Termin')).toBeVisible();
  await expect(card(page, 'Alt Aufgabe')).toBeHidden();
});

test('Spalte ohne Treffer zeigt Hinweis, Zähler zeigt sichtbare Zahl', async ({ page }) => {
  await mk(page, { title: 'Nur Hier Xyzzy', col: 0 });
  await search(page).fill('xyzzy');
  const cols = await columnIds(page);
  const other = page.locator(`section.column[data-column-id="${cols[1]}"]`);
  await expect(other.locator('li.no-matches')).toHaveText('Keine Treffer in dieser Spalte');
  await expect(other).toBeVisible();
  const first = page.locator(`section.column[data-column-id="${cols[0]}"] .column-head > .chip`);
  await expect(first).toContainText('1');
});

test('Ungültige Query-Werte werden verworfen', async ({ page }) => {
  await page.goto('/board?priority=urgent,kaputt&due=xyz&label=nicht-uuid&q=%3Cscript%3E');
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  await expect(chip(page, 'priority')).toContainText('Priorität (1)');
  await expect(chip(page, 'due')).not.toHaveAttribute('data-active');
  await expect(chip(page, 'label')).not.toHaveAttribute('data-active');
  await expect(search(page)).toHaveValue('<script>');
});

test('Zurück stellt den vorherigen Filter her, task-Parameter bleibt erhalten', async ({ page }) => {
  await mk(page, { title: 'Hoch Aufgabe', priority: 'urgent' });
  const id = await mk(page, { title: 'Tief Aufgabe', priority: 'low' });
  await pick(page, 'priority', 'Dringend');
  await expect(card(page, 'Tief Aufgabe')).toBeHidden();
  await pick(page, 'priority', 'Niedrig');
  await expect(card(page, 'Tief Aufgabe')).toBeVisible();
  await page.goBack();
  await expect(chip(page, 'priority')).toContainText('Priorität (1)');
  await expect(card(page, 'Tief Aufgabe')).toBeHidden();
  await page.goto(`/board?priority=urgent&task=${id}`);
  await expect(page.locator('dialog[open]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/priority=urgent/);
});

test('Filter zurücksetzen zeigt alles, Fokus im Suchfeld, Button verborgen', async ({ page }) => {
  await mk(page, { title: 'Reset Kandidat' });
  const reset = page.locator('[data-action="reset-filter"]');
  await expect(reset).toBeHidden();
  await search(page).fill('nichtvorhanden');
  await expect(reset).toBeVisible();
  await expect(card(page, 'Reset Kandidat')).toBeHidden();
  await reset.click();
  await expect(card(page, 'Reset Kandidat')).toBeVisible();
  await expect(search(page)).toBeFocused();
  await expect(search(page)).toHaveValue('');
  await expect(reset).toBeHidden();
});

test('Tastatur-Verschieben bei aktivem Filter hält ausgeblendete Karten unverändert', async ({ page }) => {
  const a = await mk(page, { title: 'Move Aaa', priority: 'urgent' });
  const x = await mk(page, { title: 'Move Xxx', priority: 'low' });
  const b = await mk(page, { title: 'Move Bbb', priority: 'urgent' });
  const cols = await columnIds(page);
  const before = (await cardOrder(page))[cols[0]];
  await page.locator('#board-search').fill('move');
  await pick(page, 'priority', 'Dringend');
  await expect(card(page, 'Move Xxx')).toBeHidden();
  const first = page.locator(`li[data-task-id="${a}"] .card-title a`);
  await first.focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  await expect(page.locator('#announcer')).not.toBeEmpty();
  // WR-02: Die Trefferansage darf die Verschiebe-Ansage nicht nachträglich überschreiben.
  await page.waitForTimeout(800);
  await expect(page.locator('#announcer')).not.toContainText('gefunden');
  await page.locator('[data-action="reset-filter"]').click();
  await expect(card(page, 'Move Xxx')).toBeVisible();
  await page.waitForTimeout(300);
  const after = (await cardOrder(page))[cols[0]];
  const rel = (list) => list.filter((id) => [a, x, b].includes(id));
  expect(rel(before)).toEqual([a, x, b]);
  const r = rel(after);
  expect(r.indexOf(a)).toBeGreaterThan(r.indexOf(b));
  expect(r).toContain(x);
  expect(r.indexOf(x)).toBeGreaterThanOrEqual(0);
});

test('column hebt Spalte hervor ohne Fokus, focus=search fokussiert Suche', async ({ page }) => {
  const cols = await columnIds(page);
  await page.goto(`/board?column=${cols[1]}`);
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  await expect(page.locator(`section.column[data-column-id="${cols[1]}"]`)).toHaveAttribute('data-highlight', '');
  expect(await page.evaluate(() => !!document.activeElement?.closest('section.column'))).toBe(false);
  await page.goto('/board?focus=search');
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  await expect(search(page)).toBeFocused();
  await expect(page).not.toHaveURL(/focus=/);
});

test('Fokussierte Karte liegt nicht unter der sticky Toolbar', async ({ page }) => {
  for (let i = 0; i < 8; i++) await mk(page, { title: `Scroll ${i}` });
  const links = page.locator('li[data-task-id] .card-title a');
  const n = await links.count();
  await links.nth(n - 1).focus();
  const tb = await page.locator('.board-toolbar').boundingBox();
  const box = await links.nth(n - 1).boundingBox();
  expect(box.y + box.height).toBeGreaterThan(tb.y + tb.height - 1);
  await links.nth(0).focus();
  const box0 = await links.nth(0).boundingBox();
  const tb0 = await page.locator('.board-toolbar').boundingBox();
  expect(box0.y).toBeGreaterThanOrEqual(tb0.y + tb0.height - 1);
});

test('Zielgröße und Reflow bei 320 px', async ({ page }) => {
  for (const loc of [search(page), chip(page, 'assignee'), chip(page, 'label'), chip(page, 'priority'), chip(page, 'due')]) {
    const box = await loc.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(24);
    expect(box.height).toBeGreaterThanOrEqual(24);
  }
  await page.setViewportSize({ width: 320, height: 700 });
  const over = await page.evaluate(() => {
    const el = document.querySelector('.board-toolbar');
    return el.scrollWidth - el.clientWidth;
  });
  expect(over).toBeLessThanOrEqual(0);
});
