// @ts-check
// Abgelaufene Sitzung (AUTH-14): Die erste 401 sichert einen offenen Dialog-Entwurf, löscht den
// Server-Marker und leitet zur Anmeldung um. Der Entwurf ist tab-gebunden (sessionStorage), enthält
// nur Formularwerte (keine Bytes) und gilt nur für dasselbe Konto auf demselben Pfad.
import { clearSession, readSession } from './auth/session.js';

export const DRAFT_KEY = 'join.draft';

/**
 * @typedef {{
 *   accountId?: string, path?: string, savedAt?: number,
 *   kind: 'task' | 'contact', id: string | null, columnId: string | null, baseVersion: number | null,
 *   fields: Record<string, unknown>, hadNewImages: boolean, pendingId?: string | null,
 * }} Draft pendingId: vorab vergebene id einer laufenden Anlage (IN-08)
 * @typedef {{ getItem(k: string): string | null, setItem(k: string, v: string): void, removeItem(k: string): void }} StorageLike
 * @typedef {() => Draft | null} DraftProvider
 */

/** Provider -> Konto, unter dem die Seite ihn angemeldet hat. @type {Map<DraftProvider, string | undefined>} */
const registered = new Map();
let expired = false;
let held = false;
/** Während der Sperre eingegangene 401. @type {object | null} */
let deferred = null;

export function resetSessionExpiryForTests() {
  expired = false;
  held = false;
  deferred = null;
  registered.clear();
}

/**
 * Das Konto wird schon hier festgehalten: Ein anderer Tab kann den Marker bis zur 401 gelöscht
 * oder auf ein anderes Konto gesetzt haben, der Entwurf gehört aber weiter zu diesem Konto.
 * @param {DraftProvider} provider liefert synchron den Entwurf oder null
 * @param {{ accountId?: string }} [opts]
 * @returns {() => void} meldet den Provider ab
 */
export function registerDraftProvider(provider, { accountId = readSession()?.accountId } = {}) {
  registered.set(provider, accountId);
  return () => {
    registered.delete(provider);
  };
}

/**
 * Nur JSON-fähige Werte; Blob, File, Puffer und andere Objekte entfallen.
 * @param {unknown} value
 * @returns {unknown} undefined: nicht übernehmen
 */
function plain(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean' || Number.isFinite(value)) return value;
  if (Array.isArray(value)) return value.map(plain).filter((v) => v !== undefined);
  if (typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) return undefined;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plain(v)]).filter(([, v]) => v !== undefined));
}

/**
 * @param {Draft} draft
 * @param {{ storage?: StorageLike }} [opts]
 */
export function saveDraft(draft, { storage } = {}) {
  try {
    (storage ?? globalThis.sessionStorage).setItem(DRAFT_KEY, JSON.stringify(plain({ ...draft })));
    return true;
  } catch {
    return false;
  }
}

/** @param {{ storage?: StorageLike }} [opts] */
export function clearDraft({ storage } = {}) {
  try {
    (storage ?? globalThis.sessionStorage).removeItem(DRAFT_KEY);
  } catch {
    // gesperrt
  }
}

/**
 * @param {StorageLike | undefined} storage
 * @returns {any} der gespeicherte Entwurf; null, wenn keiner lesbar ist
 */
function readDraft(storage) {
  try {
    return JSON.parse((storage ?? globalThis.sessionStorage).getItem(DRAFT_KEY) ?? 'null');
  } catch {
    return null; // gesperrt oder unlesbar
  }
}

/**
 * Verwirft nach der Anmeldung den Entwurf eines anderen Kontos (IN-05).
 * @param {string} accountId angemeldetes Konto
 * @param {{ storage?: StorageLike }} [opts]
 * @returns {boolean} true, wenn ein fremder Entwurf entfernt wurde
 */
export function discardForeignDraft(accountId, { storage } = {}) {
  const draft = readDraft(storage);
  if (!draft || draft.accountId === accountId) return false;
  clearDraft({ storage });
  return true;
}

/**
 * Liest den Entwurf und löscht ihn in jedem Fall; bei anderem Konto oder Pfad wird er verworfen.
 * @param {{ accountId: string, path: string }} wanted
 * @param {{ storage?: StorageLike }} [opts]
 * @returns {Draft | null}
 */
export function takeDraft({ accountId, path }, { storage } = {}) {
  const draft = readDraft(storage);
  clearDraft({ storage });
  return draft?.accountId === accountId && draft?.path === path ? draft : null;
}

/** @param {{ pathname: string, search: string }} [loc] */
export function loginUrlFor(loc = globalThis.location) {
  return `/login?next=${encodeURIComponent(loc.pathname + loc.search)}&reason=expired`;
}

/**
 * @param {Iterable<DraftProvider>} providers
 * @returns {{ draft: Draft, owner: string | undefined } | null} der erste Entwurf ungleich null
 */
function firstDraft(providers) {
  for (const provider of providers) {
    try {
      const draft = provider();
      if (draft) return { draft, owner: registered.get(provider) };
    } catch (err) {
      console.error(err);
    }
  }
  return null;
}

/**
 * Sperre während des bewussten Abmeldens: Eine noch laufende Anfrage bekommt dabei zu Recht eine 401,
 * das ist kein Sitzungsablauf. Freigeben nur, wenn das Abmelden gescheitert ist; eine zurückgehaltene
 * 401 wird dann nachgeholt.
 * @returns {() => void}
 */
export function holdSessionExpiry() {
  held = true;
  return () => {
    held = false;
    const run = deferred;
    deferred = null;
    if (run) expireSession(run);
  };
}

/**
 * Reaktion auf die erste 401; jede weitere wird ignoriert. Kein Toast, kein Dialog.
 * @param {{
 *   storage?: StorageLike,
 *   session?: { readSession: () => { accountId: string } | null, clearSession: () => void },
 *   location?: { pathname: string, search: string, replace(url: string): void },
 *   providers?: Iterable<DraftProvider>,
 * }} [deps]
 */
export function expireSession(deps = {}) {
  if (expired) return;
  if (held) {
    deferred ??= deps;
    return;
  }
  const { storage, session = { readSession, clearSession }, location = globalThis.location, providers = registered.keys() } = deps;
  expired = true;
  const marker = session.readSession();
  const found = firstDraft(providers);
  const accountId = found?.owner ?? marker?.accountId;
  if (found && accountId) saveDraft({ ...found.draft, accountId, path: location.pathname, savedAt: Date.now() }, { storage });
  session.clearSession();
  location.replace(loginUrlFor(location));
}
