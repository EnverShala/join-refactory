// @ts-check
import { bootPage } from '../app/boot-page.js';
import { t } from '../app/i18n.js';
import { announce } from '../ui/announcer.js';
import { validate, showErrors, clearErrors } from '../ui/form-errors.js';
import { initPasswordToggles } from './password-toggle.js';

bootPage({
  guard: 'public-only',
  onReady({ gateway }) {
    const form = /** @type {HTMLFormElement} */ (document.getElementById('signup-form'));
    const submit = /** @type {HTMLButtonElement} */ (form.querySelector('[type=submit]'));
    initPasswordToggles(form);
    form.dataset.ready = '';
    /** @type {null | (() => void)} */
    let rerender = null;
    document.addEventListener('localechange', () => rerender?.());
    const val = (/** @type {string} */ n) => /** @type {HTMLInputElement} */ (form.elements.namedItem(n));

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearErrors(form);
      rerender = null;
      const values = { name: val('name').value, email: val('email').value, password: val('password').value, privacy: val('privacy').checked };
      const errors = validate(values, {
        name: ['required', ['maxLength', 60]],
        email: ['required', 'email'],
        password: ['required', ['minLength', 8], ['maxLength', 128]],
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
        await gateway.signUp({ name: values.name.trim(), email: values.email.trim(), password: values.password });
        location.replace('/dashboard');
        return;
      } catch (err) {
        const code = /** @type {any} */ (err)?.code;
        const render = code === 'EMAIL_TAKEN'
          ? () => showErrors(form, [{ field: 'email', code: 'emailTaken' }])
          : () => showErrors(form, [{ field: 'email', code: 'generic' }], { messages: { email: t(code === 'STORAGE' ? 'error.storage' : 'error.generic') } });
        render();
        rerender = render;
      }
      submit.disabled = false;
      submit.removeAttribute('aria-busy');
    });
  },
}).catch((err) => console.error(err));
