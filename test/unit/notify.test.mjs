import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickChannel } from '../../src/ui/notify.js';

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
