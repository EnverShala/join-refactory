// @ts-check
// Verdrahtet Änderungs-Feed, Poller und Seite: puffern, bei freiem Gate übernehmen, hervorheben,
// gesammelt ansagen und den Verbindungszustand melden. Nur im Servermodus per import() geladen.
import { createPoller, classifyError } from '../data/poller.js';
import { createChangeBuffer, createAnnounceThrottle, composeAnnouncement } from './sync-logic.js';
import { announce, announceQueued } from '../ui/announcer.js';
import { t, plural } from './i18n.js';

/** Werte aus dem Feed, die der Client kennt; alles andere wird ignoriert (T-12-27). */
const ENTITIES = ['tasks', 'columns', 'labels', 'contacts'];
/** Was auf der Seite sichtbar ist und deshalb in der Sammelansage zählt. */
const COUNTED = { board: ENTITIES, contacts: ['contacts'], dashboard: ['tasks', 'columns'] };
/** Hauptentität der Seite, deren Elemente hervorgehoben werden (D-08). */
const HIGHLIGHTED = { board: 'tasks', contacts: 'contacts', dashboard: '' };
const TEXT_INPUTS = ['text', 'search', 'email', 'tel', 'url', 'date', 'number', 'password'];

/**
 * @typedef {{
 *   reloadAll: (opts?: { gated?: boolean }) => Promise<any>,
 *   highlightRemote?: (ids: string[]) => void,
 *   takeFocusMessage?: () => string,
 *   setApplyGate?: (fn: () => boolean) => void,
 *   retryPending?: () => Promise<void>,
 *   settled?: () => Promise<any>,
 *   isBusy?: () => boolean,
 * }} SyncView
 * @typedef {'ok' | 'offline' | 'server' | 'rate'} SyncState
 * @typedef {Map<string, { ids: string[], deleted: string[] }>} ByEntity
 */

/**
 * @param {{ repo: any, scope: 'board' | 'contacts' | 'dashboard', doc?: Document, win?: Window, now?: () => number }} options
 */
