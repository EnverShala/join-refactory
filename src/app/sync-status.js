// @ts-check
// Sichtbarer Sync-Zustand: Verbindungs-Banner, Statuszeile, Popover und "Jetzt aktualisieren".
// Nur im Servermodus per import() geladen; im Gast-Modus bleiben alle Elemente hidden.
import { t, getLocale } from './i18n.js';
import { readAutoRefresh, setAutoRefresh, onAutoRefreshChange } from './prefs.js';
import { formatLastUpdated } from './sync-logic.js';
import { announce, announceQueued } from '../ui/announcer.js';
import { guard } from '../ui/busy.js';
import { topModalDialog } from '../ui/modal.js';
import { icon } from '../ui/dom.js';

/** Abstand, in dem die relative Zeit neu gezeichnet wird (D-08). */
const LINE_INTERVAL_MS = 30000;

/** DOM nur bei geändertem Text anfassen. @param {Element | null | undefined} el @param {string} text */
function setText(el, text) {
  if (el && el.textContent !== text) el.textContent = text;
}

/**
 * @param {{
 *   sync: any,
 *   scope: 'board' | 'contacts' | 'dashboard',
 *   root?: Document,
 *   isBusy?: () => boolean,
 * }} options
 */
export function initSyncStatus({ sync, scope, root = document, isBusy = () => false }) {
  const $ = (/** @type {string} */ sel) => /** @type {HTMLElement | null} */ (root.querySelector(sel));
  const button = $('#sync-button');
  const box = /** @type {HTMLInputElement | null} */ ($('#sync-auto'));
  const line = $('[data-sync-line]');
  const last = $('[data-sync-last]');
  const banner = $('[data-sync-banner]');
  const refreshButtons = /** @type {HTMLElement[]} */ ([...root.querySelectorAll('[data-action="sync-refresh"]')]);

  /** Zustand, den der Banner gerade zeigt. */
  let shown = 'ok';
  /** Zuletzt wirklich angesagter Zustand; ohne Ansage gibt es auch keine Entwarnung. */
  let spoken = 'ok';
  /** Wegen eines modalen Dialogs zurückgehaltene Ansage. @type {{ state: string, text: string } | null} */
  let held = null;
  let bannerText = '';
  let refreshing = 0;
  /** Läuft, solange der Server eine Wartezeit verlangt. @type {ReturnType<typeof setTimeout> | undefined} */
  let blockTimer;
  let blocked = false;

  function paintSwitch() {
    const on = sync.enabled;
    if (box) box.checked = on;
    setText(box?.closest('.settings-row')?.querySelector('[data-switch-state]'), t(on ? 'settings.state.on' : 'settings.state.off'));
    setText(button?.querySelector('[data-sync-label]'), t(on ? 'sync.button.on' : 'sync.button.off'));
  }

  function paintLine() {
    const at = sync.status.lastSuccess;
    let text = '';
    if (!sync.enabled) text = t('sync.line.off');
    else if (at !== null) text = t('sync.line.updated', { time: formatLastUpdated(at, Date.now(), { t, locale: getLocale() }) });
    if (line) {
      setText(line.querySelector('[data-sync-text]'), text);
      line.hidden = !text;
    }
    if (last) {
      setText(last, text);
      last.hidden = !text;
    }
  }

  function paintBlocked() {
    for (const el of refreshButtons) {
      if (blocked) el.setAttribute('aria-disabled', 'true');
      else if (el.getAttribute('aria-busy') !== 'true') el.removeAttribute('aria-disabled');
    }
  }

  /** Übersicht (D-05): Der Knopf der Statuszeile steht nur bei ausgeschalteter Automatik ohne Banner. */
  function paintRefresh() {
    if (scope !== 'dashboard') return;
    const el = $('[data-sync-line] [data-action="sync-refresh"]');
    if (!el) return;
    const hide = sync.enabled || shown !== 'ok';
    const hadFocus = hide && root.activeElement === el;
    el.hidden = hide;
    if (hadFocus) $('main h1')?.focus();
  }

  /** @param {number | null} ms Wartezeit aus Retry-After oder null */
  function block(ms) {
    clearTimeout(blockTimer);
    blocked = ms !== null && ms > 0;
    if (blocked) blockTimer = setTimeout(() => { blocked = false; paintBlocked(); }, /** @type {number} */ (ms));
    paintBlocked();
  }

  function composeBanner() {
    const { state, retryAfterMs } = sync.status;
    if (state === 'offline') return t('sync.banner.offline');
    if (state === 'server') return t('sync.banner.server');
    if (!retryAfterMs) return t('sync.banner.rateNoTime');
    const time = new Intl.RelativeTimeFormat(getLocale(), { numeric: 'auto' }).format(Math.ceil(retryAfterMs / 1000), 'second');
    return t('sync.banner.rate', { time });
  }

  function fillBanner() {
    bannerText = composeBanner();
    setText(banner?.querySelector('[data-banner-text]'), bannerText);
    banner?.querySelector('[data-banner-icon]')?.replaceChildren(icon(shown === 'server' ? 'triangle-alert' : 'info', { size: 20 }));
  }

  /** Die Live-Region ist hinter einem modalen Dialog inert, deshalb wartet die Ansage. @param {string} text */
  function say(text) {
    if (topModalDialog(root)) {
      held = { state: shown, text };
      return;
    }
    held = null;
    spoken = shown;
    // Während "Jetzt aktualisieren" folgt noch dessen eigene Ansage; die Entwarnung darf nicht untergehen.
    if (refreshing && shown === 'ok') announceQueued(text);
    else announce(text);
  }

  function leaveBanner() {
    const hadFocus = !!banner?.contains(root.activeElement);
    if (banner) banner.hidden = true;
    if (hadFocus) ((scope !== 'dashboard' && button) || $('main h1'))?.focus();
    if (spoken === 'ok') held = null;
    else say(t('sync.announce.restored'));
  }

  /** Banner an den Zustand angleichen; während einer Geste springt nichts (nach moveidle erneut). */
  function render() {
    const { state } = sync.status;
    if (isBusy()) return;
    if (state === shown) {
      // Neue Retry-After-Zeit: nur der Text zieht nach, ohne neue Ansage.
      if (state !== 'ok') fillBanner();
      return;
    }
    shown = state;
    paintRefresh();
    if (state === 'ok') {
      leaveBanner();
      return;
    }
    fillBanner();
    if (banner) banner.hidden = false;
    say(bannerText);
  }

  function releaseHeld() {
    if (!held || topModalDialog(root)) return;
    const { state, text } = held;
    held = null;
    if (state !== shown) return;
    spoken = state;
    announce(text);
  }

  sync.addEventListener('status', () => {
    const { state, retryAfterMs } = sync.status;
    block(state === 'rate' ? retryAfterMs : null);
    render();
    paintLine();
  });
  sync.addEventListener('success', paintLine);
  sync.addEventListener('enabledchange', () => { paintSwitch(); paintLine(); paintRefresh(); });
  root.addEventListener('moveidle', render, true);
  // close blubbert nicht; der Dialog ist erst nach dem Ereignis wirklich aus dem Stapel.
  root.addEventListener('close', () => setTimeout(releaseHeld, 0), true);
  root.addEventListener('localechange', () => {
    paintSwitch();
    paintLine();
    if (shown !== 'ok') fillBanner();
  });
  setInterval(paintLine, LINE_INTERVAL_MS);

  for (const el of refreshButtons) {
    el.addEventListener('click', () => {
      if (blocked) return;
      guard(el, async () => {
        const before = shown;
        refreshing++;
        try {
          // Erfolg und neuer Zustand sagen sich selbst an; steht der Banner schon, wird er wiederholt (D-20).
          if (!(await sync.refresh()) && shown === before && shown !== 'ok') say(bannerText);
        } finally {
          refreshing--;
        }
      })?.then(paintBlocked).catch((e) => console.error(e));
    });
  }

  box?.addEventListener('change', () => setAutoRefresh(box.checked));
  onAutoRefreshChange((on) => sync.setEnabled(on));
  sync.setEnabled(readAutoRefresh());

  if (button) button.hidden = false;
  paintSwitch();
  paintLine();
  paintRefresh();
  block(sync.status.state === 'rate' ? sync.status.retryAfterMs : null);
  render();
}
