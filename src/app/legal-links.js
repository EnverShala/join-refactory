// @ts-check
// Rechtsseiten-Links auf die App-Sprache setzen (D-01). Die Server-Aushandlung kennt localStorage nicht.
import { getLocale, LOCALES } from './i18n.js';

export const LEGAL_PAGES = ['imprint', 'privacy', 'accessibility', 'help'];

/**
 * Nur Werte aus festen Listen (T-07-21), sonst Fallback.
 * @param {string} name
 * @param {string} locale
 */
export function legalHref(name, locale) {
  const page = LEGAL_PAGES.includes(name) ? name : 'imprint';
  return LOCALES.includes(locale) ? `/${page}.${locale}` : `/${page}`;
}

let listening = false;

/** @param {ParentNode} [root] */
export function initLegalLinks(root = document) {
  const apply = () => {
    const locale = getLocale();
    for (const a of root.querySelectorAll('a[data-legal]')) {
      a.setAttribute('href', legalHref(/** @type {HTMLElement} */ (a).dataset.legal ?? '', locale));
    }
  };
  apply();
  if (!listening) {
    listening = true;
    document.addEventListener('localechange', apply);
  }
}
