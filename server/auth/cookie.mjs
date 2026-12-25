// Einzige Stelle der Cookie-Konfiguration für die Sitzung.
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';

const NAME = 'join_session';
const REMEMBER_MAX_AGE = 30 * 86400;

/** @param {{ cookieSecure: boolean }} config */
export function createSessionCookie(config) {
  const secure = Boolean(config.cookieSecure);
  const prefix = secure ? 'host' : undefined;
  const base = { path: '/', httpOnly: true, sameSite: /** @type {const} */ ('Lax'), secure, ...(prefix ? { prefix } : {}) };
  return {
    /** @param {any} c */
    read: (c) => getCookie(c, NAME, prefix),
    /** @param {any} c @param {string} token @param {{ remember?: boolean }} [o] */
    set(c, token, { remember = false } = {}) {
      setCookie(c, NAME, token, remember ? { ...base, maxAge: REMEMBER_MAX_AGE } : base);
    },
    /** @param {any} c */
    clear: (c) => { deleteCookie(c, NAME, base); },
  };
}
