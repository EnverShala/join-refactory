// @ts-check
// Session-Marker (Simulation): remember -> localStorage, sonst sessionStorage.
// guard.js (klassisch) dupliziert Schluessel und ID-Regex bewusst.

export const SESSION_KEY = 'join.session';
export const NAV_KEY = 'join.nav';
export const FLASH_KEY = 'join.flash';
export const ROUTES = ['/dashboard', '/board', '/contacts', '/help', '/settings'];
const ID_RE = /^[a-z0-9-]{1,64}$/;

/**
 * @typedef {{ getItem(k: string): string | null, setItem(k: string, v: string): void, removeItem(k: string): void }} StorageLike
 * @typedef {{ local?: StorageLike | null, session?: StorageLike | null }} Stores
 */

/** @param {Stores} [s] */
function stores(s = {}) {
  /** @param {'localStorage' | 'sessionStorage'} name */
  const get = (name) => {
    try {
      return globalThis[name] ?? null;
    } catch {
      return null;
    }
  };
  return {
    local: s.local === undefined ? get('localStorage') : s.local,
    session: s.session === undefined ? get('sessionStorage') : s.session,
  };
}

/**
 * @param {StorageLike | null} st
 * @returns {{ accountId: string } | null}
 */
function readFrom(st) {
  try {
    const raw = st?.getItem(SESSION_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    return v && typeof v.accountId === 'string' && ID_RE.test(v.accountId) ? { accountId: v.accountId } : null;
  } catch {
    return null;
  }
}

/** @param {Stores} [s] */
export function readSession(s) {
  const { local, session } = stores(s);
  return readFrom(session) ?? readFrom(local);
}

/**
 * @param {{ accountId: string }} marker
 * @param {{ remember?: boolean } & Stores} [opts]
 */
export function writeSession(marker, opts = {}) {
  if (!ID_RE.test(marker.accountId)) return false;
  const { local, session } = stores(opts);
  const [target, other] = opts.remember ? [local, session] : [session, local];
  try {
    other?.removeItem(SESSION_KEY);
    target?.setItem(SESSION_KEY, JSON.stringify({ accountId: marker.accountId }));
    return true;
  } catch {
    return false;
  }
}

/** @param {Stores} [s] */
export function clearSession(s) {
  const { local, session } = stores(s);
  for (const st of [local, session]) {
    try {
      st?.removeItem(SESSION_KEY);
    } catch {
      // gesperrt
    }
  }
}

/**
 * Nur Allowlist-Pfade derselben Origin, sonst /dashboard.
 * @param {string | null | undefined} next
 * @param {string} [origin]
 */
export function safeNext(next, origin = globalThis.location?.origin ?? 'http://localhost') {
  const fallback = '/dashboard';
  if (typeof next !== 'string' || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return fallback;
  try {
    const u = new URL(next, origin);
    if (u.origin !== new URL(origin).origin || !ROUTES.includes(u.pathname)) return fallback;
    return u.pathname + u.search;
  } catch {
    return fallback;
  }
}
