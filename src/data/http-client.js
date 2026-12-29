// @ts-check
// Einziger Request-Pfad zur REST-API: Header, Timeout, Fehlerabbildung und 401-Fluss.
// DOM-frei beim Import. Kein automatischer Retry und kein Rückfall auf lokale Daten.

import { UnauthenticatedError, networkError, wireToError } from './wire.js';

/**
 * @typedef {object} RequestOptions
 * @property {unknown} [body] JSON-Body für Nicht-GET
 * @property {Record<string, unknown>} [query] nur definierte Werte landen in der URL
 * @property {Blob | string} [raw] roher Body (Upload, Importdatei)
 * @property {string} [contentType] Content-Type zu `raw`
 * @property {boolean} [blob] Antwort als Blob lesen
 * @property {boolean} [keepalive]
 * @property {number} [timeoutMs] eigenes Zeitlimit für diesen Request
 * @property {AbortSignal} [signal] bricht den Request zusätzlich zum Timeout ab
 */

/**
 * @param {{ fetchImpl?: (url: string, init: any) => any, instanceId: string, timeoutMs?: number, uploadTimeoutMs?: number, onUnauthenticated?: () => void, onClosed?: (reason: string) => void }} options
 */
export function createHttpClient({ fetchImpl, instanceId, timeoutMs = 20000, uploadTimeoutMs = 60000, onUnauthenticated, onClosed }) {
  let notified = false;

  /**
   * Startet fetch synchron beim Aufruf (vor dem ersten await), damit Löschen beim Verlassen der Seite ankommt.
   * @param {string} method @param {string} path @param {RequestOptions} [options]
   * @returns {Promise<any>}
   */
  async function request(method, path, { body, query, raw, contentType, blob, keepalive, signal, timeoutMs: requestTimeoutMs } = {}) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined) params.set(k, String(v));
    const qs = params.toString();

    const controller = new AbortController();
    /** @type {Record<string, string>} */
    const headers = { accept: 'application/json', 'x-join-instance': instanceId };
    /** @type {any} */
    const init = { method, credentials: 'same-origin', headers, signal: controller.signal };
    if (raw !== undefined) {
      headers['content-type'] = contentType ?? '';
      init.body = raw;
    } else if (method !== 'GET') {
      headers['content-type'] = 'application/json';
      init.body = JSON.stringify(body ?? {});
    }
    if (keepalive || method === 'DELETE') init.keepalive = true;

    const abort = () => controller.abort();
    if (signal?.aborted) abort();
    else signal?.addEventListener('abort', abort, { once: true });

    // Bild-Übertragungen (Upload und Download) bekommen mehr Zeit; ein Limit am Request hat Vorrang.
    const limit = requestTimeoutMs ?? (raw !== undefined || blob ? uploadTimeoutMs : timeoutMs);
    const timer = setTimeout(() => controller.abort(), limit);
    // Merkmale für die Fehlerklassen des Pollers; read unterscheidet Lese- von Schreibfehlern.
    const read = method === 'GET';
    try {
      let res;
      try {
        res = await (fetchImpl ?? globalThis.fetch.bind(globalThis))(qs ? `${path}?${qs}` : path, init);
      } catch (cause) {
        throw Object.assign(networkError(cause), { read: method === 'GET' });
      }
      if (res.status === 401) {
        onClosed?.('unauthenticated');
        if (!onUnauthenticated) throw Object.assign(new UnauthenticatedError(), { remote: true, status: 401, read });
        if (!notified) {
          notified = true;
          onUnauthenticated();
        }
        // Bleibt absichtlich offen: Die Seite wechselt zur Anmeldung, niemand soll einen Fehler melden.
        return new Promise(() => {});
      }
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        const error = wireToError(res.status, body);
        // wire: Server-Code für Fälle ohne eigene Fehlerklasse, z. B. BUSY (Review WR-01).
        throw Object.assign(error, { status: res.status, wire: body?.error?.code, retryAfter: res.headers?.get?.('retry-after') ?? null, read: method === 'GET' });
      }
      if (res.status === 204) return null;
      try {
        return await (blob ? res.blob() : res.json());
      } catch (cause) {
        // Kein JSON trotz 2xx ist ein Serverfehler, alles andere ein Verbindungsabbruch.
        if (cause instanceof SyntaxError) throw Object.assign(wireToError(res.status, null), { status: res.status, read });
        throw Object.assign(networkError(cause), { read });
      }
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
    }
  }

  return { request };
}
