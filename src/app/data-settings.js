// @ts-check
// Datenhoheit in /settings (DAT-02..04): Export, Import, Alle Daten löschen, Konto löschen.
// Export-/Import-Logik wird erst beim Klick per import() geladen. Nur textContent, nie innerHTML.
import { t, fmtDate } from './i18n.js';
import { openDialog } from '../ui/dialog.js';
import { toast } from '../ui/toast.js';
import { FLASH_KEY } from './auth/session.js';
import { paintLastExport, runExport } from './export-download.js';
import { resetAccountData } from './data-actions.js';

const DATA_FLASH = 'data.flash';
const DEFAULT_COLUMN_KEYS = ['todo', 'inProgress', 'awaitFeedback', 'done'];
const ERROR_KEYS = {
  format: 'data.import.error.format',
  invalid: 'data.import.error.format',
  'version-newer': 'data.import.error.version',
  'too-large': 'data.import.error.size',
  read: 'data.import.error.read',
  // Wie bisher „keine gültige Join-Sicherung“, sonst fiele der Gast auf „nicht lesbar“ zurück.
  attachmentSize: 'data.import.error.format',
};

/**
 * @param {{ repo: any, account: { id: string, name: string, email: string, isGuest: boolean }, gateway: any, root?: Document }} ctx
 */