export function createSync({ repo, scope, doc = document, win = window, now = Date.now }) {
  const sync = new EventTarget();
  const buffer = createChangeBuffer();
  let throttle = createAnnounceThrottle({ now });
  /** @type {SyncView | null} */
  let view = null;
  let enabled = true;
  /** Ungelesene Runde im Puffer (auch ein reset ohne Änderungen). */
  let buffered = false;
  let refreshing = false;
  /** Die Seite hat einen Tausch zurückgestellt: noch nichts hervorheben oder ansagen. */
  let deferred = false;
  /** Übernommen, aber noch nicht hervorgehoben bzw. angesagt. */
  /** @type {Set<string>} */ const highlightIds = new Set();
  /** @type {Set<string>} */ const announceKeys = new Set();
  let unannounced = false;
  /** @type {ReturnType<typeof setTimeout> | undefined} */ let announceTimer;
  let scheduled = false;

  /** @type {SyncState} */ let state = 'ok';
  /** @type {number | null} */ let retryAfterMs = null;
  /** @type {number | null} */ let lastSuccess = null;
  /** @type {{ kind: SyncState, retryAfterMs: number | null } | null} */ let lastError = null;

  const emit = (/** @type {string} */ type, /** @type {any} */ detail) => sync.dispatchEvent(new CustomEvent(type, { detail }));
  const status = () => ({ state, retryAfterMs, lastSuccess });

  /** @param {SyncState} next @param {number | null} [wait] */
  function setState(next, wait = null) {
    // Eine neue Retry-After-Zeit ersetzt die alte, auch bei unverändertem Zustand.
    if (next === state && wait === null) return;
    state = next;
    retryAfterMs = wait;
    emit('status', { ...status(), restored: next === 'ok' });
  }

  /** Ohne Netz laut Browser zählt das vor allem anderen (offline vor rate vor server). */
  const effective = (/** @type {SyncState} */ kind) => (win.navigator?.onLine === false ? 'offline' : kind);

  const poller = createPoller({
    fetchChanges: (since, o) => repo.changes(since, o),
    onChanges: ({ changes, reset }) => {
      const known = changes.filter((c) => ENTITIES.includes(c.entity));
      // Offene Dialoge erfahren sofort davon, unabhängig vom Gate (D-07).
      notifyDialogs(known, reset);
      buffer.add({ changes: known, reset });
      buffered = true;
      schedule();
    },
    onError: ({ kind, retryAfterMs: wait, failures }) => {
      lastError = { kind, retryAfterMs: wait };
      if (kind === 'rate' || failures >= 2) setState(effective(kind), wait);
    },
    onSuccess: ({ at }) => {
      lastSuccess = at;
      emit('success', { at });
      setState('ok');
      schedule();
    },
  });

  /** @param {Array<{ entity: string, id: string, op: string }>} changes @param {boolean} reset */
  function notifyDialogs(changes, reset) {
    const send = (/** @type {any} */ detail) => repo.dispatchEvent(new CustomEvent('remotechange', { detail }));
    if (reset) {
      for (const entity of ['tasks', 'contacts']) send({ entity, ids: [], deleted: [], reset: true });
      return;
    }
    for (const entity of ENTITIES) {
      const own = changes.filter((c) => c.entity === entity);
      if (!own.length) continue;
      send({ entity, ids: own.filter((c) => c.op !== 'delete').map((c) => c.id), deleted: own.filter((c) => c.op === 'delete').map((c) => c.id) });
    }
  }

  /** Alles, was einen Tausch gerade stören würde (D-05). */
  function isClosed() {
    if (view?.isBusy?.()) return true;
    let modal;
    try { modal = doc.querySelector('dialog:modal'); } catch { modal = doc.querySelector('dialog[open]'); }
    if (modal) return true;
    const active = /** @type {HTMLInputElement | null} */ (doc.activeElement);
    const tag = active?.tagName;
    if (tag === 'TEXTAREA' || tag === 'SELECT' || (tag === 'INPUT' && TEXT_INPUTS.includes(active?.type ?? ''))) return true;
    try {
      // Das eigene Sync-Menü sperrt nicht.
      return [...doc.querySelectorAll(':popover-open')].some((el) => !el.matches('#sync-menu'));
    } catch { return false; }
  }

  /**
   * Einzige Stelle, die fremde Änderungen an die Seite meldet: höchstens ein Ereignis je Entität.
   * lookupOnly: Die Seite ist schon neu geladen, nur Nachschlagetabellen ziehen noch nach.
   * @param {ByEntity} byEntity @param {{ lookupOnly?: boolean }} [opts]
   */
  function emitChanges(byEntity, { lookupOnly = false } = {}) {
    for (const [entity, { ids, deleted }] of byEntity) {
      repo.dispatchEvent(new CustomEvent('change', { detail: { entity, op: ids.length ? 'update' : 'delete', ids: [...ids, ...deleted], remote: true, lookupOnly } }));
    }
  }

  /** Nach einem vollen Neuladen ziehen auch Filteroptionen und Nachschlagetabellen nach. @returns {ByEntity} */
  const lookupEntities = () => new Map(['labels', 'contacts'].map((e) => [e, { ids: [], deleted: [] }]));

  /** @param {ByEntity} byEntity */
  function collect(byEntity) {
    for (const [entity, { ids, deleted }] of byEntity) {
      if (entity === HIGHLIGHTED[scope]) for (const id of ids) highlightIds.add(id);
      if (COUNTED[scope].includes(entity)) for (const id of [...ids, ...deleted]) announceKeys.add(`${entity}:${id}`);
    }
  }

  async function tryApply() {
    if (!view || refreshing || !buffered || isClosed()) return;
    const batch = buffer.take();
    buffered = false;
    if (batch.reset) {
      try {
        await view.reloadAll({ gated: true });
      } catch (error) {
        // Der nächste Takt versucht das Neuladen erneut.
        buffer.add({ changes: [], reset: true });
        buffered = true;
        throw error;
      }
      emitChanges(lookupEntities(), { lookupOnly: true });
    } else emitChanges(batch.byEntity);
    collect(batch.byEntity);
  }

  /** Hervorheben und ansagen, sobald die Seite wirklich getauscht hat. */
  async function present() {
    await view?.settled?.();
    if (!view || deferred || refreshing) return;
    if (highlightIds.size) view.highlightRemote?.([...highlightIds]);
    highlightIds.clear();
    if (announceKeys.size) {
      throttle.record([...announceKeys]);
      unannounced = true;
      announceKeys.clear();
    }
    flushAnnounce(view.takeFocusMessage?.() ?? '');
  }

  /** Höchstens eine Sammelansage je Abstand; eine Fokusmeldung wartet nicht (D-09). @param {string} focusMessage */
  function flushAnnounce(focusMessage) {
    clearTimeout(announceTimer);
    const count = throttle.flush();
    if (count) unannounced = false;
    const text = composeAnnouncement({ focusMessage, count, scope, plural });
    if (text) announceQueued(text);
    if (unannounced) announceTimer = setTimeout(schedule, throttle.waitMs());
  }

  async function check() {
    if (!view || refreshing || isClosed()) return;
    try {
      deferred = false;
      await view.retryPending?.();
      await tryApply();
      await present();
    } catch (error) {
      console.error(error);
    }
  }

  /** Erst nach dem laufenden Ereignis prüfen: Der Fokus ist dann schon weitergezogen. */
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => { scheduled = false; check(); }, 0);
  }

  /** Takt ein; im verborgenen Tab nur pausiert, ohne Abruf (D-02). */
  function startPoller() {
    poller.start();
    if (doc.visibilityState === 'hidden') poller.pause();
  }

  function bindEnvironment() {
    for (const type of ['close', 'toggle', 'focusout', 'moveidle']) doc.addEventListener(type, schedule, true);
    doc.addEventListener('visibilitychange', () => {
      if (doc.visibilityState === 'hidden') poller.pause();
      else poller.wake();
    });
    win.addEventListener('focus', () => poller.trigger());
    win.addEventListener('online', () => {
      // Ohne Automatik käme kein Abruf, der den Zustand aufhebt.
      if (!enabled && state === 'offline') setState('ok');
      poller.wake();
    });
    win.addEventListener('offline', () => setState('offline'));
    win.addEventListener('pageshow', (e) => { if (/** @type {PageTransitionEvent} */ (e).persisted) poller.wake(); });
    win.addEventListener('pagehide', () => poller.pause());
    repo.addEventListener('closed', () => poller.stop());
  }

  async function refreshNow() {
    refreshing = true;
    lastError = null;
    clearTimeout(announceTimer);
    try {
      let polled = await poller.pollNow();
      // Ohne Fehler false: ein wake() hat den Abruf abgelöst. Einmal nachholen, sonst endete es still.
      if (!polled && !lastError) polled = await poller.pollNow();
      const error = /** @type {{ kind: SyncState, retryAfterMs: number | null } | null} */ (lastError);
      if (!polled && error) {
        // "Jetzt aktualisieren" meldet den Fehler sofort, ohne Zwei-Fehler-Schwelle.
        // Bei "rate" hat onError den Zustand samt Wartezeit schon gemeldet.
        if (effective(error.kind) !== state) setState(effective(error.kind), error.retryAfterMs);
        return false;
      }
      // Auch nach erneuter Ablösung wird neu geladen; scheitert das, meldet es der Zweig unten.
      const batch = buffer.take();
      buffered = false;
      try {
        await view?.reloadAll();
      } catch (error) {
        console.error(error);
        buffer.add({ changes: [], reset: true });
        buffered = true;
        const kind = classifyError(error);
        if (kind !== 'auth') setState(effective(kind));
        return false;
      }
      emitChanges(lookupEntities(), { lookupOnly: true });
      notifyDialogs([], true);
      await view?.settled?.();
      const ids = [...new Set([...highlightIds, ...(batch.byEntity.get(HIGHLIGHTED[scope])?.ids ?? [])])];
      if (ids.length) view?.highlightRemote?.(ids);
      highlightIds.clear();
      // Die eine Ansage ersetzt die Sammelansage; deren Sperre beginnt hier neu.
      announceKeys.clear();
      unannounced = false;
      throttle = createAnnounceThrottle({ now });
      throttle.record(['refresh']);
      throttle.flush();
      announce([view?.takeFocusMessage?.(), t('sync.announce.refreshed')].filter(Boolean).join(' '));
      return true;
    } finally {
      refreshing = false;
      schedule();
    }
  }

  /** @type {Promise<boolean> | null} */
  let refreshP = null;

  return Object.defineProperties(Object.assign(sync, {
    /** Start-Cursor vor dem ersten Laden der Seitendaten (D-03). */
    prime: async () => { await poller.prime(); },
    /** @param {SyncView} next */
    attach(next) {
      view = next;
      view.setApplyGate?.(() => {
        if (!isClosed()) return true;
        deferred = true;
        return false;
      });
      bindEnvironment();
      if (enabled) startPoller();
    },
    /**
     * Lädt alles neu, unabhängig von Gate und Automatik (D-20).
     * true: neu geladen und angesagt. false: gescheitert, der Zustand steht in `status`
     * (bei abgelaufener Sitzung übernimmt die Umleitung).
     * @returns {Promise<boolean>}
     */
    refresh() {
      refreshP ??= refreshNow().finally(() => { refreshP = null; });
      return refreshP;
    },
    /** Automatische Aktualisierung an oder aus (D-19). @param {boolean} on */
    setEnabled(on) {
      if (on === enabled) return;
      enabled = on;
      if (!on) poller.stop();
      else if (view) {
        startPoller();
        poller.trigger();
      }
      emit('enabledchange', { enabled });
    },
    stop: () => poller.stop(),
  }), {
    enabled: { get: () => enabled },
    status: { get: status },
  });
}
