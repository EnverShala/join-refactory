// @ts-check
// Datenhoheit in /settings für Server-Konten (D-06, D-12, D-13): Export des Team-Boards, Import nur als
// Hinzufügen, Zeile „Konto löschen“. Ersetzen und Alles-Löschen werden aus dem DOM entfernt. Nur textContent.
import { t, plural, fmtNumber, getLocale, applyI18n } from './i18n.js';
import { openDialog } from '../ui/dialog.js';
import { toast } from '../ui/toast.js';
import { guard, isBusy } from '../ui/busy.js';
import { revealInDialog } from '../ui/dialog-metrics.js';
import { h, icon } from '../ui/dom.js';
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

const NAME_LIMIT = 10;
const COUNT_KEYS = ['tasks', 'contacts', 'columns', 'labels', 'attachments'];
/** Fehlercodes der lokalen Dateiprüfung; alles andere gilt als ungültige Datei. */
const FILE_ERRORS = {
  'version-newer': 'data.import.error.version',
  'too-large': 'data.import.error.size',
  read: 'data.import.error.read',
};

/** Fehler nach dem Absenden -> Meldung. @param {any} err */
export function submitErrorKey(err) {
  if (err?.status === 429) return 'data.server.import.error.rate';
  // Belegte Lese- bzw. Verarbeitungs-Slots und zu langsamer Upload (Review WR-01).
  if (err?.wire === 'BUSY') return 'data.server.import.error.busy';
  if (err?.wire === 'READ_TIMEOUT') return 'data.server.import.error.slow';
  if (err?.code === 'CONFLICT' && err.reason === 'duplicate') return 'data.server.import.error.duplicate';
  if (err?.code === 'QUOTA') return 'data.import.error.size';
  if (err?.code === 'VALIDATION') {
    const attachment = err.fields?.some((/** @type {any} */ f) => f.field === 'attachments' && f.code === 'too_large');
    return attachment ? 'data.server.import.error.attachmentSizeGeneric' : 'data.server.import.error.invalid';
  }
  return 'data.server.import.error.unknown';
}

/**
 * Kennung aus Konto und Dateiinhalt (UUIDv8 aus SHA-256). Sie hängt nicht am Dialogzustand: Wird
 * dieselbe Datei nach Schließen und Neuöffnen erneut gewählt, bleibt sie gleich, und der Server
 * lehnt einen schon angewendeten Import ab (409), statt das Board doppelt anzulegen.
 * @param {string} accountId @param {string} raw
 */
