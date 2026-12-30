// @ts-check
// Kontolöschung im Server-Modus (D-14 bis D-16): Folgenliste, Passwortbestätigung, Schutz vor doppeltem
// Absenden, lokales Aufräumen und Weiterleitung. Wird erst beim Klick geladen. Nur textContent.
import { t, applyI18n } from './i18n.js';
import { openDialog } from '../ui/dialog.js';
import { toast } from '../ui/toast.js';
import { guard, isBusy } from '../ui/busy.js';
import { revealInDialog } from '../ui/dialog-metrics.js';
import { h, icon } from '../ui/dom.js';
import { initPasswordToggles } from '../pages/password-toggle.js';
import { paintLastExport, runExport } from './export-download.js';
import { clearBackupPrefs } from './backup-prefs.js';
import { clearDraft } from './session-expiry.js';
import { FLASH_KEY } from './auth/session.js';
import { deleteDatabaseWait } from './auth/local-gateway.js';
import { openRegistry } from './auth/registry.js';
import { dbName } from '../data/index.js';

const CONSEQUENCES = ['sessions', 'account', 'assignments', 'kept', 'final'];
/** Zeitgrenze je Aufräumschritt: Ein blockierter Tab darf die Weiterleitung nicht aufhalten. */
const CLEANUP_TIMEOUT_MS = 3000;

/** @param {string} tag @param {string} key @param {Record<string, any>} [attrs] */
const text = (tag, key, attrs = {}) => h(tag, { ...attrs, 'data-i18n': key });

/** @param {HTMLElement} el @param {string} key Der Schlüssel bleibt am Element, damit ein Sprachwechsel wirkt. */
function setText(el, key) {
  el.setAttribute('data-i18n', key);
  el.textContent = t(key);
}

/** @param {Record<string, any>} attrs @param {...any} children */
const button = (attrs, ...children) => h('button', { type: 'button', class: 'btn', ...attrs }, ...children);

/** @param {{ email?: string }} account */
function buildContent(account) {
  const header = h('div', { class: 'dialog-header' },
    text('h2', 'data.account.title', { id: 'delete-title' }),
    button({
      class: 'btn dialog-close', 'data-variant': 'ghost', 'data-icon-only': true, 'data-dialog-close': true,
      'data-i18n-attr': 'aria-label:dialog.close',
    }, icon('x')));

  const field = h('div', { class: 'field' },
    text('label', 'field.passwordCurrent', { for: 'delete-password' }),
    h('div', { class: 'password-wrap' },
      h('input', {
        id: 'delete-password', type: 'password', required: true, maxlength: 128,
        autocomplete: 'current-password', 'data-pw': true,
      }),
      button({ 'data-variant': 'ghost', 'data-pw-toggle': true, 'data-i18n-attr': 'aria-label:auth.password.show' }, icon('eye'))),
    h('p', { id: 'delete-password-error', class: 'field-error' }, icon('triangle-alert', { size: 20 }), h('span')));

  const body = h('div', { class: 'dialog-body' },
    text('p', 'data.server.delete.intro', { id: 'delete-text' }),
    h('ul', {}, CONSEQUENCES.map((key) => text('li', `data.server.delete.${key}`))),
    h('div', { class: 'cluster' },
      button({ 'data-variant': 'secondary', 'data-action': 'export' }, icon('download'), text('span', 'data.server.delete.export'))),
    // Für Passwortmanager: ordnet das Passwort dem richtigen Konto zu.
    h('input', { type: 'text', autocomplete: 'username', value: account.email ?? '', readonly: true, hidden: true }),
    field,
    h('div', { class: 'import-error', role: 'alert', hidden: true }, icon('triangle-alert'), h('p')));

  const footer = h('div', { class: 'dialog-footer' },
    button({ 'data-variant': 'secondary', 'data-dialog-close': true, autofocus: true }, text('span', 'data.account.keep')),
    button({ type: 'submit', 'data-variant': 'danger' }, text('span', 'data.server.delete.confirm')));

  return [header, h('form', { novalidate: true }, body, footer)];
}

/** @param {Promise<unknown>} promise */
function withTimeout(promise) {
  return Promise.race([promise, new Promise((resolve) => { setTimeout(resolve, CLEANUP_TIMEOUT_MS); })]);
}

/** @param {string} name */
async function hasDatabase(name) {
  return (await indexedDB.databases()).some((db) => db.name === name);
}

/**
 * Räumt die Reste des Kontos in diesem Browser auf (D-15). Jeder Schritt steht für sich; keiner legt
 * eine Datenbank neu an, und ein Fehler hält die Weiterleitung nicht auf.
 * @param {string} id
 */
async function cleanupLocal(id) {
  const steps = [
    () => clearDraft(),
    () => clearBackupPrefs(localStorage, id),
    async () => {
      if (await hasDatabase(dbName(id))) await deleteDatabaseWait(dbName(id));
    },
    async () => {
      if (!(await hasDatabase('join-accounts'))) return;
      const registry = await openRegistry();
      try {
        await registry.remove(id);
      } finally {
        registry.close();
      }
    },
  ];
  for (const step of steps) {
    try {
      await withTimeout(Promise.resolve(step()));
    } catch (err) {
      console.warn(err);
    }
  }
}

