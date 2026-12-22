import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { hueFor, initials } from '../../src/app/contacts/avatar.js';

test('hueFor deterministisch und gleichverteilt', () => {
  const counts = new Array(7).fill(0);
  for (let i = 0; i < 600; i++) {
    const id = randomUUID();
    const h = hueFor(id);
    assert.equal(h, hueFor(id));
    assert.ok(h >= 1 && h <= 6);
    counts[h]++;
  }
  for (let h = 1; h <= 6; h++) assert.ok(counts[h] >= 50, `Stufe ${h}: ${counts[h]}`);
});

test('initials', () => {
  assert.equal(initials('Anna Maria Schmidt'), 'AS');
  assert.equal(initials('anna'), 'A');
  assert.equal(initials('  '), '#');
});
