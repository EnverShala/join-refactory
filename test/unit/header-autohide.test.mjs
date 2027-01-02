// Quick 270102-1op: Zustandslogik des Header-Auto-Hide auf dem Smartphone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextHidden } from '../../src/ui/header-autohide.js';

const top = 72;

test('oben immer sichtbar, auch bei negativem scrollY (iOS-Rubberband)', () => {
  assert.equal(nextHidden({ y: 72, lastY: 0, hidden: true, top }), false);
  assert.equal(nextHidden({ y: 0, lastY: 300, hidden: true, top }), false);
  assert.equal(nextHidden({ y: -40, lastY: 10, hidden: true, top }), false);
});

test('runter um mindestens 10 px unterhalb der Headerkante blendet aus', () => {
  assert.equal(nextHidden({ y: 210, lastY: 200, hidden: false, top }), true);
  assert.equal(nextHidden({ y: 800, lastY: 100, hidden: false, top }), true);
});

test('hoch um mindestens 4 px blendet sofort ein', () => {
  assert.equal(nextHidden({ y: 296, lastY: 300, hidden: true, top }), false);
  assert.equal(nextHidden({ y: 100, lastY: 600, hidden: true, top }), false);
});

test('kleine Deltas behalten den Zustand', () => {
  assert.equal(nextHidden({ y: 209, lastY: 200, hidden: false, top }), false);
  assert.equal(nextHidden({ y: 209, lastY: 200, hidden: true, top }), true);
  assert.equal(nextHidden({ y: 297, lastY: 300, hidden: true, top }), true);
  assert.equal(nextHidden({ y: 297, lastY: 300, hidden: false, top }), false);
  assert.equal(nextHidden({ y: 300, lastY: 300, hidden: true, top }), true);
});
