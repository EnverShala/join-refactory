// @ts-check
import { bootPage } from '../app/boot-page.js';
import { openPageRepository } from '../app/page-repo.js';
import { announce } from '../ui/announcer.js';
import { t } from '../app/i18n.js';
import { readDensity, setDensity, readShortcutsEnabled, setShortcutsEnabled, readAutoRefresh, setAutoRefresh, onAutoRefreshChange } from '../app/prefs.js';

/** @param {HTMLInputElement} box */
function paintState(box) {
  const state = box.closest('.settings-row')?.querySelector('[data-switch-state]');
  if (state) state.textContent = t(box.checked ? 'settings.state.on' : 'settings.state.off');
}

/** Schalter für den Änderungs-Abruf; die Seite selbst fragt nicht ab. Der Schalterzustand ist die Ansage. */
function initSyncSetting() {
  const box = /** @type {HTMLInputElement} */ (document.getElementById('settings-auto-refresh'));
  const show = (/** @type {boolean} */ on) => {
    box.checked = on;
    paintState(box);
  };
  show(readAutoRefresh());
  box.addEventListener('change', () => {
    setAutoRefresh(box.checked);
    paintState(box);
  });
  onAutoRefreshChange(show);
  document.addEventListener('localechange', () => paintState(box));
  /** @type {HTMLElement} */ (document.getElementById('sync-section')).hidden = false;
}

/** Der Abschnitt startet hidden; der Browser kann den Anker #daten daher nicht selbst anspringen. */
function jumpToData() {
  if (location.hash !== '#daten') return;
  const heading = /** @type {HTMLElement} */ (document.getElementById('set-data'));
  heading.scrollIntoView();
  heading.focus({ preventScroll: true });
}

/**
 * Export, Import und Löschen wirken nur auf den Browser-Speicher. Im Servermodus bleibt der Abschnitt
 * hidden und wird nicht verdrahtet (SYNC-09, UI-SPEC §6).
 */
async function initLocalData({ account, gateway, serverMode }) {
  const [repo, { initDataSettings }] = await Promise.all([openPageRepository(account), import('../app/data-settings.js')]);
  initDataSettings({ repo, account, gateway, root: document });
  // Serverseitige Kontolöschung (DELETE /api/auth/me, ACC-04) folgt in Phase 13. Bis dahin wäre
  // die Aktion irreführend (DSGVO Art. 17). Die Zeile ist im HTML hidden und erscheint erst hier,
  // verdrahtet und nur für lokale Konten und Gäste (IN-02).
  if (!serverMode?.server || account?.isGuest) {
    /** @type {HTMLElement} */ (document.getElementById('account-delete-row')).hidden = false;
  }
  /** @type {HTMLElement} */ (document.getElementById('daten')).hidden = false;
  window.addEventListener('hashchange', jumpToData);
  jumpToData();
}

async function init({ account, gateway, serverMode }) {
  if (serverMode?.server && !account?.isGuest) initSyncSetting();
  if (serverMode?.server && !account?.isGuest && typeof gateway?.changePassword === 'function') {
    (await import("./settings-password.js")).initPasswordForm(gateway);
    /** @type {HTMLElement} */ (document.getElementById('password-section')).hidden = false;
  }
  setDensity(readDensity());
  const box = /** @type {HTMLInputElement} */ (document.getElementById('settings-shortcuts'));
  box.checked = readShortcutsEnabled();
  paintState(box);
  document.addEventListener('localechange', () => paintState(box));
  document.querySelector('[data-density-settings]')?.addEventListener('change', (e) => {
    setDensity(/** @type {HTMLInputElement} */ (e.target).value, { persist: true });
    announce(t('settings.saved', { name: `${t('settings.density')}: ${t('density.' + readDensity())}` }));
  });
  box.addEventListener('change', () => {
    setShortcutsEnabled(box.checked);
    paintState(box);
    announce(t('settings.saved', { name: t(box.checked ? 'settings.shortcuts.on' : 'settings.shortcuts.off').replace(/\.$/, '') }));
  });
  if (account.mode !== 'server') await initLocalData({ account, gateway, serverMode });
}

bootPage({ guard: 'protected', onReady: init }).catch((err) => console.error(err));
