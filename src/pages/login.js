// @ts-check
import { bootPage } from '../app/boot-page.js';
import { safeNext } from '../app/auth/session.js';
import { t } from '../app/i18n.js';
import { clearDraft, discardForeignDraft } from '../app/session-expiry.js';
import { h, icon } from '../ui/dom.js';
import { announce } from '../ui/announcer.js';
import { validate, showErrors, showSummaryOnly, clearErrors } from '../ui/form-errors.js';
import { initPasswordToggles, commonAuthError, isLocked, lockSubmit } from './password-toggle.js';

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

    // Hinweis nach Sitzungsablauf (AUTH-14). Eigener Listener, weil rerender beim Absenden null wird.
    const notice = /** @type {HTMLElement} */ (document.getElementById('login-notice'));
    const renderNotice = () => notice.replaceChildren(h('div', { class: 'inline-notice' },
      h('p', {}, icon('info'), h('span', {}, t('auth.error.sessionExpired')))));
    const dropNotice = () => {
      document.removeEventListener('localechange', renderNotice);
      notice.replaceChildren();
    };
    if (new URLSearchParams(location.search).get('reason') === 'expired') {
      renderNotice();
      document.addEventListener('localechange', renderNotice);
    }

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
      // 429-Sperre: Enter und Klick bleiben wirkungslos, Meldung und Fokus stehen.
      if (isLocked(submit)) return;
      clearErrors(form);
      rerender = null;
      const values = {
        email: /** @type {HTMLInputElement} */ (form.elements.namedItem('email')).value,
        password: /** @type {HTMLInputElement} */ (form.elements.namedItem('password')).value,
      };
      const errors = validate(values, { email: ['required', 'email'], password: ['required'] });
      if (errors.length) {
        const render = () => showErrors(form, errors);
        dropNotice();
        render();
        rerender = render;
        return;
      }
      busy(submit, true);
      announce(t('auth.checking'));
      try {
        const account = await gateway.logIn({
          email: values.email.trim(),
          password: values.password,
          remember: /** @type {HTMLInputElement} */ (form.elements.namedItem('remember')).checked,
        });
        // Entwurf eines anderen Kontos nicht im Tab liegen lassen (IN-05).
        discardForeignDraft(account.id);
        go();
        return;
      } catch (err) {
        const code = /** @type {any} */ (err)?.code;
        const key = code === 'INVALID_CREDENTIALS' ? 'error.login' : 'error.generic';
        if (code === 'INVALID_CREDENTIALS') /** @type {HTMLInputElement} */ (form.elements.namedItem('password')).value = '';
        const render = () => showSummaryOnly(form, commonAuthError(err) ?? t(key));
        dropNotice();
        render();
        rerender = render;
        if (code === 'RATE_LIMITED') lockSubmit(submit, /** @type {any} */ (err));
      }
      busy(submit, false);
    });

    guestBtn.addEventListener('click', async () => {
      busy(guestBtn, true);
      try {
        await gateway.logInGuest();
        clearDraft();
        location.replace('/dashboard');
      } catch {
        dropNotice();
        showSummaryOnly(form, t('error.storage'));
        busy(guestBtn, false);
      }
    });
  },
}).catch((err) => console.error(err));