export async function importIdFor(accountId, raw) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${accountId}\n${raw}`));
  const bytes = new Uint8Array(digest, 0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x80;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** @param {string[]} names höchstens zehn ausschreiben, der Rest wird gezählt */
function listNames(names) {
  if (names.length <= NAME_LIMIT) return new Intl.ListFormat(getLocale()).format(names);
  return `${names.slice(0, NAME_LIMIT).join(', ')} ${t('data.server.preview.more', { n: fmtNumber(names.length - NAME_LIMIT) })}`;
}

/** @param {any} plan planImport */
function previewNodes(plan) {
  const title = h('h3', {}, t('data.server.preview.title'));
  const { counts, matched, created } = plan;
  if (!counts.tasks && !counts.contacts && !counts.newLabels && !counts.newColumns && !counts.attachments) {
    return [title, h('p', {}, t('data.server.preview.empty'))];
  }
  const rows = [['tasks', counts.tasks], ['contacts', counts.contacts], ['labels', counts.newLabels], ['attachments', counts.attachments]];
  const line = (/** @type {string} */ key, /** @type {string[]} */ names) =>
    (names.length ? h('p', { 'data-names': true }, t(key, { names: listNames(names) })) : null);
  return [
    title,
    h('dl', {}, rows.map(([key, n]) => [h('dt', {}, t(`data.server.preview.${key}`)), h('dd', {}, fmtNumber(/** @type {number} */ (n)))])),
    line('data.server.preview.columnsMatched', matched.columns),
    line('data.server.preview.columnsNew', created.columns),
    line('data.server.preview.labelsMatched', matched.labels),
    line('data.server.preview.labelsNew', created.labels),
    plan.selfMapped ? h('p', {}, t('data.server.preview.self')) : null,
    plan.sameEmail ? h('p', {}, plural('data.server.preview.sameEmail', plan.sameEmail)) : null,
    h('p', { class: 'field-hint' }, t('data.server.preview.estimate')),
  ].filter(Boolean);
}

/** Meldung aus den Zahlen des Servers. @param {Record<string, number>} result */
function successMessage(result) {
  const parts = COUNT_KEYS.filter((k) => result?.[k] > 0).map((k) => plural(`data.server.count.${k}`, result[k]));
  if (!parts.length) return t('data.server.import.successNone');
  return t('data.server.import.success', { summary: new Intl.ListFormat(getLocale()).format(parts) });
}

/** Baut den lokalen Import-Dialog zur Variante „nur Hinzufügen“ um. @param {HTMLDialogElement} dialog */
function buildImportDialog(dialog) {
  const $ = (/** @type {string} */ sel) => /** @type {HTMLElement} */ (dialog.querySelector(sel));
  rekey($('#import-help'), 'data.server.import.help');
  $('[data-import-summary]').remove();
  $('[data-i18n="data.import.warn"]').remove();
  const status = h('p', { class: 'field-hint', role: 'status', 'data-import-status': true });
  const preview = h('div', { class: 'stack', 'data-import-preview': true, hidden: true });
  $('.field').after(status, preview);
  $('.import-error').after(h('aside', { class: 'note' }, icon('info'), text('p', 'data.server.import.warn')));
  rekey($('.dialog-footer [data-dialog-close] span'), 'data.server.import.cancel');
  const confirm = $('[data-action="import-confirm"]');
  confirm.setAttribute('data-variant', 'primary');
  rekey(/** @type {Element} */ (confirm.querySelector('span')), 'data.server.import.confirm');
  applyI18n(dialog);
}

/**
 * Datei wählen, Vorschau gegen den aktuellen Stand, ausdrücklich bestätigen (D-09, D-10).
 * @param {{ repo: any, account: { id: string, contactId?: string | null, email?: string }, dialog: HTMLDialogElement, trigger: () => HTMLElement }} ctx
 */
function initImport({ repo, account, dialog, trigger }) {
  buildImportDialog(dialog);
  const $ = (/** @type {string} */ sel) => /** @type {HTMLElement} */ (dialog.querySelector(sel));
  const fileInput = /** @type {HTMLInputElement} */ ($('#import-file'));
  const status = $('[data-import-status]');
  const preview = $('[data-import-preview]');
  const errorBox = $('.import-error');
  const errorText = $('[data-import-error]');
  const confirm = /** @type {HTMLButtonElement} */ ($('[data-action="import-confirm"]'));
  const confirmLabel = /** @type {HTMLElement} */ (confirm.querySelector('span'));
  const buttons = [confirm, .../** @type {HTMLElement[]} */ ([...dialog.querySelectorAll('[data-dialog-close]')])];
  /** Vorschau bleibt für den Sprachwechsel erhalten.
   * @type {{ raw: string, importId: string, plan: any, fileName: string } | null} */
  let pending = null;
  /** @type {Record<string, string> | undefined} Platzhalter der sichtbaren Fehlermeldung */
  let errorParams;
  /** Verwirft Ergebnisse einer inzwischen abgelösten Datei. */
  let generation = 0;

  function reset() {
    generation += 1;
    pending = null;
    status.textContent = '';
    preview.hidden = true;
    preview.replaceChildren();
    clearError();
    confirm.disabled = true;
  }

  function clearError() {
    errorParams = undefined;
    errorBox.hidden = true;
    errorText.removeAttribute('data-i18n');
    errorText.textContent = '';
  }

  /** Fokus vorher setzen: Danach wird die Box über den klebenden Fuß geholt (D-02).
   * @param {string} key @param {Record<string, string>} [params] */
  function showError(key, params) {
    errorParams = params;
    rekey(errorText, key);
    errorText.textContent = t(key, params);
    errorBox.hidden = false;
    revealInDialog(errorBox);
  }

  /** Zeichnet nach einem Sprachwechsel neu, ohne Anfrage und ohne zweite Ansage (13-IN-05). */
  function repaintPreview() {
    const regions = [status, errorBox];
    for (const el of regions) el.setAttribute('aria-live', 'off');
    if (pending) {
      preview.replaceChildren(...previewNodes(pending.plan));
      status.textContent = t('data.server.import.ready', { file: pending.fileName });
    }
    const key = errorText.getAttribute('data-i18n');
    if (key) errorText.textContent = t(key, errorParams);
    // Erst nach dem nächsten Bild wieder laut, sonst liest der Screenreader die Änderung doch vor.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      for (const el of regions) el.removeAttribute('aria-live');
    }));
  }

  async function onFileChosen() {
    reset();
    const current = generation;
    const file = fileInput.files?.[0];
    if (!file) return;
    dialog.setAttribute('aria-busy', 'true');
    try {
      const { parseExport, EXPORT_LIMITS } = await import('../data/export.js');
      // Meldungen einer abgelösten Dateiwahl werden verworfen (13-IN-01).
      if (current !== generation) return;
      if (file.size > EXPORT_LIMITS.fileBytes) return showError(FILE_ERRORS['too-large']);
      let raw;
      let parsed;
      try {
        raw = await file.text().catch(() => { throw Object.assign(new Error('read'), { code: 'read' }); });
        parsed = await parseExport(raw);
      } catch (err) {
        if (current !== generation) return;
        const { code, file: name, title } = /** @type {any} */ (err);
        if (code === 'attachmentSize') {
          if (name && title) return showError('data.server.import.error.attachmentSize', { file: name, title });
          return showError('data.server.import.error.attachmentSizeGeneric');
        }
        return showError(FILE_ERRORS[/** @type {keyof typeof FILE_ERRORS} */ (code)] ?? 'data.server.import.error.invalid');
      }
      if (current !== generation) return;
      let plan;
      try {
        const [snapshot, { planImport }] = await Promise.all([repo.snapshot(), import('../data/import-merge.js')]);
        plan = planImport(parsed.data, snapshot, { ownContactId: account.contactId, ownEmail: account.email });
      } catch (err) {
        console.error(err);
        if (current !== generation) return;
        // Leeren, damit dieselbe Datei erneut gewählt werden kann.
        fileInput.value = '';
        showError('data.server.import.error.network');
        return;
      }
      const importId = await importIdFor(account.id, raw);
      if (current !== generation) return;
      preview.replaceChildren(...previewNodes(plan));
      preview.hidden = false;
      // Kennung je Konto und Dateiinhalt: Ein erneuter Versuch wird nicht doppelt angelegt.
      pending = { raw, importId, plan, fileName: file.name };
      confirm.disabled = !preview.querySelector('dl');
      status.textContent = t('data.server.import.ready', { file: file.name });
    } finally {
      if (current === generation) dialog.removeAttribute('aria-busy');
    }
  }

  async function submit() {
    if (!pending) return;
    const { raw, importId } = pending;
    clearError();
    fileInput.disabled = true;
    /** @param {string} key */
    const label = (key) => {
      rekey(confirmLabel, key);
      confirmLabel.textContent = t(key);
    };
    const timer = setTimeout(() => label('data.server.import.busy'), 200);
    try {
      const result = await repo.importMerge(raw, importId);
      dialog.close();
      trigger().focus();
      toast(successMessage(result));
    } catch (err) {
      console.error(err);
      const key = submitErrorKey(err);
      // Erzwingt der Browser das Schließen (zweimal Esc), darf die Ursache nicht verloren gehen.
      if (!dialog.open) return void toast(t(key));
      if (key === 'data.server.import.error.duplicate') {
        // Reihenfolge aus 14-UI-SPEC §2: Der Fokus fällt nie auf body (13-IN-07).
        fileInput.disabled = false;
        pending = null;
        preview.hidden = true;
        preview.replaceChildren();
        status.textContent = '';
        fileInput.focus();
        confirm.disabled = true;
      }
      showError(key);
    } finally {
      clearTimeout(timer);
      label('data.server.import.confirm');
      fileInput.disabled = false;
    }
  }

  confirm.addEventListener('click', () => { guard(buttons, submit); });
  // Während der Anfrage bleibt der Dialog offen: Schließen-Knöpfe und Esc sind gesperrt.
  dialog.addEventListener('click', (event) => {
    if (!isBusy(confirm) || !(/** @type {Element} */ (event.target)).closest('[data-dialog-close]')) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  dialog.addEventListener('cancel', (event) => { if (isBusy(confirm)) event.preventDefault(); });
  fileInput.addEventListener('change', () => {
    const run = onFileChosen();
    const current = generation;
    run.catch((err) => {
      console.error(err);
      if (current === generation) showError('data.import.error.read');
    });
  });
  dialog.addEventListener('close', () => {
    document.removeEventListener('localechange', repaintPreview);
    fileInput.value = '';
    dialog.removeAttribute('aria-busy');
    reset();
  });

  /** @param {HTMLElement} opener */
  return (opener) => {
    openDialog(dialog, opener);
    document.addEventListener('localechange', repaintPreview);
    fileInput.focus();
  };
}

/**
 * @param {{ repo: any, account: { id: string, email?: string, mode?: string, contactId?: string | null }, gateway?: any, root?: Document }} ctx
 */
export function initServerDataSettings({ repo, account, gateway, root = document }) {
  const section = /** @type {HTMLElement} */ (root.getElementById('daten'));
  buildSection(section, root);

  const importButton = () => /** @type {HTMLElement} */ (section.querySelector('[data-action="import"]'));
  const openImport = initImport({
    repo, account, trigger: importButton, dialog: /** @type {HTMLDialogElement} */ (root.getElementById('import-dialog')),
  });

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
    } else if (btn.dataset.action === 'import') openImport(btn);
    else if (btn.dataset.action === 'delete-account') {
      // Erst beim Klick laden: Das JS-Budget der Seite ist fast ausgeschöpft.
      import('./account-delete-server.js')
        .then((m) => m.openServerAccountDelete({ root, account, gateway, repo, trigger: btn }))
        .catch((err) => { console.error(err); toast(t('error.generic')); });
    }
  });
}
