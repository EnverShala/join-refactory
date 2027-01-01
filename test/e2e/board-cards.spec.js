// Quick 270101-kiq (Plan 02): lebendigere Board-Karten. Prioritätskante, Avatar-Stapel mit
// zugänglichem Namen, Fortschrittsring, angehobene Karte beim Ziehen und axe in Hell/Dunkel.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { clearAll, guestBoard, cardOrder, columnIds, waitReady } from './helpers.js';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const FIVE = ['Anna Beispiel', 'Ben Muster', 'Clara Vogel', 'David Lang', 'Emma Roth'];

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/login');
  await clearAll(page);
});

const cardByTitle = (page, title) => page.locator('.card-task', { hasText: title });

async function reloadBoard(page) {
  await page.reload();
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  await waitReady(page);
}

/** Gast-Board; „Teamziele …“ bekommt fünf Zuweisungen direkt in IndexedDB, danach neu laden. */
async function seededBoard(page) {
  await guestBoard(page);
  await page.evaluate(async (names) => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('join-guest'); r.onsuccess = () => res(r.result); r.onerror = rej; });
    const all = (store) => new Promise((res) => { const g = db.transaction(store).objectStore(store).getAll(); g.onsuccess = () => res(g.result); });
    const byName = Object.fromEntries((await all('contacts')).map((c) => [c.name, c.id]));
    const task = (await all('tasks')).find((t) => t.title.startsWith('Teamziele'));
    task.assigneeIds = names.map((n) => byName[n]);
    await new Promise((res, rej) => { const tx = db.transaction('tasks', 'readwrite'); tx.objectStore('tasks').put(task); tx.oncomplete = res; tx.onerror = rej; });
    db.close();
  }, FIVE);
  await reloadBoard(page);
}

/** Kante (::before) der Karte und Vergleichsfarbe des Tokens über ein Hilfselement. */
const edgeOf = (card, token) => card.evaluate((el, tok) => {
  const s = getComputedStyle(el, '::before');
  const probe = document.createElement('span');
  probe.style.setProperty('color', `var(--${tok})`);
  document.body.append(probe);
  const want = getComputedStyle(probe).color;
  probe.remove();
  return { display: s.display, w: parseFloat(s.width), h: parseFloat(s.height), bg: s.backgroundColor, want };
}, token);

const PRIO = [['urgent', 'Startseite neu gestalten'], ['medium', 'Teamziele'], ['low', 'Newsletter vorbereiten']];

async function expectEdges(page) {
  for (const [prio, title] of PRIO) {
    const card = cardByTitle(page, title);
    await expect(card).toHaveAttribute('data-priority', prio);
    const e = await edgeOf(card, prio);
    expect(e.display, prio).not.toBe('none');
    expect(e.w, prio).toBeGreaterThanOrEqual(3);
    expect(e.h, prio).toBeGreaterThan(0);
    expect(e.bg, prio).toBe(e.want);
    await expect(card.locator('.card-foot .badge[data-priority] svg')).toHaveCount(1);
    await expect(card.locator('.card-foot .badge[data-priority]')).toHaveText(/\S/);
  }
}

test('Prioritätskante in Standard- und kompakter Dichte, forced-colors ohne Kante', async ({ page }) => {
  await guestBoard(page);
  await expectEdges(page);
  await page.evaluate(() => localStorage.setItem('join.density', 'compact'));
  await reloadBoard(page);
  await expect(page.locator('.card-task .card-desc:visible')).toHaveCount(0);
  await expectEdges(page);
  await page.emulateMedia({ forcedColors: 'active' });
  for (const [prio, title] of PRIO) {
    const card = cardByTitle(page, title);
    expect((await edgeOf(card, prio)).display).toBe('none');
    await expect(card.locator('.card-foot .badge[data-priority]')).toBeVisible();
  }
});

