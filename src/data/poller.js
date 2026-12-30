// @ts-check
// Abruf des Änderungs-Feeds: Takt, Pause, Nachholen und Backoff.
// DOM-frei beim Import; Uhr, Timer, Zufall und Abruf werden injiziert.

/** Obergrenze für die Wartezeit aus Retry-After. */
const MAX_RETRY_AFTER_MS = 10 * 60 * 1000;
/** Streuung des Backoffs: ±20 % wie beim Takt, damit Clients nach einem Ausfall nicht im Gleichschritt kommen. */
const BACKOFF_JITTER = 0.2;

/** @typedef {{ entity: string, id: string, op: string }} Change */
/** @typedef {{ cursor: number, changes: Change[], reset?: true }} Feed */
/** @typedef {'offline' | 'server' | 'rate'} ErrorKind */

/** @param {any} err @returns {ErrorKind | 'auth'} */
export function classifyError(err) {
  const status = err?.status;
  if (!status) return 'offline';
  if (status === 429) return 'rate';
  if (status === 401) return 'auth';
  return 'server';
}

/**
 * Wartezeit nach dem n-ten Fehler in Folge: verdoppelt sich bis zur Obergrenze.
 * @param {number} failures
 * @param {{ intervalMs?: number, maxBackoffMs?: number }} [limits]
 */
export function backoffDelay(failures, { intervalMs = 5000, maxBackoffMs = 60000 } = {}) {
  return Math.min(maxBackoffMs, intervalMs * 2 ** Math.max(0, failures - 1));
}

/**
 * Header Retry-After (Sekunden oder HTTP-Datum) in Millisekunden.
 * @param {unknown} value @param {number} nowMs
 * @returns {number | null}
 */
export function parseRetryAfter(value, nowMs) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (/^\d+$/.test(text)) return Number(text) * 1000;
  // Date.parse nimmt auch Unsinn wie "-5" an, deshalb muss ein Wochentag vorn stehen.
  if (!/^[A-Za-z]{3,9},? /.test(text)) return null;
  const at = Date.parse(text);
  return Number.isNaN(at) ? null : Math.max(0, at - nowMs);
}

/**
 * @param {{
 *   fetchChanges: (since: number | undefined, options: { signal: AbortSignal }) => Promise<Feed>,
 *   onChanges?: (event: { changes: Change[], reset: boolean, cursor: number }) => void,
 *   onError?: (event: { kind: ErrorKind, retryAfterMs: number | null, failures: number, error: unknown }) => void,
 *   onSuccess?: (event: { cursor: number, at: number }) => void,
 *   setTimer?: (fn: () => void, ms: number) => any,
 *   clearTimer?: (id: any) => void,
 *   random?: () => number,
 *   now?: () => number,
 *   intervalMs?: number,
 *   jitterMs?: number,
 *   maxBackoffMs?: number,
 * }} options
 */
