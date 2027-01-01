import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { clearAll, guestBoard } from './helpers.js';

// Quick 270101-qwk: Aurora-Hintergrund nur auf der Übersicht (reines CSS, aria-hidden).
// Quick 270101-rt8 Plan 00: zwei driftende Flecken (::before/::after), messbar sichtbar, ersetzen die html-Blobs.
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const MOTION_PROPS = new Set(['transform', 'translate', 'scale', 'opacity']);
const KF_META = new Set(['offset', 'computedOffset', 'easing', 'composite']);

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await guestBoard(page);
});

async function openDashboard(page) {
  await page.goto('/dashboard');
  await page.locator('.stats:not([aria-busy="true"])').waitFor();
}

/** Computed-Stil der Aurora, ihrer beiden Flecken und alle Animationen darin. */
const probe = (page) => page.locator('.aurora').evaluate((el) => {
  const cs = getComputedStyle(el);
  const spot = (p) => {
    const s = getComputedStyle(el, p);
    return { content: s.content, gradients: (s.backgroundImage.match(/radial-gradient/g) ?? []).length };
  };
  const anims = el.getAnimations({ subtree: true }).map((a) => ({
    name: a.animationName, pseudo: a.effect.pseudoElement, iterations: a.effect.getTiming().iterations,
    duration: Number(a.effect.getTiming().duration), frames: a.effect.getKeyframes(),
  }));
  return {
    position: cs.position, zIndex: cs.zIndex, pointerEvents: cs.pointerEvents, display: cs.display,
    overflow: cs.overflow, backgroundImage: cs.backgroundImage,
    before: spot('::before'), after: spot('::after'), anims,
  };
});

/** Zahl der radial-gradient-Ebenen im Seitengrund (html). */
const htmlLayers = (page) => page.evaluate(() =>
  (getComputedStyle(document.documentElement).backgroundImage.match(/radial-gradient/g) ?? []).length);

test('Übersicht hat genau ein aria-hidden Deko-Element mit zwei Flecken hinter dem Inhalt', async ({ page }) => {
  await openDashboard(page);
  await expect(page.locator('.aurora')).toHaveCount(1);
  await expect(page.locator('.aurora')).toHaveAttribute('aria-hidden', 'true');
  const p = await probe(page);
  expect(p.position).toBe('fixed');
  expect(p.zIndex).toBe('-1');
  expect(p.pointerEvents).toBe('none');
  expect(p.overflow).toBe('hidden');
  expect(p.backgroundImage).toBe('none');
  for (const s of [p.before, p.after]) {
    expect(s.content).not.toBe('none');
    expect(s.gradients).toBe(1);
  }
});

test('Aurora driftet sichtbar einmal höchstens 5 s und steht danach still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openDashboard(page);
  const { anims } = await probe(page);
  expect(anims).toHaveLength(2);
  expect(anims.map((a) => a.pseudo).sort()).toEqual(['::after', '::before']);
  expect(anims.map((a) => a.name).sort()).toEqual(['aurora', 'aurora-b']);
  for (const a of anims) {
    expect(a.iterations).toBe(1);
    expect(a.duration).toBeLessThanOrEqual(5000);
    expect(a.frames.length).toBeGreaterThanOrEqual(3);
    for (const f of a.frames) {
      for (const k of Object.keys(f)) if (!KF_META.has(k)) expect(MOTION_PROPS.has(k), `Keyframe-Eigenschaft ${k}`).toBe(true);
    }
  }
  const states = await page.locator('.aurora').evaluate((el) => {
    const read = () => ['::before', '::after'].map((p) => {
      const s = getComputedStyle(el, p);
      return { transform: s.transform, opacity: s.opacity };
    });
    const list = el.getAnimations({ subtree: true });
    list.forEach((a) => { a.pause(); a.currentTime = Number(a.effect.getTiming().duration) / 2; });
    const mid = read();
    list.forEach((a) => a.finish());
    return { mid, end: read(), left: el.getAnimations({ subtree: true }).length };
  });
  expect(states.left).toBe(0);
  for (const [i, end] of states.end.entries()) {
    expect(end).toEqual({ transform: 'none', opacity: '1' });
    expect(states.mid[i].transform).not.toBe('none');
  }
});

