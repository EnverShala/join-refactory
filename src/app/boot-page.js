// @ts-check
// Gemeinsamer Seiten-Boot: i18n, Prefs, Menüs, Dialoge, Storage-Hinweis, Auth-Check (D-02).
import { initI18n, t } from './i18n.js';
import { initPrefs } from './prefs.js';
import { initDialogs } from '../ui/dialog.js';
import { initMenus } from '../ui/menu.js';
import { announce } from '../ui/announcer.js';
import { installStorageNotice } from './storage-notice.js';
import { createAuthGateway } from './auth/local-gateway.js';
import { FLASH_KEY } from './auth/session.js';
import { renderShell, initNavFocus } from './shell.js';

/**
 * @param {{ guard: 'protected' | 'public-only' | 'public', onReady?: (ctx: { account: any, gateway: any }) => void | Promise<void> }} opts
 */
export async function bootPage({ guard, onReady }) {
  await initI18n();
  installStorageNotice(window);
  initPrefs(document);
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

  if (guard === 'public') {
    await onReady?.({ account: null, gateway: null });
    return;
  }

  const gateway = await createAuthGateway();
  gateway.guestName = () => t('shell.guest');
  const account = await gateway.currentAccount();

  if (guard === 'protected') {
    if (!account) {
      location.replace('/login?next=' + encodeURIComponent(location.pathname + location.search));
      return;
    }
    renderShell(account, gateway);
    document.documentElement.removeAttribute('data-guard');
    initNavFocus();
    await onReady?.({ account, gateway });
    return;
  }

  // public-only
  if (account) {
    location.replace('/dashboard');
    return;
  }
  document.documentElement.removeAttribute('data-guard');
  await onReady?.({ account: null, gateway });
}
