// @ts-check
// Shortcut-Gate (CMD-03, WCAG 2.1.4) und globale Kürzel auf allen geschützten Seiten.
import { h } from '../ui/dom.js';
import { openDialog } from '../ui/dialog.js';
import { t } from './i18n.js';
import { readShortcutsEnabled } from './prefs.js';

export const EDITABLE_SELECTOR =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="textbox"], [role="combobox"]';

/**
 * Einzeltasten-Kürzel dürfen nur bei freiem Fokus feuern. Shift bleibt bewusst erlaubt,
 * denn "/" und "?" brauchen auf dem DE-Layout Shift.
 * @param {{ key?: string, ctrlKey?: boolean, altKey?: boolean, metaKey?: boolean, defaultPrevented?: boolean,
 *   isComposing?: boolean, repeat?: boolean, target?: { closest?: (s: string) => unknown } | null }} e
 * @param {{ enabled?: boolean, overlayOpen?: boolean }} [opts]
 */
export function shouldHandle(e, { enabled = true, overlayOpen = false } = {}) {
  if (!enabled || overlayOpen) return false;
  if (e.ctrlKey || e.altKey || e.metaKey) return false;
  if (e.defaultPrevented || e.isComposing || e.repeat) return false;
  const target = e.target;
  if (target && typeof target.closest === 'function' && target.closest(EDITABLE_SELECTOR)) return false;
  return true;
}

/**
 * Strg/Cmd+K, nicht AltGr (Strg+Alt).
 * @param {{ key?: string, ctrlKey?: boolean, altKey?: boolean, metaKey?: boolean }} e
 */
export function isPaletteCombo(e) {
  return Boolean((e.ctrlKey || e.metaKey) && !e.altKey && String(e.key ?? '').toLowerCase() === 'k');
}

/** @type {HTMLDialogElement | null} */
let helpDialog = null;

/** @param {string} key @param {string[]} keys */
const row = (key, keys) => h('tr', {}, h('th', { scope: 'row' }, t(key)),
  h('td', {}, ...keys.flatMap((k, i) => (i ? [' ', h('kbd', {}, k)] : [h('kbd', {}, k)]))));

function buildHelp() {
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const table = h('table', {},
    h('caption', { class: 'visually-hidden' }, t('shortcuts.title')),
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, t('shortcuts.col.action')), h('th', { scope: 'col' }, t('shortcuts.col.keys')))),
    h('tbody', {},
      row('shortcuts.palette', [isMac ? '⌘ K' : 'Strg K']),
      row('shortcuts.newTask', ['n']),
      row('shortcuts.search', ['/']),
      row('shortcuts.help', ['?']),
      row('shortcuts.cardGrab', [t('shortcuts.key.space')]),
      row('shortcuts.cardMove', ['↑', '↓', '←', '→'])));
  helpDialog = /** @type {HTMLDialogElement} */ (h('dialog', { class: 'dialog shortcut-help', 'aria-labelledby': 'shortcut-help-title' },
    h('div', { class: 'dialog-header' }, h('h2', { id: 'shortcut-help-title' }, t('shortcuts.title'))),
    h('div', { class: 'dialog-body' }, table, h('p', {}, t('settings.shortcuts.desc'))),
    h('div', { class: 'dialog-footer' },
      h('button', { type: 'button', class: 'btn', 'data-variant': 'secondary', 'data-dialog-close': '' }, t('shortcuts.close')))));
  document.body.append(helpDialog);
  document.addEventListener('localechange', () => { helpDialog?.remove(); helpDialog = null; });
}

/** @param {HTMLElement | null} [trigger] */
export function openShortcutHelp(trigger) {
  if (!helpDialog) buildHelp();
  const d = /** @type {HTMLDialogElement} */ (helpDialog);
  if (d.open) return;
  openDialog(d, trigger ?? undefined);
}

/**
 * @param {{ palette: { open(trigger?: HTMLElement): unknown, isOpen(): boolean }, root?: Document }} opts
 */
export function initShortcuts({ palette, root = document }) {
  const onBoard = () => location.pathname.replace(/\.html$/, '').replace(/\/$/, '') === '/board';
  const grabbing = () => document.querySelector('[data-grabbed]') !== null;
  const overlayOpen = () => document.querySelector('dialog[open], :popover-open') !== null || grabbing();

  root.addEventListener('keydown', (ev) => {
    const e = /** @type {KeyboardEvent} */ (ev);
    if (isPaletteCombo(e)) {
      e.preventDefault();
      // Nicht über anderen modalen Dialogen stapeln: Aktionen aus der Palette würden
      // sonst ungespeicherte Eingaben im Task-Dialog ohne Rückfrage verwerfen (CR-01).
      if (palette.isOpen() || document.querySelector('dialog[open]')) return;
      palette.open(document.activeElement instanceof HTMLElement ? document.activeElement : undefined);
      return;
    }
    if (!shouldHandle(e, { enabled: readShortcutsEnabled(), overlayOpen: overlayOpen() })) return;
    if (e.key === 'n') {
      e.preventDefault();
      const btn = onBoard() ? document.querySelector('[data-action="new-task"]') : null;
      if (btn instanceof HTMLElement) btn.click();
      else location.assign('/board?new=1');
    } else if (e.key === '/') {
      e.preventDefault();
      const search = onBoard() ? document.getElementById('board-search') : null;
      if (search) search.focus();
      else location.assign('/board?focus=search');
    } else if (e.key === '?') {
      e.preventDefault();
      openShortcutHelp(document.activeElement instanceof HTMLElement ? document.activeElement : null);
    }
  });

  root.addEventListener('click', (ev) => {
    const el = /** @type {Element} */ (ev.target).closest?.('[data-action="show-shortcuts"], [data-action="open-palette"]');
    if (!(el instanceof HTMLElement)) return;
    if (el.dataset.action === 'show-shortcuts') openShortcutHelp(el);
    else palette.open(el);
  });
}
