// @ts-check
// Gemeinsamer Verschiebe-Service: ein Schreibpfad für Zeiger, Tastatur und Menü (BRD-04/05/06, D-06/D-07).
import { t } from '../app/i18n.js';
import { announce, announceQueued } from '../ui/announcer.js';
import { fxOk } from '../ui/dom.js';
import { notify } from '../ui/notify.js';
import { toast } from '../ui/toast.js';
import { clampIndex, isSamePosition, neighborIds, resolveUndoIndex, shortTitle } from './move-logic.js';
import { createTaskQueue } from './task-queue.js';

const ID_RE = /^[\w-]+$/;

/** View Transitions nur mit Support und ohne reduzierte Bewegung (D-07). */
export function canAnimate() {
  return typeof document.startViewTransition === 'function'
    && window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
}

/**
 * Erfüllt nach dem nächsten Paint (INP): Die Karte steht schon per placeCard am Ziel, das Abgleich-Neurendern
 * der Spalten darf den Frame der Interaktion nicht verzögern. Verdeckte Seite: sofort (kein rAF im Hintergrund).
 * @returns {Promise<void>}
 */
export function afterPaint() {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame !== 'function' || document.visibilityState === 'hidden') { resolve(); return; }
    requestAnimationFrame(() => setTimeout(resolve, 0));
    // Sicherheitsnetz, falls die Seite zwischendurch verdeckt wird und rAF ausbleibt.
    setTimeout(resolve, 200);
  });
}

/**
 * @param {{ repo: any, board: HTMLElement, root: Document, rerender: (ids?: string[]) => Promise<void>, reload: () => Promise<void>,
 *   getColumns: () => any[], getVersion: (id: string) => number | undefined, onMoved: (task: any) => void,
 *   focusCardOrFallback: (columnId: string, index: number) => void, allDone?: () => boolean }} ctx
 */
