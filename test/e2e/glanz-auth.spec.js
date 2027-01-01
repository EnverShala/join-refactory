import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { clearAll, guestBoard, readPixels, waitReady } from './helpers.js';

// Quick 270101-rt8 Plan 01 (Paket Glanz): Border Beam an der Auth-Karte und Shimmer an den Hauptknöpfen.
// Beide Effekte sind endlich (WCAG 2.2.2) und fehlen bei reduzierter Bewegung, forced-colors und erhöhtem Kontrast.
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const SUBMIT = '#login-form button[type="submit"]';

/** Zählt animationstart-Ereignisse je Name (auch von Pseudo-Elementen), bevor die Seite lädt. */
async function recordStarts(page) {
  await page.addInitScript(() => {
    window.__starts = [];
    document.addEventListener('animationstart', (e) => {
      window.__starts.push({ name: e.animationName, pseudo: e.pseudoElement, id: e.target.id || e.target.className });
    }, true);
  });
}

const starts = (page, name) => page.evaluate((n) => window.__starts.filter((s) => s.name === n).length, name);

async function openAuth(page, path, media = {}) {
  await page.emulateMedia(media);
  await page.goto(path);
  await clearAll(page);
  await page.reload();
  await waitReady(page);
}

/** Laufende CSS-Animationen mit Name und Pseudo-Element. */
const running = (page) => page.evaluate(() => document.getAnimations().map((a) => ({
  name: a.animationName, pseudo: a.effect?.pseudoElement ?? null, state: a.playState,
  iterations: a.effect?.getTiming().iterations, duration: Number(a.effect?.getTiming().duration),
})));

for (const path of ['/login', '/signup']) {
  test(`Beam ${path}: einmal, höchstens 5 s, danach unsichtbar`, async ({ page }) => {
    await openAuth(page, path);
    await page.waitForFunction(() => document.getAnimations().some((a) => a.animationName === 'beam'));
    const beam = (await running(page)).find((a) => a.name === 'beam');
    expect(beam.pseudo).toBe('::before');
    expect(beam.iterations).toBe(1);
    expect(beam.duration).toBeLessThanOrEqual(5000);
    const result = await page.evaluate(() => {
      const card = document.querySelector('.auth-card:not([hidden])');
      const a = card.getAnimations({ subtree: true }).find((x) => x.animationName === 'beam');
      a.pause();
      a.currentTime = 1000;
      const mid = getComputedStyle(card, '::before').getPropertyValue('--beam').trim();
      a.finish();
      const cs = getComputedStyle(card, '::before');
      return { mid, opacity: cs.opacity, pointer: cs.pointerEvents };
    });
    expect(result.mid).toMatch(/deg$/);
    const deg = parseFloat(result.mid);
    expect(deg).toBeGreaterThan(0);
    expect(deg).toBeLessThan(720);
    expect(result.opacity).toBe('0');
    expect(result.pointer).toBe('none');
    await page.locator('#email').click();
    await expect(page.locator('#email')).toBeFocused();
  });
}

test('Shimmer-Markup: Hauptknöpfe mit data-shine, Bearbeiten-Submit ohne', async ({ page }) => {
  await openAuth(page, '/login');
  await expect(page.locator(SUBMIT)).toHaveAttribute('data-shine', '');
  await page.goto('/signup');
  await expect(page.locator('#signup-form button[type="submit"]')).toHaveAttribute('data-shine', '');
  await guestBoard(page);
  await expect(page.locator('[data-action="new-task"]').first()).toHaveAttribute('data-shine', '');
  await page.goto('/contacts');
  await waitReady(page);
  await expect(page.locator('#contact-new')).toHaveAttribute('data-shine', '');
  await page.goto('/board?new=1');
  const dlg = page.locator('dialog.task-dialog');
  await expect(dlg).toBeVisible();
  await expect(dlg.locator('button[type="submit"]')).toHaveAttribute('data-shine', '');
  await page.goto('/board');
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  await page.locator('.card-task a').first().click();
  await dlg.locator('[data-action="edit-task"]').click();
  await expect(dlg.locator('button[type="submit"]')).toBeVisible();
  await expect(dlg.locator('button[type="submit"]')).not.toHaveAttribute('data-shine');
});

