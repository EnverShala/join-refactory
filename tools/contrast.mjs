// Alleiniges Kontrast-Gate fuer Glas (axe erkennt Alpha-Stapel nicht).
// Die Browser-Gegenprobe test/e2e/contrast-browser.spec.js prueft das Modell gegen gerenderte Pixel.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseOklch, toLinear, composite, contrast, mixOklab } from './color.mjs';
import { STACKS, PAIRS, DECORATIVE } from './contrast-pairs.mjs';

const THEMES = ['light', 'dark'];
const FORBIDDEN = /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(|color-mix\(/i;
const OKLCH_RE = /^oklch\([^()]*\)$/i;
const LD_RE = /^light-dark\(\s*(oklch\([^()]*\))\s*,\s*(oklch\([^()]*\))\s*\)$/i;

export function parseTokens(css) {
  const tokens = {};
  const clean = String(css).replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of clean.matchAll(/--([\w-]+)\s*:\s*([^;{}]+);/g)) {
    const [, name, raw] = m;
    const value = raw.trim();
    if (FORBIDDEN.test(value)) throw new Error(`--${name}: verbotene Farbsyntax (nur oklch/light-dark): ${value}`);
    if (/^light-dark\(/i.test(value)) {
      const ld = value.match(LD_RE);
      if (!ld) throw new Error(`--${name}: nicht parsbares light-dark(): ${value}`);
      tokens[name] = { light: parseOklch(ld[1]), dark: parseOklch(ld[2]) };
    } else if (/^oklch\(/i.test(value)) {
      if (!OKLCH_RE.test(value)) throw new Error(`--${name}: nicht parsbares oklch(): ${value}`);
      const c = parseOklch(value);
      tokens[name] = { light: c, dark: c };
    }
  }
  return tokens;
}

// overlay: Token-Name oder Liste, von unten nach oben komponiert.
const overlays = (o) => (o == null ? [] : Array.isArray(o) ? o : [o]);
const layerName = (l) => (typeof l === 'string' ? [l] : l.mix.slice(0, 2));

function resolveLayer(layer, tokens, theme) {
  if (typeof layer === 'string') {
    const t = tokens[layer];
    if (!t) throw new Error(`Token --${layer} fehlt`);
    return t[theme];
  }
  const [a, b, t] = layer.mix;
  if (!tokens[a] || !tokens[b]) throw new Error(`Token --${!tokens[a] ? a : b} fehlt`);
  return mixOklab(tokens[a][theme], tokens[b][theme], t);
}

function surfaceColor(stack, overlay, tokens, theme) {
  let acc = null;
  for (const layer of stack) {
    const c = resolveLayer(layer, tokens, theme);
    const lin = toLinear(c);
    acc = acc === null ? lin : composite(lin, c.a, acc);
  }
  for (const ov of overlays(overlay)) {
    const c = resolveLayer(ov, tokens, theme);
    acc = composite(toLinear(c), c.a, acc);
  }
  return acc;
}

export function pairRatio({ fg, on, overlay }, theme, tokens, stacks = STACKS) {
  if (!stacks[on]) throw new Error(`Stack ${on} unbekannt`);
  const base = surfaceColor(stacks[on], overlay, tokens, theme);
  const fgC = resolveLayer(fg, tokens, theme);
  return contrast(composite(toLinear(fgC), fgC.a, base), base);
}

export function checkContrast(css, { pairs = PAIRS, stacks = STACKS, decorative = DECORATIVE } = {}) {
  const violations = [];
  let checked = 0;
  let tokens;
  try { tokens = parseTokens(css); } catch (e) { return { violations: [e.message], checked: 0 }; }
  const verbose = process.env.VERBOSE === '1';
  const covered = new Set(decorative);
  for (const p of pairs) {
    covered.add(p.fg);
    overlays(p.overlay).forEach((o) => layerName(o).forEach((n) => covered.add(n)));
    for (const s of p.on) (stacks[s] ?? []).forEach((l) => layerName(l).forEach((n) => covered.add(n)));
  }
  for (const name of Object.keys(tokens)) {
    if (!covered.has(name)) violations.push(`ungeprüfter Farb-Token: --${name} (weder in PAIRS noch in DECORATIVE)`);
  }
  for (const p of pairs) {
    for (const theme of p.themes ?? THEMES) {
      for (const on of p.on) {
        const label = `${p.fg} auf ${on}${overlays(p.overlay).map((o) => '+' + layerName(o).join('/')).join('')} [${theme}]`;
        try {
          const ratio = pairRatio({ fg: p.fg, on, overlay: p.overlay }, theme, tokens, stacks);
          checked++;
          if (verbose) console.log(`${ratio.toFixed(2)} (min ${p.min}) ${label}`);
          if (ratio < p.min + (p.margin ?? 0)) violations.push(`${label}: ${ratio.toFixed(2)}:1 < ${p.min + (p.margin ?? 0)}:1`);
        } catch (e) {
          violations.push(`${label}: ${e.message}`);
        }
      }
    }
  }
  return { violations, checked };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const css = readFileSync(new URL('../styles/10-tokens.css', import.meta.url), 'utf8');
  const { violations, checked } = checkContrast(css);
  if (violations.length) {
    violations.forEach((v) => console.error(v));
    console.error(`contrast: ${violations.length} Verstöße bei ${checked} Prüfungen`);
    process.exit(1);
  }
  console.log(`contrast: ${checked} Prüfungen, alle AA`);
}
