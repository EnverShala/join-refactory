// @ts-check
// Board-Controller: Laden, granulares Re-Render, Quick-Add, Dichte (BRD-01/02/03/07/08/09).
import { h, icon } from '../ui/dom.js';
import { t } from '../app/i18n.js';
import { setDensity, readDensity } from '../app/prefs.js';
import { announce, announceQueued } from '../ui/announcer.js';
import { positionMenu } from '../ui/menu.js';
import { createDeleteQueue } from '../task/delete-queue.js';
import { reportStorageError } from '../app/storage-notice.js';
import { notify } from '../ui/notify.js';
import { renderColumn } from './render.js';
import { createMover } from './move.js';
import { wipState, wipCrossed } from './wip-logic.js';
import { emptyFilter, isFilterActive, matches } from './filter.js';


/** @param {{ repo: any, root: Document }} ctx */
export async function initBoard({ repo, root }) {
  const board = /** @type {HTMLElement} */ (root.querySelector('.board'));
  const deleteQueue = createDeleteQueue(repo);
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

  async function loadLookups() {
    columns = await repo.columns.list();
    lookups.labels = new Map((await repo.labels.list()).map((/** @type {any} */ l) => [l.id, l]));
    lookups.contacts = new Map((await repo.contacts.list()).map((/** @type {any} */ c) => [c.id, c]));
  }

  async function columnTasks(/** @type {string} */ id) {
    const all = await repo.tasks.list({ columnId: id });
    return all.filter((/** @type {any} */ tk) => !tk.archived && !deleteQueue.isHidden(tk.id))
      .sort((/** @type {any} */ a, /** @type {any} */ b) => (a.order < b.order ? -1 : a.order > b.order ? 1 : 0));
  }

  /** @param {string} [selector] Fokus-Selektor nach Re-Render */
  async function renderOne(/** @type {any} */ column, /** @type {number} */ index) {
    const tasks = await columnTasks(column.id);
    for (const [id, tk] of taskMap) if (tk.columnId === column.id) taskMap.delete(id);
    for (const tk of tasks) taskMap.set(tk.id, tk);
    const node = renderColumn(column, tasks, lookups, { index, total: columns.length });
    const wip = wipState(tasks.length, column.wipLimit);
    const prevOver = wipOver.get(column.id);
    wipOver.set(column.id, wip.over);
    // WIP-Ansage nur bei Nutzeraktion und nur an der Flanke (CUS-03, Pitfall 9).
    if (prevOver !== undefined && localPending && wipCrossed(prevOver, wip.over)) {
      queueWipAnnounce(t('column.wip.announce', { name: column.title, n: wip.count, max: wip.limit ?? 0 }));
    }
    const old = colEl(column.id);
    const hadQuick = quickColumn === column.id;
    if (old) old.replaceWith(node); else board.querySelector('.column-add') ? board.querySelector('.column-add')?.before(node) : board.append(node);
    if (hadQuick) openQuick(column.id, { focus: false });
    return node;
  }

  /** @param {string[]} [ids] */
  async function rerender(ids) {
    const active = /** @type {HTMLElement | null} */ (root.activeElement);
    const taskId = active?.closest('[data-task-id]')?.getAttribute('data-task-id');
    const wasMenuBtn = !!active?.classList.contains('card-menu-btn');
    const quickFocus = active?.closest('.quick-add') ? active.closest('section.column')?.getAttribute('data-column-id') : null;
    const targets = columns.map((c, i) => ({ c, i })).filter(({ c }) => !ids || ids.includes(c.id));
    for (const { c, i } of targets) await renderOne(c, i);
    localPending = false;
    for (const id of [...wipOver.keys()]) if (!columns.some((c) => c.id === id)) wipOver.delete(id);
    ensureAdd();
    applyFilter();
    board.removeAttribute('aria-busy');
    if (taskId) /** @type {HTMLElement | null} */ (board.querySelector(`[data-task-id="${taskId}"] ${wasMenuBtn ? '.card-menu-btn' : 'a'}`))?.focus();
    else if (quickFocus) /** @type {HTMLElement | null} */ (colEl(quickFocus)?.querySelector('.quick-add input'))?.focus();
  }

  /** @param {string} id Neueste bekannte version (sie steigt nur) */
  function getVersion(id) {
    return Math.max(taskMap.get(id)?.version ?? 0, movedVersions.get(id) ?? 0) || undefined;
  }

  const mover = createMover({
    repo, board, root, rerender, reload: () => load(), getColumns: () => columns, getVersion,
    onMoved: (task) => { movedVersions.set(task.id, task.version); taskMap.set(task.id, task); },
    focusCardOrFallback: (columnId, index) => focusCardOrFallback(columnId, index),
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
    if (board.querySelector('.column-add')) { board.append(/** @type {Element} */ (board.querySelector('.column-add'))); return; }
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
  function load() {
    if (loadP) { if (reading) reloadAgain = true; return loadP; }
    loadP = (async () => {
      await Promise.resolve();
      reading = true;
      do {
        reloadAgain = false;
        rerenderAgain = false;
        await doLoad();
      } while (reloadAgain);
      reading = false;
      if (rerenderAgain) {
        rerenderAgain = false;
        try { await rerender(); } catch (error) { console.error(error); }
      }
    })().finally(() => { loadP = null; reading = false; });
    return loadP;
  }

  async function doLoad() {
    try {
      await loadLookups();
      board.replaceChildren();
      await rerender();
    } catch (error) {
      console.error(error);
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
    const link = /** @type {HTMLAnchorElement | null} */ (target.closest('.card-task a'));
    if (link && !(/** @type {MouseEvent} */ (e)).ctrlKey && !(/** @type {MouseEvent} */ (e)).metaKey && !(/** @type {MouseEvent} */ (e)).shiftKey && (/** @type {MouseEvent} */ (e)).button === 0) {
      e.preventDefault();
      const id = /** @type {string} */ (link.closest('[data-task-id]')?.getAttribute('data-task-id'));
      root.dispatchEvent(new CustomEvent('board:open-task', { detail: { id, trigger: link } }));
    }
  });
  board.addEventListener('toggle', (e) => {
    const menu = /** @type {HTMLElement} */ (e.target);
    if (!menu.matches?.('.menu[popover]') || /** @type {ToggleEvent} */ (e).newState !== 'open') return;
    const trigger = board.querySelector(`[popovertarget="${menu.id}"]`);
    if (trigger) positionMenu(menu, trigger);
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
    if (mover.shouldDefer(e.detail)) return;
    const { entity } = e.detail;
    if (entity === 'tasks') {
      load2();
    } else if (entity === 'columns' || entity === 'labels' || entity === 'contacts') {
      load();
    }
  });
  let pending = false;
  /** @type {Promise<void> | null} Laufende load2-Neurenderings, damit settled() darauf warten kann. */
  let renderP = null;
  function load2() {
    // Synchron prüfen: Events aus dem Commit-Tick, der das Laden ausgelöst hat, liest es ohnehin mit.
    if (loadP) { if (reading) rerenderAgain = true; return; }
    if (pending) return;
    pending = true;
    const run = (async () => {
      await Promise.resolve();
      pending = false;
      if (loadP) return; // Laden aus demselben Tick rendert alles ohnehin (genau ein Neurendern).
      try { await rerender(); } catch (error) { console.error(error); }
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
      if (active && lis.length && !vis && ul) ul.append(h('li', { class: 'no-matches' }, t('board.noMatches')));
      const chip = sec.querySelector('.column-head > .chip');
      if (chip) {
        chip.querySelector('[data-of]')?.remove();
        const num = chip.firstChild;
        if (num) num.textContent = String(active ? vis : lis.length);
        if (active) chip.append(h('span', { class: 'visually-hidden', 'data-of': '' }, ` ${t('board.countOf', { total: lis.length })}`));
      }
    }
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

  await load();
  /** @param {string} id */
  function focusColumnMenu(id) {
    /** @type {HTMLElement | null} */ (board.querySelector(`[data-column-menu="${CSS.escape(id)}"]`))?.focus();
  }

  return {
    rerender, deleteQueue, handleCommitError, focusCardOrFallback, reload: load, mover, repo, getColumns: () => columns,
    getTotal: () => columns.length, focusColumnMenu, setFilter, applyFilter, isHiddenByFilter, highlightColumn, settled,
  };
}
