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
 * @param {{ assess: (pw: string) => { level: string }, plural: (key: string, n: number) => string }} deps
 * @returns {() => void} Neuzeichnen (z. B. nach Sprachwechsel)
 */
export function initStrengthHint(input, out, { assess, plural }) {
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
