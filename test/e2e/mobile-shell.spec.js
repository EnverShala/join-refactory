// Mobil-Feinschliff (Quick 261231-d7c): Bottom-Nav, nicht klebende Board-Toolbar, Fokusschutz
// unter dem Header und kompakte Fußzeile. Alle Prüfungen sind reine Geometrie.
import { test, expect } from '@playwright/test';
import { asGuestSession, gotoClean, guestBoard, readPixels, waitReady } from './helpers.js';

const PHONE = { width: 390, height: 844 };

async function open(page, path, viewport) {
  await page.setViewportSize(viewport);
  await asGuestSession(page);
  await gotoClean(page, path);
  await waitReady(page);
  await page.evaluate(() => document.fonts.ready);
}

/** Boxen aller Zellen, Links, Icons und Labels der Bottom-Nav. */
const navGeometry = (page) => page.evaluate(() => [...document.querySelectorAll('.bottom-nav li')].map((li) => {
  const box = (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 };
  };
  const a = li.querySelector('a.bottom-item');
  const span = a.querySelector('span');
  const icon = box(a.querySelector('.icon'));
  const label = box(span);
  // Inhaltsblock der Zelle: Vereinigung aus Icon und Beschriftung.
  const x = Math.min(icon.x, label.x);
  const y = Math.min(icon.y, label.y);
  const w = Math.max(icon.x + icon.w, label.x + label.w) - x;
  const h = Math.max(icon.y + icon.h, label.y + label.h) - y;
  return {
    li: box(li), a: box(a), icon, span: label, block: { x, y, w, h, cx: x + w / 2 },
    align: getComputedStyle(a).textAlign, lineHeight: parseFloat(getComputedStyle(span).lineHeight),
    overflow: a.scrollWidth - a.clientWidth,
  };
}));

const spread = (values) => Math.max(...values) - Math.min(...values);
const near = (a, b, label) => expect(Math.abs(a - b), `${label}: ${a} / ${b}`).toBeLessThanOrEqual(1);

/** Quick 261231-fn7: Block zentriert statt Icon-Linie (Nutzer-Feedback). */
function expectCentered(items) {
  for (const [n, i] of items.entries()) {
    const top = i.block.y - i.a.y;
    const bottom = i.a.y + i.a.h - (i.block.y + i.block.h);
    expect(Math.abs(top - bottom), `Zelle ${n} oben ${top} / unten ${bottom}`).toBeLessThanOrEqual(2);
    near(i.block.cx, i.a.cx, `Block ${n} Mitte`);
  }
}

async function attachNavShot(page, width) {
  const path = test.info().outputPath(`bottom-nav-${width}.png`);
  await page.locator('.bottom-nav').screenshot({ path });
  await test.info().attach(`bottom-nav-${width}`, { path, contentType: 'image/png' });
}

test('A: Bottom-Nav 390px: gleiche Zellen, volle Hervorhebung, zentriert', async ({ page }) => {
  await open(page, '/dashboard', PHONE);
  const items = await navGeometry(page);
  await attachNavShot(page, 390);
  expect(items).toHaveLength(4);
  expect(spread(items.map((i) => i.li.w)), 'Zellbreiten').toBeLessThanOrEqual(1);
  expectCentered(items);
  for (const [n, i] of items.entries()) {
    for (const k of ['x', 'y', 'w', 'h']) near(i.a[k], i.li[k], `Link ${n} ${k}`);
    near(i.icon.cx, i.a.cx, `Icon ${n} Mitte`);
    near(i.span.cx, i.a.cx, `Label ${n} Mitte`);
    expect(i.align).toBe('center');
    expect(i.a.w).toBeGreaterThanOrEqual(24);
    expect(i.a.h).toBeGreaterThanOrEqual(24);
  }
  // "Aufgabe hinzufügen" bricht um und bleibt trotzdem mittig.
  expect(items[2].span.h).toBeGreaterThan(1.5 * items[2].lineHeight);
});

