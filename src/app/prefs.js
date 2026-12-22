// @ts-check
// Theme-/Sprachwahl. Speichern ausschliesslich im change-Handler einer aktiven Nutzerwahl.
import { setLocale } from './i18n.js';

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

/** @param {ParentNode} [root] */
export function initPrefs(root = document) {
  const themeSet = root.querySelector('[data-pref="theme"]');
  const langSet = root.querySelector('[data-pref="lang"]');
  if (themeSet) {
    const current = currentThemeChoice();
    for (const r of themeSet.querySelectorAll('input[type="radio"]')) {
      const radio = /** @type {HTMLInputElement} */ (r);
      radio.checked = radio.value === current;
    }
    themeSet.addEventListener('change', (event) => {
      setTheme(/** @type {HTMLInputElement} */ (event.target).value);
    });
  }
  if (langSet) {
    const lang = document.documentElement.lang;
    for (const r of langSet.querySelectorAll('input[type="radio"]')) {
      const radio = /** @type {HTMLInputElement} */ (r);
      radio.checked = radio.value === lang;
    }
    langSet.addEventListener('change', (event) => {
      setLocale(/** @type {HTMLInputElement} */ (event.target).value, { persist: true });
    });
  }
}
