// Glas-Shell (Quick 261223-n7y): schwebende Sidebar, Top-Bar und Bottom-Nav.
// Geprüft werden Geometrie (Abstand, Radius, Sticky), Fokus-Schutz (scroll-padding),
// die deckenden Fallbacks (prefers-reduced-transparency per CDP, mit CSS-Regel als Rückfall,
// falls die Emulation in der Engine nicht greift), forced-colors und der gerenderte
// Pixel-Kontrast der Navigationstexte auf dem Glas in beiden Themes.
import { test, expect } from '@playwright/test';
import { asGuestSession, gotoClean, readPixels } from './helpers.js';

function lum8([r, g, b]) {
  const ch = (v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}
function ratio8(a, b) {
  const la = lum8(a);
  const lb = lum8(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
/** Textfarbe des Elements als 8-Bit-RGB. Die Engine liefert oklch(); ein Canvas rastert sie exakt. */
function textColor(locator) {
  return locator.evaluate((el) => {
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = getComputedStyle(el).color;
    ctx.fillRect(0, 0, 1, 1);
    return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
  });
}
async function pixelAt(page, context, x, y) {
  const buf = await page.screenshot({ clip: { x: Math.floor(x), y: Math.floor(y), width: 1, height: 1 } });
  const { data } = await readPixels(context, buf);
  return [data[0], data[1], data[2]];
}
const px = (v) => parseFloat(v);

async function open(page, path, viewport) {
  await page.setViewportSize(viewport);
  await asGuestSession(page);
  await gotoClean(page, path);
}

test.describe('Desktop 1440x900', () => {
  test('Sidebar schwebt mit Abstand, Radius und Blur', async ({ page }) => {
    await open(page, '/board', { width: 1440, height: 900 });
    const side = page.locator('.sidebar');
    const b = await side.boundingBox();
    expect(b.x).toBeGreaterThanOrEqual(10);
    expect(b.y).toBeGreaterThanOrEqual(10);
    expect(b.y + b.height).toBeLessThanOrEqual(890);
    const cs = await side.evaluate((el) => {
      const s = getComputedStyle(el);
      return { r: s.borderTopLeftRadius, bf: s.backdropFilter };
    });
    expect(px(cs.r)).toBeGreaterThan(0);
    expect(cs.bf).toContain('blur');
  });

  test('Top-Bar schwebt, bleibt sticky und Fokus wird nicht verdeckt', async ({ page }) => {
    await open(page, '/board', { width: 1440, height: 900 });
    const side = await page.locator('.sidebar').boundingBox();
    const head = page.locator('.app-header');
    const h = await head.boundingBox();
    expect(h.y).toBeGreaterThanOrEqual(10);
    expect(h.x).toBeGreaterThanOrEqual(side.x + side.width + 8);
    expect(1440 - (h.x + h.width)).toBeGreaterThanOrEqual(10);
    expect(px(await head.evaluate((el) => getComputedStyle(el).borderTopLeftRadius))).toBeGreaterThan(0);
    // Inhalt erzwingen, damit gescrollt werden kann.
    await page.evaluate(() => {
      const f = document.createElement('div');
      f.style.blockSize = '3000px';
      document.querySelector('main').append(f);
      window.scrollTo(0, 600);
    });
    const h2 = await head.boundingBox();
    expect(h2.y).toBeGreaterThanOrEqual(10);
    expect(h2.y).toBeLessThanOrEqual(14);
    const sp = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingBlockStart));
    expect(sp).toBeGreaterThanOrEqual(h.y + h.height);
  });
});

test.describe('Mobil 390x844', () => {
  test('Bottom-Nav schwebt abgerundet, Inhalt liegt nicht darunter', async ({ page }) => {
    await open(page, '/dashboard', { width: 390, height: 844 });
    const nav = page.locator('.bottom-nav');
    const b = await nav.boundingBox();
    expect(b.x).toBeGreaterThanOrEqual(6);
    expect(390 - (b.x + b.width)).toBeGreaterThanOrEqual(6);
    expect(844 - (b.y + b.height)).toBeGreaterThanOrEqual(6);
    expect(px(await nav.evaluate((el) => getComputedStyle(el).borderTopLeftRadius))).toBeGreaterThan(0);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const last = await page.locator('.legal-foot a').last().boundingBox();
    expect(last.y + last.height).toBeLessThanOrEqual(b.y);
  });
});

test.describe('Fallbacks', () => {
  test('prefers-reduced-transparency liefert deckende Flächen', async ({ page }) => {
    await open(page, '/board', { width: 1440, height: 900 });
    let emulated = false;
    try {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
      });
      emulated = await page.evaluate(() => matchMedia('(prefers-reduced-transparency: reduce)').matches);
    } catch { /* Engine ohne CDP oder Feature */ }
    if (emulated) {
      for (const sel of ['.sidebar', '.app-header']) {
        const s = await page.locator(sel).evaluate((el) => {
          const c = getComputedStyle(el);
          return { bf: c.backdropFilter, bg: c.backgroundColor };
        });
        expect(s.bf, sel).toBe('none');
        // Deckend: Farbfunktion ohne Alpha-Anteil (rgb(...) oder color(... ) ohne "/").
        expect(s.bg, sel).not.toMatch(/\/|rgba/);
      }
    } else {
      const found = await page.evaluate(() => {
        const walk = (rules) => {
          for (const r of rules) {
            if (r.conditionText?.includes('prefers-reduced-transparency')) {
              const txt = [...r.cssRules].map((x) => x.cssText).join(' ');
              if (/\.sidebar/.test(txt) && /\.app-header/.test(txt) && /\.bottom-nav/.test(txt)
                && /backdrop-filter:\s*none/.test(txt)) return true;
            }
            if (r.cssRules && walk(r.cssRules)) return true;
          }
          return false;
        };
        return [...document.styleSheets].some((s) => { try { return walk(s.cssRules); } catch { return false; } });
      });
      expect(found).toBe(true);
    }
  });

  test('forced-colors: Systemfarben, Rand, kein Blur und kein Schatten', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await open(page, '/board', { width: 1440, height: 900 });
    for (const sel of ['.sidebar', '.app-header']) {
      const s = await page.locator(sel).evaluate((el) => {
        const c = getComputedStyle(el);
        return { bf: c.backdropFilter, bw: c.borderTopWidth, sh: c.boxShadow };
      });
      expect(s.bf, sel).toBe('none');
      expect(s.bw, sel).not.toBe('0px');
      expect(s.sh, sel).toBe('none');
    }
    await page.setViewportSize({ width: 390, height: 844 });
    const s = await page.locator('.bottom-nav').evaluate((el) => {
      const c = getComputedStyle(el);
      return { bf: c.backdropFilter, bw: c.borderTopWidth, sh: c.boxShadow };
    });
    expect(s.bf).toBe('none');
    expect(s.bw).not.toBe('0px');
    expect(s.sh).toBe('none');
  });
});

