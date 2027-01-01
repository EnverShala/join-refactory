// PWA-light und iPhone-Feeling der Shell (Quick 270101-kiq, Plan 01):
// Head-Tags für Home-Bildschirm/Standalone, Safe-Area-Geometrie (simuliert per CSSOM, weil die CSP
// style-src 'self' keine <style>-Injektion erlaubt), Fokus-Schutz (scroll-padding), Milchglas-Fallbacks
// mobil, cross-document View Transitions und axe mit gesetzten Safe-Areas in Hell und Dunkel.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { asGuestSession, gotoClean, guestBoard, waitReady } from './helpers.js';

const PAGES = ['/', '/login', '/signup', '/dashboard', '/board', '/contacts', '/settings', '/styleguide'];
const FILES = ['index', 'login', 'signup', 'dashboard', 'board', 'contacts', 'settings', 'styleguide'];
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const MOBILE = { width: 390, height: 844 };

async function open(page, path, viewport, theme) {
  await page.setViewportSize(viewport);
  await asGuestSession(page);
  if (theme) await page.addInitScript((t) => localStorage.setItem('join.theme', t), theme);
  await gotoClean(page, path);
  await waitReady(page);
}

/** Simuliert Notch und Home-Indikator über die Safe-Area-Tokens. */
async function setSafe(page, { top = 0, bottom = 0, left = 0, right = 0 }) {
  await page.evaluate((s) => {
    const st = document.documentElement.style;
    for (const [k, v] of Object.entries(s)) st.setProperty(`--safe-${k}`, `${v}px`);
  }, { top, bottom, left, right });
}

/** Shell-Tokens in px (für Sollwerte ohne Hartkodierung). */
function shellTokens(page) {
  return page.evaluate(() => {
    const s = getComputedStyle(document.documentElement);
    return { head: parseFloat(s.getPropertyValue('--shell-head-h')), gap: parseFloat(s.getPropertyValue('--shell-gap')) };
  });
}

/** Alle Regeln aller Stylesheets inklusive @import und Verschachtelung. */
const allRules = (page, fn) => page.evaluate(`(() => {
  const out = [];
  const walk = (rules) => { for (const r of rules) { out.push(r); if (r.styleSheet) walk(r.styleSheet.cssRules); if (r.cssRules) walk(r.cssRules); } };
  for (const s of document.styleSheets) { try { walk(s.cssRules); } catch { /* fremd */ } }
  return (${fn})(out);
})()`);

const scrollPad = (page) => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingBlockStart));
const rect = (page, sel) => page.locator(sel).first().evaluate((el) => el.getBoundingClientRect().toJSON());

test.describe('Head-Tags für Home-Bildschirm', () => {
  test('theme-color hell/dunkel entspricht --bg, Apple-/Mobile-Tags und viewport-fit=cover', async ({ page, request }) => {
    await gotoClean(page, '/styleguide');
    // --bg je Thema über ein Canvas in 8-Bit-Hex rastern (wie die Engine es zeichnet).
    const bg = await page.evaluate(() => {
      const out = {};
      for (const t of ['light', 'dark']) {
        const el = document.createElement('div');
        el.style.setProperty('color-scheme', t);
        el.style.setProperty('background-color', 'var(--bg)');
        document.body.append(el);
        const c = document.createElement('canvas');
        c.width = c.height = 1;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.fillStyle = getComputedStyle(el).backgroundColor;
        ctx.fillRect(0, 0, 1, 1);
        out[t] = '#' + [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('');
        el.remove();
      }
      return out;
    });
    for (const f of FILES) {
      const html = await (await request.get(`/${f}.html`)).text();
      const meta = (re) => html.match(re)?.[1];
      expect(meta(/<meta name="theme-color" media="\(prefers-color-scheme: light\)" content="(#[0-9a-f]{6})">/), f).toBe(bg.light);
      expect(meta(/<meta name="theme-color" media="\(prefers-color-scheme: dark\)" content="(#[0-9a-f]{6})">/), f).toBe(bg.dark);
      expect(html, f).toContain('<meta name="mobile-web-app-capable" content="yes">');
      expect(html, f).toContain('<meta name="apple-mobile-web-app-capable" content="yes">');
      expect(html, f).toContain('<meta name="apple-mobile-web-app-status-bar-style" content="default">');
      expect(html, f).toContain('<meta name="apple-mobile-web-app-title" content="Join">');
      const vp = meta(/<meta name="viewport" content="([^"]+)">/);
      expect(vp, f).toContain('viewport-fit=cover');
      expect(vp, f).not.toMatch(/maximum-scale|user-scalable/);
    }
  });

  test('Seiten liefern die Tags auch im DOM aus', async ({ page }) => {
    for (const p of PAGES) {
      await page.goto(p);
      await expect(page.locator('meta[name="theme-color"]'), p).toHaveCount(2);
      await expect(page.locator('meta[name="apple-mobile-web-app-status-bar-style"]'), p).toHaveCount(1);
    }
  });
});

