// @ts-check
// Servermodus-Erkennung: antwortet GET /api/auth/config mit JSON, läuft die Seite hinter dem Node-Server.
// Blockiert nie. Nur 404 heisst eindeutig statischer Betrieb. transient: Netz, Timeout, 5xx.
// ambiguous: andere 4xx, Nicht-JSON, JSON ohne registration (Proxy oder Static-Fallback).

/** @typedef {{ server: boolean, registration?: string, transient?: boolean, ambiguous?: boolean }} ServerMode */

/** @type {Promise<ServerMode> | null} */
let cached = null;

export function resetServerModeCache() {
  cached = null;
}

/**
 * @param {{ fetchImpl?: typeof fetch, timeoutMs?: number }} [opts]
 * @returns {Promise<ServerMode>}
 */
export function detectServerMode({ fetchImpl = globalThis.fetch, timeoutMs = 1500 } = {}) {
  if (cached) return cached;
  cached = probe(fetchImpl, timeoutMs);
  return cached;
}

/** @param {typeof fetch} fetchImpl @param {number} timeoutMs @returns {Promise<ServerMode>} */
async function probe(fetchImpl, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl('/api/auth/config', { credentials: 'same-origin', signal: ctrl.signal, headers: { accept: 'application/json' } });
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) {
      // Body verwerfen, sonst bleibt der Request offen
      res.body?.cancel().catch(() => {});
      if (res.status >= 500) return { server: false, transient: true };
      return res.status === 404 ? { server: false } : { server: false, ambiguous: true };
    }
    const body = await Promise.race([
      res.json(),
      new Promise((_, rej) => ctrl.signal.addEventListener('abort', () => rej(new Error('timeout')))),
    ]);
    return typeof body?.registration === 'string' ? { server: true, registration: body.registration } : { server: false, ambiguous: true };
  } catch {
    return { server: false, transient: true };
  } finally {
    clearTimeout(timer);
  }
}

const AUTH_ENTRY_PATHS = ['/login', '/signup'];

/**
 * true: "Server nicht erreichbar" statt lokalem Rückfall. Server-Marker: jede nicht eindeutige Antwort
 * (lokal löscht den Marker, WR-03). Ohne Marker auf login/signup: transient (kein stilles lokales Konto, WR-04).
 * @param {{ mode?: string } | null} marker @param {string} path @param {ServerMode} serverMode
 */
export function serverUnreachable(marker, path, serverMode) {
  if (marker?.mode === 'server') return Boolean(serverMode.transient || serverMode.ambiguous);
  return !marker && Boolean(serverMode.transient) && AUTH_ENTRY_PATHS.includes(path);
}
