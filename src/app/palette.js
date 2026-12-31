// @ts-check
// Command Palette (CMD-01, CMD-02): ARIA-1.2-Combobox in einem modalen <dialog>.
import { h, icon } from '../ui/dom.js';
import { openDialog } from '../ui/dialog.js';
import { t, plural, getLocale, setLocale } from './i18n.js';
import { setTheme, currentThemeChoice } from './prefs.js';
import { fuzzyFilter } from './fuzzy.js';
import { openPageRepository } from './page-repo.js';
import { isUuid } from '../data/schema.js';

const MAX_TASKS = 8;
/** Feste Whitelist interner Ziele (T-06-26). */
const PATHS = { dashboard: '/dashboard', board: '/board', contacts: '/contacts', settings: '/settings' };

/**
 * @typedef {{ id: string, group: 'actions' | 'navigation' | 'appearance' | 'tasks', title: string, extra?: string, kbd?: string, run: () => void }} Entry
 */

const prefersDark = () => globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches === true;

/**
 * @param {{ account: { id: string, mode?: string }, root?: Document }} opts
 * @returns {{ open(trigger?: HTMLElement): Promise<void>, close(): void, isOpen(): boolean }}
 */
export function initPalette({ account, root = document }) {
  const header = root.querySelector('header.app-header');
  const userBtn = header?.querySelector('button[popovertarget="user-menu"]');
  if (header && !header.querySelector('[data-action="open-palette"]')) {
    const btn = h('button', {
      type: 'button', class: 'btn', 'data-variant': 'ghost', 'data-action': 'open-palette',
      'aria-label': t('palette.open'), 'aria-keyshortcuts': 'Control+K Meta+K',
    }, icon('command', { size: 20 }));
    if (userBtn) header.insertBefore(btn, userBtn);
    else header.append(btn);
    root.addEventListener('localechange', () => btn.setAttribute('aria-label', t('palette.open')));
  }

  /** @type {HTMLDialogElement | null} */
  let dialog = null;
  /** @type {HTMLInputElement} */
  let input;
  /** @type {HTMLElement} */
  let list;
  /** @type {HTMLElement} */
  let status;
  /** @type {Entry[]} */
  let entries = [];
  let active = -1;
  /** @type {{ id: string, title: string, column: string }[]} */
  let taskCache = [];
  let repo = null;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let statusTimer;
  /** @type {(() => void) | null} */
  let pending = null;

  const onBoard = () => location.pathname.replace(/\.html$/, '').replace(/\/$/, '') === '/board';

  function commands() {
    /** @type {Entry[]} */
    const list0 = [];
    list0.push({
      id: 'new-task', group: 'actions', title: t('palette.cmd.newTask'), kbd: 'n',
      run: () => {
        const btn = onBoard() ? document.querySelector('[data-action="new-task"]') : null;
        if (btn instanceof HTMLElement) btn.click();
        else location.assign('/board?new=1');
      },
    });
    for (const [key, path] of /** @type {[string, string][]} */ ([
      ['goDashboard', PATHS.dashboard], ['goBoard', PATHS.board], ['goContacts', PATHS.contacts],
      ['openSettings', PATHS.settings], ['openHelp', `/help.${getLocale()}`],
    ])) {
      list0.push({ id: key, group: 'navigation', title: t(`palette.cmd.${key}`), run: () => location.assign(path) });
    }
    const dark = currentThemeChoice() === 'dark' || (currentThemeChoice() === 'system' && prefersDark());
    list0.push(dark
      ? { id: 'theme', group: 'appearance', title: t('palette.cmd.themeLight'), run: () => setTheme('light') }
      : { id: 'theme', group: 'appearance', title: t('palette.cmd.themeDark'), run: () => setTheme('dark') });
    list0.push(getLocale() === 'de'
      ? { id: 'lang', group: 'appearance', title: t('palette.cmd.langEn'), run: () => { setLocale('en', { persist: true }); } }
      : { id: 'lang', group: 'appearance', title: t('palette.cmd.langDe'), run: () => { setLocale('de', { persist: true }); } });
    return list0;
  }

  /** @param {string} q */
  function compute(q) {
    /** @type {Entry[]} */
    let result = fuzzyFilter(commands(), q, (e) => e.title);
    if (q.trim()) {
      const found = fuzzyFilter(taskCache, q, (x) => x.title).slice(0, MAX_TASKS);
      result = result.concat(found.map((x) => ({
        id: `task-${x.id}`, group: /** @type {const} */ ('tasks'), title: x.title, extra: x.column,
        run: () => {
          if (!isUuid(x.id)) return;
          if (onBoard()) {
            document.dispatchEvent(new CustomEvent('board:open-task', { detail: { id: x.id, trigger: undefined } }));
          } else location.assign('/board?task=' + x.id);
        },
      })));
    }
    return result;
  }

  function render() {
    if (!dialog) return;
    entries = compute(input.value);
    list.replaceChildren();
    const groups = ['actions', 'navigation', 'appearance', 'tasks'];
    let n = 0;
    for (const g of groups) {
      const items = entries.filter((e) => e.group === g);
      if (!items.length) continue;
      const labelId = `palette-group-${g}`;
      const ul = h('ul', { role: 'presentation', class: 'palette-items' });
      for (const e of items) {
        const el = h('li', { role: 'option', id: `palette-opt-${n}`, 'aria-selected': 'false', class: 'palette-option', 'data-index': String(n) },
          h('span', { class: 'palette-title' }, e.title),
          e.extra ? h('span', { class: 'palette-extra' }, e.extra) : null,
          e.kbd ? h('kbd', {}, e.kbd) : null);
        ul.append(el);
        n += 1;
      }
      list.append(h('li', { role: 'group', 'aria-labelledby': labelId, class: 'palette-group' },
        h('span', { id: labelId, class: 'palette-group-title' }, t(`palette.group.${g}`)), ul));
    }
    // Reihenfolge der Einträge folgt der Gruppenanzeige
    entries = groups.flatMap((g) => entries.filter((e) => e.group === g));
    setActive(entries.length ? 0 : -1);
    announceCount();
  }

  function announceCount() {
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      if (!dialog?.open) return;
      const q = input.value.trim();
      if (!entries.length) {
        status.textContent = t('palette.noResults', { input: q });
        status.classList.remove('visually-hidden');
      } else {
        status.textContent = plural('palette.results', entries.length);
        status.classList.add('visually-hidden');
      }
    }, 250);
  }

  /** @param {number} i */
  function setActive(i) {
    active = i;
    for (const el of list.querySelectorAll('[role="option"]')) el.setAttribute('aria-selected', 'false');
    const el = i >= 0 ? list.querySelector(`#palette-opt-${i}`) : null;
    if (el) {
      el.setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', el.id);
      el.scrollIntoView({ block: 'nearest' });
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  /** @param {number} i */
  function execute(i) {
    const entry = entries[i];
    if (!entry || !dialog) return;
    pending = entry.run;
    dialog.close();
  }

  /**
   * Tap auf den Backdrop schließt, mit eigenen Listenern direkt am Dialog (iOS stellt click sonst nicht zu).
   * Kein closedby="any": WebKit schließt damit schon während der Geste und klickt nach unten durch.
   * Start und Ende müssen außerhalb liegen.
   * @param {HTMLDialogElement} d
   */
  function bindLightDismiss(d) {
    const outside = (/** @type {MouseEvent} */ ev) => {
      const r = d.getBoundingClientRect();
      return ev.target === d && (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom);
    };
    let startedOutside = false;
    d.addEventListener('pointerdown', (ev) => { startedOutside = outside(ev); });
    d.addEventListener('click', (ev) => {
      if (startedOutside && outside(ev)) d.close();
      startedOutside = false;
    });
  }

  function build() {
    input = /** @type {HTMLInputElement} */ (h('input', {
      type: 'text', class: 'palette-input', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'palette-list',
      'aria-autocomplete': 'list', autocomplete: 'off', spellcheck: 'false', placeholder: t('palette.placeholder'),
      'aria-labelledby': 'palette-title',
    }));
    list = h('ul', { id: 'palette-list', role: 'listbox', class: 'palette-list', 'aria-labelledby': 'palette-title' });
    status = h('p', { role: 'status', class: 'palette-status visually-hidden' });
    const closeBtn = h('button', {
      type: 'button', class: 'btn palette-close', 'data-variant': 'ghost', 'data-icon-only': true, 'aria-label': t('palette.close'),
    }, icon('x', { size: 20 }));
    closeBtn.addEventListener('click', () => dialog?.close());
    dialog = /** @type {HTMLDialogElement} */ (h('dialog', { class: 'dialog palette', 'aria-labelledby': 'palette-title' },
      h('h2', { id: 'palette-title', class: 'visually-hidden' }, t('palette.title')),
      h('div', { class: 'palette-head' }, input, closeBtn), list, status));
    document.body.append(dialog);
    bindLightDismiss(dialog);

    input.addEventListener('input', render);
    input.addEventListener('keydown', (ev) => {
      if (ev.isComposing) return;
      const n = entries.length;
      if (ev.key === 'ArrowDown' && n) { ev.preventDefault(); setActive((active + 1) % n); }
      else if (ev.key === 'ArrowUp' && n) { ev.preventDefault(); setActive((active - 1 + n) % n); }
      else if ((ev.key === 'Home' || ev.key === 'End') && n && !input.value) {
        ev.preventDefault();
        setActive(ev.key === 'Home' ? 0 : n - 1);
      } else if (ev.key === 'Enter') { ev.preventDefault(); if (active >= 0) execute(active); }
    });
    list.addEventListener('click', (ev) => {
      const opt = /** @type {Element} */ (ev.target).closest('[role="option"]');
      if (opt) execute(Number(opt.getAttribute('data-index')));
    });
    // mousedown würde den Fokus aus dem Eingabefeld ziehen
    list.addEventListener('mousedown', (ev) => ev.preventDefault());
    dialog.addEventListener('close', () => {
      const run = pending;
      pending = null;
      if (run) setTimeout(run, 0);
    });
    document.addEventListener('localechange', () => {
      if (!dialog) return;
      input.placeholder = t('palette.placeholder');
      closeBtn.setAttribute('aria-label', t('palette.close'));
      dialog.querySelector('#palette-title')?.replaceChildren(t('palette.title'));
    });
  }

  async function loadTasks() {
    try {
      repo = repo ?? /** @type {any} */ (window).joinBoard?.repo ?? await openPageRepository(account);
      const [tasks, columns] = await Promise.all([repo.tasks.list(), repo.columns.list()]);
      const names = new Map(columns.map((/** @type {any} */ c) => [c.id, c.title]));
      taskCache = tasks.filter((/** @type {any} */ x) => !x.archived)
        .map((/** @type {any} */ x) => ({ id: x.id, title: String(x.title), column: String(names.get(x.columnId) ?? '') }));
    } catch (err) {
      console.error(err);
      taskCache = [];
    }
  }

  /** @param {HTMLElement} [trigger] */
  async function open(trigger) {
    if (!dialog) build();
    const d = /** @type {HTMLDialogElement} */ (dialog);
    if (d.open) return;
    input.value = '';
    taskCache = [];
    render();
    openDialog(d, trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : undefined));
    input.focus();
    await loadTasks();
    if (d.open && input.value) render();
  }

  return {
    open,
    close() { if (dialog?.open) dialog.close(); },
    isOpen() { return Boolean(dialog?.open); },
  };
}