for (const scheme of ['light', 'dark']) {
  test(`Pixel-Kontrast der Navigation auf Glas (${scheme})`, async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: scheme, reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    try {
      await asGuestSession(page);
      await gotoClean(page, '/board');
      const items = page.locator('.sidebar .nav-item');
      const n = await items.count();
      let sawActive = false;
      for (let i = 0; i < n; i++) {
        const it = items.nth(i);
        const active = (await it.getAttribute('aria-current')) === 'page';
        sawActive ||= active;
        const b = await it.boundingBox();
        const color = await textColor(it);
        const bg = await pixelAt(page, context, b.x + b.width - 6, b.y + b.height / 2);
        expect(ratio8(color, bg), `nav-item ${i} aktiv=${active}`).toBeGreaterThanOrEqual(4.5);
      }
      expect(sawActive).toBe(true);
      // Sidebar an drei Höhen: ungünstigstes Pixel gegen die Navigationsfarbe.
      const sb = await page.locator('.sidebar').boundingBox();
      const sideText = await textColor(items.first());
      let worst = Infinity;
      for (const f of [0.03, 0.5, 0.97]) {
        const bg = await pixelAt(page, context, sb.x + sb.width - 8, sb.y + sb.height * f);
        worst = Math.min(worst, ratio8(sideText, bg));
      }
      expect(worst).toBeGreaterThanOrEqual(4.5);

      await page.setViewportSize({ width: 390, height: 844 });
      const bi = page.locator('.bottom-nav .bottom-item');
      for (let i = 0; i < await bi.count(); i++) {
        const it = bi.nth(i);
        const b = await it.boundingBox();
        const color = await textColor(it);
        const bg = await pixelAt(page, context, b.x + b.width - 6, b.y + b.height / 2);
        expect(ratio8(color, bg), `bottom-item ${i}`).toBeGreaterThanOrEqual(4.5);
      }
    } finally {
      await context.close();
    }
  });
}

// Quick 261223-p1c: Board-Toolbar als Glasfläche, Nutzername mobil ohne Ellipsis.
test.describe('Nachschliff', () => {
  test('Board-Toolbar ist abgerundetes Glas ohne deckend weißen Kasten', async ({ page }) => {
    await open(page, '/board', { width: 1440, height: 900 });
    const tb = page.locator('.board-toolbar');
    const cs = await tb.evaluate((el) => {
      const s = getComputedStyle(el);
      const c = document.createElement('canvas');
      c.width = c.height = 1;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = s.backgroundColor;
      ctx.fillRect(0, 0, 1, 1);
      return { r: s.borderTopLeftRadius, bf: s.backdropFilter, alpha: ctx.getImageData(0, 0, 1, 1).data[3] };
    });
    expect(px(cs.r)).toBeGreaterThan(0);
    expect(cs.bf).toContain('blur');
    expect(cs.alpha).toBeLessThan(255);
  });

  for (const width of [390, 320]) {
    test(`Nutzername nicht abgeschnitten, Nutzer-Button benannt (${width}px)`, async ({ page }) => {
      await open(page, '/board', { width, height: 700 });
      const btn = page.locator('.app-header [popovertarget="user-menu"]');
      const name = btn.locator('[data-user-name]');
      const clipped = await name.evaluate((el) => {
        const s = getComputedStyle(el);
        const hidden = el.getBoundingClientRect().width <= 1 || s.display === 'none';
        return !hidden && el.scrollWidth > el.clientWidth;
      });
      expect(clipped).toBe(false);
      const label = await btn.evaluate((el) => (el.getAttribute('aria-label') || el.textContent || '').trim());
      expect(label.length).toBeGreaterThan(0);
      const b = await btn.boundingBox();
      expect(b.width).toBeGreaterThanOrEqual(44);
      expect(b.height).toBeGreaterThanOrEqual(44);
      const hdr = await page.locator('.app-header').boundingBox();
      expect(b.x + b.width).toBeLessThanOrEqual(hdr.x + hdr.width);
    });
  }
});
