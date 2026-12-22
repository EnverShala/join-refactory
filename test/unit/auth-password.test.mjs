import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PBKDF2_ITERATIONS, equalBytes, hashPassword, newSalt, verifyPassword } from '../../src/app/auth/password.js';

const salt = new Uint8Array(16).fill(7);

test('Default-Iterationen 600000', () => assert.equal(PBKDF2_ITERATIONS, 600000));

test('gleicher Input und Salt ergibt gleichen 32-Byte-Hash', async () => {
  const a = await hashPassword('geheim123', salt, 1000);
  const b = await hashPassword('geheim123', salt, 1000);
  assert.equal(a.length, 32);
  assert.ok(equalBytes(a, b));
});

test('anderes Salt ergibt anderen Hash', async () => {
  const a = await hashPassword('geheim123', salt, 1000);
  const b = await hashPassword('geheim123', newSalt(), 1000);
  assert.ok(!equalBytes(a, b));
});

test('verifyPassword', async () => {
  const hash = await hashPassword('geheim123', salt, 1000);
  assert.equal(await verifyPassword('geheim123', { salt, hash, iterations: 1000 }), true);
  assert.equal(await verifyPassword('falsch123', { salt, hash, iterations: 1000 }), false);
});

test('NFKC-Normalisierung', async () => {
  const a = await hashPassword('\u00e9passwort', salt, 1000);
  const b = await hashPassword('e\u0301passwort', salt, 1000);
  assert.ok(equalBytes(a, b));
});

test('equalBytes: unterschiedliche Laenge', () => assert.equal(equalBytes(new Uint8Array(2), new Uint8Array(3)), false));
