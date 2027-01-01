// @ts-check
// Board-Controller: Laden, granulares Re-Render, Quick-Add, Dichte (BRD-01/02/03/07/08/09).
import { h, icon } from '../ui/dom.js';
import { t } from '../app/i18n.js';
import { setDensity, readDensity } from '../app/prefs.js';
import { announce, announceQueued } from '../ui/announcer.js';
import { positionBeforeOpen } from '../ui/menu.js';
import { createDeleteQueue } from '../task/delete-queue.js';
import { reportStorageError } from '../app/storage-notice.js';
import { notify } from '../ui/notify.js';
import { renderColumn } from './render.js';
import { createMover } from './move.js';
import { allTasksDone } from './move-logic.js';
import { initColumnJump } from './column-jump.js';
import { wipState, wipCrossed } from './wip-logic.js';
import { emptyFilter, isFilterActive, matches } from './filter.js';


/**
 * Was eine Repository-Änderung nachzuladen verlangt. lookupOnly folgt auf ein volles Neuladen (12-IN-01).
 * @param {{ entity?: string, lookupOnly?: boolean }} detail @returns {'none' | 'tasks' | 'lookups'}
 */
export function changeAction({ entity, lookupOnly }) {
  if (lookupOnly) return 'none';
  if (entity === 'tasks') return 'tasks';
  return entity === 'columns' || entity === 'labels' || entity === 'contacts' ? 'lookups' : 'none';
}

