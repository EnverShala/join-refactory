// Testhelfer für Auth-Routen: App mit schnellem Hasher und festen Same-origin-Headern.
import crypto from 'node:crypto';
import { createApp } from '../../app.mjs';
import { loadConfig } from '../../config.mjs';
import { createPasswordHasher } from '../../auth/password.mjs';

export const SAME_ORIGIN = Object.freeze({ 'sec-fetch-site': 'same-origin', 'content-type': 'application/json' });

/** Schneller scrypt-Hasher mit Ableitungszähler (N klein, nur für Tests). */
export function createCountingHasher() {
  const state = { derivations: 0 };
  const scrypt = (pw, salt, len, o, cb) => {
    state.derivations++;
    crypto.scrypt(pw, salt, len, { ...o, N: 1024 }, cb);
  };
  return Object.assign(createPasswordHasher({ argon2: undefined, scrypt }), { state });
}

/** @param {{ sql: any, registration?: string, code?: string, limits?: object, hasher?: any }} o */
export function makeAuthApp({ sql, registration = 'open', code, limits, hasher = createCountingHasher() }) {
  const env = { DATABASE_URL: 'postgres://u:p@127.0.0.1:1/x', REGISTRATION: registration };
  if (registration === 'code') env.REGISTRATION_CODE = code ?? 'ein-langer-testcode-123';
  const config = loadConfig(env);
  const app = createApp({ sql, config, hasher, limits, getIp: () => '10.0.0.1' });
  return { app, hasher, config };
}

export const post = (app, path, body, headers = {}) =>
  app.request(path, { method: 'POST', headers: { ...SAME_ORIGIN, ...headers }, body: JSON.stringify(body ?? {}) });

export const signup = (app, data, headers) => post(app, '/api/auth/signup', data, headers);

/** Name=Wert-Paar des Sitzungscookies aus Set-Cookie, null wenn gelöscht/fehlend. */
export function cookieFrom(res) {
  const raw = res.headers.getSetCookie().find((c) => c.startsWith('join_session='));
  const pair = raw?.split(';')[0];
  return pair && pair !== 'join_session=' ? pair : null;
}

export const tokenOf = (pair) => pair.split('=')[1];
export const asUser = (cookie, extra = {}) => ({ ...SAME_ORIGIN, cookie, ...extra });

export const truncateAuth = (sql) => sql`truncate users cascade`;
