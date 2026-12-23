import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseTokens, checkContrast, pairRatio } from '../../tools/contrast.mjs';
import { toLinear, composite, contrast } from '../../tools/color.mjs';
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

const OV = '--base: oklch(1 0 0);\n--ov1: oklch(0.5 0.2 30 / 0.3);\n--ov2: oklch(0.2 0.1 250 / 0.4);\n--fg: oklch(0 0 0);';
test('Overlay: String und Ein-Element-Array liefern denselben Wert', () => {
  const t = parseTokens(OV);
  const a = pairRatio({ fg: 'fg', on: 's', overlay: 'ov1' }, 'light', t, { s: ['base'] });
  const b = pairRatio({ fg: 'fg', on: 's', overlay: ['ov1'] }, 'light', t, { s: ['base'] });
  assert.equal(a, b);
});
test('Overlay-Stapel wird von unten nach oben komponiert, Reihenfolge zählt', () => {
  const t = parseTokens(OV);
  const st = { s: ['base'] };
  const ab = pairRatio({ fg: 'fg', on: 's', overlay: ['ov1', 'ov2'] }, 'light', t, st);
  const ba = pairRatio({ fg: 'fg', on: 's', overlay: ['ov2', 'ov1'] }, 'light', t, st);
  const manual = contrast(
    toLinear(t.fg.light),
    composite(toLinear(t.ov2.light), t.ov2.light.a, composite(toLinear(t.ov1.light), t.ov1.light.a, toLinear(t.base.light))),
  );
  assert.ok(Math.abs(ab - manual) < 1e-9);
  assert.notEqual(ab, ba);
});
test('checkContrast: Label mit Overlay-Stapel, beide Overlay-Tokens geprüft', () => {
  const r = checkContrast(OV, { stacks: { s: ['base'] }, decorative: [], pairs: [{ fg: 'fg', on: ['s'], min: 99, overlay: ['ov1', 'ov2'], themes: ['light'] }] });
  assert.equal(r.violations.length, 1);
  assert.match(r.violations[0], /fg auf s\+ov1\+ov2 \[light\]/);
  assert.ok(!r.violations.some((v) => v.includes('ungeprüfter')));
});
test('checkContrast: unbekannter Token im Overlay-Array ist Verstoß statt Exception', () => {
  const r = checkContrast(OV, { stacks: { s: ['base'] }, decorative: [], pairs: [{ fg: 'fg', on: ['s'], min: 4.5, overlay: ['ov1', 'x'], themes: ['light'] }] });
  assert.ok(r.violations.some((v) => v.includes('Token --x fehlt')));
});

test('Manifest: urgent+hover und text/muted auf Spaltenfläche', () => {
  assert.ok(PAIRS.some((q) => q.fg === 'urgent' && q.overlay === 'hover' && q.min === 4.5));
  for (const fg of ['text', 'muted']) {
    const p = PAIRS.find((q) => q.fg === fg && q.on.includes('col') && q.on.includes('col-glow') && !q.overlay);
    assert.ok(p && p.min === 4.5, fg);
  }
});

test('margin: Verstoß erst unter min + margin', () => {
  const css = '--grad-a: oklch(0.698 0.133 232);\n--on-grad: oklch(0.15 0.03 261);';
  const stacks = { grad: ['grad-a'] };
  const r = pairRatio({ fg: 'on-grad', on: 'grad' }, 'light', parseTokens(css), stacks);
  const run = (margin) => checkContrast(css, { stacks, decorative: [], pairs: [{ fg: 'on-grad', on: ['grad'], min: r - 0.02, margin, themes: ['light'] }] });
  assert.equal(run(0).violations.length, 0);
  assert.equal(run(0.05).violations.length, 1);
});

test('Manifest: Shell-Glas in beiden Themes geprüft', () => {
  const side = PAIRS.find((p) => p.fg === 'side-text' && !p.themes && !p.overlay);
  assert.ok(side, 'side-text ohne Theme-Einschränkung');
  for (const s of ['side', 'side-glow', 'side-blob-a', 'side-blob-b', 'solid']) assert.ok(side.on.includes(s), s);
  assert.ok(PAIRS.some((p) => p.fg === 'text' && p.overlay === 'side-active'));
});
