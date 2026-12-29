// In-Memory-Rate-Limiter (Sliding Window). Keine IP in Logs oder DB.
import { isIP } from 'node:net';
import { getConnInfo } from '@hono/node-server/conninfo';

export const AUTH_LIMITS = Object.freeze({
  loginEmail: { limit: 5, windowMs: 15 * 60 * 1000 },
  loginIp: { limit: 20, windowMs: 15 * 60 * 1000 },
  signupIp: { limit: 5, windowMs: 60 * 60 * 1000 },
  signupEmail: { limit: 3, windowMs: 60 * 60 * 1000 },
  signupCodeIp: { limit: 10, windowMs: 60 * 60 * 1000 },
  // Höchstens 4 gleichzeitige Passwort-Ableitungen je IP bzw. IPv6-/64 (WR-05). Nicht 1, damit sich
  // Teams hinter gemeinsamem NAT gleichzeitig anmelden können; zwei Quellen belegen so höchstens
  // 8 der 34 Hasher-Plätze.
  inflightIp: 4,
  // Importe je Konto (Phase 13, D-07); zusätzlich läuft serverweit höchstens einer gleichzeitig.
  importUser: { limit: 10, windowMs: 15 * 60 * 1000 },
  // Gleichzeitig eingelesene Import-Bodys (bis 50 MiB, als String bis rund 100 MB) serverweit; je Konto
  // läuft höchstens einer. Mit dem Verarbeitungs-Slot liegen so höchstens drei Bodys im Speicher (Review WR-02).
  importReads: 2,
  // Lese-Zeitlimit je Import-Body: 50 MiB schaffen so noch rund 1,8 Mbit/s Upstream. Bleibt unter der
  // Client-Wartezeit von 300 s (IMPORT_TIMEOUT_MS), damit die Verarbeitung noch Zeit hat (Review WR-01).
  importReadMs: 240 * 1000,
});

// Bucket je Limit-Art: Schlüssel bis zum zweiten Doppelpunkt ('login:email', 'signup-code:ip', ...),
// sonst ''. Aufrufer bilden die Präfixe nur aus Code-Konstanten, daher ist die Zahl der Buckets fest.
const bucketName = (key) => {
  const first = key.indexOf(':');
  const second = first < 0 ? -1 : key.indexOf(':', first + 1);
  return second < 0 ? '' : key.slice(0, second);
};

// Nur E-Mail-Buckets lehnen bei vollem Bucket ab: Dort kostet jeder Treffer eine Hash-Ableitung.
const isStrictBucket = (name) => name.endsWith(':email');

const noop = () => {};

/** @param {{ now?: () => number, maxKeys?: number }} [o] maxKeys gilt je Bucket. */
export function createRateLimiter({ now = Date.now, maxKeys = 10000 } = {}) {
  /** @type {Map<string, Map<string, number[]>>} */
  const buckets = new Map();
  // Laufende Vorgänge je Schlüssel. Einträge leben nur während eines Requests, daher ohne maxKeys.
  /** @type {Map<string, number>} */
  const inflight = new Map();
  // Buckets, die bei vollem Bucket mit allen Einträgen am Limit neue Schlüssel ablehnen
  /** @type {WeakSet<Map<string, number[]>>} */
  const strictBuckets = new WeakSet();

  const bucketOf = (key) => {
    const name = bucketName(key);
    let map = buckets.get(name);
    if (!map) {
      buckets.set(name, map = new Map());
      if (isStrictBucket(name)) strictBuckets.add(map);
    }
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
  // keine neuen Nutzer aus. Abgelehnt wird nur in E-Mail-Buckets und nur, wenn alle Einträge am
  // Limit sind. IP-Buckets verdrängen immer (Re-Review WR-02): Falsche Registrierungscodes kosten
  // keine Ableitung, eine starke Flut aus vielen /64 würde sonst jede neue IP aussperren.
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
    if (strictBuckets.has(map) && weak.length >= limit) return { limited: true, retryAfter: retryIn(weak[0], windowMs) };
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
    /**
     * Nur lesen (Diagnose und Tests), zählt nicht. Gezählt wird ausschließlich atomar per reserve(),
     * nie "check, dann zählen" (TOCTOU, CR-01).
     */
    check(key, { limit, windowMs }) {
      return result(prune(bucketOf(key), key, windowMs), limit, windowMs);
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
    /**
     * Belegt synchron einen von max gleichzeitigen Plätzen; release() gibt ihn genau einmal frei.
     * @param {string} key
     * @param {number} max
     * @returns {{ ok: boolean, release: () => void }}
     */
    acquire(key, max) {
      const running = inflight.get(key) ?? 0;
      if (running >= max) return { ok: false, release: noop };
      inflight.set(key, running + 1);
      let released = false;
      const release = () => {
        if (released) return;
        released = true;
        const left = inflight.get(key) - 1;
        if (left) inflight.set(key, left); else inflight.delete(key);
      };
      return { ok: true, release };
    },
    get inflightSize() { return inflight.size; },
    get size() {
      let n = 0;
      for (const map of buckets.values()) n += map.size;
      return n;
    },
  };
}

const HEX_GROUP = /^[0-9a-f]{1,4}$/i;

/**
 * Limiter-Schlüssel aus einer Adresse: IPv6 auf das /64-Präfix (ein Anschluss hat meist ein ganzes
 * /64), IPv4-mapped auf IPv4. Alles Unparsbare bleibt unverändert.
 * @param {string} addr
 * @returns {string}
 */
export function normalizeIp(addr) {
  const bare = addr.split('%')[0];
  const mapped = /^::ffff:(.+)$/i.exec(bare)?.[1];
  if (mapped && isIP(mapped) === 4) return mapped;
  if (!bare.includes(':')) return addr;
  const parts = bare.split('::');
  if (parts.length > 2) return addr;
  const [head, tail] = parts.map((p) => (p ? p.split(':') : []));
  const missing = 8 - head.length - (tail?.length ?? 0);
  if (tail ? missing < 1 : missing !== 0) return addr;
  const groups = tail ? [...head, ...Array(missing).fill('0'), ...tail] : head;
  if (!groups.every((g) => HEX_GROUP.test(g))) return addr;
  return `${groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':')}::/64`;
}

/**
 * Die IP dient nur flüchtig als Limiter-Schlüssel und landet nie in DB oder Logs (AUTH-11).
 * @param {any} c @param {{ trustProxy?: boolean }} [o]
 */
export function getClientIp(c, { trustProxy = false } = {}) {
  if (trustProxy) {
    const xff = c.req.header('x-forwarded-for');
    if (xff) {
      const last = xff.split(',').at(-1)?.trim();
      if (last) return normalizeIp(last);
    }
  }
  try {
    const address = getConnInfo(c).remote.address;
    return address ? normalizeIp(address) : 'unknown';
  } catch {
    return 'unknown';
  }
}