test.describe('Safe-Areas (simuliert)', () => {
  test('Hochformat 390x844: Header unter der Notch, Bottom-Nav über dem Home-Indikator', async ({ page }) => {
    await open(page, '/dashboard', MOBILE);
    await setSafe(page, { top: 47, bottom: 34 });
    const { gap } = await shellTokens(page);
    let head = await rect(page, '.app-header');
    expect(head.top).toBeGreaterThanOrEqual(47 + gap - 0.5);
    const sp = await scrollPad(page);
    expect(sp).toBeGreaterThanOrEqual(head.bottom - 0.5);
    const fade = await page.evaluate(() => {
      const s = getComputedStyle(document.querySelector('.app'), '::before');
      return { top: s.top, h: parseFloat(s.height) };
    });
    expect(fade.top).toBe('0px');
    expect(fade.h).toBeCloseTo(sp, 0);
    await page.evaluate(() => window.scrollTo(0, 600));
    head = await rect(page, '.app-header');
    expect(head.top).toBeGreaterThanOrEqual(47 + gap - 0.5);
    const nav = await rect(page, '.bottom-nav');
    expect(nav.bottom).toBeLessThanOrEqual(844 - 34 - 6);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const last = await page.locator('.legal-foot a').last().boundingBox();
    const navAfter = await rect(page, '.bottom-nav');
    expect(last.y + last.height).toBeLessThanOrEqual(navAfter.top + 0.5);
  });

  for (const path of ['/board', '/dashboard']) {
    test(`scroll-padding auf ${path} hält den Fokus unter Header und Notch frei`, async ({ page }) => {
      // Ohne Safe-Area: dieselben Werte wie vor dem Paket (aus den Tokens berechnet).
      // Board mit Demo-Aufgaben, damit die Seite weit genug scrollt und die Filterleiste klebt.
      if (path === '/board') {
        await page.setViewportSize(MOBILE);
        await guestBoard(page);
      } else await open(page, path, MOBILE);
      let t = await shellTokens(page);
      expect(await scrollPad(page)).toBeCloseTo(t.head + 2 * t.gap, 1);
      await setSafe(page, { top: 47 });
      let head = await rect(page, '.app-header');
      expect(await scrollPad(page)).toBeGreaterThanOrEqual(head.bottom - 0.5);

      await page.setViewportSize({ width: 1024, height: 768 });
      await setSafe(page, { top: 0 });
      t = await shellTokens(page);
      // Desktop: mindestens 96px Zuschlag (wie vorher), auf dem Board mehr, wenn die Filterleiste umbricht
      // (--bar-h setzt ein ResizeObserver, daher per Poll).
      const barH = path === '/board' ? (await rect(page, '.board-toolbar')).height : 0;
      const want = t.head + 2 * t.gap + Math.max(96, barH + t.gap);
      await expect.poll(() => scrollPad(page)).toBeCloseTo(want, 0);
      await setSafe(page, { top: 47 });
      head = await rect(page, '.app-header');
      const sp = await scrollPad(page);
      expect(sp).toBeGreaterThanOrEqual(head.bottom - 0.5);
      if (path === '/board') {
        await page.evaluate(() => window.scrollTo(0, 400));
        const bar = await rect(page, '.board-toolbar');
        const headNow = await rect(page, '.app-header');
        expect(await page.evaluate(() => window.scrollY), 'Board scrollt').toBeGreaterThan(0);
        expect(bar.top, 'Filterleiste klebt direkt unter dem Header').toBeCloseTo(headNow.bottom + t.gap, 0);
        await expect.poll(() => scrollPad(page), { message: 'scroll-padding reicht bis unter die Filterleiste' })
          .toBeGreaterThanOrEqual(bar.bottom - 0.5);
      }
    });
  }

  test('Fokusprobe Board 1024x768: fokussierte Karte liegt unter der Filterleiste', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await guestBoard(page);
    await setSafe(page, { top: 47 });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const card = page.locator('li[data-task-id] .card-title a').first();
    await card.focus();
    await expect(card).toBeFocused();
    const bar = await rect(page, '.board-toolbar');
    const box = await card.evaluate((el) => el.getBoundingClientRect().toJSON());
    expect(box.top).toBeGreaterThanOrEqual(bar.bottom - 0.5);
  });

  test('Querformat 844x390 mit Notch: Header, Inhalt und Bottom-Nav bleiben frei', async ({ page }) => {
    await open(page, '/dashboard', { width: 844, height: 390 });
    await setSafe(page, { left: 47, right: 47, bottom: 21 });
    for (const sel of ['.app-header', '.bottom-nav', 'main']) {
      const r = await rect(page, sel);
      expect(r.left, sel).toBeGreaterThanOrEqual(47 - 0.5);
      expect(r.right, sel).toBeLessThanOrEqual(844 - 47 + 0.5);
    }
    const first = await page.locator('main > *:not([hidden])').first().evaluate((el) => el.getBoundingClientRect().toJSON());
    expect(first.left).toBeGreaterThanOrEqual(47 - 0.5);
    expect(first.right).toBeLessThanOrEqual(844 - 47 + 0.5);
  });

  // Verifikationslücke 270101-kiq: Anmeldeseiten haben viewport-fit=cover, also gilt die Safe-Area auch dort.
  for (const path of ['/login', '/signup']) {
    test(`Querformat 852x393 ${path}: Logo, Darstellung, Formular und Fußlinks in der Safe-Area`, async ({ page }) => {
      const W = 852;
      const H = 393;
      const SEL = ['.auth-head .brand', '.auth-head [popovertarget="appearance-menu"]', '.auth-card:not([hidden]) form', '.auth-foot a'];
      await page.setViewportSize({ width: W, height: H });
      await gotoClean(page, path);
      await waitReady(page);
      const boxes = () => page.evaluate((sels) => sels.flatMap((s) => [...document.querySelectorAll(s)]
        .map((el) => ({ s, ...el.getBoundingClientRect().toJSON() }))), SEL);
      const toBottom = () => page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const { md, lg } = await page.evaluate(() => {
        const c = getComputedStyle(document.documentElement);
        return { md: parseFloat(c.getPropertyValue('--space-md')), lg: parseFloat(c.getPropertyValue('--space-lg')) };
      });

      // Ohne Inset: Abstände wie vor dem Fix (Kopf 16 px zum Rand, Fußzeile 24 px zum unteren Rand).
      await toBottom();
      const base = await boxes();
      const brand0 = base.find((b) => b.s === SEL[0]);
      const btn0 = base.find((b) => b.s === SEL[1]);
      expect(brand0.left).toBeCloseTo(md, 0);
      expect(btn0.right).toBeCloseTo(W - md, 0);
      const foot0 = Math.max(...base.filter((b) => b.s === SEL[3]).map((b) => b.bottom));
      expect(foot0).toBeCloseTo(H - lg, 0);

      await setSafe(page, { left: 47, right: 47, bottom: 21 });
      await toBottom();
      const got = await boxes();
      expect(got.map((b) => b.s)).toEqual(base.map((b) => b.s));
      for (const b of got) {
        expect(b.left, `${b.s} links`).toBeGreaterThanOrEqual(47 - 0.5);
        expect(b.right, `${b.s} rechts`).toBeLessThanOrEqual(W - 47 + 0.5);
      }
      for (const b of got.filter((x) => x.s === SEL[3])) expect(b.bottom, 'Fußlink unten').toBeLessThanOrEqual(H - 21 + 0.5);

      // Hochformat mit Notch und Home-Indikator.
      await page.setViewportSize(MOBILE);
      await setSafe(page, { top: 47, bottom: 34 });
      await page.evaluate(() => window.scrollTo(0, 0));
      expect((await rect(page, SEL[0])).top, 'Logo unter der Notch').toBeGreaterThanOrEqual(47 - 0.5);
      await toBottom();
      for (const b of (await boxes()).filter((x) => x.s === SEL[3])) {
        expect(b.bottom, 'Fußlink über dem Home-Indikator').toBeLessThanOrEqual(MOBILE.height - 34 + 0.5);
      }
    });
  }
});

