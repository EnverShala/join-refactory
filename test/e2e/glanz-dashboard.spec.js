import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { asGuestSession, clearAll, guestBoard } from './helpers.js';

// Quick 270101-rt8 Plan 02: Number Ticker, Spotlight und Blur Fade auf der Übersicht (lazy, nur erster Aufbau).
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const LEAVES = ['next-up', 'stat-tile', 'dash-progress', 'empty-state'];
const KF_OK = new Set(['opacity', 'filter', 'transform', 'translate', 'offset', 'computedOffset', 'easing', 'composite']);

// Zeichnet Kachelzahlen, versteckte Sätze und beim ersten Aufbau die Skript-Animationen der Übersicht auf.
function recorder() {
  const rec = { values: {}, names: {}, fade: null, busyAt: null };
  window.__glanz = rec;
  const push = (map, key, text) => {
    const list = (map[key] ??= []);
    if (list[list.length - 1] !== text) list.push(text);
  };
  const snap = () => document.getAnimations().filter((a) => a.constructor.name === 'Animation').map((a) => {
    const el = a.effect.target;
    const t = a.effect.getTiming();
    return {
      cls: [...el.classList], id: el.id, delay: t.delay, duration: Number(t.duration),
      end: a.effect.getComputedTiming().endTime, frames: a.effect.getKeyframes(),
      inStats: !!el.closest('.stats'),
    };
  });
  const scan = () => {
    const stats = document.querySelector('.stats');
    if (!stats) return;
    for (const tile of stats.querySelectorAll('.stat-tile')) {
      const key = tile.getAttribute('href');
      push(rec.values, key, tile.querySelector('.stat-value').textContent.trim());
      push(rec.names, key, tile.querySelector('.visually-hidden').textContent);
    }
    if (!rec.fade && stats.getAttribute('aria-busy') === 'false') {
      rec.busyAt = performance.now();
      rec.fade = snap();
      if (window.__fadePause) document.getAnimations().forEach((a) => a.pause());
    }
  };
  new MutationObserver(scan).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-busy'] });
  rec.cls = 0;
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) rec.cls += e.value; })
    .observe({ type: 'layout-shift', buffered: true });
}

const nums = (s) => (s.match(/\d(?:[\d.,\u00a0\u202f]*\d)?/g) ?? []).map((m) => Number(m.replace(/\D/g, '')));

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await guestBoard(page);
  // Mindestens eine Kachel mit Wert > 1, unabhängig von den Demo-Daten.
  await page.evaluate(async () => {
    const r = window.joinBoard.repo;
    const cols = await r.columns.list();
    for (let i = 0; i < 6; i += 1) await r.tasks.create({ title: `Glanz ${i}`, columnId: cols[0].id, priority: 'urgent' });
    await window.joinBoard.settled();
  });
  await page.addInitScript(recorder);
});

async function openDashboard(page) {
  await page.goto('/dashboard');
  await page.locator('.stats:not([aria-busy="true"])').waitFor();
}

const rec = (page) => page.evaluate(() => window.__glanz);
const finishAll = (page) => page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));

test('Ticker zählt einmal hoch, der Screenreader hört nur den Endwert', async ({ page }) => {
  await openDashboard(page);
  await expect(page.locator('.stat-value').first()).toHaveAttribute('aria-hidden', 'true');
  await page.waitForTimeout(1500);
  const r = await rec(page);
  const final = await page.locator('.stat-tile').evaluateAll((els) => els.map((el) => ({
    key: el.getAttribute('href'), value: el.querySelector('.stat-value').textContent.trim(),
    name: el.querySelector('.visually-hidden').textContent, hidden: el.querySelector('.stat-value').getAttribute('aria-hidden'),
  })));
  let counted = 0;
  for (const f of final) {
    expect(f.hidden).toBe('true');
    const values = r.values[f.key];
    expect(values.at(-1), `${f.key} Endwert`).toBe(f.value);
    for (let i = 1; i < values.length; i += 1) {
      const [a, b] = [nums(values[i - 1]), nums(values[i])];
      a.forEach((n, j) => expect(b[j], `${f.key} monoton: ${values.join(' → ')}`).toBeGreaterThanOrEqual(n));
    }
    const end = nums(f.value);
    if (end[0] > 1) {
      expect(values.some((v) => nums(v)[0] < end[0]), `${f.key} Zwischenwerte: ${values.join(' → ')}`).toBe(true);
      counted += 1;
    }
    expect(r.names[f.key], `${f.key} versteckter Satz unverändert`).toEqual([f.name]);
    expect(f.name).toContain(f.value.split(' / ')[0]);
  }
  expect(counted, 'mindestens eine zählende Kachel').toBeGreaterThanOrEqual(1);
});

