import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assessPassword } from '../../src/app/auth/strength.js';
import { COMMON_PASSWORDS } from '../../src/app/auth/common-passwords.js';
import { AUTH_CODES } from '../../src/app/auth/gateway.js';

test('leer und zu kurz', () => {
  assert.equal(assessPassword('').level, 'empty');
  assert.equal(assessPassword('abc').level, 'too-short');
  assert.equal(assessPassword('1234567').level, 'too-short');
});

test('häufige Passwörter (case-insensitiv, NFKC)', () => {
  for (const p of ['passwort', 'passwort123', 'Password1', 'PASSWORT123']) assert.equal(assessPassword(p).level, 'common', p);
});

test('ok und strong', () => {
  assert.equal(assessPassword('Zebra-Lampe7').level, 'strong');
  assert.equal(assessPassword('Zebra-7!x').level, 'ok');
  assert.equal(assessPassword('Zebra-Lampe7').level === 'strong' && assessPassword('xK9#mQ2v').level, 'ok');
});

test('Liste: Größe und Format', () => {
  assert.ok(COMMON_PASSWORDS.size >= 200 && COMMON_PASSWORDS.size <= 1000, String(COMMON_PASSWORDS.size));
  for (const w of COMMON_PASSWORDS) {
    assert.equal(w, w.toLowerCase());
    assert.ok([...w].length >= 8, w);
  }
});

test('AUTH_CODES erweitert und frozen', () => {
  for (const c of ['RATE_LIMITED', 'REGISTRATION_CODE_INVALID', 'REGISTRATION_CLOSED', 'INVALID_INPUT', 'BUSY']) assert.equal(AUTH_CODES[c], c);
  assert.ok(Object.isFrozen(AUTH_CODES));
});