test('Fleckfarben: je Theme eigene Helligkeit (hell 0,85–0,90, dunkel 0,40–0,50)', async ({ page }) => {
  for (const [colorScheme, lo, hi] of [['light', 0.85, 0.9], ['dark', 0.4, 0.5]]) {
    await page.emulateMedia({ colorScheme });
    await openDashboard(page);
    const ls = await page.evaluate(() => ['--aurora-a', '--aurora-b'].map((name) => {
      const d = document.createElement('div');
      d.style.color = `var(${name})`;
      document.body.append(d);
      const c = getComputedStyle(d).color;
      d.remove();
      return { name, c, l: Number(c.match(/^oklch\(([\d.]+)/)?.[1] ?? NaN) };
    }));
    for (const { name, c, l } of ls) {
      expect(l, `${colorScheme} ${name} = ${c}`).toBeGreaterThanOrEqual(lo);
      expect(l, `${colorScheme} ${name} = ${c}`).toBeLessThanOrEqual(hi);
    }
  }
});

test('Auf der Übersicht ersetzt die Aurora die html-Blobs, das Board behält sie', async ({ page }) => {
  await openDashboard(page);
  expect(await htmlLayers(page)).toBe(1);
  await page.goto('/board');
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  expect(await htmlLayers(page)).toBe(3);
});

// sRGB (0–255) -> OKLab nach Björn Ottosson.
function oklab(r, g, b) {
  const lin = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

/** Liest nur die Pixel an den Messpunkten aus einem PNG (dekodiert in about:blank, wie readPixels). */
async function samplePixels(context, pngBuffer, points) {
  const blank = await context.newPage();
  try {
    await blank.goto('about:blank');
    return await blank.evaluate(async ({ b64, pts }) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const ctx = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d');
      ctx.drawImage(bmp, 0, 0);
      return pts.map(([x, y]) => Array.from(ctx.getImageData(x, y, 1, 1).data.slice(0, 3)));
    }, { b64: pngBuffer.toString('base64'), pts: points });
  } finally {
    await blank.close();
  }
}

// Sichtbarkeit in den Freiflächen: ΔE_OK zwischen Aufnahme mit und ohne Aurora (Raster 12×24).
const FREE = new Set(['MAIN', 'BODY', 'HTML']);
const FREE_CLASS = ['stats', 'stat-kpis', 'stat-columns', 'app'];
for (const [w, h] of [[390, 844], [1440, 900]]) {
  for (const colorScheme of ['light', 'dark']) {
    test(`Aurora ist messbar sichtbar (${w} px, ${colorScheme})`, async ({ page, context }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.emulateMedia({ colorScheme });
      await openDashboard(page);
      await page.evaluate(async () => {
        document.getAnimations().forEach((a) => a.finish());
        await document.fonts.ready;
      });
      const points = await page.evaluate(({ free, freeClass }) => {
        const out = [];
        for (let j = 0; j < 24; j += 1) {
          for (let i = 0; i < 12; i += 1) {
            const x = Math.round(((i + 0.5) / 12) * innerWidth);
            const y = Math.round(((j + 0.5) / 24) * innerHeight);
            const el = document.elementFromPoint(x, y);
            if (el && (free.includes(el.tagName) || freeClass.some((c) => el.classList.contains(c)))) out.push([x, y]);
          }
        }
        return out;
      }, { free: [...FREE], freeClass: FREE_CLASS });
      expect(points.length, 'gültige Messpunkte').toBeGreaterThanOrEqual(6);
      const withA = await samplePixels(context, await page.screenshot(), points);
      await page.evaluate(() => { document.querySelector('.aurora').style.display = 'none'; });
      const without = await samplePixels(context, await page.screenshot(), points);
      const res = points.map((_, i) => {
        const [L1, a1, b1] = oklab(...withA[i]);
        const [L0, a0, b0] = oklab(...without[i]);
        return { dE: Math.hypot(L1 - L0, a1 - a0, b1 - b0), dL: L1 - L0, dC: Math.hypot(a1 - a0, b1 - b0) };
      });
      const top = res.map((r) => r.dE).sort((a, b) => b - a);
      const median5 = top.slice(0, 5)[2];
      const info = `n=${res.length} max=${top[0].toFixed(4)} median5=${median5.toFixed(4)}`;
      console.log(`aurora ${w} ${colorScheme}: ${info} maxDL=${Math.max(...res.map((r) => r.dL)).toFixed(4)} minDL=${Math.min(...res.map((r) => r.dL)).toFixed(4)} maxDC=${Math.max(...res.map((r) => r.dC)).toFixed(4)}`);
      // Plan-Untergrenze 0,04/0,025; verschärft auf 0,05/0,045, weil der alte Stand schon etwa 0,033–0,07 erreichte.
      expect(top[0], info).toBeGreaterThanOrEqual(0.05);
      expect(median5, info).toBeGreaterThanOrEqual(0.045);
      // Sichtbarkeit auch aus der Chroma, nicht nur aus der Helligkeit. Ein Fleck mit L 0,40–0,50 hebt den dunklen
      // Grund (L 0,18) zwangsläufig an; die Grenzen deckeln die Helligkeitsänderung, AA belegt das Kontrast-Gate (E-29).
      expect(Math.max(...res.map((r) => r.dC)), `${info}: Chroma-Anteil`).toBeGreaterThanOrEqual(0.02);
      if (colorScheme === 'dark') expect(Math.max(...res.map((r) => r.dL)), 'dunkel: Aufhellung').toBeLessThanOrEqual(0.13);
      else expect(Math.min(...res.map((r) => r.dL)), 'hell: Abdunklung').toBeGreaterThanOrEqual(-0.07);
    });
  }
}

test('Bei reduzierter Bewegung stehen die Flecken statisch und sichtbar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openDashboard(page);
  const p = await probe(page);
  expect(p.anims).toHaveLength(0);
  for (const s of [p.before, p.after]) {
    expect(s.content).not.toBe('none');
    expect(s.gradients).toBe(1);
  }
});

