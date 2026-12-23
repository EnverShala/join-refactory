// @ts-check
// Schlanke i18n ohne Bibliothek. Kein Top-Level-Zugriff auf document/window/localStorage.

export const LOCALES = ['de', 'en'];

/** Whitelist-Map statt Template-String: nie import() mit Nutzerwert. */
const LOADERS = {
  de: () => import('../i18n/de.js'),
  en: () => import('../i18n/en.js'),
};

const ATTR_ALLOWLIST = ['aria-label', 'title', 'placeholder', 'alt', 'content'];

/**
 * @param {string} str
 * @param {Record<string, string | number>} [params]
 */
export function interpolate(str, params = {}) {
  return str.replace(/\{(\w+)\}/g, (_, k) => String(params[k] ?? ''));
}

/**
 * @param {Record<string, string>} dict
 * @param {string} key
 * @param {Record<string, string | number>} [params]
 */
export function translate(dict, key, params = {}) {
  const value = dict[key];
  if (value === undefined) {
    console.warn('i18n missing', key);
    return key;
  }
  return interpolate(value, params);
}

/**
 * @param {string} locale
 * @param {string} key
 * @param {number} n
 */
export function pluralKey(locale, key, n) {
  return `${key}.${new Intl.PluralRules(locale).select(n)}`;
}

/**
 * @param {string} locale
 * @param {Date | number} date
 * @param {Intl.DateTimeFormatOptions} [opts]
 */
export function formatDate(locale, date, opts = { day: '2-digit', month: '2-digit', year: 'numeric' }) {
  return new Intl.DateTimeFormat(locale, opts).format(date);
}

/**
 * @param {string} locale
 * @param {number} n
 * @param {Intl.NumberFormatOptions} [opts]
 */
export function formatNumber(locale, n, opts) {
  return new Intl.NumberFormat(locale, opts).format(n);
}

let locale = 'de';
/** @type {Record<string, string>} */
let dict = {};

export const getLocale = () => locale;

/**
 * @param {string} key
 * @param {Record<string, string | number>} [params]
 */
export const t = (key, params = {}) => translate(dict, key, params);

/**
 * @param {string} key
 * @param {number} n
 * @param {Record<string, string | number>} [params] weitere Platzhalter neben {n}
 */
export const plural = (key, n, params = {}) => t(pluralKey(locale, key, n), { ...params, n: fmtNumber(n) });

/** @param {Date | number} d @param {Intl.DateTimeFormatOptions} [o] */
export const fmtDate = (d, o) => formatDate(locale, d, o);

/** @param {number} n @param {Intl.NumberFormatOptions} [o] */
export const fmtNumber = (n, o) => formatNumber(locale, n, o);

/** @param {ParentNode} root */
export function applyI18n(root) {
  for (const el of root.querySelectorAll('[data-i18n]')) {
    el.textContent = t(/** @type {HTMLElement} */ (el).dataset.i18n ?? '');
  }
  for (const el of root.querySelectorAll('[data-i18n-attr]')) {
    const spec = /** @type {HTMLElement} */ (el).dataset.i18nAttr ?? '';
    for (const pair of spec.split(';')) {
      const [attr, key] = pair.split(':').map((s) => s.trim());
      if (!attr || !key || !ATTR_ALLOWLIST.includes(attr)) continue;
      el.setAttribute(attr, t(key));
    }
  }
}

/** @param {string} l */
async function loadDict(l) {
  const loader = LOADERS[/** @type {'de' | 'en'} */ (l)];
  return (await loader()).default;
}

/** Liest html[lang] (von theme-init gesetzt), laedt das Dict, schreibt nie. */
export async function initI18n() {
  const attr = document.documentElement.lang;
  const l = LOCALES.includes(attr) ? attr : 'de';
  dict = await loadDict(l);
  locale = l;
  applyI18n(document);
}

/**
 * @param {string} l
 * @param {{ persist?: boolean }} [options]
 */
export async function setLocale(l, { persist = false } = {}) {
  if (!LOCALES.includes(l)) return;
  const announcement = t('announce.lang', { name: t('lang.' + l) });
  const previous = locale;
  dict = await loadDict(l);
  locale = l;
  document.documentElement.lang = l;
  applyI18n(document);
  if (persist) {
    try {
      localStorage.setItem('join.lang', l);
    } catch {
      // Storage gesperrt: Wahl gilt nur fuer diese Sitzung
    }
  }
  document.dispatchEvent(new CustomEvent('localechange', { detail: { locale: l, previous, announcement } }));
}