test('Avatar-Stapel: drei überlappende Kreise, +2 und Name per ListFormat (DE/EN)', async ({ page }) => {
  await seededBoard(page);
  const card = cardByTitle(page, 'Teamziele');
  const stack = card.locator('.avatar-stack');
  await expect(stack.locator('.avatar')).toHaveCount(3);
  await expect(stack.locator('.chip')).toHaveText('+2');
  await expect(stack.locator('.chip')).toHaveAttribute('aria-hidden', 'true');
  const [a, b] = await stack.locator('.avatar').evaluateAll((els) => els.slice(0, 2).map((el) => el.getBoundingClientRect().toJSON()));
  expect(a.right - b.left).toBeGreaterThanOrEqual(6);
  await expect(stack.locator('.visually-hidden')).toHaveText('Zugewiesen: Anna Beispiel, Ben Muster, Clara Vogel und 2 weitere');

  const two = cardByTitle(page, 'Feedback der Kundschaft').locator('.avatar-stack');
  await expect(two.locator('.visually-hidden')).toHaveText('Zugewiesen: Felix Sommer und Anna Beispiel');
  await expect(two.locator('.chip')).toHaveCount(0);
  expect(await two.innerText()).not.toContain('+');

  // Karten rendern bei localechange nicht neu: Sprache setzen und neu laden.
  await page.evaluate(() => localStorage.setItem('join.lang', 'en'));
  await reloadBoard(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(cardByTitle(page, 'Teamziele').locator('.avatar-stack .visually-hidden'))
    .toHaveText('Assigned: Anna Beispiel, Ben Muster, Clara Vogel, and 2 more');
});

test('Fortschrittsring statt Balken, Text einmal, Dialog behält <progress>', async ({ page }) => {
  await guestBoard(page);
  const card = cardByTitle(page, 'Anmeldeformular umsetzen');
  const ring = card.locator('.card-ring');
  await expect(ring).toHaveAttribute('aria-hidden', 'true');
  expect(await ring.evaluate((el) => el.style.getPropertyValue('--p'))).toBe('33');
  expect((await ring.boundingBox()).width).toBeGreaterThanOrEqual(16);
  await expect(card.locator('.card-progress-text')).toHaveText('1/3 Unteraufgaben');
  await expect(page.locator('.card-task progress')).toHaveCount(0);
  await expect(page.locator('.card-task .card-ring')).toHaveCount(3);
  await card.locator('.card-title a').click();
  await expect(page.locator('dialog.task-dialog progress')).toHaveAttribute('value', '1');
});

/** Greift eine Karte mit Versatz zur Mitte, liefert Greifpunkt und Greif-Offset (Zeiger minus Mitte). */
async function grab(page, li) {
  const box = await li.locator('.card-task').boundingBox();
  const g = { x: -40, y: 6 };
  const p = { x: box.x + box.width / 2 + g.x, y: box.y + box.height / 2 + g.y };
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  return { p, g };
}

const frames = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

async function ghostState(page) {
  await page.waitForFunction(() => {
    const el = document.querySelector('.drag-ghost');
    return el && el.getAnimations().length === 0;
  });
  return page.locator('.drag-ghost').evaluate((el) => {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return { rotate: s.rotate, scale: s.scale, transform: s.transform, shadow: s.boxShadow, animation: s.animationName,
      cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
  });
}

async function expectFollows(page, { p, g }, dx, dy) {
  const x = p.x + dx;
  const y = p.y + dy;
  await page.mouse.move(x, y, { steps: 15 });
  await frames(page);
  const s = await ghostState(page);
  expect(Math.abs(s.cx - (x - g.x)), `x bei ${dx}/${dy}`).toBeLessThanOrEqual(3);
  expect(Math.abs(s.cy - (y - g.y)), `y bei ${dx}/${dy}`).toBeLessThanOrEqual(3);
  return s;
}

test('Drag: Ghost angehoben (rotate/scale statt transform) und folgt dem Zeiger ohne Versatz', async ({ page }) => {
  await guestBoard(page);
  const cols = await columnIds(page);
  const id = (await cardOrder(page))[cols[0]][0];
  const hold = await grab(page, page.locator(`li[data-task-id="${id}"]`));
  const far = await expectFollows(page, hold, 600, 300);
  expect(far.rotate).toBe('2deg');
  expect(far.scale).toBe('1.02');
  expect(far.transform).toBe('none');
  expect(far.shadow).not.toBe('none');
  await expectFollows(page, hold, 120, 40);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.locator('.drag-ghost')).toHaveCount(0);
});

test('Drag: Zielspalte per Overlay getönt, Fläche bleibt deckend', async ({ page }) => {
  await guestBoard(page);
  const cols = await columnIds(page);
  const order = await cardOrder(page);
  const target = page.locator(`section.column[data-column-id="${cols[1]}"]`);
  const look = (loc) => loc.evaluate((el) => {
    const head = el.querySelector('.column-head');
    return { img: getComputedStyle(el).backgroundImage, color: getComputedStyle(el).backgroundColor, head: getComputedStyle(head).backgroundImage };
  });
  const before = await look(target);
  expect(before.img).toBe('none');
  const tbox = await page.locator(`li[data-task-id="${order[cols[1]][0]}"] .card-task`).boundingBox();
  await grab(page, page.locator(`li[data-task-id="${order[cols[0]][0]}"]`));
  await page.mouse.move(tbox.x + tbox.width / 2, tbox.y + tbox.height / 2 + 10, { steps: 12 });
  await frames(page);
  await expect(target).toHaveAttribute('data-drop-target', /.*/);
  const during = await look(target);
  expect(during.img).not.toBe('none');
  expect(during.head).not.toBe('none');
  expect(during.color).toBe(before.color);
  await page.mouse.up();
  await expect(page.locator('section.column[data-drop-target]')).toHaveCount(0);
  const after = await look(target);
  expect(after.img).toBe('none');
  expect(after.head).toBe('none');
});

test('Reduzierte Bewegung: Ghost ohne Neigung und Animation, folgt trotzdem dem Zeiger', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await guestBoard(page);
  const cols = await columnIds(page);
  const id = (await cardOrder(page))[cols[0]][0];
  const hold = await grab(page, page.locator(`li[data-task-id="${id}"]`));
  const s = await expectFollows(page, hold, 600, 300);
  expect(s.rotate).toBe('none');
  expect(s.scale).toBe('none');
  expect(s.animation).toBe('none');
  await expectFollows(page, hold, 120, 40);
  await page.keyboard.press('Escape');
  await page.mouse.up();
});

test('Tastatur-Verschieben: kein Ghost, keine Neigung', async ({ page }) => {
  await guestBoard(page);
  const link = page.locator('section.column').first().locator('li[data-task-id] .card-title a').first();
  await link.focus();
  await page.keyboard.press('Space');
  const li = page.locator('li[data-grabbed]');
  await expect(li).toHaveCount(1);
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.drag-ghost')).toHaveCount(0);
  const rot = await li.evaluate((el) => [getComputedStyle(el).rotate, getComputedStyle(el.querySelector('.card-task')).rotate]);
  expect(rot).toEqual(['none', 'none']);
  await page.keyboard.press('Escape');
});

for (const theme of ['light', 'dark']) {
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    test(`axe Board mit Testkarten ${theme} ${w}px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await seededBoard(page);
      await page.evaluate((th) => localStorage.setItem('join.theme', th), theme);
      await reloadBoard(page);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
      await expect(page.locator('.card-task .card-ring').first()).toBeAttached();
      const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      const msg = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`).join('\n');
      expect(violations, msg).toEqual([]);
    });
  }
}
