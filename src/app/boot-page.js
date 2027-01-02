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
import { renderShell } from './shell.js';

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
  const main = document.querySelector('main');
  const host = main ?? document.body;
  if (lockForms) for (const el of host.querySelectorAll('form :is(input, button)')) /** @type {HTMLInputElement} */ (el).disabled = true;
  const block = document.createElement('div');
  block.className = 'boot-error-block';
  const box = Object.assign(document.createElement('p'), { className: 'boot-error', textContent: t(key) });
  box.setAttribute('role', 'alert');
  box.dataset.i18n = key;
  block.append(box);
  if (network) {
    const retry = Object.assign(document.createElement('button'), { type: 'button', className: 'btn', textContent: t('auth.error.retry'), onclick: () => location.reload() });
    retry.dataset.variant = 'secondary';
    retry.dataset.i18n = 'auth.error.retry';
    block.append(retry);
  }
  const h1 = host.querySelector('h1');
  // Übersicht vor der Begrüßung: keine leere Überschrift stehen lassen.
  if (h1 && !h1.textContent?.trim()) {
    h1.dataset.i18n = 'nav.dashboard';
    h1.textContent = t('nav.dashboard');
  }
  const head = h1?.closest('.page-head');
  const anchor = head ?? h1;
  if (anchor) anchor.after(block);
  else host.prepend(block);
  if (lockForms || !main) return;
  // Nicht initialisierte Bedienelemente ausblenden; Überschrift, Meldung und Rechtslinks bleiben.
  for (const el of /** @type {HTMLCollectionOf<HTMLElement>} */ (main.children)) if (el !== anchor && el !== block && !el.matches('.legal-foot')) el.hidden = true;
  for (const el of /** @type {HTMLCollectionOf<HTMLElement>} */ (head?.children ?? [])) if (el !== h1) el.hidden = true;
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

/** Marker für Tests: Seite verdrahtet. */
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
  // Lazy, nicht im Seitenbudget.
  import('../ui/dialog-metrics.js').then((m) => m.installDialogMetrics(document)).catch(() => {});
  import('../ui/ripple.js').then((m) => m.installRipple(document)).catch(() => {});
  import('../ui/header-autohide.js').then((m) => m.installHeaderAutohide(document)).catch(() => {});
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
