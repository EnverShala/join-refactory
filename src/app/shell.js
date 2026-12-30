// @ts-check
// Befüllt die statische Shell (Name, Avatar, Gast-Chip), Logout, Nav-Fokus, Multi-Tab-Logout.
import { h, icon } from '../ui/dom.js';
import { toast } from '../ui/toast.js';
import { t } from './i18n.js';
import { FLASH_KEY, NAV_KEY, SESSION_KEY } from './auth/session.js';
import { clearDraft, holdSessionExpiry } from './session-expiry.js';

/** @param {string} name */
const initials = (name) => [...name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => [...p][0])].join('').toUpperCase() || '?';

/**
 * @param {{ name: string, isGuest: boolean }} account
 * @param {{ logOut(): Promise<void> }} gateway
 */
export function renderShell(account, gateway) {
  const displayName = () => (account.isGuest ? t('shell.guest') : account.name);

  const paint = () => {
    const name = displayName();
    for (const el of document.querySelectorAll('[data-user-name]')) el.textContent = name;
    const trigger = document.querySelector('[popovertarget="user-menu"]');
    // Kein aria-label: sichtbarer Name bleibt Teil des zugänglichen Namens (2.5.3).
    const hint = trigger?.querySelector('[data-user-hint]');
    if (hint) hint.textContent = t('menu.user');
    const slot = document.querySelector('[data-guest-slot]');
    if (slot) {
      slot.replaceChildren();
      slot.removeAttribute('title');
      if (account.isGuest) {
        // Mobil nur Kurztext sichtbar, Langfassung bleibt für Screenreader und als Tooltip erhalten.
        slot.setAttribute('title', t('shell.guestChip'));
        slot.append(icon('info', { size: 20 }), h('span', { class: 'guest-short', 'aria-hidden': 'true' }, t('shell.guestChip.short')), h('span', { class: 'guest-long' }, t('shell.guestChip')));
      }
    }
    const avatar = trigger?.querySelector('[data-avatar]');
    if (avatar) avatar.textContent = initials(name);
  };

  const trigger = document.querySelector('[popovertarget="user-menu"]');
  if (trigger && !trigger.querySelector('[data-user-hint]')) {
    trigger.removeAttribute('aria-label');
    trigger.removeAttribute('data-i18n-attr');
    trigger.append(h('span', { class: 'visually-hidden', 'data-user-hint': '' }));
  }
  if (trigger && !trigger.querySelector('[data-avatar]')) {
    trigger.prepend(h('span', { class: 'avatar', 'data-avatar': '', 'aria-hidden': 'true' }));
    trigger.querySelector(':scope > svg.icon')?.remove();
  }
  paint();
  document.addEventListener('localechange', paint);
  // Eigener Kontakt umbenannt (13-IN-11): still neu zeichnen, ohne Ansage und Fokuswechsel.
  document.addEventListener('accountchange', paint);

  let pending = false;
  document.querySelector('button[data-action="logout"]')?.addEventListener('click', async (e) => {
    if (pending) return;
    pending = true;
    // Kein disabled: ein deaktivierter Button kann den Fokus nicht halten (2.4.3).
    const button = /** @type {Element} */ (e.currentTarget);
    button.setAttribute('aria-busy', 'true');
    // Bewusstes Abmelden verwirft einen gesicherten Entwurf (AUTH-14).
    clearDraft();
    const releaseExpiry = holdSessionExpiry();
    try {
      await gateway.logOut();
    } catch (err) {
      console.warn('logOut', err);
      pending = false;
      button.removeAttribute('aria-busy');
      toast(t(/** @type {any} */ (err)?.code === 'NETWORK' ? 'auth.error.network' : 'error.generic'));
      releaseExpiry();
      return;
    }
    try {
      sessionStorage.setItem(FLASH_KEY, 'auth.loggedOut');
    } catch {
      // gesperrt: nur die Meldung entfällt
    }
    location.replace('/login');
  });

  window.addEventListener('storage', (e) => {
    if (e.key !== SESSION_KEY || e.oldValue === e.newValue) return;
    // Abmeldung oder Kontowechsel in anderem Tab: nie im fremden Konto weiterarbeiten (WR-05)
    if (e.newValue === null) location.replace('/login');
    else location.reload();
  });
}

/** Fokus auf h1 nur nach Klick in der App-Navigation (NAV-02). */
export function initNavFocus() {
  document.addEventListener('click', (e) => {
    if (/** @type {Element} */ (e.target).closest?.('.nav-item, .bottom-item')) {
      try {
        sessionStorage.setItem(NAV_KEY, '1');
      } catch {
        // gesperrt
      }
    }
  });
  try {
    if (sessionStorage.getItem(NAV_KEY)) {
      sessionStorage.removeItem(NAV_KEY);
      /** @type {HTMLElement | null} */ (document.querySelector('main h1'))?.focus({ preventScroll: true });
    }
  } catch {
    // gesperrt
  }
}
