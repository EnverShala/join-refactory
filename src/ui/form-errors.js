// @ts-check
// Formular-Fehlerführung (D-08): reine Regeln (node-testbar) plus DOM-Teil.
import { EMAIL_RE } from '../data/schema.js';
import { h, icon } from './dom.js';
import { t, plural } from '../app/i18n.js';

/**
 * Regeln: Name oder [Name, Grenze]. Fehlercode = Regelname.
 * @typedef {'required' | 'email' | 'checked' | ['minLength', number] | ['maxLength', number]} Rule
 * @typedef {{ field: string, code: string }} FieldError
 */
export const RULES = Object.freeze({
  required: (/** @type {any} */ v) => typeof v === 'string' && v.trim().length > 0,
  email: (/** @type {any} */ v) => typeof v === 'string' && EMAIL_RE.test(v.trim()),
  checked: (/** @type {any} */ v) => v === true,
  minLength: (/** @type {any} */ v, /** @type {number} */ n) => [...String(v ?? '')].length >= n,
  maxLength: (/** @type {any} */ v, /** @type {number} */ n) => [...String(v ?? '')].length <= n,
});

/**
 * @param {Record<string, any>} values
 * @param {Record<string, Rule[]>} rules
 * @returns {FieldError[]}
 */
export function validate(values, rules) {
  /** @type {FieldError[]} */
  const errors = [];
  for (const [field, list] of Object.entries(rules)) {
    for (const rule of list) {
      const [name, arg] = Array.isArray(rule) ? rule : [rule, undefined];
      const fn = /** @type {any} */ (RULES)[name];
      if (!fn(values[field], arg)) {
        errors.push({ field, code: name });
        break; // ein Fehler je Feld
      }
    }
  }
  return errors;
}

/** @param {{ code: string }} e */
function defaultMessage(e) {
  const key = { required: 'error.required', email: 'error.email', minLength: 'error.passwordShort', checked: 'error.privacy', emailTaken: 'error.emailTaken', phone: 'error.phone' }[e.code];
  return t(key ?? 'error.generic');
}

/** @param {HTMLFormElement} form */
export function clearErrors(form) {
  form.querySelector('.error-summary')?.remove();
  for (const p of form.querySelectorAll('.field-error')) p.remove();
  for (const el of form.querySelectorAll('[aria-invalid]')) {
    el.removeAttribute('aria-invalid');
    const keep = (el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id && !id.endsWith('-error'));
    if (keep.length) el.setAttribute('aria-describedby', keep.join(' '));
    else el.removeAttribute('aria-describedby');
  }
}

/** @param {HTMLFormElement} form @param {HTMLElement} summary */
function placeSummary(form, summary) {
  form.prepend(summary);
  summary.focus();
}

/**
 * @param {HTMLFormElement} form
 * @param {FieldError[]} errors
 * @param {{ messages?: Record<string, string> }} [opts] messages je Feldname überschreibt den Standardtext
 */
export function showErrors(form, errors, { messages = {} } = {}) {
  clearErrors(form);
  if (!errors.length) return;
  const list = h('ul');
  for (const e of errors) {
    const input = /** @type {HTMLElement | null} */ (form.querySelector(`#${CSS.escape(e.field)}`));
    if (!input) continue;
    const text = messages[e.field] ?? defaultMessage(e);
    const errId = `${e.field}-error`;
    input.setAttribute('aria-invalid', 'true');
    const ids = [...(input.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean), errId];
    input.setAttribute('aria-describedby', ids.join(' '));
    const host = input.closest('.field') ?? input.parentElement;
    host?.append(h('p', { id: errId, class: 'field-error' }, icon('triangle-alert', { size: 20 }), h('span', {}, text)));
    list.append(h('li', {}, h('a', { href: `#${e.field}` }, text)));
  }
  const summary = h('div', { class: 'error-summary', role: 'alert', tabindex: '-1' },
    h('h2', {}, plural('form.errorSummary', errors.length)), list);
  summary.addEventListener('click', (ev) => {
    const a = /** @type {HTMLElement} */ (ev.target).closest('a[href^="#"]');
    if (!a) return;
    ev.preventDefault();
    form.querySelector(/** @type {string} */ (a.getAttribute('href')))?.focus();
  });
  placeSummary(form, summary);
}

/** Nur Zusammenfassung ohne Feldbezug (Login: keine Auskunft über einzelne Felder). */
export function showSummaryOnly(/** @type {HTMLFormElement} */ form, /** @type {string} */ message) {
  clearErrors(form);
  placeSummary(form, h('div', { class: 'error-summary', role: 'alert', tabindex: '-1' },
    h('p', {}, icon('triangle-alert', { size: 20 }), h('span', {}, message))));
}

/** @param {{ fields?: Record<string, any> | string[] } | null | undefined} err */
export function fromValidationError(err) {
  const f = err?.fields;
  // Tatsaechlichen Code uebernehmen statt pauschal 'required' (WR-04)
  if (Array.isArray(f)) return f.map((x) => (typeof x === 'string' ? { field: x, code: 'invalid' } : { field: x.field, code: x.code ?? 'invalid' }));
  return f ? Object.keys(f).map((field) => ({ field, code: f[field]?.code ?? 'invalid' })) : [];
}