test('Bei forced-colors ist die Aurora aus und die html-Blobs kommen nicht zurück', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await openDashboard(page);
  const p = await probe(page);
  expect(p.display).toBe('none');
  expect(p.anims).toHaveLength(0);
  expect(await htmlLayers(page)).toBeLessThanOrEqual(1);
});

test('Bei prefers-contrast: more ist die Aurora aus und die html-Blobs kommen nicht zurück', async ({ page }) => {
  await page.emulateMedia({ contrast: 'more' });
  await openDashboard(page);
  expect(await page.evaluate(() => matchMedia('(prefers-contrast: more)').matches)).toBe(true);
  const p = await probe(page);
  expect(p.display).toBe('none');
  expect(p.anims).toHaveLength(0);
  expect(await htmlLayers(page)).toBe(1);
});

test('Board und Kontakte haben keine Aurora', async ({ page }) => {
  await page.goto('/board');
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  await expect(page.locator('.aurora')).toHaveCount(0);
  await page.goto('/contacts');
  await expect(page.locator('main')).toBeVisible();
  await expect(page.locator('.aurora')).toHaveCount(0);
});

test('320 px: kein horizontaler Überlauf während und nach der Drift', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openDashboard(page);
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.evaluate(() => document.getAnimations().forEach((a) => {
    a.pause();
    a.currentTime = Number(a.effect.getTiming().duration) / 2;
  }));
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
  expect(await overflow()).toBeLessThanOrEqual(0);
});

test('Klick auf eine Kachel geht durch die Aurora hindurch', async ({ page }) => {
  await openDashboard(page);
  const tile = page.locator('a.stat-tile').first();
  const href = await tile.getAttribute('href');
  await tile.click();
  await expect(page).toHaveURL(new RegExp(href.replace(/[?]/g, '\\?')));
});

for (const colorScheme of ['light', 'dark']) {
  test(`axe auf der Übersicht (${colorScheme}) ohne Verstöße`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openDashboard(page);
    await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
    const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    const msg = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`).join('\n');
    expect(violations, msg).toEqual([]);
  });
}
