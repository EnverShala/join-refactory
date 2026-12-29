import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickChannel } from '../../src/ui/notify.js';
import { orderModal } from '../../src/ui/modal.js';

test('pickChannel: ohne modalen Dialog als Toast', () => {
  assert.deepEqual(pickChannel([]), { kind: 'toast' });
});

test('pickChannel: oberster (letzter) modaler Dialog gewinnt', () => {
  const d1 = { id: 'd1' };
  const d2 = { id: 'd2' };
  const channel = pickChannel([d1, d2]);
  assert.equal(channel.kind, 'dialog');
  assert.equal(channel.dialog, d2);
});

test('orderModal: der Dialog mit Fokus rückt ans Ende', () => {
  const a = { id: 'a' };
  const b = { id: 'b' };
  assert.deepEqual(orderModal([a, b], a), [b, a]);
  assert.deepEqual(orderModal([a, b], null), [a, b]);
  assert.deepEqual(orderModal([a, b], { id: 'fremd' }), [a, b]);
});
