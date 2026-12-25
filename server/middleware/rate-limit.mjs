// In-Memory-Rate-Limiter (Sliding Window). Keine IP in Logs oder DB.
import { getConnInfo } from '@hono/node-server/conninfo';

export const AUTH_LIMITS = Object.freeze({
  loginEmail: { limit: 5, windowMs: 15 * 60 * 1000 },
  loginIp: { limit: 20, windowMs: 15 * 60 * 1000 },
  signupIp: { limit: 5, windowMs: 60 * 60 * 1000 },
  signupEmail: { limit: 3, windowMs: 60 * 60 * 1000 },
  signupCodeIp: { limit: 10, windowMs: 60 * 60 * 1000 },
});

/** @param {{ now?: () => number, maxKeys?: number }} [o] */
export function createRateLimiter({ now = Date.now, maxKeys = 10000 } = {}) {
  /** @type {Map<string, number[]>} */
  const map = new Map();

  const live = (key, windowMs) => {
    const t = now();
    const arr = (map.get(key) ?? []).filter((x) => t - x < windowMs);
    if (arr.length) map.set(key, arr); else map.delete(key);
    return arr;
  };
  const result = (arr, limit, windowMs) => {
    if (arr.length < limit) return { limited: false, retryAfter: 0 };
    const retryAfter = Math.max(1, Math.ceil((arr[0] + windowMs - now()) / 1000));
    return { limited: true, retryAfter };
  };

  return {
    /** Zählt nicht. */
    check(key, { limit, windowMs }) {
      return result(live(key, windowMs), limit, windowMs);
    },
    /** Zählt einen Treffer und meldet den Zustand danach. */
    hit(key, { limit, windowMs }) {
      const arr = live(key, windowMs);
      arr.push(now());
      map.delete(key); // Einfügereihenfolge = Alter
      map.set(key, arr);
      while (map.size > maxKeys) map.delete(map.keys().next().value);
      return result(arr, limit, windowMs);
    },
    reset(key) { map.delete(key); },
    get size() { return map.size; },
  };
}

/** @param {any} c @param {{ trustProxy?: boolean }} [o] */
export function getClientIp(c, { trustProxy = false } = {}) {
  if (trustProxy) {
    const xff = c.req.header('x-forwarded-for');
    if (xff) {
      const last = xff.split(',').at(-1)?.trim();
      if (last) return last;
    }
  }
  try {
    return getConnInfo(c).remote.address ?? 'unknown';
  } catch {
    return 'unknown';
  }
}
