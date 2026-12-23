import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shouldHandle, isPaletteCombo, EDITABLE_SELECTOR } from '../../src/app/shortcuts.js';

const ev = (o = {}) => ({ key: 'n', target: { closest: () => null }, ...o });

test('freier Fokus wird behandelt', () => {
  assert.equal(shouldHandle(ev()), true);
});

test('Shift ist erlaubt (DE: / und ?)', () => {
  assert.equal(shouldHandle(ev({ key: '?', shiftKey: true })), true);
});

test('Modifier werden abgelehnt', () => {
  assert.equal(shouldHandle(ev({ ctrlKey: true })), false);
  assert.equal(shouldHandle(ev({ altKey: true })), false);
  assert.equal(shouldHandle(ev({ metaKey: true })), false);
});

test('defaultPrevented, Komposition, Wiederholung', () => {
  assert.equal(shouldHandle(ev({ defaultPrevented: true })), false);
  assert.equal(shouldHandle(ev({ isComposing: true })), false);
  assert.equal(shouldHandle(ev({ repeat: true })), false);
});

test('deaktiviert oder Overlay offen', () => {
  assert.equal(shouldHandle(ev(), { enabled: false }), false);
  assert.equal(shouldHandle(ev(), { overlayOpen: true }), false);
});

test('Eingabefeld als Ziel', () => {
  const target = { closest: (s) => (s === EDITABLE_SELECTOR ? {} : null) };
  assert.equal(shouldHandle(ev({ target })), false);
});

test('isPaletteCombo', () => {
  assert.equal(isPaletteCombo({ key: 'k', ctrlKey: true }), true);
  assert.equal(isPaletteCombo({ key: 'K', metaKey: true }), true);
  assert.equal(isPaletteCombo({ key: 'k', ctrlKey: true, altKey: true }), false);
  assert.equal(isPaletteCombo({ key: 'k' }), false);
  assert.equal(isPaletteCombo({ key: 'j', ctrlKey: true }), false);
});
