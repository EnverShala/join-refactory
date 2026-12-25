// @ts-check
// Servermodus-Erkennung: antwortet GET /api/auth/config mit JSON, läuft die Seite hinter dem Node-Server.
// Jeder Fehler (404 im statischen Betrieb, Netz, Timeout) ergibt { server: false }, blockiert nie.

/** @typedef {{ server: boolean, registration?: string }} ServerMode */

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
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) return { server: false };
    const body = await Promise.race([
      res.json(),
      new Promise((_, rej) => ctrl.signal.addEventListener('abort', () => rej(new Error('timeout')))),
    ]);
    return typeof body?.registration === 'string' ? { server: true, registration: body.registration } : { server: false };
  } catch {
    return { server: false };
  } finally {
    clearTimeout(timer);
  }
}
