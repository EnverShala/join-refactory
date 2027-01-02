import { test, expect } from '@playwright/test';
import { gotoClean, guestBoard, clearAll, gotoReady } from './helpers.js';

const TARGETS = 'button, a[href]:not(p a):not(dd a), input:not([type="radio"]), select, summary, [role="button"], .segmented-option';

test.describe('320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  const scrollW = (page) => page.evaluate(() => document.documentElement.scrollWidth);

  test('kein horizontaler Scroll', async ({ page }) => {
    for (const p of ['/', '/styleguide']) {
      await gotoClean(page, p);
      expect(await scrollW(page), p).toBeLessThanOrEqual(320);
    }
  });

  test('Phase-3-Seiten ohne horizontalen Scroll', async ({ page }) => {
    for (const p of ['/login', '/signup', '/imprint.de', '/imprint.en', '/privacy.de', '/privacy.en', '/accessibility.de', '/accessibility.en', '/help.de', '/help.en']) {
      await gotoClean(page, p);
      expect(await scrollW(page), p).toBeLessThanOrEqual(320);
    }
    await page.evaluate(() => sessionStorage.setItem('join.session', JSON.stringify({ accountId: 'guest' })));
    for (const p of ['/dashboard', '/board', '/contacts', '/settings']) {
      await gotoClean(page, p);
      expect(await scrollW(page), p).toBeLessThanOrEqual(320);
    }
    await gotoClean(page, '/contacts');
    await page.locator('#contact-new').click();
    await expect(page.locator('#contact-dialog')).toBeVisible();
    expect(await scrollW(page)).toBeLessThanOrEqual(320);
  });

  test('auch mit offenem Dialog und Menue', async ({ page }) => {
    await gotoClean(page, '/styleguide');
    await page.locator('[data-dialog-open="sg-dialog"]').click();
    await expect(page.locator('#sg-dialog')).toBeVisible();
    expect(await scrollW(page)).toBeLessThanOrEqual(320);
    await page.keyboard.press('Escape');
    await page.locator('[popovertarget="sg-menu"]').click();
    await expect(page.locator('#sg-menu')).toBeVisible();
    expect(await scrollW(page)).toBeLessThanOrEqual(320);
    const box = await page.locator('#sg-menu').boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
  });

  test('Zielgroessen mindestens 24 px, Touch 44 px', async ({ page }) => {
    await gotoClean(page, '/styleguide');
    const small = await page.evaluate((sel) => [...document.querySelectorAll(sel)]
      .filter((el) => el.checkVisibility() && !el.closest('dialog:not([open])'))
      .map((el) => ({ el: el.outerHTML.slice(0, 80), r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 24 || r.height < 24)
      .map(({ el, r }) => `${el} ${r.width}x${r.height}`), TARGETS);
    expect(small).toEqual([]);
    for (const sel of ['.btn:not([disabled])', '.segmented-option']) {
      for (const h of await page.locator(sel).evaluateAll((els) => els.filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect().height))) {
        expect(h, sel).toBeGreaterThanOrEqual(44);
      }
    }
  });

  test('Dialog ist unten verankert', async ({ page }) => {
    await gotoClean(page, '/styleguide');
    await page.locator('[data-dialog-open="sg-dialog"]').click();
    const box = await page.locator('#sg-dialog').boundingBox();
    expect(Math.abs(box.y + box.height - 640)).toBeLessThanOrEqual(1);
  });
});

test('Desktop: Buttons mindestens 40 px hoch', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoClean(page, '/styleguide');
  const hs = await page.locator('.btn:not([data-icon-only])').evaluateAll((els) => els.filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect().height));
  expect(hs.length).toBeGreaterThan(0);
  for (const h of hs) expect(h).toBeGreaterThanOrEqual(40);
});

test.describe('Phase 6 bei 320 px', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test('Dashboard, Einstellungen und Board-Toolbar ohne horizontalen Scroll, Palette passt', async ({ page }) => {
    await gotoReady(page, '/login');
    await page.getByRole('button', { name: 'Als Gast fortfahren' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    for (const p of ['/dashboard', '/settings', '/board']) {
      await gotoClean(page, p);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), p).toBeLessThanOrEqual(320);
    }
    await page.locator('.board:not([aria-busy="true"])').waitFor();
    const bar = await page.locator('.board-toolbar').evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }));
    expect(bar.sw).toBeLessThanOrEqual(bar.cw);
    await page.keyboard.press('Control+k');
    const pal = page.locator('dialog.palette');
    await expect(pal).toBeVisible();
    await page.waitForTimeout(400);
    const box = await pal.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320.5);
  });
});