export function initDataSettings({ repo, account, gateway, root = document }) {
  const $ = (/** @type {string} */ sel) => /** @type {HTMLElement} */ (root.querySelector(sel));
  const dialogOf = (/** @type {string} */ id) => /** @type {HTMLDialogElement} */ (root.getElementById(id));

  const importDialog = dialogOf('import-dialog');
  const clearDialog = dialogOf('clear-dialog');
  const deleteDialog = dialogOf('delete-dialog');
  const group = $('#daten');
  const lastExportEl = $('[data-last-export]');

  /** @type {Set<HTMLDialogElement>} */
  const busyDialogs = new Set();
  for (const d of [importDialog, clearDialog, deleteDialog]) {
    // Esc und Schließen-Knöpfe sind während einer laufenden Operation gesperrt.
    d.addEventListener('cancel', (e) => { if (busyDialogs.has(d)) e.preventDefault(); });
  }
  /** @param {HTMLDialogElement} d @param {boolean} on */
  function setBusy(d, on) {
    if (on) busyDialogs.add(d); else busyDialogs.delete(d);
    d.toggleAttribute('aria-busy', on);
    for (const b of d.querySelectorAll('button')) {
      if (on) b.setAttribute('data-was-disabled', b.disabled ? '1' : '');
      b.disabled = on ? true : b.getAttribute('data-was-disabled') === '1';
      if (!on) b.removeAttribute('data-was-disabled');
    }
  }

  // --- Export und "Letzter Export" ---
  const repaintLastExport = () => paintLastExport(lastExportEl, account);
  repaintLastExport();
  document.addEventListener('localechange', () => {
    repaintLastExport();
    if (deleteDialog.open) paintDeleteLabel();
    if (parsedSummary) paintSummary();
  });

  // --- Import ---
  const fileInput = /** @type {HTMLInputElement} */ (importDialog.querySelector('#import-file'));
  const summaryEl = /** @type {HTMLElement} */ (importDialog.querySelector('[data-import-summary]'));
  const errorBox = /** @type {HTMLElement} */ (importDialog.querySelector('.import-error'));
  const errorText = /** @type {HTMLElement} */ (importDialog.querySelector('[data-import-error]'));
  const importConfirm = /** @type {HTMLButtonElement} */ (importDialog.querySelector('[data-action="import-confirm"]'));
  /** @type {any} */
  let parsed = null;
  /** @type {{ name: string } | null} */
  let parsedSummary = null;

  function resetImport() {
    parsed = null;
    parsedSummary = null;
    summaryEl.hidden = true;
    summaryEl.textContent = '';
    errorBox.hidden = true;
    errorText.textContent = '';
    importConfirm.disabled = true;
  }

  /** @param {string} code */
  function showImportError(code) {
    resetImport();
    errorText.textContent = t(ERROR_KEYS[/** @type {keyof typeof ERROR_KEYS} */ (code)] ?? ERROR_KEYS.read);
    errorBox.hidden = false;
  }

  function paintSummary() {
    if (!parsed || !parsedSummary) return;
    const { counts, exportedAt } = parsed;
    summaryEl.textContent = `${parsedSummary.name}: ` + t('data.import.summary', {
      t: counts.tasks, c: counts.contacts, l: counts.labels, date: exportedAt ? fmtDate(new Date(exportedAt)) : '-',
    });
  }

  async function onFileChosen() {
    resetImport();
    const file = fileInput.files?.[0];
    if (!file) return;
    importDialog.setAttribute('aria-busy', 'true');
    try {
      const { parseExport, EXPORT_LIMITS } = await import('../data/export.js');
      if (file.size > EXPORT_LIMITS.fileBytes) return showImportError('too-large');
      let text;
      try {
        text = await file.text();
      } catch {
        return showImportError('read');
      }
      try {
        parsed = await parseExport(text);
      } catch (err) {
        return showImportError(/** @type {any} */ (err)?.code ?? 'read');
      }
      parsedSummary = { name: file.name };
      summaryEl.hidden = false;
      paintSummary();
      importConfirm.disabled = false;
    } finally {
      importDialog.removeAttribute('aria-busy');
    }
  }
  fileInput.addEventListener('change', () => { onFileChosen().catch((e) => { console.error(e); showImportError('read'); }); });
  importDialog.addEventListener('close', () => { fileInput.value = ''; resetImport(); });

  importConfirm.addEventListener('click', async () => {
    if (!parsed) return;
    const { counts } = parsed;
    setBusy(importDialog, true);
    try {
      await repo.replaceAll(parsed.data, { self: account.isGuest ? null : { name: account.name, email: account.email } });
    } catch (err) {
      console.error(err);
      setBusy(importDialog, false);
      showImportError('read');
      return;
    }
    setBusy(importDialog, false);
    setFlash({ key: 'data.import.success', t: counts.tasks, c: counts.contacts });
    location.reload();
  });

  // --- Alle Daten löschen ---
  const clearBox = /** @type {HTMLInputElement} */ (clearDialog.querySelector('#clear-confirm'));
  const clearConfirm = /** @type {HTMLButtonElement} */ (clearDialog.querySelector('[data-action="clear-confirm"]'));
  clearBox.addEventListener('change', () => { clearConfirm.disabled = !clearBox.checked; });
  clearDialog.addEventListener('close', () => { clearBox.checked = false; clearConfirm.disabled = true; });
  clearConfirm.addEventListener('click', async () => {
    setBusy(clearDialog, true);
    try {
      const titles = DEFAULT_COLUMN_KEYS.map((k) => t(`column.default.${k}`));
      await resetAccountData(repo, { account, titles });
    } catch (err) {
      console.error(err);
      setBusy(clearDialog, false);
      toast(t('data.delete.error'));
      return;
    }
    setFlash({ key: 'data.cleared' });
    location.reload();
  });

  // --- Konto löschen ---
  const deleteInput = /** @type {HTMLInputElement} */ (deleteDialog.querySelector('#delete-input'));
  const deleteLabel = /** @type {HTMLElement} */ (deleteDialog.querySelector('[data-delete-label]'));
  const deleteConfirm = /** @type {HTMLButtonElement} */ (deleteDialog.querySelector('[data-action="delete-confirm"]'));
  const expected = () => (account.isGuest ? t('data.delete.word') : account.email);
  const norm = (/** @type {string} */ s) => s.trim().toLocaleLowerCase();
  function paintDeleteLabel() {
    deleteLabel.textContent = t('data.account.input', { input: expected() });
  }
  deleteInput.addEventListener('input', () => { deleteConfirm.disabled = norm(deleteInput.value) !== norm(expected()); });
  deleteDialog.addEventListener('close', () => { deleteInput.value = ''; deleteConfirm.disabled = true; });
  deleteConfirm.addEventListener('click', async () => {
    if (norm(deleteInput.value) !== norm(expected())) return;
    setBusy(deleteDialog, true);
    try {
      repo.close();
      await gateway.deleteAccount({ onWaiting: () => toast(t('data.delete.waiting')) });
    } catch (err) {
      // Repo ist bereits geschlossen: neu laden, damit Export/Import/Löschen wieder funktionieren (WR-02)
      console.error(err);
      setFlash({ key: 'data.delete.error' });
      location.reload();
      return;
    }
    try { sessionStorage.setItem(FLASH_KEY, 'auth.accountDeleted'); } catch { /* gesperrt */ }
    location.replace('/login');
  });

  // --- Auslöser ---
  root.addEventListener('click', (event) => {
    const btn = /** @type {HTMLElement | null} */ ((/** @type {Element} */ (event.target)).closest?.('button[data-action]'));
    if (!btn) return;
    switch (btn.dataset.action) {
      case 'export':
        runExport({ repo, account, root, onExported: repaintLastExport });
        break;
      case 'import':
        openDialog(importDialog, btn);
        fileInput.focus();
        break;
      case 'clear-all':
        openDialog(clearDialog, btn);
        break;
      case 'delete-account':
        paintDeleteLabel();
        openDialog(deleteDialog, btn);
        break;
      default:
    }
  });

  readFlash();

  /** @param {Record<string, unknown>} flash */
  function setFlash(flash) {
    try { sessionStorage.setItem(DATA_FLASH, JSON.stringify(flash)); } catch { /* gesperrt */ }
  }

  function readFlash() {
    let raw = null;
    try {
      raw = sessionStorage.getItem(DATA_FLASH);
      if (raw) sessionStorage.removeItem(DATA_FLASH);
    } catch { /* gesperrt */ }
    if (!raw) return;
    try {
      const { key, ...params } = JSON.parse(raw);
      if (!['data.import.success', 'data.cleared', 'data.delete.error'].includes(key)) return;
      const message = t(key, params);
      group.focus();
      toast(message); // Toast-Region ist live: keine Doppelansage
    } catch { /* ungültig */ }
  }
}
