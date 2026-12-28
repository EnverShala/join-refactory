// @ts-check
// Abschnitt Passwort ändern (nur Servermodus), lazy per import() aus settings.js geladen.
import { t } from '../app/i18n.js';
import { announce } from '../ui/announcer.js';
import { toast } from '../ui/toast.js';
import { validate, showErrors, showSummaryOnly, clearErrors } from '../ui/form-errors.js';
import { assessPassword } from '../app/auth/strength.js';
import { isValidPassword } from '../app/auth/password.js';
import { initPasswordToggles, initStrengthHint, commonAuthError, isLocked, lockSubmit } from './password-toggle.js';

/** @param {any} gateway */
export function initPasswordForm(gateway) {
  const form = /** @type {HTMLFormElement} */ (document.getElementById('password-form'));
  const submit = /** @type {HTMLButtonElement} */ (form.querySelector('[type=submit]'));
  initPasswordToggles(form);
  initStrengthHint(/** @type {HTMLInputElement} */ (document.getElementById('pw-new')), /** @type {HTMLElement} */ (document.getElementById('new-password-strength')), { assess: assessPassword });
  const val = (/** @type {string} */ id) => /** @type {HTMLInputElement} */ (document.getElementById(id));
  /** @type {null | (() => void)} */
  let rerender = null;
  document.addEventListener('localechange', () => rerender?.());
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isLocked(submit)) return;
    clearErrors(form);
    rerender = null;
    const values = { 'pw-old': val('pw-old').value, 'pw-new': val('pw-new').value, 'pw-repeat': val('pw-repeat').value };
    const errors = validate(values, { 'pw-old': ['required'], 'pw-new': ['required', ['minLength', 8], ['maxLength', 128]], 'pw-repeat': ['required'] });
    if (!errors.some((x) => x.field === 'pw-new') && !isValidPassword(values['pw-new'])) errors.push({ field: 'pw-new', code: 'minLength' });
    if (!errors.some((x) => x.field === 'pw-repeat') && values['pw-repeat'] !== values['pw-new']) errors.push({ field: 'pw-repeat', code: 'mismatch' });
    if (errors.length) {
      const render = () => showErrors(form, errors, { messages: { 'pw-repeat': t('settings.password.mismatch') } });
      render();
      rerender = render;
      return;
    }
    if (submit.getAttribute('aria-busy')) return;
    submit.setAttribute('aria-busy', 'true');
    try {
      await gateway.changePassword(values['pw-old'], values['pw-new']);
      for (const id of Object.keys(values)) val(id).value = '';
      form.querySelector('#new-password-strength')?.replaceChildren();
      toast(t('settings.password.done'));
      announce(t('settings.password.done'));
    } catch (err) {
      const code = /** @type {any} */ (err)?.code;
      // Login und Passwortwechsel teilen sich das Limit je E-Mail (IN-04): das sagt die Meldung dazu.
      // Text erst beim Zeichnen bilden, damit der Sprachwechsel (rerender) ihn mitübersetzt.
      const render = code === 'INVALID_CREDENTIALS'
        ? () => showErrors(form, [{ field: 'pw-old', code: 'invalid' }], { messages: { 'pw-old': t('settings.password.wrongCurrent') } })
        : () => showSummaryOnly(form, (commonAuthError(err) ?? t('error.generic')) + (code === 'RATE_LIMITED' ? ` ${t('settings.password.rateLimitedLogin')}` : ''));
      render();
      rerender = render;
      if (code === 'RATE_LIMITED') lockSubmit(submit, /** @type {any} */ (err));
    }
    submit.removeAttribute('aria-busy');
  });
}