test.describe('Board-Spaltenköpfe 1440x900', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('Kartenlisten starten auf gleicher Höhe, Aktionen stehen in Zeile 1', async ({ page }) => {
    await guestBoard(page);
    const ys = await page.locator('.board .cards').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().y));
    expect(ys.length).toBeGreaterThanOrEqual(4);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(1);
    const rows = await page.locator('.board .column').evaluateAll((cols) => cols.map((c) => {
      const h = c.querySelector('h2').getBoundingClientRect();
      const b = c.querySelector('[data-quick-open]').getBoundingClientRect();
      return Math.abs(b.y + b.height / 2 - (h.y + h.height / 2));
    }));
    for (const d of rows) expect(d).toBeLessThanOrEqual(2);
  });
  test('Spaltentitel werden nicht abgeschnitten', async ({ page }) => {
    await guestBoard(page);
    const titles = await page.locator('.board .column h2').evaluateAll((els) => els.map((el) => {
      const cs = getComputedStyle(el);
      return { text: el.textContent, sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight, to: cs.textOverflow, ws: cs.whiteSpace };
    }));
    expect(titles.map((t) => t.text)).toContain('Warten auf Feedback');
    for (const t of titles) {
      expect(t.sw, t.text).toBeLessThanOrEqual(t.cw);
      expect(t.sh, t.text).toBeLessThanOrEqual(t.ch + 1);
      expect(t.to).not.toBe('ellipsis');
      expect(t.ws).not.toBe('nowrap');
    }
    const geo = await page.locator('.board .column').evaluateAll((cols) => cols.map((c) => {
      const t = c.querySelector('.column-title').getBoundingClientRect();
      const b = c.querySelector('.column-head [data-quick-open]').getBoundingClientRect();
      return { dy: b.y - t.y, dx: b.x - (t.x + t.width) };
    }));
    for (const g of geo) {
      expect(g.dy).toBeLessThanOrEqual(2);
      expect(g.dx).toBeGreaterThanOrEqual(0);
    }
  });

  test('Erledigt-Spalte: Haken statt Chip, keine Meta-Lücke', async ({ page }) => {
    await guestBoard(page);
    const mark = page.locator('section.column[data-done] .column-title .done-mark');
    await expect(mark).toHaveCount(1);
    await expect(mark).toHaveAttribute('title', 'Erledigt-Spalte');
    await expect(mark.locator('.visually-hidden')).toHaveText('Erledigt-Spalte');
    await expect(page.locator('.done-badge')).toHaveCount(0);
    const res = await page.locator('.board .column').evaluateAll((cols) => cols.map((c) => {
      const m = c.querySelector('.column-meta');
      const head = c.querySelector('.column-head').getBoundingClientRect();
      const cards = c.querySelector('.cards').getBoundingClientRect();
      return { meta: m ? m.checkVisibility() : false, gap: cards.y - (head.y + head.height) };
    }));
    for (const r of res) {
      expect(r.meta).toBe(false);
      expect(r.gap).toBeLessThanOrEqual(24);
    }
  });

  test('Karten bündig mit WIP-Limit', async ({ page }) => {
    await page.goto('/login');
    await clearAll(page);
    await guestBoard(page);
    await page.locator('section.column').nth(0).locator('[data-column-menu]').click();
    await page.locator('section.column').nth(0).locator('[data-column-action="wip"]').click();
    await page.locator('dialog.column-dialog[open] input').fill('5');
    await page.getByRole('button', { name: 'Limit übernehmen' }).click();
    await expect(page.locator('.wip-badge').first()).toBeVisible();
    const ys = await page.locator('.board .cards').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().y));
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(1);
  });
});

