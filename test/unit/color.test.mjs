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
test('composite: 50 Prozent', () => {
  assert.deepEqual(composite([1, 1, 1], 0.5, [0, 0, 0]), [0.5, 0.5, 0.5]);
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
