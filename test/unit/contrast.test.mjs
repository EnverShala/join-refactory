import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseTokens, checkContrast, pairRatio } from '../../tools/contrast.mjs';
import { PAIRS, SURFACES } from '../../tools/contrast-pairs.mjs';

test('parseTokens: Einzeiler, light-dark, Nicht-Farben ignoriert', () => {
  const t = parseTokens('--a: light-dark(oklch(1 0 0), oklch(0 0 0));\n--b: oklch(0.5 0.1 20 / 0.5);\n--space-md: 16px;\n--dur: 150ms;\n--font-sans: "Manrope", system-ui;');
  assert.deepEqual(Object.keys(t), ['a', 'b']);
  assert.equal(t.a.light.L, 1);
  assert.equal(t.a.dark.L, 0);
  assert.equal(t.b.light.a, 0.5);
});
test('parseTokens: verbotene Syntax wirft', () => {
  for (const v of ['#fff', 'rgb(1 2 3)', 'hsl(0 0% 0%)', 'color-mix(in oklch, red, blue)', 'oklch(abc)', 'light-dark(oklch(1 0 0))'])
    assert.throws(() => parseTokens(`--x: ${v};`), v);
});
const MINI = { stacks: { grad: ['grad-a'] }, decorative: [] };
test('Skizzenwert Weiss auf Cyan-Verlauf ist Verstoss', () => {
  const css = '--grad-a: oklch(0.698 0.133 232);\n--on-grad: oklch(1 0 0);';
  const r = checkContrast(css, { ...MINI, pairs: [{ fg: 'on-grad', on: ['grad'], min: 4.5 }] });
  assert.ok(r.violations.length >= 1);
  assert.match(r.violations[0], /on-grad auf grad/);
  assert.match(r.violations[0], /\d\.\d\d:1/);
});
test('Ungeprueftes Farb-Token wird gemeldet', () => {
  const css = '--grad-a: oklch(0.698 0.133 232);\n--on-grad: oklch(0.15 0.03 261);\n--orphan: oklch(0.5 0.1 10);';
  const r = checkContrast(css, { ...MINI, pairs: [{ fg: 'on-grad', on: ['grad'], min: 4.5 }] });
  assert.ok(r.violations.some((v) => v.includes('ungeprüfter Farb-Token') && v.includes('--orphan')));
});
test('Sidebar-Paar nur im Theme dark', () => {
  const css = '--side: oklch(0.22 0.04 256);\n--side-text: oklch(0.788 0.039 253);';
  const r = checkContrast(css, { stacks: { side: ['side'] }, decorative: [], pairs: [{ fg: 'side-text', on: ['side'], min: 4.5, themes: ['dark'] }] });
  assert.equal(r.checked, 1);
  assert.deepEqual(r.violations, []);
});
test('echte Token-Datei ohne Verstoesse', () => {
  const r = checkContrast(readFileSync('styles/10-tokens.css', 'utf8'));
  assert.deepEqual(r.violations, []);
  assert.ok(r.checked > 100);
});
const hasAll = (on) => SURFACES.every((x) => on.includes(x));
test('Manifest: Tönungen auf allen SURFACES', () => {
  for (const t of ['urgent', 'medium', 'low', 'accent']) {
    const p = PAIRS.find((q) => q.fg === t && q.overlay === `tint-${t}` && q.min === 4.5);
    assert.ok(p && hasAll(p.on), `Tönungs-Paar ${t}`);
  }
});
test('Manifest: neutraler Chip muted auf hover', () => {
  const p = PAIRS.find((q) => q.fg === 'muted' && q.overlay === 'hover' && q.min === 4.5);
  assert.ok(p && hasAll(p.on));
});
test('Manifest: urgent ohne Tönung', () => {
  const p = PAIRS.find((q) => q.fg === 'urgent' && !q.overlay && q.min === 4.5);
  assert.ok(p && hasAll(p.on));
});
test('pairRatio deckungsgleich mit checkContrast', () => {
  const css = '--grad-a: oklch(0.698 0.133 232);\n--on-grad: oklch(0.15 0.03 261);';
  const stacks = { grad: ['grad-a'] };
  const r = pairRatio({ fg: 'on-grad', on: 'grad' }, 'light', parseTokens(css), stacks);
  assert.ok(r > 4.5);
  const run = (min) => checkContrast(css, { stacks, decorative: [], pairs: [{ fg: 'on-grad', on: ['grad'], min, themes: ['light'] }] });
  assert.equal(run(r + 0.01).violations.length, 1);
  assert.equal(run(r - 0.01).violations.length, 0);
});
test('pairRatio: Overlay gamma-korrekt', () => {
  const css = '--base: oklch(1 0 0);\n--ov: oklch(0 0 0 / 0.5);\n--fg: oklch(0 0 0);';
  const l128 = ((128 / 255 + 0.055) / 1.055) ** 2.4;
  const r = pairRatio({ fg: 'fg', on: 's', overlay: 'ov' }, 'light', parseTokens(css), { s: ['base'] });
  assert.ok(Math.abs(r - (l128 + 0.05) / 0.05) <= 0.05, String(r));
});
