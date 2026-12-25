// @ts-check
// Lokale Passwort-Bewertung (DOM- und netzwerkfrei). Rein informativ, blockiert nichts.
import { COMMON_PASSWORDS } from './common-passwords.js';
import { PW_MIN, pwLen } from './password.js';

const STRONG_LEN = 12;

/**
 * @param {string} pw
 * @returns {{ level: 'empty' | 'too-short' | 'common' | 'ok' | 'strong' }}
 */
export function assessPassword(pw) {
  const s = typeof pw === 'string' ? pw : '';
  if (s === '') return { level: 'empty' };
  if (pwLen(s) < PW_MIN) return { level: 'too-short' };
  if (COMMON_PASSWORDS.has(s.normalize('NFKC').toLowerCase())) return { level: 'common' };
  return { level: pwLen(s) >= STRONG_LEN ? 'strong' : 'ok' };
}
