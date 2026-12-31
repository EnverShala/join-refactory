// Board mobil (Quick 261231-l5w): Sprungleiste, kompakte Karten, Überfällig und Erfolgsmoment.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { clearAll, guestBoard, cardOrder, columnIds } from './helpers.js';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const MOBILE = { width: 390, height: 844 };

const iso = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const nav = (page) => page.locator('.column-jump');
const jumps = (page) => page.locator('.column-jump button');
const current = (page) => page.locator('.column-jump button[aria-current]').evaluateAll((els) => els.map((e) => `${e.dataset.jump}:${e.getAttribute('aria-current')}`));
const card = (page, id) => page.locator(`li[data-task-id="${id}"]`);

/** Abstand der n-ten Spalte zum Snap-Punkt am linken Board-Rand. */
const offset = (page, n) => page.locator('.board').evaluate((board, i) => {
  const col = board.querySelectorAll('section.column')[i];
  return col.getBoundingClientRect().left - board.getBoundingClientRect().left - (parseFloat(getComputedStyle(board).scrollPaddingLeft) || 0);
}, n);

/** Merkt sich beim Setzen von data-celebrate die Zahl der laufenden Pulse (das Attribut lebt nur 900 ms). */
const watchCelebrate = (page) => page.evaluate(() => {
  window.__celebrate = [];
  new MutationObserver((list) => {
    for (const m of list) {
      const el = /** @type {Element} */ (m.target);
      if (!el.hasAttribute('data-celebrate')) continue;
      const running = el.querySelector('.card-task').getAnimations().filter((a) => a.animationName === 'done-pulse').length;
      window.__celebrate.push({ id: el.getAttribute('data-task-id'), running });
    }
  }).observe(document.querySelector('.board'), { subtree: true, attributes: true, attributeFilter: ['data-celebrate'] });
});
const celebrated = (page) => page.evaluate(() => window.__celebrate);

async function moveByMenu(page, id, column) {
  await card(page, id).locator('.card-menu-btn').click();
  await page.locator('#move-menu').getByRole('menuitem', { name: column }).click();
}

/** Zahl der Karten, bei denen der Menüknopf über Beschreibung oder Fußzeile liegt. */
const covered = (page) => page.locator('.card-task').evaluateAll((cards) => cards.filter((c) => {
  const btn = c.querySelector('.card-menu-btn').getBoundingClientRect();
  return [...c.querySelectorAll('.card-desc, .badge, .avatar-stack')].some((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.left < btn.right && r.right > btn.left && r.top < btn.bottom && r.bottom > btn.top;
  });
}).length);

/** Legt eine überfällige Aufgabe in der ersten Spalte an und wartet auf das Board. */
const addOverdue = (page) => page.evaluate(async (dueDate) => {
  const cols = await window.joinBoard.repo.columns.list();
  const task = await window.joinBoard.repo.tasks.create({ title: 'Fristsache', columnId: cols[0].id, dueDate });
  await window.joinBoard.settled();
  return task.id;
}, iso(-1));

