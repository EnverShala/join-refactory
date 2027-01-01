// @ts-check
// Quick 270101-rt8 Plan 02: DOM-freie Zwischenwerte des Number Tickers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tickText, easeOut } from '../../src/pages/dashboard-fx.js';

const fmt = new Intl.NumberFormat('de').format;

test('tickText: einfache Zahl zählt von 0 auf den Endwert', () => {
  assert.equal(tickText('12', 0, String), '0');
  assert.equal(tickText('12', 0.5, String), '6');
  assert.equal(tickText('12', 1, String), '12');
});

test('tickText: beide Zahlen von "n / max" zählen (Math.round)', () => {
  assert.equal(tickText('3 / 5', 0.5, String), '2 / 3');
  assert.equal(tickText('3 / 5', 0, String), '0 / 0');
  assert.equal(tickText('3 / 5', 1, String), '3 / 5');
});

test('tickText: Tausender DE, Endwert exakt', () => {
  assert.equal(tickText('1.234', 1, fmt), '1.234');
  assert.equal(tickText('1.234', 0.5, fmt), fmt(617));
  assert.equal(tickText('12.345', 0.1, fmt), fmt(1235));
});

test('tickText: Text ohne Ziffern bleibt unverändert, p > 1 wie 1', () => {
  assert.equal(tickText('keine', 0.3, String), 'keine');
  assert.equal(tickText('', 0.3, String), '');
  assert.equal(tickText('7', 1.5, String), '7');
  assert.equal(tickText('1.234', 2, String), '1.234');
});

test('tickText: p < 0 wie 0', () => {
  assert.equal(tickText('9', -1, String), '0');
});

test('easeOut: Randwerte und monoton steigend', () => {
  assert.equal(easeOut(0), 0);
  assert.equal(easeOut(1), 1);
  let prev = -1;
  for (let i = 0; i <= 100; i += 1) {
    const v = easeOut(i / 100);
    assert.ok(v >= prev, `monoton bei ${i}`);
    assert.ok(v >= 0 && v <= 1);
    prev = v;
  }
  assert.ok(easeOut(0.5) > 0.5, 'verzögert am Ende');
});
