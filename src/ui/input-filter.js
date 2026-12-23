// @ts-check
// Eingabefilter für Felder mit geschlossenem Zeichensatz (Telefon, WIP-Limit).
// Nie still: jede Abweisung zeigt einen verknüpften Hinweis und sagt ihn polite an (WCAG 3.3.1, 4.1.3).
import { h, icon } from './dom.js';
import { t } from '../app/i18n.js';
import { announceDebounced } from './announcer.js';
import { filterText } from '../app/input-rules.js';

const PASTE_TYPES = new Set(['insertText', 'insertReplacementText', 'insertFromPaste', 'insertFromDrop']);

/**
 * @param {HTMLInputElement} input
 * @param {{ rule: 'phone' | 'digits', hintKey: string }} opts
 * @returns {{ detach: () => void, reset: () => void }}
 */
export function attachInputFilter(input, { rule, hintKey }) {
  const hintId = `${input.id}-filter-hint`;
  /** @type {HTMLElement | null} */
  let hint = null;
  let visible = false;
  let handled = false;
  let left = false; // Feld seit der Abweisung verlassen: erst dann verschwindet der Hinweis (kein Zeitlimit, 2.2.1)

  const ids = () => (input.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
  function setLink(/** @type {boolean} */ on) {
    const rest = ids().filter((x) => x !== hintId);
    if (on) rest.push(hintId);
    if (rest.length) input.setAttribute('aria-describedby', rest.join(' '));
    else input.removeAttribute('aria-describedby');
  }
  function paintText() {
    const span = hint?.querySelector('span');
    if (span) span.textContent = t(hintKey);
  }
  function show() {
    if (!hint) {
      hint = h('p', { class: 'field-hint input-filter-hint', id: hintId }, icon('info', { size: 16 }), h('span', {}));
      (input.closest('.field') ?? input.parentElement)?.append(hint);
    }
    paintText();
    hint.hidden = false;
    visible = true;
    left = false;
    setLink(true);
    announceDebounced(t(hintKey));
  }
  function hide() {
    if (!visible) return;
    visible = false;
    if (hint) hint.hidden = true;
    setLink(false);
  }

  /** @param {InputEvent} e */
  function onBefore(e) {
    if (!PASTE_TYPES.has(e.inputType)) return;
    const text = e.data ?? e.dataTransfer?.getData('text/plain') ?? '';
    const { value, rejected } = filterText(text, rule);
    if (!rejected) return;
    e.preventDefault();
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    let rest = value;
    if (input.maxLength >= 0) rest = [...rest].slice(0, Math.max(0, input.maxLength - (input.value.length - (end - start)))).join('');
    if (rest) {
      input.setRangeText(rest, start, end, 'end');
      handled = true;
      input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: rest }));
      handled = false;
    }
    show();
  }

  /** Fallback für Komposition, Autofill und Tastaturen ohne verlässliches beforeinput-data. */
  function onInput(/** @type {Event} */ e) {
    if (handled || /** @type {InputEvent} */ (e).isComposing) return;
    const { value, rejected } = filterText(input.value, rule);
    if (!rejected) { if (left) hide(); return; }
    const caret = input.selectionStart ?? input.value.length;
    const before = filterText(input.value.slice(0, caret), rule).value.length;
    input.value = value;
    input.setSelectionRange(before, before);
    show();
  }
  const onLeave = () => { left = true; };
  const onEnd = () => onInput(new Event('input'));

  input.addEventListener('beforeinput', /** @type {any} */ (onBefore));
  input.addEventListener('input', onInput);
  input.addEventListener('compositionend', onEnd);
  input.addEventListener('blur', onLeave);
  const onLocale = () => paintText();
  document.addEventListener('localechange', onLocale);

  return {
    detach() {
      input.removeEventListener('beforeinput', /** @type {any} */ (onBefore));
      input.removeEventListener('input', onInput);
      input.removeEventListener('compositionend', onEnd);
      input.removeEventListener('blur', onLeave);
      document.removeEventListener('localechange', onLocale);
    },
    reset() { hide(); },
  };
}
