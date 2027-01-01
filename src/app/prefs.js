// @ts-check
// Theme-/Sprachwahl. Speichern ausschliesslich im change-Handler einer aktiven Nutzerwahl.
import { setLocale } from './i18n.js';
import { fxOk } from '../ui/dom.js';

export const THEMES = ['dark', 'light', 'system'];
const KEY = { theme: 'join.theme' };

/** @returns {string | null} */
export function readStoredTheme() {
  try {
    const v = localStorage.getItem(KEY.theme);
    return v !== null && THEMES.includes(v) ? v : null;
  } catch {
    return null;
  }
}

/** Kein Attribut bedeutet: System folgt. */
export function currentThemeChoice() {
  const v = document.documentElement.dataset.theme;
  return v === 'dark' || v === 'light' ? v : 'system';
}

/** @param {string} value */
export function setTheme(value) {
  if (!THEMES.includes(value)) return;
  if (value === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = value;
  try {
    localStorage.setItem(KEY.theme, value);
  } catch {
    // Storage gesperrt: Wahl gilt nur fuer diese Sitzung
  }
  document.dispatchEvent(new CustomEvent('themechange', { detail: { theme: value } }));
}

const DENSITIES = ['comfortable', 'compact'];

/** @returns {'comfortable' | 'compact'} */
export function readDensity() {
  try {
    const v = localStorage.getItem('join.density');
    if (v === 'compact') return 'compact';
  } catch {
    // gesperrt
  }
  return 'comfortable';
}

/**
 * @param {string} value
 * @param {{ persist?: boolean }} [opts]
 */
export function setDensity(value, { persist = false } = {}) {
  const v = DENSITIES.includes(value) ? value : 'comfortable';
  document.documentElement.dataset.density = v;
  const board = document.querySelector('.board');
  if (board instanceof HTMLElement) board.dataset.density = v;
  for (const r of document.querySelectorAll('input[name="density"], input[name="settings-density"]')) {
    const radio = /** @type {HTMLInputElement} */ (r);
    radio.checked = radio.value === v;
  }
  if (persist) {
    try {
      localStorage.setItem('join.density', v);
    } catch {
      // Storage gesperrt
    }
  }
  document.dispatchEvent(new CustomEvent('densitychange', { detail: { density: v } }));
}

/** Standard ist an; nur eine aktive Wahl 'off' schaltet ab. */
export function readShortcutsEnabled() {
  try {
    return localStorage.getItem('join.shortcuts') !== 'off';
  } catch {
    return true;
  }
}

/** @param {boolean} on */
export function setShortcutsEnabled(on) {
  try {
    localStorage.setItem('join.shortcuts', on ? 'on' : 'off');
  } catch {
    // Storage gesperrt
  }
  document.dispatchEvent(new CustomEvent('shortcutschange', { detail: { enabled: on } }));
}

const AUTO_REFRESH_KEY = 'join.autoRefresh';

/** Automatisch aktualisieren: Standard an; nur eine aktive Wahl 'off' schaltet ab (D-19). */
export function readAutoRefresh() {
  try {
    return localStorage.getItem(AUTO_REFRESH_KEY) !== 'off';
  } catch {
    return true;
  }
}

/** @param {boolean} on */
export function setAutoRefresh(on) {
  try {
    localStorage.setItem(AUTO_REFRESH_KEY, on ? 'on' : 'off');
  } catch {
    // Storage gesperrt
  }
  document.dispatchEvent(new CustomEvent('autorefreshchange', { detail: { enabled: on } }));
}

/**
 * Meldet Änderungen aus diesem Tab und per storage-Ereignis aus anderen Tabs.
 * @param {(on: boolean) => void} cb
 * @returns {() => void} Abmelden
 */
export function onAutoRefreshChange(cb) {
  const local = (/** @type {Event} */ e) => cb(/** @type {CustomEvent} */ (e).detail.enabled);
  const other = (/** @type {StorageEvent} */ e) => {
    if (e.key === AUTO_REFRESH_KEY) cb(e.newValue !== 'off');
  };
  document.addEventListener('autorefreshchange', local);
  window.addEventListener('storage', other);
  return () => {
    document.removeEventListener('autorefreshchange', local);
    window.removeEventListener('storage', other);
  };
}

/** @param {ParentNode} root @param {string} pref @param {string} current */
function syncGroups(root, pref, current) {
  for (const set of root.querySelectorAll(`[data-pref="${pref}"]`)) {
    for (const r of set.querySelectorAll('input[type="radio"]')) {
      const radio = /** @type {HTMLInputElement} */ (r);
      radio.checked = radio.value === current;
    }
  }
}

/** Ein import(), sonst kein then in Klickreihenfolge */
let wave;

/** Theme-Welle vom gewählten Label, sonst sofort. @param {HTMLInputElement} el */
function switchTheme(el) {
  const v = el.value;
  if (!document.startViewTransition || !fxOk()) return setTheme(v);
  (wave ??= import('../ui/theme-wave.js')).then((m) => m.themeWave(v, el.closest('label') ?? el, setTheme), () => setTheme(v));
}

/** @param {ParentNode} [root] */
export function initPrefs(root = document) {
  syncGroups(root, 'theme', currentThemeChoice());
  syncGroups(root, 'lang', document.documentElement.lang);
  for (const set of root.querySelectorAll('[data-pref="theme"]')) {
    set.addEventListener('change', (event) => {
      switchTheme(/** @type {HTMLInputElement} */ (event.target));
    });
  }
  for (const set of root.querySelectorAll('[data-pref="lang"]')) {
    set.addEventListener('change', (event) => {
      setLocale(/** @type {HTMLInputElement} */ (event.target).value, { persist: true });
    });
  }
  document.addEventListener('themechange', () => syncGroups(root, 'theme', currentThemeChoice()));
  document.addEventListener('localechange', () => syncGroups(root, 'lang', document.documentElement.lang));
}
