// @ts-check
import { t } from '../app/i18n.js';
import { $ } from '../ui/dom.js';

/** Passwortschalter: wechselt type, Icon und Label (kein aria-pressed, D-08). @param {HTMLElement} root */
export function initPasswordToggles(root) {
  for (const btn of root.querySelectorAll('[data-pw-toggle]')) {
    const input = /** @type {HTMLInputElement} */ (btn.parentElement?.querySelector('[data-pw]'));
    const sync = () => {
      const shown = input.type === 'text';
      btn.setAttribute('aria-label', t(shown ? 'auth.password.hide' : 'auth.password.show'));
      $('use', /** @type {any} */ (btn))?.setAttribute('href', `/public/icons/icons.svg#${shown ? 'eye-off' : 'eye'}`);
    };
    btn.addEventListener('click', () => {
      input.type = input.type === 'password' ? 'text' : 'password';
      sync();
    });
    document.addEventListener('localechange', sync);
  }
}