test.describe('Milchglas mobil', () => {
  test('Header und Bottom-Nav mit Blur, @supports-Fallback nennt beide Formen', async ({ page }) => {
    await open(page, '/board', MOBILE);
    for (const sel of ['.bottom-nav', '.app-header']) {
      const bf = await page.locator(sel).evaluate((el) => getComputedStyle(el).backdropFilter);
      expect(bf, sel).toContain('blur');
    }
    const supports = await allRules(page, (rules) => rules
      .filter((r) => r instanceof CSSSupportsRule && r.conditionText.startsWith('not') && r.conditionText.includes('backdrop-filter')
        && /\.app-header|\.bottom-nav/.test(r.parentRule?.selectorText ?? ''))
      .map((r) => r.conditionText));
    expect(supports.length).toBeGreaterThan(0);
    for (const c of supports) {
      expect(c).toContain('-webkit-backdrop-filter');
      expect(c).toMatch(/\(backdrop-filter/);
    }
  });

  test('prefers-reduced-transparency: beide mobilen Flächen deckend ohne Blur', async ({ page }) => {
    await open(page, '/board', MOBILE);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] });
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-transparency: reduce)').matches)).toBe(true);
    for (const sel of ['.bottom-nav', '.app-header']) {
      const s = await page.locator(sel).evaluate((el) => {
        const c = getComputedStyle(el);
        return { bf: c.backdropFilter, bg: c.backgroundColor };
      });
      expect(s.bf, sel).toBe('none');
      expect(s.bg, sel).not.toMatch(/\/|rgba/);
    }
  });

  test('forced-colors: kein Blur, Rand sichtbar', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await open(page, '/board', MOBILE);
    for (const sel of ['.bottom-nav', '.app-header']) {
      const s = await page.locator(sel).evaluate((el) => {
        const c = getComputedStyle(el);
        return { bf: c.backdropFilter, bw: c.borderTopWidth };
      });
      expect(s.bf, sel).toBe('none');
      expect(s.bw, sel).not.toBe('0px');
    }
  });
});