for (const vp of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
  test(`Auth-Footer ist unter der Karte zentriert (${vp.width}px)`, async ({ page }) => {
    await page.setViewportSize(vp);
    for (const p of ['/login', '/signup']) {
      await gotoClean(page, p);
      // signup.html enthält zusätzlich die versteckte #closed-card.
      const visibleCard = page.locator('.auth-card:not([hidden])');
      await expect(visibleCard).toHaveCount(1);
      const card = await visibleCard.boundingBox();
      const boxes = await page.locator('.auth-foot li').evaluateAll((els) => els.map((e) => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, y: Math.round(b.top) }; }));
      const rows = new Map();
      for (const b of boxes) rows.set(b.y, [...(rows.get(b.y) ?? []), b]);
      for (const row of rows.values()) {
        const mid = (Math.min(...row.map((b) => b.l)) + Math.max(...row.map((b) => b.r))) / 2;
        expect(Math.abs(mid - (card.x + card.width / 2)), `${p} ${vp.width}`).toBeLessThanOrEqual(2);
      }
    }
  });
}

test('Gastmodus-Hinweis mobil einzeilig, Langfassung bleibt zugänglich', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoReady(page, '/login');
  await page.getByRole('button', { name: 'Als Gast fortfahren' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  for (const p of ['/dashboard', '/board']) {
    await gotoClean(page, p);
    const chip = page.locator('.guest-chip');
    const box = await chip.boundingBox();
    expect(box.height, p).toBeLessThanOrEqual(32);
    await expect(chip.locator('.guest-short')).toBeVisible();
    await expect(chip.locator('.guest-short')).toHaveText('Gastmodus');
    const long = await chip.locator('.guest-long').boundingBox();
    expect(long.width).toBeLessThanOrEqual(1);
    await expect(chip.locator('.guest-long')).toHaveText('Gastmodus: Daten nur lokal in diesem Browser');
    await expect(chip).toHaveAttribute('title', 'Gastmodus: Daten nur lokal in diesem Browser');
    expect(await page.evaluate(() => document.documentElement.scrollWidth), p).toBeLessThanOrEqual(390);
  }
  await page.setViewportSize({ width: 320, height: 640 });
  await gotoClean(page, '/dashboard');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('Desktop: Inhalt linksbündig, Header fluchtet, Board volle Breite', async ({ page }) => {
  await gotoClean(page, '/login');
  await page.evaluate(() => sessionStorage.setItem('join.session', JSON.stringify({ accountId: 'guest' })));
  for (const vp of [{ width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(vp);
    for (const p of ['/dashboard', '/contacts', '/board', '/settings']) {
      await gotoClean(page, p);
      const m = await page.evaluate(() => {
        const main = document.querySelector('#main');
        const hdr = document.querySelector('.app-header');
        const ms = getComputedStyle(main);
        const hs = getComputedStyle(hdr);
        const mb = main.getBoundingClientRect();
        const hb = hdr.getBoundingClientRect();
        const board = document.querySelector('.board');
        return {
          mainLeft: mb.left, hdrLeft: hb.left, width: mb.width, client: main.clientWidth, pad: parseFloat(ms.paddingLeft),
          mainContent: mb.left + parseFloat(ms.paddingLeft),
          hdrContent: hb.left + parseFloat(hs.borderLeftWidth) + parseFloat(hs.paddingLeft),
          boardW: board ? board.getBoundingClientRect().width : 0,
        };
      });
      const key = `${p} ${vp.width}`;
      expect(Math.abs(m.hdrContent - m.mainContent), key).toBeLessThanOrEqual(1);
      expect(Math.abs(m.mainLeft - m.hdrLeft), `${key} linksbündig`).toBeLessThanOrEqual(1);
      if (p === '/dashboard' || p === '/contacts') expect(m.width, key).toBeLessThanOrEqual(1200);
      if (p === '/board' && vp.width === 1920) {
        expect(m.width, key).toBeGreaterThan(1200);
        expect(m.boardW, key).toBeGreaterThanOrEqual(m.client - 2 * m.pad - 1);
      }
    }
  }
  await gotoClean(page, '/help.de');
  for (const sel of ['.legal-page', '.legal-head']) {
    expect(await page.locator(sel).evaluate((el) => el.getBoundingClientRect().left), `${sel} linksbündig`).toBeLessThanOrEqual(1);
  }
});
