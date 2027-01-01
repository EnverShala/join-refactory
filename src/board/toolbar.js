// @ts-check
// Board-Toolbar: Suche, Filter-Chips, URL-Zustand, Trefferansage (FLT-01..03, D-04).
import { h, icon } from '../ui/dom.js';
import { t, plural } from '../app/i18n.js';
import { positionBeforeOpen } from '../ui/menu.js';
import { announceDebounced } from '../ui/announcer.js';
import { emptyFilter, isFilterActive, parseQuery, serializeQuery } from './filter.js';
import { PRIORITIES } from '../data/schema.js';

const CATS = /** @type {const} */ (['assignee', 'label', 'priority', 'due']);
const DUE = ['overdue', 'today', 'week', 'none'];

/** Höhe der klebenden Filterleiste für scroll-padding (shell.css), auch wenn sie umbricht (2.4.11). */
function trackHeight(/** @type {HTMLElement} */ bar) {
  if (typeof ResizeObserver === 'undefined') return;
  new ResizeObserver(() => document.documentElement.style.setProperty('--bar-h', `${bar.offsetHeight}px`)).observe(bar);
}

/** @param {{ repo: any, controller: any, root?: Document }} ctx */
export function initToolbar({ repo, controller, root = document }) {
  const bar = /** @type {HTMLElement} */ (root.querySelector('.board-toolbar'));
  trackHeight(bar);
  const input = /** @type {HTMLInputElement} */ (root.getElementById('board-search'));
  const resetBtn = /** @type {HTMLElement} */ (bar.querySelector('[data-action="reset-filter"]'));
  const result = /** @type {HTMLElement} */ (bar.querySelector('.filter-result'));
  const chips = /** @type {Record<string, HTMLElement>} */ ({});
  for (const c of CATS) chips[c] = /** @type {HTMLElement} */ (bar.querySelector(`[popovertarget="filter-${c}"]`));
  const pops = /** @type {Record<string, HTMLElement>} */ ({});
  for (const c of CATS) pops[c] = /** @type {HTMLElement} */ (root.getElementById(`filter-${c}`));

  let filter = emptyFilter();
  /** @type {{ labels: any[], contacts: any[] }} */
  let data = { labels: [], contacts: [] };
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  let lastCount = /** @type {{ visible: number, total: number } | null} */ (null);

  const catLabel = (/** @type {string} */ c) => t(`filter.${c}`);

  function search() { return location.pathname + serializeQuery(filter, location.search); }

  function fieldset(/** @type {string} */ cat, /** @type {{ value: string, node: Node | string }[]} */ options, /** @type {'checkbox' | 'radio'} */ type) {
    const sel = new Set(cat === 'due' ? (filter.due ? [filter.due] : []) : /** @type {string[]} */ (filter[cat]));
    const rows = options.map((o) => h('label', { class: 'filter-option' },
      h('input', { type, name: `f-${cat}`, value: o.value, checked: sel.has(o.value) ? true : null }), h('span', {}, o.node)));
    if (type === 'radio') {
      rows.unshift(h('label', { class: 'filter-option' },
        h('input', { type, name: `f-${cat}`, value: '', checked: sel.size ? null : true }), h('span', {}, t('filter.all'))));
    }
    return h('fieldset', {}, h('legend', { class: 'visually-hidden' }, catLabel(cat)), ...rows);
  }

  function buildOptions() {
    const collator = new Intl.Collator('de');
    const contacts = [...data.contacts].sort((a, b) => collator.compare(a.name, b.name));
    pops.assignee.replaceChildren(fieldset('assignee', [
      ...contacts.map((c) => ({ value: c.id, node: c.name })),
      { value: 'none', node: t('filter.assignee.none') }], 'checkbox'));
    pops.label.replaceChildren(fieldset('label', data.labels.map((l) => ({
      value: l.id, node: h('span', { class: 'label-pill', 'data-color': l.color }, l.name) })), 'checkbox'));
    pops.priority.replaceChildren(fieldset('priority', PRIORITIES.map((p) => ({ value: p, node: t(`priority.${p}`) })), 'checkbox'));
    pops.due.replaceChildren(fieldset('due', DUE.map((d) => ({ value: d, node: t(`filter.due.${d}`) })), 'radio'));
  }

  function syncChips() {
    for (const c of CATS) {
      const n = c === 'due' ? (filter.due ? 1 : 0) : /** @type {string[]} */ (filter[c]).length;
      const chip = chips[c];
      chip.replaceChildren(...(n ? [icon('check', { size: 16 })] : []),
        h('span', {}, n ? t('filter.activeCount', { name: catLabel(c), n }) : catLabel(c)));
      chip.toggleAttribute('data-active', n > 0);
    }
    resetBtn.hidden = !isFilterActive(filter);
  }

  function syncUi() {
    input.value = filter.q;
    buildOptions();
    syncChips();
  }

  function readPopovers() {
    const next = { ...filter, assignee: /** @type {string[]} */ ([]), label: /** @type {string[]} */ ([]), priority: /** @type {string[]} */ ([]) };
    for (const c of /** @type {const} */ (['assignee', 'label', 'priority'])) {
      next[c] = [...pops[c].querySelectorAll('input:checked')].map((i) => /** @type {HTMLInputElement} */ (i).value);
    }
    const due = /** @type {HTMLInputElement | null} */ (pops.due.querySelector('input:checked'))?.value ?? '';
    next.due = /** @type {any} */ (due);
    return next;
  }

  function updateResult() {
    if (!lastCount) return;
    const { visible } = lastCount;
    const active = isFilterActive(filter);
    result.textContent = !active ? '' : visible ? plural('filter.found', visible) : t('board.filteredEmpty');
    // Nur ansagen, wenn der Filter selbst geändert wurde; sonst würden Aktionsansagen
    // (verschoben, umbenannt …) bei jedem Neurendern überschrieben (WR-02, WCAG 4.1.3).
    if (active && filterChanged) announceDebounced(visible ? plural('filter.found', visible) : t('filter.none'), {}, 500);
  }

  let filterChanged = false;
  function apply() {
    filterChanged = true;
    try { controller.setFilter(filter); } finally { filterChanged = false; }
    syncChips();
  }

  root.addEventListener('board:filtered', (e) => {
    lastCount = /** @type {CustomEvent} */ (e).detail;
    updateResult();
  });

  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      filter = { ...filter, q: input.value.trim().slice(0, 100) };
      history.replaceState(null, '', search());
      apply();
    }, 200);
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });

  bar.addEventListener('change', (e) => {
    if (!/** @type {Element} */ (e.target).closest('.filter-popover')) return;
    filter = readPopovers();
    history.pushState(null, '', search());
    apply();
  });

  bar.addEventListener('beforetoggle', (e) => {
    const menu = /** @type {HTMLElement} */ (e.target);
    if (menu.matches?.('.filter-popover')) positionBeforeOpen(e, bar.querySelector(`[popovertarget="${menu.id}"]`));
  }, true);
  bar.addEventListener('toggle', (e) => {
    const menu = /** @type {HTMLElement} */ (e.target);
    if (!menu.matches?.('.filter-popover') || /** @type {ToggleEvent} */ (e).newState !== 'open') return;
    /** @type {HTMLElement | null} */ (menu.querySelector('input:checked') ?? menu.querySelector('input'))?.focus();
  }, true);

  resetBtn.addEventListener('click', () => {
    clearTimeout(timer);
    filter = { ...emptyFilter(), column: filter.column };
    syncUi();
    history.pushState(null, '', search());
    apply();
    input.focus();
  });

  /** @param {{ initial?: boolean }} [opts] */
  function fromUrl({ initial = false } = {}) {
    const parsed = parseQuery(location.search);
    const labelIds = new Set(data.labels.map((l) => l.id));
    const contactIds = new Set(data.contacts.map((c) => c.id));
    parsed.label = parsed.label.filter((id) => labelIds.has(id));
    parsed.assignee = parsed.assignee.filter((id) => id === 'none' || contactIds.has(id));
    filter = parsed;
    syncUi();
    apply();
    if (initial && parsed.column) controller.highlightColumn(parsed.column);
  }
  window.addEventListener('popstate', () => fromUrl());

  async function loadData() {
    data = { labels: await repo.labels.list(), contacts: await repo.contacts.list() };
  }

  repo.addEventListener('change', (/** @type {any} */ e) => {
    const { entity } = e.detail;
    if (entity !== 'labels' && entity !== 'contacts') return;
    loadData().then(() => {
      filter = { ...filter, label: filter.label.filter((id) => data.labels.some((l) => l.id === id)),
        assignee: filter.assignee.filter((id) => id === 'none' || data.contacts.some((c) => c.id === id)) };
      buildOptions();
      syncChips();
      apply();
    }).catch((err) => console.error(err));
  });

  const ready = loadData().then(() => {
    fromUrl({ initial: true });
    const p = new URLSearchParams(location.search);
    if (p.get('focus') === 'search') {
      input.focus();
      p.delete('focus');
      const s = p.toString();
      history.replaceState(null, '', location.pathname + (s ? `?${s}` : ''));
    }
  });
  return { ready, getFilter: () => filter };
}
