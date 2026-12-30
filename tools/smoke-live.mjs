// @ts-check
// Smoke-Test der Live-Seite (nur lesende GET-Anfragen, keine Abhängigkeiten).
// Aufruf: node tools/smoke-live.mjs [Basis-URL] (alternativ Env SMOKE_BASE).
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const DEFAULT_BASE = 'https://join.enver-shala.de';
const ATTEMPTS = 3;
const PAUSE_MS = 10_000;

/** Pflicht-Header der Startseite; `value` verlangt zusätzlich einen bestimmten Wert. */
const REQUIRED_HEADERS = [
  { header: 'content-security-policy' },
  { header: 'strict-transport-security' },
  { header: 'x-content-type-options', value: 'nosniff' },
  { header: 'x-frame-options' },
];

/** @typedef {{ name: string, ok: boolean, detail: string }} Result */
/** @typedef {{ response: Response } | { error: string }} Reply */

/**
 * Eine Anfrage ohne Weiterleitungen; Ausnahmen werden zum Fehlernamen (kein Stack).
 * @param {typeof fetch} fetchImpl @param {string} url @param {number} timeoutMs
 * @returns {Promise<Reply>}
 */
async function get(fetchImpl, url, timeoutMs) {
  try {
    const response = await fetchImpl(url, { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) });
    await response.body?.cancel();
    return { response };
  } catch (err) {
    return { error: err instanceof Error ? err.name : 'Fehler' };
  }
}

/** @param {string} name @param {Reply} reply @param {number} status @returns {Result} */
function checkStatus(name, reply, status) {
  if ('error' in reply) return { name, ok: false, detail: reply.error };
  const actual = reply.response.status;
  return { name, ok: actual === status, detail: `Status ${actual}, erwartet ${status}` };
}

/** @param {Reply} reply @param {string} base @returns {Result} */
function checkRedirect(reply, base) {
  const result = checkStatus('HTTP-Weiterleitung', reply, 301);
  if (!result.ok || 'error' in reply) return result;
  const location = reply.response.headers.get('location') ?? '';
  const ok = location.replace(/\/$/, '') === base;
  return { ...result, ok, detail: `${result.detail}, Ziel ${ok ? 'passt' : 'falsch'}` };
}

/** @param {Reply} reply @returns {Result[]} */
function checkHeaders(reply) {
  return REQUIRED_HEADERS.map(({ header, value }) => {
    const name = `Header ${header}`;
    if ('error' in reply) return { name, ok: false, detail: reply.error };
    const actual = reply.response.headers.get(header);
    if (actual === null) return { name, ok: false, detail: 'fehlt' };
    const ok = value === undefined || actual.trim().toLowerCase() === value;
    return { name, ok, detail: ok ? 'vorhanden' : `falscher Wert, erwartet ${value}` };
  });
}

/**
 * @param {{ base?: string, fetchImpl?: typeof fetch, timeoutMs?: number }} [options]
 * @returns {Promise<{ ok: boolean, results: Result[] }>}
 */
export async function runSmoke({ base = DEFAULT_BASE, fetchImpl = fetch, timeoutMs = 15_000 } = {}) {
  const root = base.replace(/\/+$/, '');
  const request = (/** @type {string} */ url) => get(fetchImpl, url, timeoutMs);
  const home = await request(`${root}/`);
  const redirect = await request(`${root.replace(/^https:/, 'http:')}/`);
  const results = [checkStatus('Startseite', home, 200), checkRedirect(redirect, root), ...checkHeaders(home)];
  for (const [path, status] of /** @type {const} */ ([['/board', 200], ['/api/auth/config', 404], ['/.htaccess', 403]])) {
    results.push(checkStatus(path, await request(`${root}${path}`), status));
  }
  return { ok: results.every((r) => r.ok), results };
}

/** Bis zu drei Versuche mit Pause (Cache, Propagation nach dem Upload). */
async function main() {
  const base = process.argv[2] || process.env.SMOKE_BASE || DEFAULT_BASE;
  let outcome = await runSmoke({ base });
  for (let attempt = 2; attempt <= ATTEMPTS && !outcome.ok; attempt += 1) {
    console.log(`Smoke-Test fehlgeschlagen, neuer Versuch ${attempt}/${ATTEMPTS} in ${PAUSE_MS / 1000} s`);
    await sleep(PAUSE_MS);
    outcome = await runSmoke({ base });
  }
  for (const r of outcome.results) console.log(`${r.ok ? 'OK    ' : 'FEHLER'} ${r.name}: ${r.detail}`);
  if (!outcome.ok) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
