// @ts-check
// PBKDF2-SHA256 ueber Web Crypto (Simulation, D-04). Nie Klartext speichern.

export const PBKDF2_ITERATIONS = 600_000;
export const KDF = 'PBKDF2-SHA256';
export const PW_MIN = 8;
export const PW_MAX = 128;

/** Laenge in Codepoints, identisch zur Formularregel (form-errors.js). @param {unknown} p */
export const pwLen = (p) => [...String(p)].length;

/** Gemeinsame Passwortregel fuer Signup, Login und Formular. @param {unknown} p */
export const isValidPassword = (p) => typeof p === 'string' && pwLen(p) >= PW_MIN && pwLen(p) <= PW_MAX;

/** @returns {Uint8Array} */
export function newSalt() {
  return crypto.getRandomValues(new Uint8Array(16));
}

/**
 * @param {string} password
 * @param {Uint8Array} salt
 * @param {number} [iterations]
 * @returns {Promise<Uint8Array>}
 */
export async function hashPassword(password, salt, iterations = PBKDF2_ITERATIONS) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return new Uint8Array(bits);
}

/**
 * Vergleich ohne fruehen Abbruch (XOR-Akkumulation).
 * @param {Uint8Array} a @param {Uint8Array} b
 */
export function equalBytes(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

/**
 * @param {string} password
 * @param {{ salt: Uint8Array, hash: Uint8Array, iterations: number }} record
 */
export async function verifyPassword(password, { salt, hash, iterations }) {
  return equalBytes(await hashPassword(password, salt, iterations), hash);
}
