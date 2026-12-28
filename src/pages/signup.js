// @ts-check
import { bootPage } from '../app/boot-page.js';
import { announce } from '../ui/announcer.js';
import { validate, showErrors, showSummaryOnly, clearErrors } from '../ui/form-errors.js';
import { assessPassword } from '../app/auth/strength.js';
import { t } from '../app/i18n.js';
import { initPasswordToggles, initStrengthHint, commonAuthError, isLocked, lockSubmit } from './password-toggle.js';

bootPage({
  guard: 'public-only',
  onReady({ gateway, serverMode }) {
    const form = /** @type {HTMLFormElement} */ (document.getElementById('signup-form'));
    const submit = /** @type {HTMLButtonElement} */ (form.querySelector('[type=submit]'));
    initPasswordToggles(form);
    const pw = /** @type {HTMLInputElement} */ (form.elements.namedItem('password'));
    initStrengthHint(pw, /** @type {HTMLElement} */ (document.getElementById('password-strength')), { assess: assessPassword });
    const codeInput = /** @type {HTMLInputElement} */ (document.getElementById('code'));
    const reg = serverMode?.server ? serverMode.registration : null;
    if (reg === 'closed') {
      showClosed();
    } else if (reg === 'code' || reg === 'open') {
      if (reg === 'code') {
        /** @type {HTMLElement} */ (document.getElementById('code-field')).hidden = false;
        codeInput.disabled = false;
        codeInput.required = true;
      }
      const shared = /** @type {HTMLElement} */ (document.getElementById('shared-board-hint'));
      shared.hidden = false;
      submit.setAttribute('aria-describedby', 'shared-board-hint');
    }
    function showClosed() {
      form.closest('.auth-card')?.setAttribute('hidden', '');
      /** @type {HTMLElement} */ (document.getElementById('closed-card')).hidden = false;
    }
    form.dataset.ready = '';
    /** @type {null | (() => void)} */
    let rerender = null;
    document.addEventListener('localechange', () => rerender?.());
    const val = (/** @type {string} */ n) => /** @type {HTMLInputElement} */ (form.elements.namedItem(n));

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isLocked(submit)) return;
      clearErrors(form);
      rerender = null;
      const values = { name: val('name').value, email: val('email').value, password: val('password').value, code: codeInput.disabled ? '' : codeInput.value, privacy: val('privacy').checked };
      const errors = validate(values, {
        name: ['required', ['maxLength', 60]],
        email: ['required', 'email'],
        password: ['required', ['minLength', 8], ['maxLength', 128]],
        ...(codeInput.disabled ? {} : { code: ['required'] }),
        privacy: ['checked'],
      });
      if (errors.length) {
        const render = () => showErrors(form, errors);
        render();
        rerender = render;
        return;
      }
      submit.disabled = true;
      submit.setAttribute('aria-busy', 'true');
      announce(t('auth.checking'));
      try {
        await gateway.signUp({ name: values.name.trim(), email: values.email.trim(), password: values.password, ...(codeInput.disabled ? {} : { code: values.code.trim() }) });
        location.replace('/dashboard');
        return;
      } catch (err) {
        const code = /** @type {any} */ (err)?.code;
        if (code === 'REGISTRATION_CLOSED') {
          showClosed();
          submit.disabled = false;
          submit.removeAttribute('aria-busy');
          return;
        }
        const one = (/** @type {string} */ field, /** @type {string} */ c, /** @type {string} */ key) =>
          () => showErrors(form, [{ field, code: c }], { messages: { [field]: t(key) } });
        // STORAGE bleibt ein Feldfehler; alle anderen gemeinsamen Codes erscheinen nur in der Zusammenfassung.
        const common = () => (code === 'STORAGE' ? null : commonAuthError(err));
        const render = code === 'EMAIL_TAKEN' ? () => showErrors(form, [{ field: 'email', code: 'emailTaken' }])
          : code === 'REGISTRATION_CODE_INVALID' ? one('code', 'invalid', 'auth.error.codeInvalid')
            : common() !== null ? () => showSummaryOnly(form, /** @type {string} */ (common()))
              : () => showErrors(form, [{ field: 'email', code: 'generic' }], { messages: { email: t(code === 'STORAGE' ? 'error.storage' : 'error.generic') } });
        render();
        rerender = render;
        if (code === 'RATE_LIMITED') lockSubmit(submit, /** @type {any} */ (err));
      }
      submit.disabled = false;
      submit.removeAttribute('aria-busy');
    });
  },
}).catch((err) => console.error(err));
