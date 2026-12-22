import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseTokens, checkContrast } from '../../tools/contrast.mjs';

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