test('tabular-nums, keine Größenänderung und kein zusätzliches CLS', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openDashboard(page);
  await page.waitForTimeout(2000);
  const ref = (await rec(page)).cls;
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openDashboard(page);
  const size = () => page.locator('.stat-tile').evaluateAll((els) => els.map((el) => {
    const b = el.getBoundingClientRect();
    return [b.width, b.height];
  }));
  const before = await size();
  expect(await page.locator('.stat-value').first().evaluate((el) => getComputedStyle(el).fontVariantNumeric)).toContain('tabular-nums');
  await page.waitForTimeout(2000);
  const after = await size();
  before.forEach(([w, h], i) => {
    expect(Math.abs(after[i][0] - w)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(after[i][1] - h)).toBeLessThanOrEqual(0.5);
  });
  expect((await rec(page)).cls - ref).toBeLessThanOrEqual(0.005);
});

test('Spotlight folgt der Maus auf der Kachel, einmal pro Frame, nicht bei Touch', async ({ page }) => {
  await openDashboard(page);
  await finishAll(page);
  const tiles = page.locator('.stat-tile');
  const box = await tiles.first().boundingBox();
  const border = await tiles.nth(1).evaluate((el) => getComputedStyle(el).borderColor);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const st = await tiles.first().evaluate((el) => ({
    mx: el.style.getPropertyValue('--mx'), my: el.style.getPropertyValue('--my'),
    bg: getComputedStyle(el).backgroundImage, border: getComputedStyle(el).borderColor,
  }));
  expect(st.mx).toMatch(/^-?[\d.]+px$/);
  expect(st.my).toMatch(/^-?[\d.]+px$/);
  expect(st.bg).toContain('radial-gradient');
  expect(st.border).not.toBe(border);
  const writes = (pointerType) => tiles.first().evaluate(async (el, type) => {
    let n = 0;
    const mo = new MutationObserver((l) => { n += l.length; });
    mo.observe(el, { attributes: true, attributeFilter: ['style'] });
    const b = el.getBoundingClientRect();
    for (let i = 0; i < 20; i += 1) {
      el.dispatchEvent(new PointerEvent('pointermove', { pointerType: type, clientX: b.x + 2 + i, clientY: b.y + 3 + i, bubbles: true }));
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    mo.disconnect();
    return n;
  }, pointerType);
  expect(await writes('mouse')).toBeLessThanOrEqual(2);
  expect(await writes('mouse')).toBeGreaterThanOrEqual(1);
  expect(await writes('touch')).toBe(0);
});

test('Touch-Gerät: kein Lichtkegel', async ({ browser }, info) => {
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto('/login');
  await clearAll(page);
  await guestBoard(page);
  await openDashboard(page);
  const fine = await page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches);
  if (fine) {
    info.annotations.push({ type: 'skip-touch', description: 'Chromium meldet hover/fine trotz isMobile' });
  } else {
    const tile = page.locator('.stat-tile').first();
    const box = await tile.boundingBox();
    await page.mouse.move(box.x + 10, box.y + 10);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    expect(await tile.evaluate((el) => el.style.getPropertyValue('--mx'))).toBe('');
  }
  await context.close();
});

