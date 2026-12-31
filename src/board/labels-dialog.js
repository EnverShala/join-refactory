// @ts-check
// Dialog „Labels verwalten“ (D-03, CUS-04): anlegen, umbenennen, umfärben, löschen mit Bestätigung.
import { h, icon } from '../ui/dom.js';
import { t, plural } from '../app/i18n.js';
import { openDialog } from '../ui/dialog.js';
import { clearDialogNotice, notify } from '../ui/notify.js';
import { guard } from '../ui/busy.js';
import { showErrors } from '../ui/form-errors.js';
import { reportStorageError } from '../app/storage-notice.js';
import { LABEL_COLORS } from '../data/schema.js';
import { isDuplicateLabel } from './label-logic.js';

const NAME_MAX = 24;
const isConflict = (/** @type {any} */ e) => e?.name === 'ConflictError' || e?.code === 'CONFLICT';

/**
 * @param {{ repo: any, root?: Document }} ctx
 * @returns {{ open: (trigger?: HTMLElement) => Promise<void> }}
 */
export function initLabelsDialog({ repo, root = document }) {
  /** @type {HTMLDialogElement | null} */
  let dialog = null;
  /** @type {any[]} */
  let labels = [];
  /** @type {HTMLElement} */
  let status;
  /** @type {HTMLElement} */
  let listHost;
  /** @type {HTMLFormElement} */
  let createForm;

  const say = (/** @type {string} */ msg) => {
    status.textContent = '';
    setTimeout(() => { status.textContent = msg; }, 50);
  };

  /** @param {any} e Fehlermeldung ohne Entscheidung; steht im obersten Dialog. */
  function report(e) {
    // Sitzungsablauf meldet die Anmeldung selbst (AUTH-14).
    if (e?.code === 'UNAUTHENTICATED') return;
    if (!reportStorageError(e)) notify(t('column.error.save'), { role: 'alert' });
  }

  /** @param {any} e */
  async function fail(e) {
    if (e?.code === 'UNAUTHENTICATED') return;
    report(e);
    // Ohne Netz scheitert auch das Neuladen: dann bleiben Liste und Eingaben stehen.
    await reload().catch((err) => console.error(err));
  }

  /** Fremde Änderung: Ohne eigenen Schreibvorgang meldet das Repository nichts, Board und Filter brauchen den Anstoß. */
  function announceRemote(/** @type {'update' | 'delete'} */ op, /** @type {string} */ id) {
    repo.dispatchEvent(new CustomEvent('change', { detail: { entity: 'labels', op, id, remote: true } }));
  }

  /**
   * Das Label wurde fremd gelöscht: melden, Liste und Board neu laden, Fokus im Dialog halten.
   * @param {string} id
   */
  async function gone(id) {
    const index = labels.findIndex((l) => l.id === id);
    notify(t('server.gone.label'));
    announceRemote('delete', id);
    await reload();
    const rows = listHost.querySelectorAll('.label-row input[type="text"]');
    const next = rows[Math.min(index, rows.length - 1)] ?? createForm.querySelector('#label-new-name');
    /** @type {HTMLElement | null} */ (next)?.focus();
  }

  /** Nach erfolgreichem Speichern ist ein älterer Server-Hinweis überholt (UI-SPEC §1). */
  const saved = () => { if (dialog) clearDialogNotice(dialog); };

  /** @param {string} name @param {string} value @param {string} prefix @param {boolean} [checkFirst] */
  function colorGroup(name, value, prefix, checkFirst = false) {
    return h('fieldset', { class: 'label-colors' },
      h('legend', {}, t('label.colorLegend')),
      LABEL_COLORS.map((c, i) => h('label', { class: 'label-swatch', 'data-color': c },
        h('input', { type: 'radio', name, value: c, checked: value ? c === value : checkFirst && i === 0, 'aria-label': t(`label.color.${c}`), id: `${prefix}-${c}` }),
        icon('check', { size: 20 }))));
  }

  /** @param {HTMLElement} row @param {string} message */
  function rowError(row, message) {
    row.querySelector('.field-error')?.remove();
    const input = /** @type {HTMLInputElement} */ (row.querySelector('input[type="text"]'));
    if (!message) { input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby'); return; }
    const id = `${input.id}-error`;
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', id);
    row.append(h('p', { id, class: 'field-error' }, icon('triangle-alert', { size: 20 }), h('span', {}, message)));
  }

  /**
   * @param {any} label @param {HTMLElement} row @param {Record<string, string>} patch
   * @param {number} [version] nur "erneut anwenden" gibt die fremde Version mit
   * @returns {Promise<boolean>} true, wenn gespeichert wurde
   */
  async function save(label, row, patch, version = label.version) {
    try {
      const updated = await repo.labels.update(label.id, { version, ...patch });
      Object.assign(label, updated ?? patch);
      if (!updated) label.version = version + 1;
      const pill = row.querySelector('.label-pill');
      if (pill) { pill.textContent = label.name; pill.setAttribute('data-color', label.color); }
      saved();
      say(t('label.announce.saved', { name: label.name }));
      return true;
    } catch (e) {
      const err = /** @type {any} */ (e);
      if (err?.code === 'NOT_FOUND') await gone(label.id);
      // Die Basisversion bleibt: erneutes Ändern führt wieder zum Konflikt und überschreibt nie (D-11).
      else if (isConflict(err)) conflict(label.id, err.currentVersion);
      else await fail(err);
      return false;
    }
  }

  const rowOf = (/** @type {string} */ id) => /** @type {HTMLElement | null} */ (listHost.querySelector(`[data-label-id="${id}"]`));
  const nameOf = (/** @type {HTMLElement} */ row) => /** @type {HTMLInputElement} */ (row.querySelector('input[type="text"]'));
  const colorOf = (/** @type {HTMLElement} */ row) => /** @type {HTMLInputElement | null} */ (row.querySelector('input[type="radio"]:checked'))?.value;

  /** Was in der Zeile gültig vom bekannten Stand abweicht. @param {any} label @param {HTMLElement} row */
  function changes(label, row) {
    const name = nameOf(row).value.trim();
    const color = colorOf(row);
    /** @type {Record<string, string>} */
    const patch = {};
    if (name && name !== label.name && !isDuplicateLabel(name, labels, label.id)) patch.name = name;
    if (color && color !== label.color) patch.color = color;
    return patch;
  }

  /**
   * Speichert die Zeile. Änderungen während einer laufenden Anfrage gehen nicht verloren:
   * Nach der Antwort wird die Zeile erneut verglichen.
   * @param {any} label @param {HTMLElement} row
   */
  function commit(label, row) {
    guard(nameOf(row), async () => {
      let sent = '';
      for (;;) {
        const patch = changes(label, row);
        const key = JSON.stringify(patch);
        if (!row.isConnected || key === '{}' || key === sent) return;
        sent = key;
        if (!await save(label, row, patch)) return;
      }
    });
  }

  /** @param {string} id @param {number | undefined} currentVersion */
  async function reapply(id, currentVersion) {
    const label = labels.find((l) => l.id === id);
    const row = rowOf(id);
    if (!label || !row) return;
    const name = nameOf(row).value.trim();
    if (!name || isDuplicateLabel(name, labels, id)) {
      rowError(row, t(name ? 'label.error.duplicate' : 'label.error.name'));
      return;
    }
    await guard(nameOf(row), async () => {
      let version = currentVersion;
      if (version === undefined) {
        try {
          version = (await repo.labels.list()).find((/** @type {any} */ l) => l.id === id)?.version;
        } catch (e) { report(e); return; }
      }
      if (version === undefined) await gone(id);
      else await save(label, row, { name, color: colorOf(row) ?? label.color }, version);
    });
  }

  /** @param {string} id */
  async function loadCurrent(id) {
    try { await reload(); } catch (e) { report(e); return; }
    const row = rowOf(id);
    if (!row) { await gone(id); return; }
    announceRemote('update', id);
    nameOf(row).focus();
    notify(t('conflict.loaded'), { role: 'status' });
  }

  /** @param {string} id @param {number | undefined} currentVersion */
  function conflict(id, currentVersion) {
    // Die Pille zeigt den zuletzt gespeicherten Namen; notify setzt den Text per textContent.
    const name = rowOf(id)?.querySelector('.label-pill')?.textContent ?? '';
    notify(t('server.conflict.label', { name }), {
      title: t('conflict.title'),
      actions: [
        { label: t('conflict.reapply'), onSelect: () => reapply(id, currentVersion) },
        { label: t('conflict.load'), onSelect: () => loadCurrent(id) },
      ],
    });
  }

  /** @param {any} label */
  function renderRow(label) {
    const nameId = `label-name-${label.id}`;
    const input = h('input', { type: 'text', id: nameId, maxlength: String(NAME_MAX), autocomplete: 'off', value: label.name, 'aria-label': t('label.nameLabel') });
    const row = h('li', { class: 'label-row', 'data-label-id': label.id },
      h('span', { class: 'label-pill', 'data-color': label.color }, label.name),
      input,
      colorGroup(`color-${label.id}`, label.color, `lc-${label.id}`),
      h('button', { type: 'button', class: 'btn', 'data-variant': 'ghost', 'data-icon-only': true, 'data-action': 'label-delete',
        'aria-label': `${t('label.delete')}: ${label.name}` }, icon('trash-2')));
    input.addEventListener('change', () => {
      const name = /** @type {HTMLInputElement} */ (input).value.trim();
      if (!name) { rowError(row, t('label.error.name')); return; }
      if (isDuplicateLabel(name, labels, label.id)) { rowError(row, t('label.error.duplicate')); return; }
      rowError(row, '');
      commit(label, row);
    });
    row.querySelector('.label-colors')?.addEventListener('change', () => commit(label, row));
    return row;
  }

  function renderList() {
    listHost.replaceChildren(labels.length ? h('ul', { class: 'label-list' }, labels.map(renderRow)) : null);
  }

  async function reload() {
    labels = await repo.labels.list();
    renderList();
  }

  async function create() {
    const input = /** @type {HTMLInputElement} */ (createForm.querySelector('#label-new-name'));
    const name = input.value.trim();
    const color = /** @type {HTMLInputElement | null} */ (createForm.querySelector('input[name="new-color"]:checked'))?.value ?? 'cyan';
    /** @type {{ field: string, code: string }[]} */
    const errors = [];
    /** @type {Record<string, string>} */
    const messages = {};
    if (!name) { errors.push({ field: 'label-new-name', code: 'required' }); messages['label-new-name'] = t('label.error.name'); }
    else if (isDuplicateLabel(name, labels)) { errors.push({ field: 'label-new-name', code: 'duplicate' }); messages['label-new-name'] = t('label.error.duplicate'); }
    showErrors(createForm, errors, { messages });
    if (errors.length) return;
    try {
      const created = await repo.labels.create({ name, color });
      input.value = '';
      await reload();
      saved();
      say(t('label.announce.saved', { name: created?.name ?? name }));
      input.focus();
    } catch (e) { await fail(e); }
  }

  /** @param {any} label @param {HTMLElement} trigger */
  async function confirmDelete(label, trigger) {
    /** @param {string} id */
    const taggedCount = async (id) => (await repo.tasks.list()).filter((/** @type {any} */ tk) => (tk.labelIds ?? []).includes(id)).length;
    let current = label;
    const n = await taggedCount(label.id);
    const dlg = /** @type {HTMLDialogElement} */ (h('dialog', { class: 'dialog labels-confirm', 'aria-labelledby': 'labels-confirm-title' }));
    const heading = h('h2', { id: 'labels-confirm-title' }, t('label.delete.title', { name: label.name }));
    const text = h('p', {}, plural('label.delete.body', n));
    const keep = h('button', { type: 'button', class: 'btn', 'data-variant': 'secondary', 'data-action': 'label-keep' }, t('label.delete.keep'));
    const ok = h('button', { type: 'button', class: 'btn', 'data-variant': 'danger', 'data-action': 'label-confirm' }, icon('trash-2'), t('label.delete.confirm'));
    dlg.append(heading, h('div', { class: 'dialog-body' }, text), h('div', { class: 'dialog-footer' }, keep, ok));
    root.body.append(dlg);
    keep.addEventListener('click', () => dlg.close());

    /** Erst das close-Ereignis abwarten, sonst überschreibt dessen Fokuswechsel den folgenden. */
    async function closeAndWait() {
      if (!dlg.open) return;
      const closed = new Promise((resolve) => dlg.addEventListener('close', resolve, { once: true }));
      dlg.close();
      await closed;
    }

    /** Lösch-Konflikt (UI-SPEC 7c): Die Bestätigung bleibt offen und zeigt den frischen Stand. */
    async function refreshConfirm() {
      try {
        await reload();
        const fresh = labels.find((l) => l.id === current.id);
        if (!fresh) { await closeAndWait(); await gone(current.id); return; }
        current = fresh;
        heading.textContent = t('label.delete.title', { name: fresh.name });
        text.textContent = plural('label.delete.body', await taggedCount(fresh.id));
      } catch (e) { report(e); return; }
      announceRemote('update', current.id);
      notify(t('server.delete.labelConflict'), { role: 'alert', focus: false });
      keep.focus();
    }

    ok.addEventListener('click', () => guard(ok, async () => {
      // Erst löschen und neu rendern, dann schließen: Der close-Handler findet den entfernten
      // Auslöser dann nicht mehr und fokussiert das Namensfeld (WR-08, WCAG 2.4.3).
      try {
        await repo.labels.delete(current.id, { version: current.version });
        await reload();
      } catch (e) {
        const err = /** @type {any} */ (e);
        if (err?.code === 'NOT_FOUND') { await closeAndWait(); await gone(current.id); }
        else if (isConflict(err) && dlg.open) await refreshConfirm();
        else if (isConflict(err)) notify(t('server.delete.labelConflict'), { role: 'alert' });
        else report(err);
        return;
      }
      saved();
      dlg.close();
    }));
    dlg.addEventListener('close', () => { dlg.remove(); if (trigger.isConnected) trigger.focus(); else /** @type {HTMLElement | null} */ (createForm.querySelector('#label-new-name'))?.focus(); }, { once: true });
    openDialog(dlg);
    keep.focus();
  }

  function build() {
    const d = /** @type {HTMLDialogElement} */ (h('dialog', { class: 'dialog labels-dialog', id: 'labels-dialog', 'aria-labelledby': 'labels-dialog-title' }));
    status = h('div', { class: 'visually-hidden', role: 'status', 'aria-live': 'polite' });
    listHost = h('div', { class: 'label-list-host' });
    createForm = /** @type {HTMLFormElement} */ (h('form', { class: 'label-create', novalidate: true },
      h('div', { class: 'field' },
        h('label', { for: 'label-new-name' }, t('label.nameLabel')),
        h('input', { id: 'label-new-name', name: 'name', type: 'text', maxlength: String(NAME_MAX), autocomplete: 'off' })),
      colorGroup('new-color', '', 'lnew', true),
      h('button', { type: 'submit', class: 'btn', 'data-variant': 'primary' }, icon('plus'), t('label.create'))));
    const addButton = /** @type {HTMLButtonElement} */ (createForm.querySelector('button[type="submit"]'));
    createForm.addEventListener('submit', (e) => { e.preventDefault(); guard(addButton, create); });
    d.append(
      h('div', { class: 'dialog-header' },
        h('h2', { id: 'labels-dialog-title' }, t('label.manage')),
        h('button', { type: 'button', class: 'btn', 'data-variant': 'ghost', 'data-icon-only': true, 'data-dialog-close': '', 'aria-label': t('task.close') }, icon('x'))),
      h('div', { class: 'dialog-body' }, createForm, listHost),
      status);
    d.addEventListener('click', (e) => {
      const el = /** @type {Element} */ (e.target);
      if (el.closest('[data-dialog-close]')) { d.close(); return; }
      const del = /** @type {HTMLElement | null} */ (el.closest('[data-action="label-delete"]'));
      if (del) {
        const id = del.closest('[data-label-id]')?.getAttribute('data-label-id');
        const label = labels.find((l) => l.id === id);
        if (label) guard(del, () => confirmDelete(label, del))?.catch(report);
      }
    });
    root.body.append(d);
    return d;
  }

  return {
    async open(trigger) {
      if (!dialog) dialog = build();
      const d = dialog;
      createForm.reset();
      showErrors(createForm, []);
      try { await reload(); } catch (e) { reportStorageError(e); return; }
      return new Promise((resolve) => {
        d.addEventListener('close', () => resolve(), { once: true });
        openDialog(d, trigger);
        /** @type {HTMLElement | null} */ (d.querySelector('#label-new-name'))?.focus();
      });
    },
  };
}
