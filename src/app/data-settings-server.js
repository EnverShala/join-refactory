// @ts-check
// Datenhoheit in /settings für Server-Konten (D-06, D-12, D-13): Export des Team-Boards, Import nur als
// Hinzufügen, Zeile „Konto löschen“. Ersetzen und Alles-Löschen werden aus dem DOM entfernt. Nur textContent.
import { applyI18n } from './i18n.js';
import { h } from '../ui/dom.js';
import { paintLastExport, runExport } from './export-download.js';

/** Setzt den Schlüssel statt des Texts, damit ein Sprachwechsel wirkt. @param {Element} el @param {string} key */
const rekey = (el, key) => el.setAttribute('data-i18n', key);

/** @param {string} tag @param {string} key @param {Record<string, any>} [attrs] */
const text = (tag, key, attrs = {}) => h(tag, { ...attrs, 'data-i18n': key });

/** Baut den lokalen Abschnitt zur Server-Variante um. @param {HTMLElement} section @param {Document} root */
function buildSection(section, root) {
  const $ = (/** @type {string} */ sel) => /** @type {HTMLElement} */ (section.querySelector(sel));
  $('[data-action="clear-all"]').closest('.settings-row')?.remove();
  root.getElementById('clear-dialog')?.remove();
  // Lokaler Löschdialog samt Texten: Die Server-Variante baut ihren Inhalt selbst auf.
  root.getElementById('delete-dialog')?.replaceChildren();

  const note = $('.note');
  rekey(/** @type {Element} */ (note.querySelector('p')), 'data.server.intro');
  $('#set-data').after(note);
  $('#set-backup').after(text('p', 'data.server.export.hint', { class: 'field-hint' }));
  rekey($('#set-restore'), 'data.server.add.title');
  $('#set-restore').after(text('p', 'data.server.add.hint', { class: 'field-hint' }));
  rekey($('#set-delete'), 'data.server.account.title');
  rekey($('#account-desc'), 'data.server.account.desc');
  $('#account-delete-row').hidden = false;
  applyI18n(section);
}

/**
 * @param {{ repo: any, account: { id: string, mode?: string, contactId?: string | null }, gateway?: any, root?: Document }} ctx
 */
export function initServerDataSettings({ repo, account, root = document }) {
  const section = /** @type {HTMLElement} */ (root.getElementById('daten'));
  buildSection(section, root);

  const lastExportEl = /** @type {HTMLElement} */ (section.querySelector('[data-last-export]'));
  // Sonst würde applyI18n bei jedem Sprachwechsel „Noch kein Export“ zurückschreiben.
  lastExportEl.removeAttribute('data-i18n');
  const repaintLastExport = () => paintLastExport(lastExportEl, account);
  repaintLastExport();
  document.addEventListener('localechange', repaintLastExport);

  root.addEventListener('click', (event) => {
    const btn = /** @type {HTMLElement | null} */ ((/** @type {Element} */ (event.target)).closest?.('button[data-action]'));
    if (!btn) return;
    if (btn.dataset.action === 'export') {
      runExport({ repo, account, root, errorKey: 'data.server.export.error', onExported: repaintLastExport });
    }
  });
}