test.describe('Weiche Seitenwechsel', () => {
  // Die alte Seite meldet per pageswap, ob der Wechsel eine Transition bekommt (beide Seiten same-origin,
  // Opt-in aktiv). pagereveal der neuen Seite ist in headless Chromium nicht deterministisch (auch bei
  // Minimalseiten ohne App-Code wechselnd), daher prüft die neue Seite ihr Opt-in per CSSOM.
  /** Navigiert per Shell-Link und liefert Transition-Status, Opt-in, Namen, Titel und Fokus. */
  async function navigate(page, viewport, linkSel, nameSel) {
    await page.addInitScript(() => {
      addEventListener('pageswap', (e) => sessionStorage.setItem('vt', String(!!e.viewTransition)));
    });
    await open(page, '/dashboard', viewport);
    await page.locator(linkSel).click();
    await page.waitForURL(/\/board$/);
    await waitReady(page);
    const optIn = await allRules(page, (rules) => rules.some((r) => r instanceof CSSViewTransitionRule
      && r.navigation === 'auto' && (!(r.parentRule instanceof CSSMediaRule) || matchMedia(r.parentRule.conditionText).matches)));
    return page.evaluate(([sel, opt]) => {
      const a = document.activeElement;
      return {
        optIn: opt,
        vt: sessionStorage.getItem('vt'),
        names: Object.fromEntries(sel.map((s) => [s, getComputedStyle(document.querySelector(s)).viewTransitionName])),
        title: document.title,
        focus: `${a?.tagName}#${a?.id}.${a?.className}`,
      };
    }, [nameSel, optIn]);
  }

  test('mobil: Überblendung (pageswap, Opt-in), Shell-Namen, Titel und Fokus wie ohne Transition', async ({ browser }) => {
    const sel = ['.app-header', '.bottom-nav'];
    const ctxA = await browser.newContext({ reducedMotion: 'no-preference' });
    const a = await navigate(await ctxA.newPage(), MOBILE, '.bottom-nav a[href="/board"]', sel);
    const ctxB = await browser.newContext({ reducedMotion: 'reduce' });
    const b = await navigate(await ctxB.newPage(), MOBILE, '.bottom-nav a[href="/board"]', sel);
    await ctxA.close();
    await ctxB.close();
    expect(a.vt).toBe('true');
    expect(a.optIn).toBe(true);
    expect(b.optIn).toBe(false);
    expect(a.names).toEqual({ '.app-header': 'shell-head', '.bottom-nav': 'shell-nav' });
    expect(b.vt).toBe('false');
    expect(b.names).toEqual({ '.app-header': 'none', '.bottom-nav': 'none' });
    expect(a.title).toBe('Board · Join');
    expect(b.title).toBe('Board · Join');
    expect(a.focus).toBe(b.focus);
  });

  test('Desktop 1440x900: Sidebar-Link blendet über, Sidebar bleibt stehen', async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: 'no-preference' });
    const r = await navigate(await ctx.newPage(), { width: 1440, height: 900 }, '.sidebar a[href="/board"]', ['.sidebar', '.app-header']);
    await ctx.close();
    expect(r.vt).toBe('true');
    expect(r.optIn).toBe(true);
    expect(r.names).toEqual({ '.sidebar': 'shell-side', '.app-header': 'shell-head' });
    expect(r.title).toBe('Board · Join');
  });
});

for (const theme of ['light', 'dark']) {
  for (const path of ['/dashboard', '/board']) {
    test(`axe ${theme} ${path} mobil mit Safe-Areas`, async ({ page }) => {
      await open(page, path, MOBILE, theme);
      await setSafe(page, { top: 47, bottom: 34 });
      const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      const msg = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`).join('\n');
      expect(violations, msg).toEqual([]);
    });
  }
}