test('A2: Bottom-Nav 320px: kein Überlauf, keine Trennung im Wort', async ({ page }) => {
  await open(page, '/dashboard', { width: 320, height: 700 });
  const items = await navGeometry(page);
  await attachNavShot(page, 320);
  expectCentered(items);
  expect(spread(items.map((i) => i.li.w)), 'Zellbreiten').toBeLessThanOrEqual(1);
  for (const [n, i] of items.entries()) {
    expect(i.overflow, `Link ${n}`).toBeLessThanOrEqual(0);
    expect(i.span.x, `Label ${n} links`).toBeGreaterThanOrEqual(i.a.x - 0.5);
    expect(i.span.x + i.span.w, `Label ${n} rechts`).toBeLessThanOrEqual(i.a.x + i.a.w + 0.5);
  }
  const ul = await page.locator('.bottom-nav ul').evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(ul).toBeLessThanOrEqual(0);
  const lines = await page.locator('.bottom-nav [data-i18n="nav.addTask"]').evaluate((el) => {
    const node = el.firstChild;
    const start = node.textContent.indexOf('hinzufügen');
    const range = document.createRange();
    range.setStart(node, start);
    range.setEnd(node, start + 'hinzufügen'.length);
    return range.getClientRects().length;
  });
  expect(lines, 'Zeilen für „hinzufügen“').toBe(1);
});

test('B: Board mobil: Toolbar klebt nicht, Fokus liegt frei', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await guestBoard(page);
  await expect(page.locator('.board-toolbar')).toHaveCSS('position', 'static');
  await page.evaluate(() => {
    const f = document.createElement('div');
    f.style.blockSize = '3000px';
    document.querySelector('main').append(f);
    window.scrollTo(0, 400);
  });
  // Auto-Hide (Quick 270102-1op): erst messen, wenn die Gleitanimation steht.
  await settled(page);
  const link = page.locator('li[data-task-id] .card-title a').first();
  const head = page.locator('.app-header');
  const nav = await page.locator('.bottom-nav').boundingBox();
  await link.focus();
  await settled(page);
  let box = await link.boundingBox();
  let h = await head.boundingBox();
  expect(box.y).toBeGreaterThanOrEqual(h.y + h.height);
  expect(box.y + box.height).toBeLessThanOrEqual(nav.y);
  // Ausrichtung am oberen Rand: hier wirkt scroll-padding-block-start direkt.
  await link.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await settled(page);
  box = await link.boundingBox();
  h = await head.boundingBox();
  expect(box.y).toBeGreaterThanOrEqual(h.y + h.height);
  const sp = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingBlockStart));
  expect(sp).toBeGreaterThanOrEqual(h.y + h.height);
});

test('C: Board Desktop: Toolbar bleibt sticky', async ({ page }) => {
  await open(page, '/board', { width: 1280, height: 800 });
  await expect(page.locator('.board-toolbar')).toHaveCSS('position', 'sticky');
});

for (const viewport of [{ width: 390, height: 600 }, { width: 1000, height: 560 }]) {
  test(`D: Board ${viewport.width}x${viewport.height}: Toolbar ist nicht sticky`, async ({ page }) => {
    await open(page, '/board', viewport);
    await expect(page.locator('.board-toolbar')).toHaveCSS('position', 'static');
  });
}

