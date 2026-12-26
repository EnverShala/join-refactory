// @ts-check
// Servermodus-Erkennung: antwortet GET /api/auth/config mit JSON, läuft die Seite hinter dem Node-Server.
// Jeder Fehler ergibt { server: false }, blockiert nie. transient: true (Netz, Timeout, 5xx) heisst:
// Server vermutlich vorhanden, aber gerade nicht erreichbar. 404 und Nicht-JSON gelten als statischer Betrieb.

/** @typedef {{ server: boolean, registration?: string, transient?: boolean }} ServerMode */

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
      // Ungelesenen Body verwerfen, sonst bleibt der Request offen (Netzwerk nie "idle").
      res.body?.cancel().catch(() => {});
      return res.status >= 500 ? { server: false, transient: true } : { server: false };
    }
    const body = await Promise.race([
      res.json(),
      new Promise((_, rej) => ctrl.signal.addEventListener('abort', () => rej(new Error('timeout')))),
    ]);
    return typeof body?.registration === 'string' ? { server: true, registration: body.registration } : { server: false };
  } catch {
    return { server: false, transient: true };
  } finally {
    clearTimeout(timer);
  }
}
