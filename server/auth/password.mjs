// Passwort-Hashing: Argon2id (crypto.argon2), Fallback scrypt. Selbstbeschreibender String,
// damit Parameter später angehoben werden können (needsRehash).
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { PW_MAX, pwLen } from '../../src/app/auth/password.js';

const ARGON = Object.freeze({ m: 19456, t: 2, p: 1 });
const SCRYPT = Object.freeze({ ln: 17, r: 8, p: 1 });
const SALT_LEN = 16;
const TAG_LEN = 32;
const SCRYPT_MAXMEM = 256 * 1024 * 1024;
// Obergrenzen für Parameter aus gespeicherten Strings (Schutz vor manipulierten Zeilen)
const MAX_M = 262144;
const MAX_T = 10;
const MAX_P = 4;
const MAX_LN = 18;

const b64 = (buf) => Buffer.from(buf).toString('base64').replace(/=+$/, '');
const unb64 = (s) => Buffer.from(s, 'base64');

const fail = (code) => Object.assign(new Error(code), { code });

/** Zählende Semaphore mit begrenzter Warteschlange; Überlauf wirft code 'BUSY'. */
function createSemaphore(max, maxQueue) {
  let running = 0;
  const queue = [];
  const next = () => {
    if (running < max && queue.length) {
      running++;
      queue.shift()();
    }
  };
  return async function run(fn) {
    if (running >= max && queue.length >= maxQueue) throw fail('BUSY');
    if (running < max) running++;
    else await new Promise((resolve) => queue.push(resolve));
    try {
      return await fn();
    } finally {
      running--;
      next();
    }
  };
}

/**
 * @param {{ argon2?: Function|undefined, scrypt?: Function, maxConcurrent?: number, maxQueue?: number }} [opts]
 */
export function createPasswordHasher(opts = {}) {
  const argon2 = Object.hasOwn(opts, 'argon2') ? opts.argon2 : crypto.argon2;
  const scrypt = opts.scrypt ?? crypto.scrypt;
  const run = createSemaphore(opts.maxConcurrent ?? 2, opts.maxQueue ?? 32);
  const argon2P = argon2 ? promisify(argon2) : null;
  const scryptP = promisify(scrypt);
  const prep = (pw) => {
    if (typeof pw !== 'string' || pwLen(pw) > PW_MAX) throw fail('INVALID_INPUT');
    return pw.normalize('NFKC');
  };

  const deriveArgon = (pw, salt, { m, t, p }, len) =>
    run(() => argon2P('argon2id', { message: pw, nonce: salt, parallelism: p, tagLength: len, memory: m, passes: t }));
  const deriveScrypt = (pw, salt, { ln, r, p }, len) =>
    run(() => scryptP(pw, salt, len, { N: 2 ** ln, r, p, maxmem: SCRYPT_MAXMEM }));

  /** @param {string} password */
  async function hashPassword(password) {
    const pw = prep(password);
    const salt = crypto.randomBytes(SALT_LEN);
    if (argon2P) {
      const tag = await deriveArgon(pw, salt, ARGON, TAG_LEN);
      return `$argon2id$v=19$m=${ARGON.m},t=${ARGON.t},p=${ARGON.p}$${b64(salt)}$${b64(tag)}`;
    }
    const tag = await deriveScrypt(pw, salt, SCRYPT, TAG_LEN);
    return `$scrypt$ln=${SCRYPT.ln},r=${SCRYPT.r},p=${SCRYPT.p}$${b64(salt)}$${b64(tag)}`;
  }

  /** @param {string} stored */
  function parse(stored) {
    if (typeof stored !== 'string') return null;
    const parts = stored.split('$');
    if (parts[0] !== '') return null;
    if (parts[1] === 'argon2id' && parts.length === 6 && parts[2] === 'v=19') {
      const m = /^m=(\d+),t=(\d+),p=(\d+)$/.exec(parts[3]);
      if (!m) return null;
      const prm = { m: +m[1], t: +m[2], p: +m[3] };
      if (prm.m < 8 || prm.m > MAX_M || prm.t < 1 || prm.t > MAX_T || prm.p < 1 || prm.p > MAX_P) return null;
      return { alg: 'argon2id', prm, salt: unb64(parts[4]), tag: unb64(parts[5]) };
    }
    if (parts[1] === 'scrypt' && parts.length === 5) {
      const m = /^ln=(\d+),r=(\d+),p=(\d+)$/.exec(parts[2]);
      if (!m) return null;
      const prm = { ln: +m[1], r: +m[2], p: +m[3] };
      if (prm.ln < 1 || prm.ln > MAX_LN || prm.r < 1 || prm.r > 16 || prm.p < 1 || prm.p > MAX_P) return null;
      return { alg: 'scrypt', prm, salt: unb64(parts[3]), tag: unb64(parts[4]) };
    }
    return null;
  }

  /** @param {string} password @param {string} stored */
  async function verifyPassword(password, stored) {
    if (typeof password !== 'string' || pwLen(password) > PW_MAX) return false;
    const rec = parse(stored);
    if (!rec || rec.tag.length < 16 || rec.salt.length < 8) return false;
    if (rec.alg === 'argon2id' && !argon2P) return false;
    const pw = password.normalize('NFKC');
    const tag = rec.alg === 'argon2id'
      ? await deriveArgon(pw, rec.salt, rec.prm, rec.tag.length)
      : await deriveScrypt(pw, rec.salt, rec.prm, rec.tag.length);
    return tag.length === rec.tag.length && crypto.timingSafeEqual(tag, rec.tag);
  }

  /** @param {string} stored */
  function needsRehash(stored) {
    const rec = parse(stored);
    if (!rec) return true;
    if (!argon2P) {
      return !(rec.alg === 'scrypt' && rec.prm.ln === SCRYPT.ln && rec.prm.r === SCRYPT.r && rec.prm.p === SCRYPT.p);
    }
    return !(rec.alg === 'argon2id' && rec.prm.m === ARGON.m && rec.prm.t === ARGON.t && rec.prm.p === ARGON.p);
  }

  const DUMMY_SALT = Buffer.alloc(SALT_LEN, 7);
  /** Eine Ableitung mit aktuellen Parametern (Timing-Angleichung bei unbekanntem Nutzer); immer false. @param {string} password */
  async function verifyDummy(password) {
    const pw = typeof password === 'string' && pwLen(password) <= PW_MAX ? password.normalize('NFKC') : '';
    if (argon2P) await deriveArgon(pw, DUMMY_SALT, ARGON, TAG_LEN);
    else await deriveScrypt(pw, DUMMY_SALT, SCRYPT, TAG_LEN);
    return false;
  }

  return { hashPassword, verifyPassword, needsRehash, verifyDummy };
}

export const { hashPassword, verifyPassword, needsRehash, verifyDummy } = createPasswordHasher();