test('E: Fußzeile: eine Zeile bei 390px, Reflow bei 320px', async ({ page }) => {
  await open(page, '/dashboard', PHONE);
  const links = page.locator('footer.legal-foot a[data-legal]');
  await expect(links).toHaveCount(4);
  const boxes = [];
  for (const link of await links.all()) {
    await expect(link).toHaveCSS('font-size', '13px');
    boxes.push(await link.boundingBox());
  }
  expect(spread(boxes.map((b) => b.y)), 'eine Zeile').toBeLessThanOrEqual(1);
  for (const b of boxes) {
    expect(b.width).toBeGreaterThanOrEqual(24);
    expect(b.height).toBeGreaterThanOrEqual(24);
  }
  await page.setViewportSize({ width: 320, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const over = await page.locator('footer.legal-foot').evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(over).toBeLessThanOrEqual(0);
  for (const link of await links.all()) {
    const b = await link.boundingBox();
    expect(b.width).toBeGreaterThanOrEqual(24);
    expect(b.height).toBeGreaterThanOrEqual(24);
  }
});

test('F: letzter Fußzeilen-Link liegt über der Bottom-Nav', async ({ page }) => {
  await open(page, '/dashboard', PHONE);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const nav = await page.locator('.bottom-nav').boundingBox();
  const last = await page.locator('footer.legal-foot a').last().boundingBox();
  expect(last.y + last.height).toBeLessThanOrEqual(nav.y);
});

/** Maße des Verlaufs hinter dem Header (.app::before). */
// bottom enthält die Verschiebung des Auto-Hide (Quick 270102-1op): ausgeblendet gleitet der Verlauf mit dem Header weg.
const fade = (page) => page.evaluate(() => {
  const s = getComputedStyle(document.querySelector('.app'), '::before');
  const ty = s.transform === 'none' ? 0 : new DOMMatrixReadOnly(s.transform).m42;
  return {
    position: s.position, display: s.display, image: s.backgroundImage, events: s.pointerEvents,
    top: parseFloat(s.top), left: parseFloat(s.left), bottom: parseFloat(s.top) + parseFloat(s.height) + ty,
  };
});

/** Zwei Frames abwarten, dann bis die Gleitanimation des Auto-Hide steht. */
async function settled(page) {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForFunction(() => !document.getAnimations().some((a) => /** @type {any} */ (a).transitionProperty === 'transform'));
}

/**
 * Langer, knallroter Inhalt: Er darf in der Lücke über dem Header nicht zu sehen sein. Danach ein Stück
 * hoch, damit der Auto-Hide (Quick 270102-1op) den Header wieder einblendet: geprüft wird die sichtbare Shell.
 */
async function addRedFiller(page) {
  await page.evaluate(async () => {
    const f = document.createElement('div');
    f.style.blockSize = '3000px';
    f.style.background = 'rgb(255, 0, 0)';
    document.querySelector('main').prepend(f);
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    window.scrollTo(0, 310);
    await frame();
    window.scrollBy(0, -10);
    await frame();
  });
  await settled(page);
}

/** Fokus per Tab auf einen Karten-Link und oben ausrichten: frei unter Header und Verlauf (2.4.11). */
async function expectFocusBelowFade(page) {
  await addRedFiller(page);
  const link = page.locator('li[data-task-id] .card-title a').first();
  await link.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(link).toBeFocused();
  await link.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  // Mobil blendet der Fokus-Scroll nach unten den Header aus; scroll-padding folgt dem sichtbaren Header.
  await settled(page);
  const box = await link.boundingBox();
  const head = await page.locator('.app-header').boundingBox();
  const f = await fade(page);
  expect(f.bottom).toBeGreaterThanOrEqual(head.y + head.height);
  expect(box.y).toBeGreaterThanOrEqual(head.y + head.height);
  // Deckend ist der Verlauf bis zur Header-Unterkante; sein auslaufender Rand (ein shell-gap) endet
  // bei scroll-padding. Die Inline-Box des Links ragt ein paar Pixel über ihre Zeile hinaus.
  const sp = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingBlockStart));
  expect(sp).toBeGreaterThanOrEqual(f.bottom);
}

test('G: Header mobil: Lücke darüber ist abgedeckt', async ({ page, context }) => {
  await page.setViewportSize(PHONE);
  await guestBoard(page);
  await addRedFiller(page);
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: PHONE.width, height: 6 } });
  const { data } = await readPixels(context, png);
  let red = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i] > 180 && data[i + 1] < 80 && data[i + 2] < 80) red += 1;
  expect(red, 'durchscheinende Pixel über dem Header').toBe(0);
  const head = await page.locator('.app-header').boundingBox();
  const f = await fade(page);
  expect(f.position).toBe('fixed');
  expect(f.image).toContain('linear-gradient');
  expect(f.events).toBe('none');
  expect(f.top).toBe(0);
  expect(f.left).toBe(0);
  expect(f.bottom).toBeGreaterThanOrEqual(head.y + head.height);
});

test('G2: Fokus liegt nicht unter dem Verlauf', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await guestBoard(page);
  await expectFocusBelowFade(page);
});

test('G3: Desktop: Verlauf nur über der Hauptspalte, Sidebar bedienbar, Fokus frei', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await guestBoard(page);
  const side = await page.locator('.app > .sidebar').boundingBox();
  const f = await fade(page);
  expect(f.position).toBe('fixed');
  expect(f.left).toBeGreaterThanOrEqual(side.x + side.width);
  await expectFocusBelowFade(page);
  await page.locator('.app > .sidebar a[href="/dashboard"]').click();
  await expect(page).toHaveURL(/\/dashboard$/);
});
