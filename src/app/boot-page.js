// @ts-check
// Gemeinsamer Seiten-Boot: i18n, Prefs, Menüs, Dialoge, Storage-Hinweis, Auth-Check (D-02).
import { initI18n, t } from './i18n.js';
import { initPrefs } from './prefs.js';
import { initDialogs } from '../ui/dialog.js';
import { initMenus } from '../ui/menu.js';
import { announce } from '../ui/announcer.js';
import { installDialogToastRegions, toast } from '../ui/toast.js';
import { installStorageNotice } from './storage-notice.js';
import { createAuthGateway as createLocalGateway } from './auth/local-gateway.js';
import { ServerAuthGateway } from './auth/http-gateway.js';
import { AUTH_CODES, AuthError } from './auth/gateway.js';
import { detectServerMode, serverUnreachable } from './auth/server-mode.js';
import { FLASH_KEY, readSession } from './auth/session.js';
import { expireSession, loginUrlFor } from './session-expiry.js';
import { initLegalLinks } from './legal-links.js';
import { renderShell, initNavFocus } from './shell.js';

/**
 * Boot-Fehler (z. B. IndexedDB gesperrt): Seite sichtbar machen und Fehler zeigen statt weißer Seite (CR-02).
 * lockForms sperrt die unverdrahteten Formulare.
 * @param {unknown} err
 * @param {{ lockForms?: boolean }} [opts]
 */
export function showBootError(err, { lockForms = false } = {}) {
  document.documentElement.removeAttribute('data-guard');
  const { code, remote } = /** @type {any} */ (err) ?? {};
  // Serverfehler (remote) sind nie ein Problem des Browser-Speichers, auch nicht STORAGE_UNAVAILABLE.
  const network = remote === true || code === AUTH_CODES.NETWORK;
  let key = 'error.generic';
  if (network) key = 'auth.error.network';
  else if (code === 'STORAGE' || code === 'STORAGE_UNAVAILABLE') key = 'error.storage';
  const msg = t(key);
  const box = document.createElement('p');
  box.setAttribute('role', 'alert');
  box.className = 'boot-error';
  box.textContent = msg;
  const host = document.querySelector('main') ?? document.body;
  if (lockForms) for (const el of host.querySelectorAll('form :is(input, button)')) /** @type {HTMLInputElement} */ (el).disabled = true;
  if (network) {
    const retry = Object.assign(document.createElement('button'), { type: 'button', className: 'btn', textContent: t('auth.error.retry'), onclick: () => location.reload() });
    retry.dataset.variant = 'secondary';
    host.prepend(retry);
  }
  host.prepend(box);
}

const SERVER_PROBE_PATHS = ['/login', '/signup', '/settings'];

/**
 * Gateway-Fassade: statischer Betrieb und Gast -> lokal. Servermodus-Probe nur bei Server-Marker
 * oder ohne Marker auf login, signup, settings. Bei serverUnreachable kein Rückfall auf lokal, sondern NETWORK.
 * Server-Marker von vor der Einführung von mode gelten als lokal: einmalige Neuanmeldung
 * (vor Phase 10 nie produktiv deployt).
 * @returns {Promise<{ gateway: any, serverMode: { server: boolean, registration?: string } }>}
 */
async function createAuthGateway() {
  const local = await createLocalGateway();
  const marker = readSession();
  const path = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
  const probe = marker ? marker.mode === 'server' : SERVER_PROBE_PATHS.includes(path);
  const serverMode = probe ? await detectServerMode() : { server: false };
  if (serverUnreachable(marker, path, serverMode)) throw new AuthError(AUTH_CODES.NETWORK);
  if (!serverMode.server) return { gateway: local, serverMode };
  return { gateway: new ServerAuthGateway({ local, onUnauthenticated: () => expireSession() }), serverMode };
}

/** Seite vollständig verdrahtet (Listener aktiv, Zustand synchronisiert): Marker für Tests und Diagnose. */
function markReady() {
  document.documentElement.dataset.ready = '';
}

/**
 * @param {{ guard: 'protected' | 'public-only' | 'public', onReady?: (ctx: { account: any, gateway: any, serverMode?: { server: boolean, registration?: string } }) => void | Promise<void> }} opts
 */
export async function bootPage({ guard, onReady }) {
  await initI18n();
  installStorageNotice(window);
  initPrefs(document);
  initLegalLinks(document);
  initDialogs(document);
  installDialogToastRegions(document);
  // Lazy: Fuß- und Hinweishöhe zählen so nicht ins Seitenbudget.
  import('../ui/dialog-metrics.js').then((m) => m.installDialogMetrics(document)).catch(() => {});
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
  let serverMode;
  // Vor currentAccount() merken: Bei 401 auf /api/auth/me löscht das Gateway den Marker.
  const marker = readSession();
  try {
    ({ gateway, serverMode } = await createAuthGateway());
    gateway.guestName = () => t('shell.guest');
    account = await gateway.currentAccount();
  } catch (err) {
    showBootError(err, { lockForms: guard === 'public-only' });
    throw err;
  }

  if (guard === 'protected') {
    if (!account) {
      const sessionExpired = marker?.mode === 'server' && serverMode?.server;
      location.replace(sessionExpired ? loginUrlFor(location) : '/login?next=' + encodeURIComponent(location.pathname + location.search));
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
    try {
      await onReady?.({ account, gateway, serverMode });
    } catch (err) {
      if (/** @type {any} */ (err)?.code === AUTH_CODES.UNAUTHENTICATED) return; // Weiterleitung läuft
      showBootError(err);
      throw err;
    }
    markReady();
    return;
  }

  // public-only
  if (account) {
    location.replace('/dashboard');
    return;
  }
  document.documentElement.removeAttribute('data-guard');
  await onReady?.({ account: null, gateway, serverMode });
  markReady();
}
