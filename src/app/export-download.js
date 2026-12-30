// @ts-check
// Export als Datei (DAT-02, D-06) und Anzeige „Letzter Export“, für Browser- und Server-Board.
// Wird nur von den Daten-Modulen der Einstellungen geladen. Nur textContent.
import { t, fmtDate } from './i18n.js';
import { toast } from '../ui/toast.js';
import { readLastExport, writeLastExport } from './backup-prefs.js';

let exporting = false;

/** @param {HTMLElement} el @param {{ id: string }} account */
export function paintLastExport(el, account) {
  const iso = readLastExport(localStorage, account.id);
  el.textContent = iso ? t('data.lastExport', { date: fmtDate(new Date(iso)) }) : t('data.noExport');
}

/** @param {Element[]} buttons @param {(el: HTMLElement) => string} key */
function setLabels(buttons, key) {
  for (const b of buttons) {
    const label = b.querySelector('span');
    if (label) label.textContent = t(key(label));
  }
}

/**
 * Lädt den Stand als `join-export`-Datei herunter. Alles oder nichts: Bei einem Fehler entsteht keine Datei.
 * @param {{ repo: any, account: { id: string, mode?: string, contactId?: string | null }, buttons?: Element[],
 *   labelKey?: string, errorKey?: string, root?: Document, onExported?: () => void }} options
 */
export async function runExport({
  repo, account, root = document, buttons = [...root.querySelectorAll('[data-action="export"]')],
  labelKey = 'data.export.button', errorKey = 'data.export.error', onExported,
}) {
  if (exporting) return;
  exporting = true;
  for (const b of buttons) b.setAttribute('aria-busy', 'true');
  const timer = setTimeout(() => setLabels(buttons, () => 'data.export.busy'), 200);
  try {
    const { buildExport, exceedsImportLimits, exportFileName } = await import('../data/export.js');
    const snapshot = await repo.exportSnapshot();
    // Server-Board: Der eigene Kontakt kommt aus der Sitzung, damit ein späterer Import ihn wiedererkennt.
    if (account.mode === 'server' && account.contactId) snapshot.meta = { ...snapshot.meta, selfContactId: account.contactId };
    const doc = await buildExport(snapshot);
    const file = exportFileName(new Date());
    const json = JSON.stringify(doc);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = root.createElement('a');
    a.href = url;
    a.download = file;
    a.hidden = true;
    root.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    writeLastExport(localStorage, account.id, new Date().toISOString());
    onExported?.();
    // Zu große Sicherung trotzdem ausliefern, aber sofort sagen, dass Join sie nicht wieder einliest.
    const tooLarge = await exceedsImportLimits(json, blob.size);
    toast(t(tooLarge ? 'data.export.readyTooLarge' : 'data.export.ready', { file }));
  } catch (err) {
    console.error(err);
    toast(t(errorKey));
  } finally {
    clearTimeout(timer);
    for (const b of buttons) b.removeAttribute('aria-busy');
    setLabels(buttons, (label) => label.dataset.i18n || labelKey);
    exporting = false;
  }
}
