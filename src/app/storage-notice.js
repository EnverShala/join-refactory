// @ts-check
// Übersetzt Speicherfehler in verständliche Toasts (D-11). Kein Top-Level-Zugriff auf DOM-Globals.
// Phase 7 ergänzt den Quota-Text um den Hinweis "Daten exportieren", sobald die Funktion existiert.
import { toast } from '../ui/toast.js';
import { t } from './i18n.js';

const REASONS = ['unavailable', 'closed', 'version-downgrade', 'blob-unsupported'];

/**
 * true, wenn ein Toast mit genau diesem Text gerade sichtbar ist. Fragt das DOM statt eines Merkers ab,
 * weil Toasts auf mehreren Wegen verschwinden (Schließen-Knopf, Aktion, Timeout, MAX_TOASTS).
 * @param {string} message
 */
function isShowing(message) {
  const region = globalThis.document?.getElementById('toasts');
  if (!region) return false;
  return [...region.querySelectorAll('.toast p')].some((p) => p.textContent === message);
}

/**
 * Zeigt den Toast nur, wenn derselbe Hinweis nicht schon offen ist (Toasts mit Aktion schließen nie
 * automatisch; ohne Entdopplung stapeln sie sich und werden jedes Mal erneut angesagt).
 * @param {string} message @param {Parameters<typeof toast>[1]} [options]
 */
function toastOnce(message, options) {
  if (!isShowing(message)) toast(message, options);
}

/**
 * @param {any} err
 * @returns {boolean} true, wenn der Fehler behandelt wurde
 */
export function reportStorageError(err) {
  if (err?.code === 'QUOTA') {
    toastOnce(t('storage.quota.message'));
    return true;
  }
  if (err?.code === 'STORAGE_UNAVAILABLE') {
    const reason = REASONS.includes(err.reason) ? err.reason : 'unavailable';
    const needsReload = reason === 'closed' || reason === 'version-downgrade';
    toastOnce(t(`storage.unavailable.${reason}`), needsReload
      ? { actionLabel: t('storage.action.reload'), onAction: () => location.reload() }
      : {});
    return true;
  }
  return false;
}

let installed = false;

/** @param {Window} [target] */
export function installStorageNotice(target = window) {
  if (installed) return;
  installed = true;
  target.addEventListener('unhandledrejection', (event) => {
    if (reportStorageError(event.reason)) event.preventDefault();
  });
}
