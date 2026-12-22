import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseOklch, toLinear, contrast, composite, toSrgb8, hexToOklch, mixOklab } from '../../tools/color.mjs';

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test('parseOklch: Grundform, Alpha, Prozent, Fehler', () => {
  assert.deepEqual(parseOklch('oklch(0.5 0.1 200)'), { L: 0.5, C: 0.1, h: 200, a: 1 });
  assert.equal(parseOklch('oklch(0.5 0.1 200 / 0.7)').a, 0.7);
  assert.equal(parseOklch('oklch(50% 0.1 200)').L, 0.5);
  assert.throws(() => parseOklch('#fff'));
});
test('toLinear: Weiss und Schwarz', () => {
  toLinear(parseOklch('oklch(1 0 0)')).forEach((v) => near(v, 1, 1e-4));
  toLinear(parseOklch('oklch(0 0 0)')).forEach((v) => near(v, 0, 1e-6));
});
test('contrast: 21 und symmetrisch', () => {
  near(contrast([1, 1, 1], [0, 0, 0]), 21, 1e-6);
  const a = [0.2, 0.4, 0.6], b = [0.9, 0.1, 0.3];
  assert.equal(contrast(a, b), contrast(b, a));
});
const dec8 = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
test('composite: Browser-Referenz Weiss 50 Prozent auf Schwarz ergibt 128 (nicht 188)', () => {
  toSrgb8(composite([1, 1, 1], 0.5, [0, 0, 0])).forEach((v) => near(v, 128, 1));
});
test('composite: Browser-Referenz Schwarz 60 Prozent auf Weiss ergibt 102', () => {
  toSrgb8(composite([0, 0, 0], 0.6, [1, 1, 1])).forEach((v) => near(v, 102, 1));
});
test('composite: Farbkanaele entsprechen der 8-Bit-Mischung im sRGB', () => {
  const fg8 = [200, 40, 10], bg8 = [10, 20, 240];
  const out = toSrgb8(composite(fg8.map(dec8), 0.25, bg8.map(dec8)));
  out.forEach((v, i) => near(v, Math.round(fg8[i] * 0.25 + bg8[i] * 0.75), 1));
});
test('composite: alpha 1 und alpha 0', () => {
  const fg = [0.2, 0.5, 0.9], bg = [0.7, 0.1, 0.3];
  composite(fg, 1, bg).forEach((v, i) => near(v, fg[i], 1e-9));
  composite(fg, 0, bg).forEach((v, i) => near(v, bg[i], 1e-9));
});
test('toSrgb8: Navy-Hintergrund', () => {
  const px = toSrgb8(toLinear(parseOklch('oklch(0.182 0.031 261)')));
  [10, 18, 32].forEach((v, i) => near(px[i], v, 3));
});
test('hexToOklch: Rundreise Avatar-Palette', () => {
  for (const hex of ['#b45309', '#4338ca', '#0f766e', '#7e22ce', '#be185d', '#1d4ed8']) {
    const px = toSrgb8(toLinear(parseOklch(hexToOklch(hex))));
    [1, 3, 5].forEach((o, i) => near(px[i], parseInt(hex.slice(o, o + 2), 16), 1));
  }
});
test('mixOklab: Mittelpunkt', () => {
  const m = mixOklab({ L: 0.4, C: 0.1, h: 0, a: 1 }, { L: 0.8, C: 0.1, h: 180, a: 1 }, 0.5);
  near(m.L, 0.6, 1e-9);
  near(m.C, 0, 1e-9);
});
