// Einzige Stelle der Cookie-Konfiguration für die Sitzung.
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';

const NAME = 'join_session';
const DEFAULT_REMEMBER_DAYS = 30;

/** @param {{ cookieSecure: boolean, sessionRememberDays?: number }} config */
export function createSessionCookie(config) {
  // Gleiche Dauer wie die Serversitzung. Hono begrenzt Max-Age auf 400 Tage, loadConfig erlaubt höchstens 365.
  const rememberMaxAge = (config.sessionRememberDays ?? DEFAULT_REMEMBER_DAYS) * 86400;
  const secure = Boolean(config.cookieSecure);
  const prefix = secure ? 'host' : undefined;
  const base = { path: '/', httpOnly: true, sameSite: /** @type {const} */ ('Lax'), secure, ...(prefix ? { prefix } : {}) };
  return {
    /** @param {any} c */
    read: (c) => getCookie(c, NAME, prefix),
    /** @param {any} c @param {string} token @param {{ remember?: boolean }} [o] */
    set(c, token, { remember = false } = {}) {
      setCookie(c, NAME, token, remember ? { ...base, maxAge: rememberMaxAge } : base);
    },
    /** @param {any} c */
    clear: (c) => { deleteCookie(c, NAME, base); },
  };
}