async function scan(page) {
  await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations, violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`).join('\n')).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/login');
  await clearAll(page);
});

test.describe('Sprungleiste mobil', () => {
  test.use({ hasTouch: true, viewport: MOBILE });
  test.beforeEach(async ({ page }) => { await guestBoard(page); });

  test('zeigt alle Spalten mit Name und Anzahl sowie „Spalte hinzufügen“', async ({ page }) => {
    await expect(nav(page)).toBeVisible();
    await expect(nav(page)).toHaveAttribute('aria-label', 'Spalten');
    await expect(jumps(page)).toHaveCount(5);
    const columns = page.locator('section.column');
    for (let i = 0; i < 4; i += 1) {
      await expect(jumps(page).nth(i)).toContainText(await columns.nth(i).locator('h2').textContent());
      await expect(jumps(page).nth(i).locator('.chip')).toHaveText(await columns.nth(i).locator('.column-head > .chip').textContent());
    }
    await expect(jumps(page).nth(4)).toHaveText('Spalte hinzufügen');
    for (const button of await jumps(page).all()) {
      expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
    }
    await expect.poll(() => current(page)).toEqual([`${(await columnIds(page))[0]}:true`]);
  });

  test('Tipp springt zur Spalte und markiert den Eintrag', async ({ page }) => {
    const ids = await columnIds(page);
    await jumps(page).nth(2).tap();
    await expect.poll(async () => Math.abs(await offset(page, 2))).toBeLessThanOrEqual(4);
    await expect.poll(() => current(page)).toEqual([`${ids[2]}:true`]);
  });

  test('Scrollen des Boards zieht die Markierung mit', async ({ page }) => {
    const ids = await columnIds(page);
    await page.locator('.board').evaluate((board) => {
      const col = board.querySelectorAll('section.column')[1];
      board.scrollBy({ left: col.getBoundingClientRect().left - board.getBoundingClientRect().left - 16, behavior: 'instant' });
    });
    await expect.poll(() => current(page)).toEqual([`${ids[1]}:true`]);
  });

  test('„Spalte hinzufügen“ fokussiert den Knopf am Board-Ende', async ({ page }) => {
    await page.locator('.column-jump button[data-jump="add"]').tap();
    const add = page.locator('[data-action="add-column"]');
    await expect(add).toBeFocused();
    await expect.poll(async () => {
      const box = await add.boundingBox();
      return box.x >= 0 && box.x + box.width <= MOBILE.width;
    }).toBe(true);
    await expect(page.locator('.column-jump button[data-jump="add"]')).toHaveAttribute('aria-current', 'true');
  });

  test('neue, umbenannte und gefilterte Spalten erscheinen ohne Neuladen', async ({ page }) => {
    await page.evaluate(async () => {
      const { repo } = window.joinBoard;
      await repo.columns.create({ title: 'Review' });
      const [first] = await repo.columns.list();
      await repo.columns.update(first.id, { version: first.version, title: 'Neu benannt' });
    });
    await expect(jumps(page)).toHaveCount(6);
    await expect(jumps(page).nth(0)).toContainText('Neu benannt');
    await expect(jumps(page).nth(4)).toContainText('Review');

    const title = await page.locator('section.column').first().locator('.card-title a').first().textContent();
    await page.locator('#board-search').fill(title);
    const chip = page.locator('section.column').first().locator('.column-head > .chip');
    await expect.poll(() => chip.evaluate((el) => el.firstChild.textContent)).toBe('1');
    await expect.poll(() => jumps(page).nth(0).locator('.chip').evaluate((el) => el.firstChild.textContent)).toBe('1');
    await expect.poll(() => jumps(page).nth(1).locator('.chip').evaluate((el) => el.firstChild.textContent)).toBe('0');
  });

  for (const theme of ['dark', 'light']) {
    test(`axe ${theme}: Leiste, überfällige Karte und kompakte Ansicht`, async ({ page }) => {
      await page.addInitScript((value) => localStorage.setItem('join.theme', value), theme);
      await page.reload();
      await page.locator('html[data-ready]').waitFor({ state: 'attached' });
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      const id = await addOverdue(page);
      await expect(card(page, id).locator('.badge[data-due="overdue"]')).toBeVisible();
      await expect(jumps(page).first()).toHaveAttribute('aria-current', 'true');
      await scan(page);
      await page.getByLabel('Kompakt').check({ force: true });
      await expect(page.locator('.board')).toHaveAttribute('data-density', 'compact');
      await scan(page);
    });
  }
});

test.describe('Sprungleiste beim Wischen', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'CDP nur in Chromium');
  test.use({ hasTouch: true, isMobile: true, viewport: MOBILE });

  test('echter Touch-Wisch bewegt das Board und die Markierung', async ({ page }) => {
    test.slow();
    await guestBoard(page);
    const ids = await columnIds(page);
    const board = page.locator('.board');
    await board.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    const box = await page.locator('.card-task').first().boundingBox();
    const y = Math.round(box.y + box.height / 2);
    const cdp = await page.context().newCDPSession(page);
    const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    await send('touchStart', [{ x: 300, y }]);
    for (let step = 1; step <= 10; step += 1) {
      await send('touchMove', [{ x: 300 - 26 * step, y }]);
      await page.waitForTimeout(16);
    }
    await send('touchEnd', []);
    await cdp.detach();
    await expect.poll(() => board.evaluate((el) => el.scrollLeft)).toBeGreaterThan(100);
    await expect.poll(async () => (await current(page))[0]).not.toBe(`${ids[0]}:true`);
    expect(await current(page)).toHaveLength(1);
  });
});

test('Desktop: keine Sprungleiste', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await guestBoard(page);
  await expect(nav(page)).toBeHidden();
});

test('Kompakt aus den Einstellungen: nur Titel, Priorität, Datum und Avatare, auch nach Reload', async ({ page }) => {
  await page.setViewportSize(MOBILE);
  await guestBoard(page);
  await expect(page.locator('.card-desc').first()).toBeVisible();
  expect(await covered(page)).toBe(0);
  await page.goto('/settings');
  await page.locator('html[data-ready]').waitFor({ state: 'attached' });
  await page.getByLabel('Kompakt').check({ force: true });
  await page.goto('/board');
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  const check = async () => {
    for (const selector of ['.card-desc', '.card-progress', '.card-labels']) {
      expect(await page.locator(`.card-task ${selector}`).count(), selector).toBeGreaterThan(0);
      await expect(page.locator(`.card-task ${selector}:visible`)).toHaveCount(0);
    }
    const first = page.locator('.card-task').first();
    await expect(first.locator('.card-title')).toBeVisible();
    await expect(first.locator('.badge[data-priority]')).toBeVisible();
    await expect(page.locator('.card-task time').first()).toBeVisible();
    await expect(page.locator('.card-task .avatar-stack').first()).toBeVisible();
    expect(await covered(page)).toBe(0);
  };
  await check();
  await page.reload();
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  await check();
});

test('überfällige Karte: Datum, Icon und Screenreader-Text; erledigt nie überfällig', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await guestBoard(page);
  const id = await addOverdue(page);
  const badge = card(page, id).locator('.badge[data-due="overdue"]');
  await expect(badge).toBeVisible();
  await expect(badge.locator('time')).toHaveText(/\d{2}\.\d{2}\.\d{4}/);
  await expect(badge.locator('svg use')).toHaveAttribute('href', /#triangle-alert$/);
  await expect(badge.locator('.visually-hidden')).toHaveText(', überfällig');
  await moveByMenu(page, id, 'Erledigt');
  await expect(card(page, id).locator('.badge[data-due]')).toBeVisible();
  await expect(card(page, id).locator('.badge[data-due="overdue"]')).toHaveCount(0);
});

for (const motion of ['no-preference', 'reduce']) {
  test(`Erfolgsmoment per Kartenmenü (${motion}): Puls nur ohne reduzierte Bewegung, Ansage gleich`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: motion });
    await page.setViewportSize(MOBILE);
    await guestBoard(page);
    const id = (await cardOrder(page))[(await columnIds(page))[0]][0];
    await watchCelebrate(page);
    await moveByMenu(page, id, 'Erledigt');
    await expect(page.locator('#announcer')).toContainText('abgelegt in Spalte Erledigt');
    await expect.poll(() => celebrated(page)).toEqual([{ id, running: motion === 'reduce' ? 0 : 1 }]);
    await expect(page.locator('li[data-celebrate]')).toHaveCount(0);
  });
}

test('kein Erfolgsmoment bei anderer Zielspalte und bei Rückgängig', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await guestBoard(page);
  const cols = await columnIds(page);
  const id = (await cardOrder(page))[cols[0]][0];
  await watchCelebrate(page);
  await moveByMenu(page, id, 'In Arbeit');
  await expect(page.locator('#toasts')).toContainText('verschoben');
  await page.locator('#toasts').getByRole('button', { name: 'Rückgängig' }).click();
  await expect.poll(async () => (await cardOrder(page))[cols[0]]).toContain(id);
  expect(await celebrated(page)).toEqual([]);
});

test('Erfolgsmoment per Tastatur', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await guestBoard(page);
  const cols = await columnIds(page);
  const id = (await cardOrder(page))[cols[2]][0];
  await watchCelebrate(page);
  await card(page, id).locator('.card-title a').focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await expect.poll(() => celebrated(page)).toEqual([{ id, running: 1 }]);
});

test('Erfolgsmoment per Maus-Drag', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await guestBoard(page);
  const cols = await columnIds(page);
  const order = await cardOrder(page);
  const id = order[cols[0]][0];
  const from = await card(page, id).locator('.card-task').boundingBox();
  const to = await card(page, order[cols[3]][0]).locator('.card-task').boundingBox();
  await watchCelebrate(page);
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2 + 10, { steps: 12 });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.mouse.up();
  await expect.poll(() => celebrated(page)).toEqual([{ id, running: 1 }]);
});
