// In-Memory-Rate-Limiter (Sliding Window). Keine IP in Logs oder DB.
import { getConnInfo } from '@hono/node-server/conninfo';

export const AUTH_LIMITS = Object.freeze({
  loginEmail: { limit: 5, windowMs: 15 * 60 * 1000 },
  loginIp: { limit: 20, windowMs: 15 * 60 * 1000 },
  signupIp: { limit: 5, windowMs: 60 * 60 * 1000 },
  signupEmail: { limit: 3, windowMs: 60 * 60 * 1000 },
  signupCodeIp: { limit: 10, windowMs: 60 * 60 * 1000 },
});

// Bucket je Limit-Art: Schlüssel bis zum zweiten Doppelpunkt ('login:email', 'signup-code:ip', ...),
// sonst ''. Aufrufer bilden die Präfixe nur aus Code-Konstanten, daher ist die Zahl der Buckets fest.
const bucketName = (key) => {
  const first = key.indexOf(':');
  const second = first < 0 ? -1 : key.indexOf(':', first + 1);
  return second < 0 ? '' : key.slice(0, second);
};

const noop = () => {};

/** @param {{ now?: () => number, maxKeys?: number }} [o] maxKeys gilt je Bucket. */
export function createRateLimiter({ now = Date.now, maxKeys = 10000 } = {}) {
  /** @type {Map<string, Map<string, number[]>>} */
  const buckets = new Map();

  const bucketOf = (key) => {
    const name = bucketName(key);
    let map = buckets.get(name);
    if (!map) buckets.set(name, map = new Map());
    return map;
  };
  // Kürzt das Array in-place: seine Identität zeigt release(), ob der Eintrag noch derselbe ist.
  const prune = (map, key, windowMs) => {
    const arr = map.get(key);
    if (!arr) return [];
    const t = now();
    for (let i = arr.length - 1; i >= 0; i--) if (t - arr[i] >= windowMs) arr.splice(i, 1);
    if (!arr.length) map.delete(key);
    return arr;
  };
  const retryIn = (oldest, windowMs) =>
    Math.min(Math.ceil(windowMs / 1000), Math.max(1, Math.ceil((oldest + windowMs - now()) / 1000)));
  const result = (arr, limit, windowMs) => {
    if (arr.length < limit) return { limited: false, retryAfter: 0 };
    return { limited: true, retryAfter: retryIn(arr[0], windowMs) };
  };

  // Schafft im vollen Bucket Platz für einen neuen Schlüssel; liefert sonst das Ablehnungsergebnis.
  // WR-02: Es weicht immer der schwächste Eintrag, Zähler angegriffener Konten (viele Treffer)
  // lassen sich so nicht per Key-Flut leeren. Verfügbarkeit: eine Flut schwacher Schlüssel sperrt
  // keine neuen Nutzer aus, abgelehnt wird nur, wenn alle Einträge am Limit sind.
  // Die linearen Durchläufe laufen nur bei vollem Bucket (höchstens maxKeys Einträge).
  const makeRoom = (map, limit, windowMs) => {
    if (map.size < maxKeys) return null;
    for (const key of map.keys()) prune(map, key, windowMs);
    if (map.size < maxKeys) return null;
    let weakKey;
    let weak;
    for (const [key, arr] of map) {
      if (!weak || arr.length < weak.length || (arr.length === weak.length && arr.at(-1) < weak.at(-1))) {
        weakKey = key;
        weak = arr;
      }
    }
    if (weak.length >= limit) return { limited: true, retryAfter: retryIn(weak[0], windowMs) };
    map.delete(weakKey);
    return null;
  };
  // Hängt einen Treffer an; liefert { arr, at } oder { full } bei vollem Bucket.
  const add = (map, key, arr, limit, windowMs) => {
    if (!arr.length) {
      const full = makeRoom(map, limit, windowMs);
      if (full) return { full };
      map.set(key, arr);
    }
    const at = now();
    arr.push(at);
    return { arr, at };
  };

  return {
    /** Zählt nicht. */
    check(key, { limit, windowMs }) {
      return result(prune(bucketOf(key), key, windowMs), limit, windowMs);
    },
    /** Zählt einen Treffer und meldet den Zustand danach. */
    hit(key, { limit, windowMs }) {
      const map = bucketOf(key);
      const { arr, full } = add(map, key, prune(map, key, windowMs), limit, windowMs);
      return full ?? result(arr, limit, windowMs);
    },
    /**
     * Prüft und zählt atomar (synchron), bevor die teure Arbeit startet: genau limit Reservierungen
     * im Fenster sind erlaubt, Nummer limit+1 wird abgelehnt und nicht gezählt.
     * release() nimmt genau diese Reservierung zurück und wirkt nur einmal.
     * @param {string} key
     * @param {{ limit: number, windowMs: number }} rule
     * @returns {{ limited: boolean, retryAfter: number, release: () => void }}
     */
    reserve(key, { limit, windowMs }) {
      const map = bucketOf(key);
      const current = prune(map, key, windowMs);
      if (current.length >= limit) return { ...result(current, limit, windowMs), release: noop };
      const { arr, at, full } = add(map, key, current, limit, windowMs);
      if (full) return { ...full, release: noop };
      let released = false;
      const release = () => {
        // Verdrängt oder per reset gelöscht: anderes Array, dann nichts entfernen
        if (released || map.get(key) !== arr) return;
        released = true;
        const i = arr.indexOf(at);
        if (i >= 0) arr.splice(i, 1);
        if (!arr.length) map.delete(key);
      };
      return { limited: false, retryAfter: 0, release };
    },
    reset(key) { bucketOf(key).delete(key); },
    get size() {
      let n = 0;
      for (const map of buckets.values()) n += map.size;
      return n;
    },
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
