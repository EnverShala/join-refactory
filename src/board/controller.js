// @ts-check
// Board-Controller: Laden, granulares Re-Render, Quick-Add, Dichte (BRD-01/02/03/07/08/09).
import { h } from '../ui/dom.js';
import { t } from '../app/i18n.js';
import { announce } from '../ui/announcer.js';
import { positionMenu } from '../ui/menu.js';
import { createDeleteQueue } from '../task/delete-queue.js';
import { reportStorageError } from '../app/storage-notice.js';
import { renderColumn } from './render.js';
import { createMover } from './move.js';

const DENSITY_KEY = 'join.density';

/** @param {{ repo: any, root: Document }} ctx */
export async function initBoard({ repo, root }) {
  const board = /** @type {HTMLElement} */ (root.querySelector('.board'));
  const deleteQueue = createDeleteQueue(repo);
  /** @type {any[]} */ let columns = [];
  const lookups = { labels: new Map(), contacts: new Map() };
  /** @type {string | null} */ let quickColumn = null;
  /** @type {Set<string>} */ const quickBusy = new Set();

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
    const node = renderColumn(column, await columnTasks(column.id), lookups, { index });
    const old = colEl(column.id);
    const hadQuick = quickColumn === column.id;
    if (old) old.replaceWith(node); else board.append(node);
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
    board.removeAttribute('aria-busy');
    if (taskId) /** @type {HTMLElement | null} */ (board.querySelector(`[data-task-id="${taskId}"] ${wasMenuBtn ? '.card-menu-btn' : 'a'}`))?.focus();
    else if (quickFocus) /** @type {HTMLElement | null} */ (colEl(quickFocus)?.querySelector('.quick-add input'))?.focus();
  }

  const mover = createMover({ repo, board, root, rerender, reload: () => load(), getColumns: () => columns });

  /** @param {string} columnId @param {number} index */
  function focusCardOrFallback(columnId, index) {
    const links = [...(colEl(columnId)?.querySelectorAll('ul.cards a') ?? [])];
    const target = /** @type {HTMLElement | undefined} */ (links[Math.min(index, links.length - 1)]);
    (target ?? /** @type {HTMLElement | null} */ (colEl(columnId)?.querySelector('[data-quick-open]')))?.focus();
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
        colEl(columnId)?.querySelector(`[data-task-id="${created.id}"]`)?.scrollIntoView({ block: 'nearest' });
        announce(t('quick.created', { title, column: column?.title ?? '' }));
      } catch (error) {
        reportStorageError(error);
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

  function setDensity(/** @type {string} */ value, announceIt = false) {
    const v = value === 'compact' ? 'compact' : 'comfortable';
    board.dataset.density = v;
    const radio = /** @type {HTMLInputElement | null} */ (root.querySelector(`input[name="density"][value="${v}"]`));
    if (radio) radio.checked = true;
    if (announceIt) {
      try { localStorage.setItem(DENSITY_KEY, v); } catch { /* ignorieren */ }
      announce(t('density.announce', { value: t(`density.${v}`) }));
    }
  }

  async function load() {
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
    r.addEventListener('change', (e) => setDensity(/** @type {HTMLInputElement} */ (e.target).value, true)));
  let saved = 'comfortable';
  try { saved = localStorage.getItem(DENSITY_KEY) ?? saved; } catch { /* ignorieren */ }
  setDensity(saved);

  root.addEventListener('visibilitychange', () => { if (root.visibilityState === 'hidden') deleteQueue.commit().catch(() => {}); });
  window.addEventListener('pagehide', () => { deleteQueue.commit().catch(() => {}); });

  repo.addEventListener('change', (/** @type {any} */ e) => {
    if (mover.shouldDefer(e.detail)) return;
    const { entity } = e.detail;
    if (entity === 'tasks') {
      load2();
    } else if (entity === 'columns' || entity === 'labels' || entity === 'contacts') {
      load();
    }
  });
  let pending = false;
  async function load2() {
    if (pending) return;
    pending = true;
    await Promise.resolve();
    pending = false;
    try { await rerender(); } catch (error) { console.error(error); }
  }

  await load();
  return { rerender, deleteQueue, focusCardOrFallback, reload: load, mover, repo, getColumns: () => columns };
}
