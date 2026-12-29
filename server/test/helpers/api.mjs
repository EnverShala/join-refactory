// Testhelfer für die REST-Routen: App mit hohen Limits, Anmeldung und angemeldete Requests.
import { createApp } from '../../app.mjs';
import { loadConfig } from '../../config.mjs';
import { cookieFrom, createCountingHasher, signup } from './auth.mjs';

const HIGH = { limit: 10000, windowMs: 60 * 1000 };

/** @param {{ sql: any, verifyImage?: any, metaKeys?: any, contractRoutes?: boolean, env?: Record<string, string>, limits?: object }} o */
export function makeApiApp({ sql, verifyImage, metaKeys, contractRoutes, env, limits }) {
  const config = loadConfig({
    DATABASE_URL: 'postgres://u:p@127.0.0.1:1/x',
    REGISTRATION: 'open',
    COOKIE_SECURE: 'false',
    ...env,
  });
  return createApp({
    sql, config, verifyImage, metaKeys, contractRoutes,
    hasher: createCountingHasher(),
    limits: { loginEmail: HIGH, loginIp: HIGH, signupIp: HIGH, signupEmail: HIGH, importUser: HIGH, inflightIp: 100, ...limits },
    getIp: () => '10.0.0.1',
  });
}

/** Registriert einen Nutzer und liefert das Sitzungscookie. */
export async function loginAs(app, { name = 'Test', email = 'test@example.org' } = {}) {
  const res = await signup(app, { name, email, password: 'sehr-langes-passwort-1' });
  const cookie = cookieFrom(res);
  if (!cookie) throw new Error(`Anmeldung fehlgeschlagen: ${res.status}`);
  return cookie;
}

/** fetch-artige Funktion mit Cookie und Same-origin-Kennung. */
export const apiFetch = (app, cookie) => (path, init = {}) =>
  app.request(path, { ...init, headers: { ...init.headers, cookie, 'sec-fetch-site': 'same-origin' } });
