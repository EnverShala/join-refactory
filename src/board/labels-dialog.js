// @ts-check
// Dialog „Labels verwalten“ (D-03, CUS-04): anlegen, umbenennen, umfärben, löschen mit Bestätigung.
import { h, icon } from '../ui/dom.js';
import { t, plural } from '../app/i18n.js';
import { openDialog } from '../ui/dialog.js';
import { toast } from '../ui/toast.js';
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

  /** @param {any} e */
  async function fail(e) {
    if (!reportStorageError(e)) toast(t('column.error.save'));
    await reload();
  }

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

  /** @param {any} label @param {HTMLElement} row @param {Record<string, string>} patch */
  async function save(label, row, patch) {
    try {
      const updated = await repo.labels.update(label.id, { version: label.version, ...patch });
      Object.assign(label, updated ?? patch);
      if (!updated) label.version += 1;
      const pill = row.querySelector('.label-pill');
      if (pill) { pill.textContent = label.name; pill.setAttribute('data-color', label.color); }
      say(t('label.announce.saved', { name: label.name }));
    } catch (e) {
      if (isConflict(e)) { toast(t('column.error.save')); await reload(); } else await fail(e);
    }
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
      if (name === label.name) return;
      save(label, row, { name });
    });
    row.querySelector('.label-colors')?.addEventListener('change', (e) => {
      const color = /** @type {HTMLInputElement} */ (e.target).value;
      if (color !== label.color) save(label, row, { color });
    });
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
      say(t('label.announce.saved', { name: created?.name ?? name }));
      input.focus();
    } catch (e) { await fail(e); }
  }

  /** @param {any} label @param {HTMLElement} trigger */
  async function confirmDelete(label, trigger) {
    const tasks = await repo.tasks.list();
    const n = tasks.filter((/** @type {any} */ tk) => (tk.labelIds ?? []).includes(label.id)).length;
    const dlg = /** @type {HTMLDialogElement} */ (h('dialog', { class: 'dialog labels-confirm', 'aria-labelledby': 'labels-confirm-title' }));
    const keep = h('button', { type: 'button', class: 'btn', 'data-variant': 'secondary', 'data-action': 'label-keep' }, t('label.delete.keep'));
    const ok = h('button', { type: 'button', class: 'btn', 'data-variant': 'danger', 'data-action': 'label-confirm' }, icon('trash-2'), t('label.delete.confirm'));
    dlg.append(h('h2', { id: 'labels-confirm-title' }, t('label.delete.title', { name: label.name })),
      h('div', { class: 'dialog-body' }, h('p', {}, plural('label.delete.body', n))),
      h('div', { class: 'dialog-footer' }, keep, ok));
    root.body.append(dlg);
    keep.addEventListener('click', () => dlg.close());
    ok.addEventListener('click', async () => {
      // Erst löschen und neu rendern, dann schließen: Der close-Handler findet den entfernten
      // Auslöser dann nicht mehr und fokussiert das Namensfeld (WR-08, WCAG 2.4.3).
      ok.disabled = true;
      try { await repo.labels.delete(label.id); await reload(); } catch (e) { dlg.close(); await fail(e); return; }
      dlg.close();
    });
    dlg.addEventListener('close', () => { dlg.remove(); if (trigger.isConnected) trigger.focus(); else /** @type {HTMLElement | null} */ (createForm.querySelector('#label-new-name'))?.focus(); }, { once: true });
    dlg.showModal();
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
    createForm.addEventListener('submit', (e) => { e.preventDefault(); create(); });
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
        if (label) confirmDelete(label, del).catch(reportStorageError);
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
