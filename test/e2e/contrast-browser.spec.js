// Zweites, modellunabhängiges Kontrast-Gate (Gap-Closure 01-12):
// Der Browser verrechnet die Alpha-Schichten, der Test rechnet nur mit gerenderten
// 8-Bit-Pixeln (WCAG-Formel). `composite` aus dem Skript-Modell wird bewusst nicht benutzt.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { parseTokens, pairRatio } from '../../tools/contrast.mjs';
import { STACKS } from '../../tools/contrast-pairs.mjs';
import { gotoClean, readPixels } from './helpers.js';

const tokens = parseTokens(readFileSync('styles/10-tokens.css', 'utf8'));

const TONES = [
  { tone: 'urgent', fg: 'urgent', overlay: 'tint-urgent' },
  { tone: 'medium', fg: 'medium', overlay: 'tint-medium' },
  { tone: 'low', fg: 'low', overlay: 'tint-low' },
  { tone: 'accent', fg: 'accent', overlay: 'tint-accent' },
  { tone: 'neutral', fg: 'muted', overlay: 'hover' },
];
const PROBE_STACKS = ['bg', 'bg-glow', 'glass', 'glass-glow', 'glass-in-col', 'glass-in-col-glow', 'dialog', 'dialog-glow', 'solid'];
const MIN = 4.5;
// Toleranz Modell gegen Browser. Ursprünglich 0,1; im Dunkelmodus weicht das Modell bei Verhältnissen
// um 8,8 um 0,11 ab. Ursache belegt: Der Browser rundet Text- und Flächenfarbe auf 8 Bit, das Modell
// rechnet exakt. Eine halbe 8-Bit-Stufe der Textfarbe verschiebt das Verhältnis bei hellem Text auf
// dunkler Fläche um etwa 0,05, Rundung der Fläche kommt dazu. Das Vorzeichen (Browser > Modell) und
// die Skalierung mit dem Verhältnis passen dazu. 0,15 erkennt einen Rückfall auf lineares
// Compositing (Abweichung > 0,5) weiterhin sicher.
const MODEL_TOLERANCE = 0.15;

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

async function pixelAt(page, context, x, y) {
  const buf = await page.screenshot({ clip: { x, y, width: 1, height: 1 } });
  const { data } = await readPixels(context, buf);
  return [data[0], data[1], data[2]];
}

async function buildFixture(page, { layers, tone, fg }) {
  return page.evaluate(({ layers, tone, fg }) => {
    document.getElementById('fx')?.remove();
    const outer = document.createElement('div');
    outer.id = 'fx';
    for (const [k, v] of Object.entries({
      position: 'fixed', inset: '0 auto auto 0', 'z-index': '2147483647',
      width: '160px', height: '48px', isolation: 'isolate',
    })) outer.style.setProperty(k, v);
    let parent = outer;
    for (const layer of layers) {
      const d = document.createElement('div');
      d.style.setProperty('position', 'absolute');
      d.style.setProperty('inset', '0');
      d.style.setProperty('background', `var(--${layer})`);
      parent.append(d);
      parent = d;
    }
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.dataset.tone = tone;
    chip.textContent = 'Niedrig';
    chip.style.setProperty('position', 'absolute');
    chip.style.setProperty('left', '8px');
    chip.style.setProperty('top', '8px');
    parent.append(chip);
    const probe = document.createElement('div');
    probe.style.setProperty('position', 'absolute');
    probe.style.setProperty('right', '0');
    probe.style.setProperty('top', '0');
    probe.style.setProperty('width', '8px');
    probe.style.setProperty('height', '8px');
    probe.style.setProperty('background', `var(--${fg})`);
    outer.append(probe);
    document.body.append(outer);
    const r = chip.getBoundingClientRect();
    return { x: r.left + 3, y: r.top + Math.round(r.height / 2) };
  }, { layers, tone, fg });
}

for (const theme of ['light', 'dark']) {
  test(`Chip-Kontrast aus gerenderten Pixeln auf allen Flächen (${theme})`, async ({ browser }) => {
    test.setTimeout(300000); // 45 Fixtures mit Screenshot-Decode, unter Last langsam
    const context = await browser.newContext({ colorScheme: theme });
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoClean(page, '/styleguide');
    const failures = [];
    let maxDev = 0;
    const rows = [];
    for (const stack of PROBE_STACKS) {
      const layers = STACKS[stack];
      for (const { tone, fg, overlay } of TONES) {
        const pos = await buildFixture(page, { layers, tone, fg });
        const bgPx = await pixelAt(page, context, pos.x, pos.y);
        const fgPx = await pixelAt(page, context, 160 - 4, 4);
        const browserRatio = ratio8(fgPx, bgPx);
        const model = pairRatio({ fg, on: stack, overlay }, theme, tokens);
        const dev = Math.abs(browserRatio - model);
        maxDev = Math.max(maxDev, dev);
        rows.push({ k: `${tone} auf ${stack}`, browserRatio });
        const msg = `${tone} auf ${stack} [${theme}]: Browser ${browserRatio.toFixed(2)}, Modell ${model.toFixed(2)}`;
        if (browserRatio < MIN || dev > MODEL_TOLERANCE) failures.push(msg);
      }
    }
    rows.sort((a, b) => a.browserRatio - b.browserRatio);
    console.log(`[${theme}] max. Modellabweichung ${maxDev.toFixed(3)}; knappste: ` +
      rows.slice(0, 5).map((r) => `${r.browserRatio.toFixed(2)} ${r.k}`).join(' | '));
    expect(failures).toEqual([]);
    await context.close();
  });

  test(`Reale Styleguide-Chips erreichen 4,5:1 im gerenderten Bild (${theme})`, async ({ browser }) => {
    test.setTimeout(300000); // 45 Fixtures mit Screenshot-Decode, unter Last langsam
    const context = await browser.newContext({ colorScheme: theme });
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await gotoClean(page, '/styleguide');
    const failures = [];
    for (const sel of ['section[aria-labelledby="sg-chips"] .chip', 'article.card .chip']) {
      const chips = page.locator(sel);
      const n = await chips.count();
      expect(n, `Chips für ${sel}`).toBeGreaterThan(0);
      for (let i = 0; i < n; i++) {
        const chip = chips.nth(i);
        await chip.scrollIntoViewIfNeeded();
        const tone = await chip.getAttribute('data-tone');
        const fg = tone === 'neutral' ? 'muted' : tone;
        const box = await chip.boundingBox();
        await page.evaluate((name) => {
          document.getElementById('fgprobe')?.remove();
          const d = document.createElement('div');
          d.id = 'fgprobe';
          for (const [k, v] of Object.entries({
            position: 'fixed', inset: '0 0 auto auto', width: '8px', height: '8px',
            'z-index': '2147483647', background: `var(--${name})`,
          })) d.style.setProperty(k, v);
          document.body.append(d);
        }, fg);
        const vw = page.viewportSize().width;
        const bgPx = await pixelAt(page, context, Math.round(box.x + 3), Math.round(box.y + box.height / 2));
        const fgPx = await pixelAt(page, context, vw - 4, 4);
        const r = ratio8(fgPx, bgPx);
        if (r < MIN) failures.push(`${tone} [${theme}] ${sel}: ${r.toFixed(2)} (Text ${fgPx}, Fläche ${bgPx})`);
      }
    }
    expect(failures).toEqual([]);
    await context.close();
  });
}