export function createMover({ repo, board, root, rerender, reload, getColumns, getVersion, onMoved, focusCardOrFallback, allDone }) {
  let gestures = 0;
  let ownWrites = 0;
  let dirty = false;
  /** Aufgeschobene Spalten-, Label- oder Kontaktänderung: nach der Geste neu laden statt nur rendern (WR-01). */
  let needsLoad = false;
  /** @type {{ close(): void } | null} */
  let moveToast = null;
  /** Während einer Geste oder eines Schreibvorgangs gewähltes "Rückgängig" (D-14). */
  /** @type {(() => void) | null} */
  let pendingUndo = null;
  /** Schreibvorgänge je Karte nacheinander (SYNC-03). */
  const queue = createTaskQueue();
  /** Fehlschläge je Karte: Wartende Aufträge davor beruhen auf einem veralteten Stand und entfallen. */
  /** @type {Map<string, number>} */
  const failures = new Map();
  /** Spalten, deren Abgleich-Rerender wegen eines Folgeauftrags noch aussteht. */
  /** @type {Set<string>} */
  const stale = new Set();

  const isBusy = () => gestures > 0 || ownWrites > 0;

  /** @param {string} id */
  const listOf = (id) => (ID_RE.test(id) ? /** @type {HTMLElement | null} */ (board.querySelector(`ul.cards[data-column-id="${id}"]`)) : null);
  /** @param {string} id */
  const cardOf = (id) => (ID_RE.test(id) ? /** @type {HTMLElement | null} */ (board.querySelector(`li[data-task-id="${id}"]`)) : null);

  /** @param {string} columnId @param {string} [exceptId] @returns {string[]} */
  function cardIds(columnId, exceptId) {
    const ul = listOf(columnId);
    if (!ul) return [];
    return [...ul.querySelectorAll(':scope > li[data-task-id]:not([hidden])')]
      .map((li) => /** @type {string} */ (li.getAttribute('data-task-id')))
      .filter((id) => id !== exceptId);
  }

  /** @param {HTMLElement} li */
  function captureOrigin(li) {
    const taskId = /** @type {string} */ (li.getAttribute('data-task-id'));
    const columnId = /** @type {string} */ (li.closest('ul.cards')?.getAttribute('data-column-id'));
    const ids = cardIds(columnId, taskId);
    const all = cardIds(columnId);
    const index = all.indexOf(taskId);
    return { taskId, columnId, index, prevId: ids[index - 1] ?? null, nextId: ids[index] ?? null };
  }

  /** @param {HTMLElement} li @param {string} columnId @param {number} index */
  function placeCard(li, columnId, index) {
    const target = listOf(columnId);
    if (!target) return;
    const fromList = li.closest('ul.cards');
    const active = /** @type {HTMLElement | null} */ (root.activeElement);
    const hadFocus = !!active && li.contains(active);
    const siblings = [...target.querySelectorAll(':scope > li[data-task-id]:not([hidden])')].filter((n) => n !== li);
    const ref = siblings[index] ?? null;
    target.insertBefore(li, ref);
    target.querySelector(':scope > li.empty')?.setAttribute('hidden', '');
    if (fromList && fromList !== target && !fromList.querySelector(':scope > li[data-task-id]:not([hidden])')) {
      fromList.querySelector(':scope > li.empty')?.removeAttribute('hidden');
    }
    if (hadFocus && active) active.focus({ preventScroll: true });
  }

  /** @param {string} taskId @param {string} columnId */
  function titleOf(taskId, columnId) {
    const text = cardOf(taskId)?.querySelector('h3 a')?.textContent ?? '';
    const column = getColumns().find((c) => c.id === columnId)?.title ?? '';
    return { title: shortTitle(text), column };
  }

  /** Leerlauf: zuerst das eingereihte Undo, sonst `moveidle` melden (D-05). */
  function emitIdle() {
    if (isBusy()) return;
    const undo = pendingUndo;
    pendingUndo = null;
    undo?.();
    // Das Undo schreibt selbst: Sein Ende meldet den Leerlauf.
    if (isBusy()) return;
    board.dispatchEvent(new CustomEvent('moveidle', { bubbles: true }));
  }

  function flushDirty() {
    if (isBusy()) return;
    /** @type {Promise<void> | null} */
    let refresh = null;
    if (dirty) {
      dirty = false;
      const full = needsLoad && reload;
      needsLoad = false;
      refresh = (full ? reload() : rerender()).catch((e) => console.error(e));
    }
    // Ein eingereihtes Undo rechnet auf dem nachgezogenen Stand.
    if (refresh && pendingUndo) refresh.then(emitIdle);
    else emitIdle();
  }

  function beginGesture() { gestures++; }
  function endGesture() { gestures = Math.max(0, gestures - 1); flushDirty(); }

  /** @param {{ remote?: boolean, op?: string, entity?: string }} detail */
  function shouldDefer(detail) {
    if (!isBusy()) return false;
    if (detail?.remote === false && detail?.op === 'move' && ownWrites > 0) return true;
    dirty = true;
    if (detail?.entity && detail.entity !== 'tasks') needsLoad = true;
    return true;
  }

  /** Laufende Verschiebungen (inkl. Abgleich-Rerender nach afterPaint), damit settled() sie mit abwartet. */
  /** @type {Set<Promise<unknown>>} */
  const inflight = new Set();

  /** @type {typeof runMove} */
  function applyMove(taskId, to, opts) {
    const p = runMove(taskId, to, opts);
    inflight.add(p);
    p.finally(() => inflight.delete(p)).catch(() => {});
    return p;
  }

  const moving = () => inflight.size > 0;

  /** Erfüllt, sobald keine Verschiebung mehr läuft (Gesten ohne Schreibvorgang zählen nicht). */
  async function idle() {
    while (inflight.size) await Promise.allSettled([...inflight]);
  }

  /**
   * Rücksetzen, Meldung und Fokus nach einem abgelehnten Schreibvorgang (UI-SPEC §2).
   * @param {string} taskId @param {any} error @param {{ columnId: string, index: number }} origin
   * @param {(() => any) | undefined} onRollback
   */
  async function handleFailure(taskId, error, origin, onRollback) {
    console.error(error);
    const gone = error?.code === 'NOT_FOUND';
    const conflict = error?.code === 'CONFLICT' && error?.reason === 'version';
    stale.clear();
    // Ein Fehler beim Zurückrendern darf Meldung und Fokus nicht verhindern (WR-05).
    if (gone || conflict) {
      // Das Neuladen holt auch aufgeschobene Änderungen; ein zweites Laden danach nähme den Fokus wieder weg.
      dirty = false;
      needsLoad = false;
      await reload().catch((e) => console.error(e));
    } else await rerender().catch((e) => console.error(e));
    // Vor der Meldung: Ein neu gerenderter Dialog verwürfe den Hinweis sonst wieder.
    await onRollback?.();
    // Sitzungsablauf meldet die Anmeldung selbst (AUTH-14).
    if (error?.code !== 'UNAUTHENTICATED') {
      // Genau ein Kanal (WR-07): Toast, bei offenem Dialog der Hinweis darin.
      if (conflict) notify(t('move.error.conflict'));
      else if (gone) notify(t(error.entity === 'columns' ? 'server.gone.column' : 'server.gone.task'));
      else notify(t('move.error'));
    }
    if (gone && !cardOf(taskId)) focusCardOrFallback(origin.columnId, origin.index);
    else /** @type {HTMLElement | null} */ (cardOf(taskId)?.querySelector('a'))?.focus();
  }

  /**
   * @param {string} taskId
   * @param {{ columnId: string, index: number }} to
   * @param {{ origin: { taskId: string, columnId: string, index: number, prevId: string | null, nextId: string | null }, source: 'pointer' | 'keyboard' | 'menu' | 'undo', focus: 'link' | 'menu' | 'keep',
   *   onRollback?: () => any }} opts  onRollback läuft nach dem Neuladen und vor der Meldung
   * @returns {Promise<'moved' | 'unchanged' | 'failed'>}
   */
  async function runMove(taskId, to, { origin, source, focus, onRollback }) {
    if (!ID_RE.test(String(taskId)) || !ID_RE.test(String(to?.columnId))) return 'failed';
    const li = cardOf(taskId);
    if (!li || !listOf(to.columnId)) return 'failed';
    const { columnId } = to;
    const index = clampIndex(to.index, cardIds(columnId, taskId).length);
    const { title, column } = titleOf(taskId, columnId);

    if (isSamePosition(origin, { columnId, index })) {
      placeCard(li, origin.columnId, origin.index);
      announce(t('move.unchanged', { title, column, n: index + 1 }));
      return 'unchanged';
    }

    ownWrites++;
    try {
      const curCol = li.closest('ul.cards')?.getAttribute('data-column-id');
      const differs = curCol !== columnId || cardIds(columnId).indexOf(taskId) !== index;
      const change = () => placeCard(li, columnId, index);
      /** @type {ViewTransition | null} */
      let vt = null;
      if (differs && canAnimate()) {
        li.style.setProperty('view-transition-name', `vt-${taskId}`);
        vt = document.startViewTransition(change);
        await vt.updateCallbackDone.catch(() => {});
      } else if (differs) {
        change();
      }
      const finishVt = async () => {
        if (vt) await vt.finished.catch(() => {});
        li.style.removeProperty('view-transition-name');
      };

      const neighbors = neighborIds(cardIds(columnId, taskId), index);
      const seen = failures.get(taskId) ?? 0;
      /** @type {{ error: any } | null} */
      let failure = null;
      const sent = await queue.run(taskId, async () => {
        if ((failures.get(taskId) ?? 0) !== seen) return false;
        try {
          // version erst hier lesen: Der vorige Auftrag dieser Karte hat sie inzwischen erhöht.
          const moved = await repo.moveTask(taskId, { columnId, ...neighbors, version: getVersion(taskId) });
          if (moved) onMoved(moved);
          return true;
        } catch (error) {
          failures.set(taskId, seen + 1);
          failure = { error };
          return false;
        }
      });

      await finishVt();
      if (!sent) {
        // Ohne eigenen Fehler wurde der Auftrag verworfen; Meldung und Rücksetzen übernimmt der fehlgeschlagene.
        if (failure) await handleFailure(taskId, /** @type {{ error: any }} */ (failure).error, origin, onRollback);
        return 'failed';
      }
      await afterPaint();
      stale.add(origin.columnId).add(columnId);
      // Wartet schon der nächste Schritt dieser Karte, würde ein Rerender sie zurücksetzen.
      if (!queue.pending(taskId)) {
        const ids = [...stale];
        stale.clear();
        await rerender(ids);
      }
      const fresh = cardOf(taskId);
      if (focus === 'link') /** @type {HTMLElement | null} */ (fresh?.querySelector('a'))?.focus();
      else if (focus === 'menu') /** @type {HTMLElement | null} */ ((fresh?.querySelector('.card-menu-btn') ?? fresh?.querySelector('a')))?.focus();
      fresh?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      // Erfolgsmoment beim Erledigen; Timeout statt animationend, ohne Animation käme kein Ereignis.
      const done = source !== 'undo' && columnId !== origin.columnId && getColumns().find((c) => c.id === columnId)?.isDone;
      if (done) {
        fresh?.setAttribute('data-celebrate', '');
        setTimeout(() => fresh?.removeAttribute('data-celebrate'), 900);
      }

      const m = cardIds(columnId).length;
      if (source === 'undo') announce(t('move.undone'));
      else announce(t('move.dropped', { title, column, n: index + 1, m }));
      // Letzte offene Aufgabe erledigt: Ansage immer, Konfetti nur ohne reduzierte Bewegung und Kontrastmodi.
      if (done && allDone?.()) {
        announceQueued(t('move.allDone'));
        if (fxOk()) import('../ui/confetti.js').then((c) => c.confetti()).catch(() => {});
      }

      if (columnId !== origin.columnId && source !== 'undo') {
        moveToast?.close();
        moveToast = toast(t('move.toast', { column }), {
          actionLabel: t('move.undo'),
          onAction: () => {
            const undo = () => {
              const cur = cardOf(taskId);
              // Inzwischen gelöscht: melden statt still zu verwerfen.
              if (!cur) { notify(t('server.gone.task')); return; }
              const back = resolveUndoIndex({ prevId: origin.prevId, nextId: origin.nextId, ids: cardIds(origin.columnId, taskId) });
              applyMove(taskId, { columnId: origin.columnId, index: back }, { origin: captureOrigin(cur), source: 'undo', focus: 'link' })
                .catch((e) => console.error(e));
            };
            // Nie parallel zu Geste oder Schreibvorgang (CR-01): einreihen und danach ausführen (D-14).
            if (isBusy()) pendingUndo = undo;
            else undo();
          },
        });
      }
      return 'moved';
    } finally {
      ownWrites--;
      flushDirty();
    }
  }

  return { captureOrigin, placeCard, cardIds, applyMove, beginGesture, endGesture, isBusy, shouldDefer, moving, idle };
}