/** Baut den Dialog einmalig auf und verdrahtet ihn.
 * @param {HTMLDialogElement} dialog
 * @param {{ root: Document, account: { id: string, email?: string }, gateway: any, repo: any }} ctx */
function setup(dialog, { root, account, gateway, repo }) {
  dialog.replaceChildren(...buildContent(account));
  const $ = (/** @type {string} */ sel) => /** @type {HTMLElement} */ (dialog.querySelector(sel));
  const form = /** @type {HTMLFormElement} */ ($('form'));
  const input = /** @type {HTMLInputElement} */ ($('#delete-password'));
  const fieldError = $('.field-error span');
  const errorBox = $('.import-error');
  const errorText = $('.import-error p');
  const confirm = $('[type="submit"]');
  const confirmLabel = /** @type {HTMLElement} */ (confirm.querySelector('span'));
  const exportButton = $('[data-action="export"]');
  const toggle = $('[data-pw-toggle]');
  initPasswordToggles(form);

  function clearErrors() {
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
    fieldError.removeAttribute('data-i18n');
    fieldError.textContent = '';
    errorBox.hidden = true;
    errorText.removeAttribute('data-i18n');
    errorText.textContent = '';
  }

  /** Der Fokus samt Beschreibung ist die Ansage. @param {string} key */
  function showFieldError(key) {
    setText(fieldError, key);
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', 'delete-password-error');
    input.focus();
    // Beschriftung, Feld und Fehlertext gemeinsam über den Fuß holen (D-01).
    revealInDialog(/** @type {Element} */ (input.closest('.field')));
  }

  /** @param {any} err */
  function showFailure(err) {
    input.value = '';
    const key = err?.code === 'INVALID_PASSWORD' ? 'data.server.delete.error.password'
      : err?.code === 'RATE_LIMITED' ? 'data.server.delete.error.rate' : 'data.server.delete.error.unknown';
    // Erzwingt der Browser das Schließen (zweimal Esc), darf die Ursache nicht verloren gehen.
    if (!dialog.open) return void toast(t(key));
    if (err?.code === 'INVALID_PASSWORD') return showFieldError(key);
    setText(errorText, key);
    errorBox.hidden = false;
    // Erst der Fokus ohne eigenes Scrollen, dann die Box sichtbar machen; angesagt wird nur role="alert" (D-01).
    input.focus({ preventScroll: true });
    revealInDialog(errorBox);
  }

  async function submit() {
    const password = input.value;
    clearErrors();
    if (!password) return showFieldError('error.required');
    const timer = setTimeout(() => setText(confirmLabel, 'data.server.delete.busy'), 200);
    try {
      await gateway.deleteServerAccount(password);
    } catch (err) {
      console.error(err);
      return showFailure(err);
    } finally {
      clearTimeout(timer);
      setText(confirmLabel, 'data.server.delete.confirm');
    }
    input.value = '';
    await cleanupLocal(account.id);
    try { sessionStorage.setItem(FLASH_KEY, 'auth.accountDeleted'); } catch { /* gesperrt */ }
    location.replace('/login');
  }

  const buttons = [confirm, exportButton, toggle, ...dialog.querySelectorAll('[data-dialog-close]')];
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    guard(buttons, submit);
  });

  // Während der Anfrage sind alle Knöpfe und Esc gesperrt.
  dialog.addEventListener('click', (event) => {
    const clicked = /** @type {Element} */ (event.target).closest('button');
    if (!clicked) return;
    if (isBusy(confirm)) {
      event.preventDefault();
      event.stopPropagation();
    } else if (clicked === exportButton) {
      // Nicht an den Abschnitts-Handler weiterreichen: Der Export läuft hier.
      event.stopPropagation();
      runExport({
        repo, account, root, buttons: [exportButton], labelKey: 'data.server.delete.export',
        errorKey: 'data.server.export.error',
        onExported: () => {
          const last = /** @type {HTMLElement | null} */ (root.querySelector('[data-last-export]'));
          if (last) paintLastExport(last, account);
        },
      }).finally(() => {
        // Der Toast lässt den Fuß wachsen: den Knopf wieder sichtbar machen, Fokus bleibt (D-04).
        if (dialog.open) revealInDialog(exportButton);
      });
    }
  }, true);
  dialog.addEventListener('cancel', (event) => { if (isBusy(confirm)) event.preventDefault(); });
  dialog.addEventListener('close', () => {
    input.value = '';
    if (input.type === 'text') toggle.click();
    clearErrors();
  });
  applyI18n(dialog);
}

/** @type {WeakSet<HTMLDialogElement>} */
const prepared = new WeakSet();

/**
 * @param {{ root?: Document, account: { id: string, email?: string }, gateway: any, repo: any, trigger: HTMLElement }} ctx
 */
export function openServerAccountDelete({ root = document, account, gateway, repo, trigger }) {
  const dialog = /** @type {HTMLDialogElement} */ (root.getElementById('delete-dialog'));
  if (dialog.open) return;
  if (!prepared.has(dialog)) {
    prepared.add(dialog);
    setup(dialog, { root, account, gateway, repo });
  }
  applyI18n(dialog);
  openDialog(dialog, trigger);
}