export function createPoller({
  fetchChanges, onChanges, onError, onSuccess,
  setTimer = globalThis.setTimeout, clearTimer = globalThis.clearTimeout,
  random = Math.random, now = Date.now,
  intervalMs = 5000, jitterMs = 1000, maxBackoffMs = 60000,
}) {
  /** @type {'stopped' | 'paused' | 'active'} */
  let mode = 'stopped';
  /** @type {AbortController | null} der laufende Request */
  let inflight = null;
  /** @type {any} der geplante Takt */
  let timer = null;
  /** Nur die Antwort mit der neuesten Sequenznummer zählt. */
  let seq = 0;
  /** Während des laufenden Requests kam ein trigger(). */
  let again = false;
  /** Frühester Zeitpunkt des nächsten Abrufs, nur aus Retry-After. */
  let notBefore = 0;
  let failures = 0;
  /** @type {number | null} */
  let cursor = null;

  const jittered = () => intervalMs + (random() * 2 - 1) * jitterMs;

  /** Auch über maxBackoffMs hinaus gestreut, sonst träfen sich dort alle Clients. @param {number} ms */
  const spread = (ms) => ms + (random() * 2 - 1) * ms * BACKOFF_JITTER;

  function cancelTimer() {
    if (timer !== null) clearTimer(timer);
    timer = null;
  }

  /** Plant den nächsten Takt, nur im Zustand active. @param {number} ms */
  function plan(ms) {
    cancelTimer();
    if (mode !== 'active') return;
    timer = setTimer(() => {
      timer = null;
      run();
    }, ms);
  }

  function abort() {
    seq++;
    inflight?.abort();
    inflight = null;
  }

  /** Sofort abrufen, außer eine Retry-After-Wartezeit läuft noch. */
  function soon() {
    if (mode !== 'active') return;
    const wait = notBefore - now();
    if (wait > 0) plan(wait);
    else run();
  }

  /** Ein Fehler im Empfänger darf den Takt nicht anhalten. @template T @param {((e: T) => void) | undefined} fn @param {T} event */
  function emit(fn, event) {
    try {
      fn?.(event);
    } catch (error) {
      console.error(error);
    }
  }

  /** @param {Feed} feed */
  function succeed(feed) {
    // Ohne Cursor (prime gescheitert) ist unbekannt, was fehlt: alles neu laden.
    const reset = feed.reset === true || cursor === null;
    cursor = feed.cursor;
    failures = 0;
    notBefore = 0;
    if (feed.changes.length || reset) emit(onChanges, { changes: feed.changes, reset, cursor });
    emit(onSuccess, { cursor, at: now() });
  }

  /**
   * @param {any} error @param {boolean} priming
   * @returns {number} Wartezeit bis zum nächsten Takt
   */
  function fail(error, priming) {
    const kind = classifyError(error);
    if (kind === 'auth') {
      stop();
      return 0;
    }
    const parsed = kind === 'rate' || error?.status === 503 ? parseRetryAfter(error?.retryAfter, now()) : null;
    const retryAfterMs = parsed === null ? null : Math.min(parsed, MAX_RETRY_AFTER_MS);
    if (retryAfterMs !== null) notBefore = now() + retryAfterMs;
    // prime zählt nicht: das erste Laden der Seite meldet seine Fehler selbst.
    if (!priming) {
      failures++;
      emit(onError, { kind, retryAfterMs, failures, error });
    }
    const delay = priming ? jittered() : spread(backoffDelay(failures, { intervalMs, maxBackoffMs }));
    return Math.max(delay, notBefore - now());
  }

  /** Genau ein Abruf; ein noch laufender wird abgelöst. @returns {Promise<boolean>} Erfolg */
  async function run({ priming = false } = {}) {
    cancelTimer();
    abort();
    const mine = seq;
    const controller = new AbortController();
    inflight = controller;
    again = false;

    /** @type {Feed} */
    let feed;
    try {
      feed = await fetchChanges(priming ? undefined : cursor ?? undefined, { signal: controller.signal });
      // Antwort über das Netz: ohne Cursor und Liste ist es nicht der Feed (z. B. Portalseite).
      if (!Number.isInteger(feed?.cursor) || !Array.isArray(feed.changes)) {
        throw Object.assign(new Error('unbrauchbare Feed-Antwort'), { status: 200 });
      }
    } catch (error) {
      if (mine !== seq) return false;
      inflight = null;
      const delay = fail(error, priming);
      if (again) soon();
      else plan(delay);
      return false;
    }
    if (mine !== seq) return false;
    inflight = null;
    if (priming) {
      cursor = feed.cursor;
      emit(onSuccess, { cursor, at: now() });
    } else {
      succeed(feed);
    }
    // Ein Empfänger kann selbst schon neu abgerufen haben.
    if (mine !== seq) return true;
    if (again) soon();
    else plan(jittered());
    return true;
  }

  function stop() {
    mode = 'stopped';
    again = false;
    cancelTimer();
    abort();
  }

  return {
    /** Holt den Start-Cursor vor dem ersten Laden der Seite. */
    prime: () => run({ priming: true }),
    /** Schaltet den Takt ein bzw. hebt die Pause auf. */
    start() {
      if (mode === 'active') return;
      mode = 'active';
      if (!inflight) plan(Math.max(jittered(), notBefore - now()));
    },
    stop,
    /** Verborgener Tab: nichts Neues planen, die laufende Antwort gilt noch. */
    pause() {
      if (mode === 'stopped') return;
      mode = 'paused';
      cancelTimer();
    },
    /** Rückkehr oder wieder online: hängenden Request ersetzen und sofort nachholen. */
    wake() {
      if (mode === 'stopped') return;
      mode = 'active';
      abort();
      soon();
    },
    /** Anstoß für einen zusätzlichen Abruf. */
    trigger() {
      if (mode !== 'active') return;
      if (inflight) again = true;
      else soon();
    },
    /** "Jetzt aktualisieren": übergeht jede Wartezeit und startet den Poller nicht. */
    pollNow: () => run(),
    get cursor() {
      return cursor;
    },
    /** Automatik eingeschaltet (auch während einer Pause). */
    get running() {
      return mode !== 'stopped';
    },
    get failures() {
      return failures;
    },
  };
}
