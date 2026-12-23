// @ts-check
// Gemeinsamer Seiten-Boot: i18n, Prefs, Menüs, Dialoge, Storage-Hinweis, Auth-Check (D-02).
import { initI18n, t } from './i18n.js';
import { initPrefs } from './prefs.js';
import { initDialogs } from '../ui/dialog.js';
import { initMenus } from '../ui/menu.js';
import { announce } from '../ui/announcer.js';
import { toast } from '../ui/toast.js';
import { installStorageNotice } from './storage-notice.js';
import { createAuthGateway } from './auth/local-gateway.js';
import { FLASH_KEY } from './auth/session.js';
import { initLegalLinks } from './legal-links.js';
import { renderShell, initNavFocus } from './shell.js';

/**
 * Boot-Fehler (z. B. IndexedDB gesperrt): Seite sichtbar machen und Fehler zeigen statt weißer Seite (CR-02).
 * @param {unknown} err
 */
export function showBootError(err) {
  document.documentElement.removeAttribute('data-guard');
  const code = /** @type {any} */ (err)?.code;
  const msg = t(code === 'STORAGE' || code === 'STORAGE_UNAVAILABLE' ? 'error.storage' : 'error.generic');
  const box = document.createElement('p');
  box.setAttribute('role', 'alert');
  box.className = 'boot-error';
  box.textContent = msg;
  (document.querySelector('main') ?? document.body).prepend(box);
}

/** Seite vollständig verdrahtet (Listener aktiv, Zustand synchronisiert): Marker für Tests und Diagnose. */
function markReady() {
  document.documentElement.dataset.ready = '';
}

/**
 * @param {{ guard: 'protected' | 'public-only' | 'public', onReady?: (ctx: { account: any, gateway: any }) => void | Promise<void> }} opts
 */
export async function bootPage({ guard, onReady }) {
  await initI18n();
  installStorageNotice(window);
  initPrefs(document);
  initLegalLinks(document);
  initDialogs(document);
  initMenus(document);
  document.addEventListener('themechange', (e) => {
    announce(t('announce.theme', { name: t('theme.' + /** @type {CustomEvent} */ (e).detail.theme) }));
  });
  document.addEventListener('localechange', (e) => {
    const { announcement, previous } = /** @type {CustomEvent} */ (e).detail;
    announce(announcement, { lang: previous });
  });

  let flash = null;
  try {
    flash = sessionStorage.getItem(FLASH_KEY);
    if (flash) sessionStorage.removeItem(FLASH_KEY);
  } catch {
    // gesperrt
  }
  if (flash === 'auth.loggedOut') announce(t('auth.loggedOut'));
  else if (flash === 'auth.accountDeleted') toast(t('auth.accountDeleted')); // Toast-Region ist live

  if (guard === 'public') {
    await onReady?.({ account: null, gateway: null });
    markReady();
    return;
  }

  let gateway;
  let account;
  try {
    gateway = await createAuthGateway();
    gateway.guestName = () => t('shell.guest');
    account = await gateway.currentAccount();
  } catch (err) {
    showBootError(err);
    throw err;
  }

  if (guard === 'protected') {
    if (!account) {
      location.replace('/login?next=' + encodeURIComponent(location.pathname + location.search));
      return;
    }
    renderShell(account, gateway);
    document.documentElement.removeAttribute('data-guard');
    initNavFocus();
    try {
      const [{ initPalette }, { initShortcuts }] = await Promise.all([import('./palette.js'), import('./shortcuts.js')]);
      initShortcuts({ palette: initPalette({ account }) });
    } catch (err) {
      console.error(err);
    }
    await onReady?.({ account, gateway });
    markReady();
    return;
  }

  // public-only
  if (account) {
    location.replace('/dashboard');
    return;
  }
  document.documentElement.removeAttribute('data-guard');
  await onReady?.({ account: null, gateway });
  markReady();
}
