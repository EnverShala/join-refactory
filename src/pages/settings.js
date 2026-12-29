// @ts-check
import { bootPage } from '../app/boot-page.js';
import { openPageRepository } from '../app/page-repo.js';
import { initDataSettings } from '../app/data-settings.js';
import { announce } from '../ui/announcer.js';
import { t } from '../app/i18n.js';
import { readDensity, setDensity, readShortcutsEnabled, setShortcutsEnabled } from '../app/prefs.js';

/** @param {HTMLInputElement} box */
function paintState(box) {
  const state = document.querySelector('[data-switch-state]');
  if (state) state.textContent = t(box.checked ? 'settings.state.on' : 'settings.state.off');
}

async function init({ account, gateway, serverMode }) {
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
  const repo = await openPageRepository(account);
  initDataSettings({ repo, account, gateway, root: document });
  // Serverseitige Kontolöschung (DELETE /api/auth/me, ACC-04) folgt in Phase 13. Bis dahin wäre
  // die Aktion irreführend (DSGVO Art. 17). Die Zeile ist im HTML hidden und erscheint erst hier,
  // verdrahtet und nur für lokale Konten und Gäste (IN-02).
  if (!serverMode?.server || account?.isGuest) {
    /** @type {HTMLElement} */ (document.getElementById('account-delete-row')).hidden = false;
  }
}

bootPage({ guard: 'protected', onReady: init }).catch((err) => console.error(err));