/** @param {{ repo: any, root: Document }} ctx */
export async function initBoard({ repo, root }) {
  const board = /** @type {HTMLElement} */ (root.querySelector('.board'));
  const deleteQueue = createDeleteQueue(repo);
  const jump = initColumnJump({ nav: root.querySelector('.column-jump'), board });
  /** @type {any[]} */ let columns = [];
  const lookups = { labels: new Map(), contacts: new Map() };
  /** @type {string | null} */ let quickColumn = null;
  /** @type {Set<string>} */ const quickBusy = new Set();
  /** @type {Map<string, boolean>} */ const wipOver = new Map();
  /** Lokale Aenderung seit dem letzten Rendern (pro Batch statt globalem Letzter-Event-Flag, WR-03). */
  let localPending = false;
  /** @type {Promise<void> | null} */ let loadP = null;
  /** @type {Map<string, any>} */ const taskMap = new Map();
  /** version aus der letzten Move-Antwort je Karte; ein parallel laufendes Rendern kann noch die alte lesen. */
  /** @type {Map<string, number>} */ const movedVersions = new Map();
  let filter = emptyFilter();
  /** @type {ReturnType<typeof setTimeout> | undefined} */ let highlightTimer;

  /** Reiht die WIP-Ansage hinter der Ansage der Aktion ein, ohne sie zu verdraengen (WR-03). */
  function queueWipAnnounce(/** @type {string} */ msg) {
    announceQueued(msg);
  }

  const colEl = (/** @type {string} */ id) => /** @type {HTMLElement | null} */ (board.querySelector(`section.column[data-column-id="${id}"]`));

  /* Neuladen in zwei Phasen (D-06): erst alles holen, dann in einem synchronen Block tauschen. */
  /** Reihenfolge der Abrufe: Ein älterer Stand darf keinen neueren überschreiben. */
  let fetchSeq = 0;
  let appliedSeq = 0;
  /** Gate für fremd ausgelöste Läufe (D-05); ausdrückliche Aufrufe tauschen immer. */
  /** @type {() => boolean} */ let applyGate = () => true;
  let deferredRemote = false;
  let focusMessage = '';

  /** @param {boolean} withLookups */
  async function fetchAll(withLookups) {
    if (!withLookups) return { tasks: await repo.tasks.list(), lookupData: null };
    const [cols, labels, contacts, tasks] = await Promise.all([repo.columns.list(), repo.labels.list(), repo.contacts.list(), repo.tasks.list()]);
    return { tasks, lookupData: { columns: cols, labels, contacts } };
  }

  /** @param {any[]} tasks @returns {Map<string, any[]>} */
  function groupTasks(tasks) {
    /** @type {Map<string, any[]>} */
    const byColumn = new Map();
    for (const tk of tasks) {
      if (tk.archived || deleteQueue.isHidden(tk.id)) continue;
      const list = byColumn.get(tk.columnId);
      if (list) list.push(tk); else byColumn.set(tk.columnId, [tk]);
    }
    for (const list of byColumn.values()) list.sort((a, b) => (a.order < b.order ? -1 : a.order > b.order ? 1 : 0));
    return byColumn;
  }

  /** @param {Element | null | undefined} el */
  const inputState = (el) => {
    const input = /** @type {HTMLInputElement | null} */ (el ?? null);
    return input ? { value: input.value, start: input.selectionStart, end: input.selectionEnd } : null;
  };

  /** @param {HTMLInputElement | null | undefined} input @param {ReturnType<typeof inputState>} state */
  function restoreInput(input, state) {
    if (!input || !state) return;
    input.value = state.value;
    if (state.start !== null && state.end !== null) input.setSelectionRange(state.start, state.end);
  }

  /** Fokus-Schlüssel: Art plus id, damit das Element nach dem Tausch wiedergefunden wird. @param {HTMLElement} el */
  function focusKey(el) {
    const columnId = el.closest('section.column')?.getAttribute('data-column-id') ?? '';
    const li = el.closest('li[data-task-id]');
    if (li) {
      const cards = [...(li.parentElement?.querySelectorAll(':scope > li[data-task-id]:not([hidden])') ?? [])];
      return { kind: el.classList.contains('card-menu-btn') ? 'card-menu' : 'card-link', id: li.getAttribute('data-task-id') ?? '', columnId, index: Math.max(0, cards.indexOf(li)) };
    }
    if (el.closest('.column-add')) {
      const kind = !el.closest('.column-add-slot') ? 'column-add-button' : el.matches('input') ? 'column-add-input' : 'column-add-submit';
      return { kind, id: '', columnId: '', index: 0 };
    }
    let kind = 'column-heading';
    if (el.closest('.quick-add')) kind = el.matches('input') ? 'quick-input' : 'quick-close';
    else if (el.matches('[data-quick-open]')) kind = el.closest('.column-head') ? 'quick-open' : 'quick-open-empty';
    // Einträge im offenen Spaltenmenü führen auf dessen Auslöser zurück.
    else if (el.matches('[data-column-menu]') || el.closest('.menu')) kind = 'column-menu';
    return { kind, id: columnId, columnId, index: 0 };
  }

  /** @param {ReturnType<typeof focusKey>} key @returns {HTMLElement | null} */
  function findFocus(key) {
    const inColumn = (/** @type {string} */ sel) => /** @type {HTMLElement | null} */ (colEl(key.columnId)?.querySelector(sel) ?? null);
    const inBoard = (/** @type {string} */ sel) => /** @type {HTMLElement | null} */ (board.querySelector(sel));
    switch (key.kind) {
      case 'card-link':
      case 'card-menu': {
        const li = inBoard(`li[data-task-id="${CSS.escape(key.id)}"]`);
        return li && !li.hidden ? /** @type {HTMLElement | null} */ (li.querySelector(key.kind === 'card-menu' ? '.card-menu-btn' : 'a')) : null;
      }
      case 'column-menu': return inColumn('[data-column-menu]');
      case 'quick-open': return inColumn('.column-head [data-quick-open]');
      case 'quick-open-empty': return inColumn('.cards [data-quick-open]') ?? inColumn('.column-head [data-quick-open]');
      case 'quick-input': return inColumn('.quick-add input');
      case 'quick-close': return inColumn('[data-quick-close]');
      case 'column-add-button': return inBoard('[data-action="add-column"]');
      case 'column-add-input': return inBoard('.column-add-slot input');
      case 'column-add-submit': return inBoard('.column-add-slot button');
      default: return inColumn('.column-head h2');
    }
  }

  function snapshot() {
    const active = /** @type {HTMLElement | null} */ (root.activeElement);
    return {
      active,
      key: active && active !== board && board.contains(active) ? focusKey(active) : null,
      x: window.scrollX,
      y: window.scrollY,
      left: board.scrollLeft,
      tops: [...board.querySelectorAll('section.column')].map((sec) => ({
        id: sec.getAttribute('data-column-id') ?? '', section: sec.scrollTop, list: sec.querySelector('ul.cards')?.scrollTop ?? 0,
      })),
      quick: quickColumn ? { columnId: quickColumn, state: inputState(colEl(quickColumn)?.querySelector('.quick-add input')) } : null,
      add: inputState(board.querySelector('.column-add-slot input')),
    };
  }

  /** @param {ReturnType<typeof snapshot>} snap */
  function restoreScroll(snap) {
    board.scrollLeft = snap.left;
    for (const top of snap.tops) {
      const sec = colEl(top.id);
      if (!sec) continue;
      sec.scrollTop = top.section;
      const list = sec.querySelector('ul.cards');
      if (list) list.scrollTop = top.list;
    }
    if (window.scrollX !== snap.x || window.scrollY !== snap.y) window.scrollTo({ left: snap.x, top: snap.y, behavior: 'instant' });
  }

  /**
   * Gleiches Element wieder fokussieren; ist es verschwunden, Nachbarkarte, Spaltenüberschrift oder h1 (nie body).
   * @param {ReturnType<typeof snapshot>} snap @param {boolean} foreign Nur dann wird eine Meldung hinterlegt (D-09).
   */
  function restoreFocus({ key, active }, foreign) {
    if (!key || (active?.isConnected && root.activeElement === active)) return;
    let target = findFocus(key);
    if (!target) {
      const sec = key.columnId ? colEl(key.columnId) : null;
      const isCard = key.kind === 'card-link' || key.kind === 'card-menu';
      if (sec) {
        const links = isCard ? [...sec.querySelectorAll('ul.cards > li[data-task-id]:not([hidden]) a')] : [];
        target = /** @type {HTMLElement | null} */ (links[Math.min(key.index, links.length - 1)] ?? sec.querySelector('.column-head h2'));
        // Nur ausgeblendet (Filter) ist nicht gelöscht.
        if (foreign && isCard && !taskMap.has(key.id)) focusMessage = t('sync.focus.taskGone');
      } else {
        target = /** @type {HTMLElement | null} */ (board.querySelector('.column-head h2') ?? root.querySelector('h1'));
        if (foreign && key.columnId) focusMessage = t('sync.focus.columnGone');
      }
    }
    target?.focus({ preventScroll: true });
  }

  /**
   * Synchroner Tausch: kein await zwischen Schnappschuss und Fokus.
   * @param {Awaited<ReturnType<typeof fetchAll>>} data @param {string[] | undefined} ids Zielspalten @param {boolean} foreign
   */
  function swap({ tasks, lookupData }, ids, foreign) {
    const snap = snapshot();
    if (lookupData) {
      columns = lookupData.columns;
      lookups.labels = new Map(lookupData.labels.map((/** @type {any} */ l) => [l.id, l]));
      lookups.contacts = new Map(lookupData.contacts.map((/** @type {any} */ c) => [c.id, c]));
    }
    if (quickColumn && !columns.some((c) => c.id === quickColumn)) quickColumn = null;
    const byColumn = groupTasks(tasks);
    const targets = columns.map((c, i) => ({ c, i })).filter(({ c }) => !ids || ids.includes(c.id));
    if (!ids) taskMap.clear();
    else for (const [id, tk] of taskMap) if (ids.includes(tk.columnId)) taskMap.delete(id);
    const nodes = targets.map(({ c, i }) => {
      const list = byColumn.get(c.id) ?? [];
      for (const tk of list) taskMap.set(tk.id, tk);
      const wip = wipState(list.length, c.wipLimit);
      const prevOver = wipOver.get(c.id);
      wipOver.set(c.id, wip.over);
      // WIP-Ansage nur bei Nutzeraktion und nur an der Flanke (CUS-03, Pitfall 9).
      if (prevOver !== undefined && localPending && wipCrossed(prevOver, wip.over)) {
        queueWipAnnounce(t('column.wip.announce', { name: c.title, n: wip.count, max: wip.limit ?? 0 }));
      }
      return { id: c.id, node: renderColumn(c, list, lookups, { index: i, total: columns.length }) };
    });
    // Der vorhandene "Spalte hinzufügen"-Knoten bleibt im DOM, damit seine Eingabe erhalten bleibt.
    const add = board.querySelector('.column-add');
    if (lookupData) {
      for (const child of [...board.children]) if (child !== add) child.remove();
    }
    for (const { id, node } of nodes) {
      const old = lookupData ? null : colEl(id);
      if (old) old.replaceWith(node); else if (add) add.before(node); else board.append(node);
    }
    localPending = false;
    for (const id of [...wipOver.keys()]) if (!columns.some((c) => c.id === id)) wipOver.delete(id);
    ensureAdd();
    if (quickColumn && nodes.some((n) => n.id === quickColumn)) {
      openQuick(quickColumn, { focus: false });
      if (snap.quick?.columnId === quickColumn) restoreInput(/** @type {HTMLInputElement | null} */ (colEl(quickColumn)?.querySelector('.quick-add input')), snap.quick.state);
    }
    restoreInput(/** @type {HTMLInputElement | null} */ (board.querySelector('.column-add-slot input')), snap.add);
    applyFilter();
    board.removeAttribute('aria-busy');
    restoreScroll(snap);
    restoreFocus(snap, foreign);
    for (const id of highlights.keys()) paintHighlight(id);
  }

  /**
   * Holt den Stand und tauscht ihn ein; false, wenn das Gate den Tausch zurückgestellt hat.
   * @param {string[] | undefined} ids @param {boolean} withLookups @param {() => boolean} isGated erst beim Tausch ausgewertet
   */
  async function refresh(ids, withLookups, isGated) {
    for (;;) {
      const seq = ++fetchSeq;
      const data = await fetchAll(withLookups);
      // Inzwischen wurde ein neuerer Abruf eingetauscht: diesen Stand verwerfen und neu holen.
      if (seq < appliedSeq) continue;
      const gated = isGated();
      if (gated && !applyGate()) { deferredRemote = true; return false; }
      appliedSeq = seq;
      swap(data, ids, gated);
      if (withLookups) deferredRemote = false;
      return true;
    }
  }

  /** @param {string[]} [ids] @param {{ gated?: boolean }} [opts] */
  async function rerender(ids, { gated = false } = {}) {
    await refresh(ids, false, () => gated);
  }

  /** @param {string} id Neueste bekannte version (sie steigt nur) */
  function getVersion(id) {
    return Math.max(taskMap.get(id)?.version ?? 0, movedVersions.get(id) ?? 0) || undefined;
  }

  const mover = createMover({
    repo, board, root, rerender, reload: () => load(), getColumns: () => columns, getVersion,
    onMoved: (task) => { movedVersions.set(task.id, task.version); taskMap.set(task.id, task); },
    focusCardOrFallback: (columnId, index) => focusCardOrFallback(columnId, index),
    allDone: () => allTasksDone([...taskMap.values()].filter((tk) => !deleteQueue.isHidden(tk.id)), columns),
  });

  /** @param {string} columnId @param {number} index */
  function focusCardOrFallback(columnId, index) {
    const links = [...(colEl(columnId)?.querySelectorAll('ul.cards a') ?? [])];
    const target = /** @type {HTMLElement | undefined} */ (links[Math.min(index, links.length - 1)]);
    (target ?? /** @type {HTMLElement | null} */ (colEl(columnId)?.querySelector('[data-quick-open]')))?.focus();
  }

  /** Abgelehnter Lösch-Commit: gleiche Meldung für Toast-Pfad und visibilitychange (UI-SPEC §3). */
  async function handleCommitError(/** @type {any} */ error) {
    const code = error?.code;
    if (code === 'UNAUTHENTICATED') return;
    await rerender().catch((e) => console.error(e));
    if (code === 'NOT_FOUND') notify(t('server.gone.task'));
    else if (code === 'CONFLICT') notify(t('server.delete.conflict'));
    else reportStorageError(error);
  }

  function closeQuick({ refocus = true } = {}) {
    if (!quickColumn) return;
    const col = colEl(quickColumn);
    const plus = /** @type {HTMLElement | null} */ (col?.querySelector('.column-head [data-quick-open]'));
    col?.querySelector('.quick-slot')?.replaceChildren();
    plus?.setAttribute('aria-expanded', 'false');
    quickColumn = null;
    if (refocus) plus?.focus();
  }

  /** @param {string} columnId */
  function openQuick(columnId, { focus = true } = {}) {
    if (quickColumn && quickColumn !== columnId) closeQuick({ refocus: false });
    const col = colEl(columnId);
    if (!col) return;
    const column = columns.find((c) => c.id === columnId);
    quickColumn = columnId;
    const inputId = `quick-${columnId}`;
    const errId = `${inputId}-err`;
    const input = h('input', { type: 'text', id: inputId, name: 'title', maxlength: '120', autocomplete: 'off', 'data-quick-add': columnId });
    const err = h('p', { class: 'field-error', id: errId, hidden: true }, t('quickAdd.error'));
    const form = h('form', { class: 'quick-add', novalidate: true },
      h('label', { for: inputId }, t('quickAdd.label')), input, err,
      h('button', { type: 'button', class: 'btn', 'data-variant': 'ghost', 'data-quick-close': '' }, t('quickAdd.close')));
    // Busy-Zustand pro Spalte auf Controller-Ebene, überlebt Re-Renders (WR-07).
    if (quickBusy.has(columnId)) { /** @type {HTMLInputElement} */ (input).readOnly = true; form.setAttribute('aria-busy', 'true'); }
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (quickBusy.has(columnId)) return;
      const title = /** @type {HTMLInputElement} */ (input).value.trim();
      if (!title) {
        input.setAttribute('aria-invalid', 'true');
        input.setAttribute('aria-describedby', errId);
        err.hidden = false;
        input.focus();
        return;
      }
      input.removeAttribute('aria-invalid');
      err.hidden = true;
      quickBusy.add(columnId);
      form.setAttribute('aria-busy', 'true');
      /** @type {HTMLInputElement} */ (input).readOnly = true;
      try {
        const created = await repo.tasks.create({ title, columnId });
        /** @type {HTMLInputElement} */ (input).value = '';
        await rerender([columnId]);
        const fresh = /** @type {HTMLInputElement | null} */ (colEl(columnId)?.querySelector('.quick-add input'));
        fresh?.focus();
        if (isHiddenByFilter(created.id)) {
          announce(`${t('quick.created', { title, column: column?.title ?? '' })} ${t('board.hiddenByFilter')}`);
        } else {
          colEl(columnId)?.querySelector(`[data-task-id="${created.id}"]`)?.scrollIntoView({ block: 'nearest' });
          announce(t('quick.created', { title, column: column?.title ?? '' }));
        }
      } catch (error) {
        const err = /** @type {any} */ (error);
        if (err?.code === 'NOT_FOUND' && err.entity === 'columns') await columnGone();
        else reportStorageError(error);
      } finally {
        quickBusy.delete(columnId);
        colEl(columnId)?.querySelector('.quick-add')?.removeAttribute('aria-busy');
        const cur = /** @type {HTMLInputElement | null} */ (colEl(columnId)?.querySelector('.quick-add input'));
        if (cur) cur.readOnly = false;
      }
    });
    form.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeQuick(); } });
    col.querySelector('.quick-slot')?.replaceChildren(form);
    col.querySelector('.column-head [data-quick-open]')?.setAttribute('aria-expanded', 'true');
    if (focus) input.focus();
  }

  /** Quick-Add in eine fremd gelöschte Spalte: Das Feld verschwindet, der Fokus darf nicht auf body landen. */
  async function columnGone() {
    quickColumn = null;
    await load();
    const heading = /** @type {HTMLElement | null} */ (board.querySelector('.column-head h2') ?? root.querySelector('h1'));
    heading?.focus();
    notify(t('server.gone.column'));
  }

  function ensureAdd() {
    const add = board.querySelector('.column-add');
    // Nur umhängen, wenn nötig: Ein Umhängen nähme der Eingabe den Fokus.
    if (add) { if (add !== board.lastElementChild) board.append(add); return; }
    board.append(h('div', { class: 'column-add' },
      h('button', { type: 'button', class: 'btn', 'data-variant': 'secondary', 'data-action': 'add-column' }, icon('plus', { size: 20 }), t('column.add')),
      h('div', { class: 'column-add-slot' })));
  }

  /** Coalesced: mehrere Spalten-Events in einem Tick ergeben genau ein Neurendern (Pitfall 1). */
  /* Events, die während eines laufenden Ladens eintreffen, gehen nicht verloren (WR-01):
     Spalten-/Label-Änderungen erzwingen einen weiteren Durchlauf, Task-Änderungen ein Neurendern. */
  /* Events aus demselben Tick (ein Commit feuert alle Events synchron) liest das Laden ohnehin mit;
     erst ab Beginn des Lesens (`reading`) wird ein weiterer Durchlauf vorgemerkt. */
  let reloadAgain = false;
  let rerenderAgain = false;
  let reading = false;
  /** Der laufende Durchlauf ist nur gegated, wenn alle beteiligten Aufrufe es waren. */
  let loadGated = false;
  let firstLoad = true;
  /** @param {{ gated?: boolean }} [opts] @returns {Promise<void>} */
  function load({ gated = false } = {}) {
    if (loadP) {
      if (!gated) loadGated = false;
      if (reading) reloadAgain = true;
      return loadP;
    }
    loadGated = gated;
    loadP = (async () => {
      await Promise.resolve();
      reading = true;
      reloadAgain = false;
      rerenderAgain = false;
      await doLoad();
      // `reading` bleibt bis zum Ende gesetzt: Ein Aufruf während des Nachziehens ginge sonst verloren.
      while (reloadAgain || rerenderAgain) {
        const full = reloadAgain;
        reloadAgain = false;
        rerenderAgain = false;
        if (full) await doLoad();
        else {
          try { await refresh(undefined, false, () => loadGated); } catch (error) { console.error(error); }
        }
      }
    })().finally(() => { loadP = null; reading = false; });
    return loadP;
  }

  async function doLoad() {
    try {
      await refresh(undefined, true, () => loadGated);
    } catch (error) {
      // Servermodus, erstes Laden: boot-page zeigt den Fehler (D-20).
      if (firstLoad && repo.remote) {
        board.textContent = '';
        board.removeAttribute('aria-busy');
        throw error;
      }
      console.error(error);
      // Ein fremd ausgelöstes Nachladen zerstört das sichtbare Board nicht; retryPending() holt es nach.
      if (loadGated && !firstLoad) { deferredRemote = true; return; }
      board.replaceChildren(h('div', { class: 'error-summary', role: 'alert' }, h('p', {}, t('board.loadError')),
        h('button', { type: 'button', class: 'btn', 'data-variant': 'secondary', 'data-action': 'reload-board' }, t('board.reload'))));
      board.removeAttribute('aria-busy');
    }
  }

  board.addEventListener('click', (e) => {
    const target = /** @type {Element} */ (e.target);
    const open = target.closest('[data-quick-open]');
    if (open) {
      const id = /** @type {string} */ (open.getAttribute('data-quick-open'));
      if (quickColumn === id && open.closest('.column-head')) closeQuick(); else openQuick(id);
      return;
    }
    if (target.closest('[data-quick-close]')) { closeQuick(); return; }
    if (target.closest('[data-action="reload-board"]')) { load(); return; }
    // Gleicher Weg wie der Knopf der Filterleiste; der setzt auch den Fokus ins Suchfeld.
    if (target.closest('[data-action="reset-filter-inline"]')) { /** @type {HTMLElement | null} */ (root.querySelector('.board-toolbar [data-action="reset-filter"]'))?.click(); return; }
    const link = /** @type {HTMLAnchorElement | null} */ (target.closest('.card-task a'));
    if (link && !(/** @type {MouseEvent} */ (e)).ctrlKey && !(/** @type {MouseEvent} */ (e)).metaKey && !(/** @type {MouseEvent} */ (e)).shiftKey && (/** @type {MouseEvent} */ (e)).button === 0) {
      e.preventDefault();
      const id = /** @type {string} */ (link.closest('[data-task-id]')?.getAttribute('data-task-id'));
      root.dispatchEvent(new CustomEvent('board:open-task', { detail: { id, trigger: link } }));
    }
  });
  board.addEventListener('beforetoggle', (e) => {
    const menu = /** @type {HTMLElement} */ (e.target);
    if (menu.matches?.('.menu[popover]')) positionBeforeOpen(e, board.querySelector(`[popovertarget="${menu.id}"]`));
  }, true);
  board.addEventListener('toggle', (e) => {
    const menu = /** @type {HTMLElement} */ (e.target);
    if (!menu.matches?.('.menu[popover]') || /** @type {ToggleEvent} */ (e).newState !== 'open') return;
    /** @type {HTMLElement | null} */ (menu.querySelector('.menu-item'))?.focus();
  }, true);

  root.querySelectorAll('input[name="density"]').forEach((r) =>
    r.addEventListener('change', (e) => {
      const v = /** @type {HTMLInputElement} */ (e.target).value;
      setDensity(v, { persist: true });
      announce(t('density.announce', { value: t(`density.${readDensity()}`) }));
    }));
  setDensity(readDensity());

  root.addEventListener('visibilitychange', () => { if (root.visibilityState === 'hidden') deleteQueue.commit().catch(handleCommitError); });
  window.addEventListener('pagehide', () => { deleteQueue.commit().catch(() => {}); });

  repo.addEventListener('change', (/** @type {any} */ e) => {
    if (!e.detail.remote) localPending = true;
    const action = changeAction(e.detail);
    if (action === 'none' || mover.shouldDefer(e.detail)) return;
    // Fremde Änderungen (auch gebündelt mit `ids`) respektieren das Gate, eigene nicht.
    const opts = e.detail.remote === true ? { gated: true } : {};
    if (action === 'tasks') load2(opts);
    else load(opts).catch((error) => console.error(error));
  });
  let pending = false;
  let pendingGated = false;
  /** @type {Promise<void> | null} Laufende load2-Neurenderings, damit settled() darauf warten kann. */
  let renderP = null;
  /** @param {{ gated?: boolean }} [opts] */
  function load2({ gated = false } = {}) {
    // Synchron prüfen: Events aus dem Commit-Tick, der das Laden ausgelöst hat, liest es ohnehin mit.
    if (loadP) {
      if (!gated) loadGated = false;
      if (reading) rerenderAgain = true;
      return;
    }
    if (pending) { if (!gated) pendingGated = false; return; }
    pending = true;
    pendingGated = gated;
    const run = (async () => {
      await Promise.resolve();
      pending = false;
      const onlyRemote = pendingGated;
      // Laden aus demselben Tick rendert alles ohnehin (genau ein Neurendern).
      if (loadP) { if (!onlyRemote) loadGated = false; return; }
      try { await rerender(undefined, { gated: onlyRemote }); } catch (error) {
        console.error(error);
        if (onlyRemote) deferredRemote = true;
      }
    })();
    // Ein noch laufendes früheres Neurendern bleibt mit erfasst.
    const all = renderP ? Promise.all([renderP, run]).then(() => {}) : run;
    renderP = all;
    all.finally(() => { if (renderP === all) renderP = null; });
  }

  /** Erfüllt, wenn Laden, Neurendern und laufende Verschiebungen (Abgleich nach dem Paint) abgeschlossen sind. */
  async function settled() {
    await Promise.resolve();
    // Schleife: Während des Wartens kann ein weiteres Laden, Neurendern oder Verschieben beginnen.
    for (;;) {
      if (loadP || renderP) await (loadP ?? renderP)?.catch(() => {});
      else if (mover.moving()) await mover.idle();
      else break;
    }
  }


  /** @param {string} id */
  function isHiddenByFilter(id) {
    const tk = taskMap.get(id);
    if (!tk || !isFilterActive(filter)) return false;
    return !matches(tk, filter, { now: new Date(), doneIds: doneColumnIds() });
  }

  function doneColumnIds() {
    return new Set(columns.filter((c) => c.isDone).map((c) => c.id));
  }

  /** Blendet nicht passende Karten per hidden aus, ohne neu zu rendern (FLT-01). */
  function applyFilter() {
    const active = isFilterActive(filter);
    const doneIds = doneColumnIds();
    const now = new Date();
    let visible = 0;
    let total = 0;
    for (const sec of board.querySelectorAll('section.column')) {
      const lis = [...sec.querySelectorAll('ul.cards > li[data-task-id]')];
      let vis = 0;
      for (const li of lis) {
        const tk = taskMap.get(/** @type {string} */ (li.getAttribute('data-task-id')));
        const show = !active || !tk || matches(tk, filter, { now, doneIds });
        /** @type {HTMLElement} */ (li).hidden = !show;
        if (show) vis++;
      }
      visible += vis;
      total += lis.length;
      const ul = sec.querySelector('ul.cards');
      ul?.querySelector(':scope > li.no-matches')?.remove();
      if (active && lis.length && !vis && ul) ul.append(h('li', { class: 'no-matches' }, icon('illu-search', { size: 64 }),
        h('p', { class: 'no-matches-text' }, t('board.noMatches')),
        h('button', { type: 'button', class: 'btn', 'data-variant': 'ghost', 'data-action': 'reset-filter-inline' }, t('filter.reset'))));
      const chip = sec.querySelector('.column-head > .chip');
      if (chip) {
        chip.querySelector('[data-of]')?.remove();
        const num = chip.firstChild;
        if (num) num.textContent = String(active ? vis : lis.length);
        if (active) chip.append(h('span', { class: 'visually-hidden', 'data-of': '' }, ` ${t('board.countOf', { total: lis.length })}`));
      }
    }
    jump?.sync();
    const detail = { visible, total };
    root.dispatchEvent(new CustomEvent('board:filtered', { detail }));
    return detail;
  }

  /** @param {any} f */
  function setFilter(f) {
    filter = f;
    return applyFilter();
  }

  /** @param {string} id */
  function highlightColumn(id) {
    const sec = colEl(id);
    if (!sec) return;
    sec.scrollIntoView({ inline: 'center', block: 'nearest' });
    sec.setAttribute('data-highlight', '');
    clearTimeout(highlightTimer);
    highlightTimer = setTimeout(() => sec.removeAttribute('data-highlight'), 3000);
  }

  /** Führt ein vom Gate zurückgestelltes fremdes Laden aus. */
  async function retryPending() {
    if (!deferredRemote) return;
    deferredRemote = false;
    await load({ gated: true });
  }

  /** @param {() => boolean} fn */
  function setApplyGate(fn) { applyGate = fn; }

  /* Fremde Änderungen kurz hervorheben (D-08); je Karte ein Timer, ohne Scrollen. */
  /** @type {Map<string, ReturnType<typeof setTimeout>>} */
  const highlights = new Map();
  const cardBox = (/** @type {string} */ id) => board.querySelector(`li[data-task-id="${CSS.escape(id)}"] .card-task`);

  /** Auch nach jedem Tausch: Der neue Knoten trägt die Klasse noch nicht. @param {string} id */
  function paintHighlight(id) {
    if (!isHiddenByFilter(id)) cardBox(id)?.classList.add('is-remote-changed');
  }

  /** @param {string[]} ids @param {number} [ms] */
  function highlightRemote(ids, ms = 2000) {
    for (const id of ids) {
      clearTimeout(highlights.get(id));
      highlights.set(id, setTimeout(() => {
        highlights.delete(id);
        cardBox(id)?.classList.remove('is-remote-changed');
      }, ms));
      paintHighlight(id);
    }
  }

  function takeFocusMessage() {
    const message = focusMessage;
    focusMessage = '';
    return message;
  }

  await load();
  firstLoad = false;
  /** @param {string} id */
  function focusColumnMenu(id) {
    /** @type {HTMLElement | null} */ (board.querySelector(`[data-column-menu="${CSS.escape(id)}"]`))?.focus();
  }

  return {
    rerender, deleteQueue, handleCommitError, focusCardOrFallback, reload: () => load(), mover, repo, getColumns: () => columns,
    getTotal: () => columns.length, focusColumnMenu, setFilter, applyFilter, isHiddenByFilter, highlightColumn, settled,
    retryPending, takeFocusMessage, setApplyGate, highlightRemote,
    reloadAll: (/** @type {{ gated?: boolean }} */ opts) => load(opts),
  };
}
