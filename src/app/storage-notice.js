// @ts-check
// Übersetzt Speicherfehler in verständliche Toasts (D-11). Kein Top-Level-Zugriff auf DOM-Globals.
// Phase 7 ergänzt den Quota-Text um den Hinweis "Daten exportieren", sobald die Funktion existiert.
import { toast } from '../ui/toast.js';
import { t } from './i18n.js';

const REASONS = ['unavailable', 'closed', 'version-downgrade', 'blob-unsupported'];

/**
 * @param {any} err
 * @returns {boolean} true, wenn der Fehler behandelt wurde
 */
export function reportStorageError(err) {
  if (err?.code === 'QUOTA') {
    toast(t('storage.quota.message'));
    return true;
  }
  if (err?.code === 'STORAGE_UNAVAILABLE') {
    const reason = REASONS.includes(err.reason) ? err.reason : 'unavailable';
    const needsReload = reason === 'closed' || reason === 'version-downgrade';
    toast(t(`storage.unavailable.${reason}`), needsReload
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