test('Blur Fade: nur Blattelemente, gestaffelt, Glas bleibt, LCP nicht versteckt', async ({ page }) => {
  await page.addInitScript(() => { window.__fadePause = true; });
  await openDashboard(page);
  const { fade } = await rec(page);
  const mine = fade.filter((a) => a.inStats);
  expect(mine.length).toBeGreaterThanOrEqual(3);
  expect(mine.length).toBeLessThanOrEqual(8);
  const delays = mine.map((a) => a.delay);
  for (let i = 1; i < delays.length; i += 1) expect(delays[i]).toBeGreaterThan(delays[i - 1]);
  for (const a of mine) {
    expect(a.cls.some((c) => LEAVES.includes(c)), a.cls.join(' ')).toBe(true);
    expect(a.cls).not.toContain('stat-kpis');
    expect(a.cls).not.toContain('stat-columns');
    expect(a.duration).toBeLessThanOrEqual(500);
    expect(a.end).toBeLessThanOrEqual(1000);
    expect(Number(a.frames[0].opacity)).toBeGreaterThanOrEqual(0.2);
    for (const f of a.frames) for (const k of Object.keys(f)) expect(KF_OK.has(k), `Keyframe ${k}`).toBe(true);
  }
  expect(fade.some((a) => a.id === 'greeting' || a.cls.includes('dashboard-subtitle'))).toBe(false);
  // Mitten im Fade: Glas der Kachel aktiv, kein Vorfahre bis .stats mit opacity < 1 oder filter.
  const mid = await page.evaluate(() => {
    document.getAnimations().forEach((a) => {
      if (a.constructor.name !== 'Animation') return;
      const t = a.effect.getTiming();
      a.currentTime = Number(t.delay) + Number(t.duration) / 2;
    });
    const tile = document.querySelector('.stat-tile');
    const anc = [];
    for (let el = tile.parentElement; el && !el.matches('.stats'); el = el.parentElement) {
      const cs = getComputedStyle(el);
      anc.push({ opacity: cs.opacity, filter: cs.filter });
    }
    return { backdrop: getComputedStyle(tile).backdropFilter, opacity: Number(getComputedStyle(tile).opacity), anc };
  });
  expect(mid.backdrop).not.toBe('none');
  expect(mid.opacity).toBeLessThan(1);
  for (const a of mid.anc) expect(a).toEqual({ opacity: '1', filter: 'none' });
  const lcp = await page.evaluate(() => new Promise((res) => {
    new PerformanceObserver((l) => {
      const e = l.getEntries().at(-1);
      res(e?.element ? { inStats: !!e.element.closest('.stats'), tag: e.element.tagName } : null);
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    setTimeout(() => res(null), 1000);
  }));
  expect(lcp, 'LCP-Element vorhanden').not.toBeNull();
  await finishAll(page);
  const left = await page.evaluate(() => ({
    n: document.getAnimations().filter((a) => a.constructor.name === 'Animation').length,
    op: [...document.querySelectorAll('.next-up, .stat-tile, .dash-progress, .empty-state')].map((el) => getComputedStyle(el).opacity),
  }));
  expect(left.n).toBe(0);
  for (const o of left.op) expect(o).toBe('1');
});

test('Neurender blendet nicht erneut ein', async ({ page, context }) => {
  await openDashboard(page);
  await finishAll(page);
  const total = await page.locator('.dash-progress [data-total]').textContent();
  const other = await context.newPage();
  await asGuestSession(other);
  await other.goto('/board');
  await other.locator('.board:not([aria-busy="true"])').waitFor();
  await other.evaluate(async () => {
    const r = window.joinBoard.repo;
    const cols = await r.columns.list();
    await r.tasks.create({ title: 'Neurender', columnId: cols[0].id });
  });
  await expect(page.locator('.dash-progress [data-total]')).not.toHaveText(total);
  const n = await page.evaluate(() => document.getAnimations().filter((a) => a.constructor.name === 'Animation').length);
  expect(n).toBe(0);
});

for (const [label, media] of [
  ['reduced motion', { reducedMotion: 'reduce' }],
  ['forced-colors', { forcedColors: 'active' }],
  ['contrast more', { contrast: 'more' }],
]) {
  test(`${label}: kein Zählen, kein Fade, kein Lichtkegel`, async ({ page }) => {
    await page.emulateMedia(media);
    await openDashboard(page);
    await page.waitForTimeout(300);
    const r = await rec(page);
    expect(r.fade.filter((a) => a.inStats)).toEqual([]);
    for (const [key, values] of Object.entries(r.values)) expect(values, key).toHaveLength(1);
    const tile = page.locator('.stat-tile').first();
    const box = await tile.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))));
    expect(await tile.evaluate((el) => el.style.getPropertyValue('--mx'))).toBe('');
  });
}

test('320 px: kein horizontaler Überlauf während und nach dem Fade', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => { window.__fadePause = true; });
  await openDashboard(page);
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.evaluate(() => document.getAnimations().forEach((a) => {
    const t = a.effect.getTiming();
    a.currentTime = Number(t.delay) + Number(t.duration) / 2;
  }));
  expect(await overflow()).toBeLessThanOrEqual(0);
  await finishAll(page);
  expect(await overflow()).toBeLessThanOrEqual(0);
});

for (const colorScheme of ['light', 'dark']) {
  test(`axe auf der Übersicht mit Effekten (${colorScheme}) ohne Verstöße`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openDashboard(page);
    await page.waitForTimeout(1200);
    await finishAll(page);
    const run = async () => {
      const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
    };
    expect(await run()).toEqual([]);
    const box = await page.locator('.stat-tile').first().boundingBox();
    await page.mouse.move(box.x + box.width / 3, box.y + box.height / 3);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    expect(await run()).toEqual([]);
  });
}