test('Shimmer: unter dem Text, einmal beim Erscheinen, Hover und Fokus hängen shine-again an', async ({ page }) => {
  await recordStarts(page);
  await openAuth(page, '/login');
  const btn = page.locator(SUBMIT);
  const stack = await btn.evaluate((el) => {
    const cs = getComputedStyle(el);
    const after = getComputedStyle(el, '::after');
    return { isolation: cs.isolation, position: cs.position, z: after.zIndex, name: after.animationName,
      iter: after.animationIterationCount, dur: parseFloat(after.animationDuration) * 1000,
      delay: parseFloat(after.animationDelay) * 1000 };
  });
  expect(stack.isolation).toBe('isolate');
  expect(stack.position).not.toBe('static');
  expect(stack.z).toBe('-1');
  expect(stack.name).toBe('shine');
  expect(stack.iter).toBe('1');
  expect(stack.dur + stack.delay).toBeLessThanOrEqual(1500 + stack.delay);
  expect(stack.dur).toBeLessThanOrEqual(1500);
  await expect.poll(() => starts(page, 'shine')).toBeGreaterThanOrEqual(1);
  await page.waitForFunction(() => !document.getAnimations().some((a) => a.animationName === 'shine'));
  const firstRuns = await starts(page, 'shine');

  await btn.hover();
  await expect.poll(() => starts(page, 'shine-again')).toBe(1);
  expect((await running(page)).filter((a) => a.name === 'shine-again').every((a) => a.iterations === 1)).toBe(true);
  await page.mouse.move(2, 2);
  await page.waitForTimeout(100);
  expect((await running(page)).filter((a) => a.name === 'shine' && a.state === 'running')).toHaveLength(0);
  expect(await starts(page, 'shine')).toBe(firstRuns);

  await page.locator('#remember').focus();
  await page.keyboard.press('Tab');
  await expect(btn).toBeFocused();
  await expect.poll(() => starts(page, 'shine-again')).toBe(2);
  expect(await btn.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none');
  await page.keyboard.press('Shift+Tab');
  await page.waitForTimeout(100);
  expect((await running(page)).filter((a) => a.name === 'shine' && a.state === 'running')).toHaveLength(0);
  expect(await starts(page, 'shine')).toBe(firstRuns);
  expect((await running(page)).some((a) => a.iterations === Infinity && /shine|beam/.test(a.name))).toBe(false);
});

test('Shimmer-Pixeltest: Textfarbe bleibt unter der Glanzspitze gleich', async ({ page, context }) => {
  await openAuth(page, '/login');
  const btn = page.locator(SUBMIT);
  await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
  await page.mouse.move(2, 2);
  const plain = await readPixels(context, await btn.screenshot({ animations: 'allow' }));
  // Glanz neu anstoßen: Attribut kurz entfernen, dann die Stelle suchen, an der die Spitze mittig über dem Text steht.
  const found = await btn.evaluate(async (el) => {
    el.removeAttribute('data-shine');
    getComputedStyle(el, '::after').content;
    el.setAttribute('data-shine', '');
    const a = el.getAnimations({ subtree: true }).find((x) => x.animationName === 'shine');
    a.pause();
    const { delay, duration } = a.effect.getTiming();
    let best = { t: 0, d: Infinity };
    for (let t = delay; t <= delay + duration; t += 10) {
      a.currentTime = t;
      const x = parseFloat(getComputedStyle(el, '::after').backgroundPositionX);
      if (Math.abs(x - 50) < best.d) best = { t, d: Math.abs(x - 50) };
    }
    a.currentTime = best.t;
    return best;
  });
  expect(found.d).toBeLessThan(10);
  const shiny = await readPixels(context, await btn.screenshot({ animations: 'allow' }));
  expect(shiny.width).toBe(plain.width);
  let dark = 0;
  let min = Infinity;
  for (let i = 0; i < plain.data.length; i += 4) {
    const sum = plain.data[i] + plain.data[i + 1] + plain.data[i + 2];
    if (sum < min) { min = sum; dark = i; }
  }
  for (let c = 0; c < 3; c++) expect(Math.abs(shiny.data[dark + c] - plain.data[dark + c])).toBeLessThanOrEqual(8);
  let maxDiff = 0;
  for (let i = 0; i < plain.data.length; i += 4) maxDiff = Math.max(maxDiff, Math.abs(shiny.data[i] - plain.data[i]));
  expect(maxDiff).toBeGreaterThan(20);
});

test('Zielgröße bleibt gleich, mit und ohne reduzierte Bewegung', async ({ page }) => {
  await openAuth(page, '/login');
  const normal = await page.locator(SUBMIT).boundingBox();
  await openAuth(page, '/login', { reducedMotion: 'reduce' });
  const reduced = await page.locator(SUBMIT).boundingBox();
  expect(reduced).toEqual(normal);
});

for (const [label, media] of [
  ['reduzierte Bewegung', { reducedMotion: 'reduce' }],
  ['forced-colors', { forcedColors: 'active' }],
  ['erhöhter Kontrast', { contrast: 'more' }],
]) {
  test(`${label}: weder Beam noch Shimmer`, async ({ page }) => {
    await openAuth(page, '/login', media);
    await page.waitForTimeout(400);
    const names = (await running(page)).map((a) => a.name);
    expect(names).not.toContain('beam');
    expect(names).not.toContain('shine');
    const content = await page.locator('.auth-card').first().evaluate((el) => getComputedStyle(el, '::before').content);
    expect(content).toBe('none');
    const after = await page.locator(SUBMIT).evaluate((el) => getComputedStyle(el, '::after').content);
    expect(after).toBe('none');
  });
}

for (const path of ['/login', '/signup']) {
  for (const colorScheme of ['light', 'dark']) {
    test(`axe ${path} ${colorScheme}`, async ({ page }) => {
      await openAuth(page, path, { colorScheme });
      await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
      const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      expect(violations).toEqual([]);
    });
  }
}
