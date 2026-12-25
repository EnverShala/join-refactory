// @ts-check
import { bootPage } from '../app/boot-page.js';
import { safeNext } from '../app/auth/session.js';
import { t } from '../app/i18n.js';
import { announce } from '../ui/announcer.js';
import { validate, showErrors, showSummaryOnly, clearErrors } from '../ui/form-errors.js';
import { initPasswordToggles, commonAuthError } from './password-toggle.js';

bootPage({
  guard: 'public-only',
  onReady({ gateway }) {
    const form = /** @type {HTMLFormElement} */ (document.getElementById('login-form'));
    const guestBtn = /** @type {HTMLButtonElement} */ (document.getElementById('guest-btn'));
    const submit = /** @type {HTMLButtonElement} */ (form.querySelector('[type=submit]'));
    initPasswordToggles(form);
    form.dataset.ready = '';
    /** @type {null | (() => void)} */
    let rerender = null;
    document.addEventListener('localechange', () => rerender?.());

    const busy = (/** @type {HTMLButtonElement} */ btn, /** @type {boolean} */ on) => {
      btn.disabled = on;
      if (on) btn.setAttribute('aria-busy', 'true');
      else btn.removeAttribute('aria-busy');
    };
    const go = () => {
      const next = new URLSearchParams(location.search).get('next');
      location.replace(safeNext(next ?? '', location.origin));
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearErrors(form);
      rerender = null;
      const values = {
        email: /** @type {HTMLInputElement} */ (form.elements.namedItem('email')).value,
        password: /** @type {HTMLInputElement} */ (form.elements.namedItem('password')).value,
      };
      const errors = validate(values, { email: ['required', 'email'], password: ['required'] });
      if (errors.length) {
        const render = () => showErrors(form, errors);
        render();
        rerender = render;
        return;
      }
      busy(submit, true);
      announce(t('auth.checking'));
      try {
        await gateway.logIn({
          email: values.email.trim(),
          password: values.password,
          remember: /** @type {HTMLInputElement} */ (form.elements.namedItem('remember')).checked,
        });
        go();
        return;
      } catch (err) {
        const code = /** @type {any} */ (err)?.code;
        const key = code === 'INVALID_CREDENTIALS' ? 'error.login' : 'error.generic';
        const render = () => showSummaryOnly(form, code === 'RATE_LIMITED' || code === 'BUSY' || code === 'STORAGE' ? /** @type {string} */ (commonAuthError(err)) : t(key));
        render();
        rerender = render;
      }
      busy(submit, false);
    });

    guestBtn.addEventListener('click', async () => {
      busy(guestBtn, true);
      try {
        await gateway.logInGuest();
        location.replace('/dashboard');
      } catch {
        showSummaryOnly(form, t('error.storage'));
        busy(guestBtn, false);
      }
    });
  },
}).catch((err) => console.error(err));
