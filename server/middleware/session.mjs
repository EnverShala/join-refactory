// Sitzung aus Cookie laden und Default-deny mit exakter Allowlist.
import { apiError } from './errors.mjs';

export const PUBLIC_ROUTES = Object.freeze([
  'GET /api/health',
  // Hono leitet HEAD auf den GET-Handler, c.req.method bleibt aber 'HEAD' (Uptime-Monitore)
  'HEAD /api/health',
  'GET /api/auth/config',
  'POST /api/auth/signup',
  'POST /api/auth/login',
  // Abmelden auch mit abgelaufener oder ungültiger Sitzung: Cookie löschen und Clear-Site-Data senden.
  // Der Handler kommt ohne Sitzung aus (store.delete liefert dann 0), CSRF greift weiterhin.
  'POST /api/auth/logout',
]);

// Ohne Cookie-Auswertung (nur GET/HEAD): /api/health darf nicht von DB-Lookups ohne Zeitlimit abhängen.
export const SESSIONLESS_PATHS = Object.freeze(['/api/health']);

// Sitzung prüfen, aber nicht verlängern (nur GET): Der Änderungs-Poll läuft alle 5 s auch ohne
// Zutun des Nutzers und würde die Sitzung sonst bis zur absoluten Grenze am Leben halten.
export const UNTOUCHED_PATHS = Object.freeze(['/api/changes']);

/** @param {{ store: any, cookie: any }} deps */
export function createSessionMiddleware({ store, cookie }) {
  return async function session(c, next) {
    const { method, path } = c.req;
    if ((method === 'GET' || method === 'HEAD') && SESSIONLESS_PATHS.includes(path)) return next();
    const token = cookie.read(c);
    if (token) {
      const s = await store.lookup(token);
      if (s) {
        if (!(method === 'GET' && UNTOUCHED_PATHS.includes(path))) await store.touch(s);
        c.set('session', s);
        c.set('user', s.user);
      } else {
        cookie.clear(c);
      }
    }
    return next();
  };
}

/** @param {{ allow?: readonly string[] }} [o] */
export function createDefaultDeny({ allow = PUBLIC_ROUTES } = {}) {
  const set = new Set(allow);
  return async function defaultDeny(c, next) {
    if (c.get('user') || set.has(`${c.req.method} ${c.req.path}`)) return next();
    return apiError(c, 401, 'UNAUTHENTICATED');
  };
}
