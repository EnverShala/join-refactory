// @ts-check
import { t, plural } from '../app/i18n.js';
import { PW_MIN, pwLen } from '../app/auth/password.js';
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

/**
 * Stärke-Hinweis (rein informativ): entprellt 600 ms, nur bei geändertem Text, per role=status höflich angesagt.
 * @param {HTMLInputElement} input @param {HTMLElement} out
 * @param {{ assess: (pw: string) => { level: string } }} deps Plural kommt aus dem i18n-Import
 * @returns {() => void} Neuzeichnen (z. B. nach Sprachwechsel)
 */
export function initStrengthHint(input, out, { assess }) {
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  const text = () => {
    const { level } = assess(input.value);
    if (level === 'empty') return '';
    if (level === 'too-short') return plural('auth.strength.short', PW_MIN - pwLen(input.value));
    if (level === 'common') return t('auth.strength.common');
    return level === 'strong' ? `${t('auth.strength.ok')} ${t('auth.strength.long')}` : t('auth.strength.ok');
  };
  const paint = () => {
    const next = text();
    if (out.textContent !== next) out.textContent = next;
  };
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(paint, 600);
  });
  document.addEventListener('localechange', paint);
  return paint;
}

/** Meldungstext für Rate-Limit (Wartezeit auf Minuten aufgerundet). @param {{ retryAfter?: number }} err */
export function rateLimitedText(err) {
  const ra = Number(err?.retryAfter);
  if (!Number.isFinite(ra) || ra <= 0) return t('auth.error.rateLimitedNoTime');
  return plural('auth.error.rateLimited', Math.max(1, Math.ceil(ra / 60)));
}

/** Text für gemeinsame Fehlercodes (Login, Signup, Passwortwechsel); null = kein gemeinsamer Code, der Aufrufer wählt den Text. @param {any} err */
export function commonAuthError(err) {
  const code = err?.code;
  if (code === 'RATE_LIMITED') return rateLimitedText(err);
  if (code === 'BUSY') return t('auth.error.busy');
  if (code === 'NETWORK') return t('auth.error.network');
  if (code === 'UNAUTHENTICATED') return t('auth.error.sessionExpired');
  if (code === 'SERVER') return t('error.generic');
  if (code === 'STORAGE') return t('error.storage');
  return null;
}

const LOCK_DEFAULT_S = 30;
const LOCK_MAX_S = 24 * 60 * 60;
/** @type {WeakMap<HTMLElement, ReturnType<typeof setTimeout>>} */
const lockTimers = new WeakMap();

/** @param {HTMLElement} btn */
export const isLocked = (btn) => btn.getAttribute('aria-disabled') === 'true';

/**
 * 429-Sperre (10-UI-SPEC): aria-disabled statt disabled, damit der Fokus erhalten bleibt. Nach Ablauf
 * still wieder frei (keine Ansage, keine Fokusänderung). Reiner Komfort, das Limit setzt der Server.
 * @param {HTMLElement} btn @param {{ retryAfter?: number }} err retryAfter in Sekunden
 */
export function lockSubmit(btn, err) {
  const ra = Number(err?.retryAfter);
  const seconds = Number.isFinite(ra) && ra > 0 ? Math.min(ra, LOCK_MAX_S) : LOCK_DEFAULT_S;
  clearTimeout(lockTimers.get(btn));
  btn.setAttribute('aria-disabled', 'true');
  lockTimers.set(btn, setTimeout(() => btn.removeAttribute('aria-disabled'), seconds * 1000));
}
