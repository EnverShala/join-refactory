// @ts-check
// Spaltenverwaltung im Board: Menüaktionen, Dialoge, Spalte hinzufügen (CUS-01/02/03, D-02).
// Namen nur per h()/textContent (T-06-11), Eingaben vor dem Repository validiert (T-06-12).
import { h, icon } from '../ui/dom.js';
import { t, plural } from '../app/i18n.js';
import { announce } from '../ui/announcer.js';
import { openDialog } from '../ui/dialog.js';
import { toast, reattachToastRegion } from '../ui/toast.js';
import { notify } from '../ui/notify.js';
import { guard } from '../ui/busy.js';
import { attachInputFilter } from '../ui/input-filter.js';
import { isDuplicateColumn } from './label-logic.js';
import { reportStorageError } from '../app/storage-notice.js';

const NAME_MAX = 40;
/** @param {any} e Fremde Änderung an der Version, nicht Name oder Nachbar. */
const isVersionConflict = (e) => e?.code === 'CONFLICT' && (e.reason ?? 'version') === 'version';

/**
 * @param {{ board: HTMLElement, controller: any, repo: any, root?: Document }} ctx
 */
export function initColumns({ board, controller, repo, root = document }) {
  /** @param {string} id */
  const colOf = (id) => controller.getColumns().find((/** @type {any} */ c) => c.id === id);
  /** @param {any} e Fehlermeldung ohne Entscheidung; bei offenem Dialog steht sie darin. */
  function report(e) {
    // Sitzungsablauf meldet die Anmeldung selbst (AUTH-14).
    if (e?.code === 'UNAUTHENTICATED') return;
    if (!reportStorageError(e)) notify(t('column.error.save'), { role: 'alert' });
  }

  /**
   * Ohne offenen Dialog: melden und neu laden, erfüllt danach (für den Fokus).
   * late: Ergebnis eines geschlossenen oder neu befüllten Spalten-Dialogs. Dann per Toast, denn notify()
   * schriebe in den obersten fremden Dialog und verdrängte dort einen stehenden Hinweis (WR-04).
   * @param {any} e @param {{ late?: boolean }} [opts]
   */
  async function fail(e, { late = false } = {}) {
    if (e?.code === 'UNAUTHENTICATED') return;
    const say = late ? toast : notify;
    if (e?.code === 'NOT_FOUND') say(t('server.gone.column'));
    else if (e?.code === 'CONFLICT') say(t('server.conflict.generic'));
    else if (!late) report(e);
    else if (!reportStorageError(e)) toast(t('column.error.save'));
    await controller.reload();
  }

  /** Fokus auf das Spaltenmenü; ist die Spalte fremd gelöscht, auf das der ersten. @param {string} id */
  const refocus = (id) => controller.focusColumnMenu(colOf(id) ? id : controller.getColumns()[0]?.id);
  /**
   * Spätes Ergebnis nach dem Schließen: Fokus nur zurückholen, wenn er verloren ist, sonst arbeitet
   * der Nutzer schon woanders weiter (WCAG 3.2.2, WR-04). @param {string | undefined} id
   */
  const refocusIfLost = (id) => {
    if (id && (!root.activeElement || root.activeElement === root.body)) refocus(id);
  };

  /** Dialog-Gerüst: Titel, Inhalt, Fußzeile mit Abbrechen und Bestätigen. */
  /** @param {string} id */
  function makeDialog(id) {
    const dialog = /** @type {HTMLDialogElement} */ (h('dialog', { class: 'dialog column-dialog', id, 'aria-labelledby': `${id}-title` }));
    root.body.append(dialog);
    return dialog;
  }
  const renameDlg = makeDialog('column-rename-dialog');
  const wipDlg = makeDialog('column-wip-dialog');
  const deleteDlg = makeDialog('column-delete-dialog');

  /**
   * @param {HTMLDialogElement} dialog @param {string} title @param {HTMLElement[]} body
   * @param {{ label: string, danger?: boolean, id?: string }} apply @param {string} cancelLabel
   */
  function fill(dialog, title, body, apply, cancelLabel) {
    const form = h('form', { novalidate: true, method: 'dialog' },
      h('div', { class: 'dialog-header' },
        h('h2', { id: `${dialog.id}-title` }, title),
        h('button', { type: 'button', class: 'btn dialog-close', 'data-variant': 'ghost', 'data-icon-only': true, 'data-dialog-close': '', 'aria-label': t('dialog.close') }, icon('x'))),
      h('div', { class: 'dialog-body' }, body),
      h('div', { class: 'dialog-footer' },
        h('button', { type: 'button', class: 'btn', 'data-variant': 'ghost', 'data-dialog-close': '', 'data-keep': '' }, cancelLabel),
        h('button', { type: 'submit', class: 'btn', 'data-variant': apply.danger ? 'danger' : 'primary', 'data-apply': '' }, apply.label)));
    dialog.replaceChildren(form);
    reattachToastRegion(dialog);
    for (const closer of form.querySelectorAll('[data-dialog-close]')) closer.addEventListener('click', () => dialog.close());
    return form;
  }

  /**
   * Das Neuladen ersetzt den Auslöser: Landet der Fokus beim Schließen nirgends, auf das Spaltenmenü setzen.
   * @param {HTMLDialogElement} dialog @param {string} id
   */
  function keepFocus(dialog, id) {
    dialog.addEventListener('close', () => {
      if (!root.activeElement || root.activeElement === root.body) refocus(id);
    }, { once: true });
  }

  /** Die Spalte wurde fremd gelöscht. @param {HTMLDialogElement} dialog @param {string} id */
  async function columnGone(dialog, id) {
    dialog.close();
    await controller.reload();
    refocus(id);
    notify(t('server.gone.column'));
  }

  /**
   * Umbenennen und WIP: Der Dialog bleibt bis zur Antwort offen, Eingaben und Basisversion bleiben (D-11, D-12).
   * Nur "erneut anwenden" nutzt die fremde Version.
   * @param {{ dialog: HTMLDialogElement, form: HTMLElement, input: HTMLInputElement, col: any,
   *   read: () => (Record<string, any> | null), show: (col: any) => void, done?: (patch: any) => void }} o
   */
  function bindSave({ dialog, form, input, col, read, show, done }) {
    const id = col.id;
    const ok = /** @type {HTMLButtonElement} */ (form.querySelector('[data-apply]'));
    let base = col.version;
    // Der Dialog wird wiederverwendet: Ein spätes Ergebnis darf kein neues Formular treffen.
    const alive = () => dialog.open && form.isConnected;

    /** @param {number} version */
    async function save(version) {
      const patch = read();
      if (!patch) return;
      try {
        await repo.columns.update(id, { version, ...patch });
        await controller.settled();
      } catch (error) {
        const e = /** @type {any} */ (error);
        if (!alive()) { await fail(e, { late: true }); refocusIfLost(id); }
        else if (e?.code === 'NOT_FOUND') await columnGone(dialog, id);
        else if (isVersionConflict(e)) conflict(e.currentVersion);
        else report(e);
        return;
      }
      const wasAlive = alive();
      if (wasAlive) dialog.close();
      done?.(patch);
      if (wasAlive) refocus(id);
      else refocusIfLost(id);
    }

    /** @param {number | undefined} currentVersion */
    function reapply(currentVersion) {
      return guard(ok, async () => {
        let version = currentVersion;
        if (version === undefined) {
          await controller.reload();
          version = colOf(id)?.version;
        }
        if (version === undefined) await columnGone(dialog, id);
        else await save(version);
      });
    }

    async function loadCurrent() {
      let current;
      try {
        current = (await repo.columns.list()).find((/** @type {any} */ c) => c.id === id);
      } catch (e) { report(e); return; }
      await controller.reload();
      if (!alive()) return;
      if (!current) { await columnGone(dialog, id); return; }
      base = current.version;
      show(current);
      input.focus();
      notify(t('conflict.loaded'), { role: 'status' });
    }

    /** @param {number | undefined} currentVersion */
    function conflict(currentVersion) {
      notify(t('server.conflict.column'), {
        title: t('conflict.title'),
        actions: [
          { label: t('conflict.reapply'), onSelect: () => reapply(currentVersion) },
          { label: t('conflict.load'), onSelect: loadCurrent },
        ],
      });
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      guard(ok, () => save(base));
    });
  }

  /** @param {HTMLInputElement} input @param {HTMLElement} err @param {boolean} bad */
  function mark(input, err, bad) {
    if (bad) { input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', err.id); }
    else input.removeAttribute('aria-invalid');
  }

  /** Leer, zu lang oder doppelt? Setzt den passenden Fehlertext. */
  function checkName(/** @type {string} */ title, /** @type {HTMLElement} */ err, /** @type {string} */ exceptId) {
    const dup = !!title && isDuplicateColumn(title, controller.getColumns(), exceptId);
    err.textContent = t(dup ? 'column.error.duplicate' : 'column.error.name');
    return !title || title.length > NAME_MAX || dup;
  }

  /** @param {string} id */
  function openRename(id) {
    const col = colOf(id);
    if (!col) return;
    const inputId = 'column-rename-input';
    const err = h('p', { class: 'field-error', id: `${inputId}-err` }, t('column.error.name'));
    const input = /** @type {HTMLInputElement} */ (h('input', { type: 'text', id: inputId, maxlength: String(NAME_MAX), autocomplete: 'off', required: true }));
    input.value = col.title;
    const invalid = (/** @type {string} */ v, /** @type {string} */ ex) => checkName(v, err, ex);
    const form = fill(renameDlg, t('column.rename.title'),
      [h('div', { class: 'field' }, h('label', { for: inputId }, t('column.nameLabel')), input, err)],
      { label: t('column.rename.apply') }, t('column.dialog.cancel'));
    bindSave({
      dialog: renameDlg, form, input, col,
      read: () => {
        const title = input.value.trim();
        if (invalid(title, id)) { mark(input, err, true); input.focus(); return null; }
        return { title };
      },
      show: (current) => { input.value = current.title; mark(input, err, false); },
      done: ({ title }) => announce(t('column.announce.renamed', { name: title })),
    });
    openDialog(renameDlg, /** @type {HTMLElement} */ (board.querySelector(`[data-column-menu="${id}"]`) ?? undefined));
    keepFocus(renameDlg, id);
    input.select();
  }

  /** @param {string} id */
  function openWip(id) {
    const col = colOf(id);
    if (!col) return;
    const inputId = 'column-wip-input';
    const err = h('p', { class: 'field-error', id: `${inputId}-err` }, t('column.error.wip'));
    const input = /** @type {HTMLInputElement} */ (h('input', { type: 'text', id: inputId, maxlength: '3', inputmode: 'numeric', autocomplete: 'off', 'aria-describedby': `${inputId}-help` }));
    attachInputFilter(input, { rule: 'digits', hintKey: 'input.filter.digits' });
    input.value = col.wipLimit ? String(col.wipLimit) : '';
    const form = fill(wipDlg, t('column.wip.title'),
      [h('div', { class: 'field' }, h('label', { for: inputId }, t('column.wip')), input,
        h('p', { class: 'field-hint', id: `${inputId}-help` }, t('column.wip.help')), err)],
      { label: t('column.wip.apply') }, t('column.dialog.cancel'));
    bindSave({
      dialog: wipDlg, form, input, col,
      read: () => {
        const raw = input.value.trim();
        const n = Number(raw);
        if (raw !== '' && !(/^\d{1,3}$/.test(raw) && Number.isInteger(n) && n >= 1 && n <= 99)) {
          mark(input, err, true);
          input.setAttribute('aria-describedby', `${inputId}-help ${err.id}`);
          input.focus();
          return null;
        }
        return { wipLimit: raw === '' ? null : n };
      },
      show: (current) => {
        input.value = current.wipLimit ? String(current.wipLimit) : '';
        input.removeAttribute('aria-invalid');
        input.setAttribute('aria-describedby', `${inputId}-help`);
      },
    });
    openDialog(wipDlg, /** @type {HTMLElement} */ (board.querySelector(`[data-column-menu="${id}"]`) ?? undefined));
    keepFocus(wipDlg, id);
    input.select();
  }

  const focusKeep = () => /** @type {HTMLElement | null} */ (deleteDlg.querySelector('[data-keep]'))?.focus();

  /** @param {string} id */
  async function openDelete(id) {
    const trigger = /** @type {HTMLElement} */ (board.querySelector(`[data-column-menu="${id}"]`) ?? undefined);
    if (!(await renderDelete(id))) return;
    openDialog(deleteDlg, trigger);
    keepFocus(deleteDlg, id);
    focusKeep();
  }

  /**
   * Füllt den Lösch-Dialog mit frischen Zahlen und Zielspalten.
   * @param {string} id @param {string} [selected] bisherige Zielwahl
   * @returns {Promise<boolean>} false, wenn es nichts (mehr) zu löschen gibt
   */
  async function renderDelete(id, selected) {
    const col = colOf(id);
    if (!col) return false;
    const cols = controller.getColumns();
    const others = cols.filter((/** @type {any} */ c) => c.id !== id);
    if (!others.length) return false;
    const all = await repo.tasks.list({ columnId: id });
    const active = all.filter((/** @type {any} */ x) => !x.archived).length;
    const archived = all.length - active;
    const selId = 'column-delete-target';
    /** @type {HTMLSelectElement | null} */
    let select = null;
    const body = [];
    if (all.length) {
      // Archivierte Aufgaben separat ausweisen, damit Text und Pflichtauswahl zusammenpassen (WR-09).
      if (active) body.push(h('p', {}, plural('column.delete.body', active)));
      if (archived) body.push(h('p', {}, plural(active ? 'column.delete.archived' : 'column.delete.archivedOnly', archived)));
      select = /** @type {HTMLSelectElement} */ (h('select', { id: selId, required: true },
        others.length > 1 ? h('option', { value: '' }, t('column.delete.choose')) : null,
        others.map((/** @type {any} */ c) => h('option', { value: c.id }, c.title))));
      const kept = others.some((/** @type {any} */ c) => c.id === selected) ? selected : undefined;
      select.value = kept ?? (others.length > 1 ? '' : others[0].id);
      body.push(h('div', { class: 'field' }, h('label', { for: selId }, t('column.delete.select')), select));
    }
    const form = fill(deleteDlg, t('column.delete.title', { name: col.title }), body,
      { label: t('column.delete.confirm'), danger: true }, t('column.delete.keep'));
    const apply = /** @type {HTMLButtonElement} */ (form.querySelector('[data-apply]'));
    if (select) {
      const sel = select;
      const sync = () => { apply.disabled = !sel.value; };
      sel.addEventListener('change', sync);
      sync();
    }
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const target = select?.value || undefined;
      if (all.length && !target) return;
      guard(apply, () => removeColumn(form, col, all.length, target));
    });
    return true;
  }

  /** @param {HTMLElement} form @param {any} col @param {number} count @param {string} [target] */
  async function removeColumn(form, col, count, target) {
    const id = col.id;
    const alive = () => deleteDlg.open && form.isConnected;
    const targetCol = target ? colOf(target) : null;
    try {
      await repo.columns.delete(id, { version: col.version, moveTasksTo: target });
      await controller.settled();
    } catch (error) {
      if (alive()) await deleteFailed(error, id, target);
      else { await fail(error, { late: true }); refocusIfLost(id); }
      return;
    }
    const wasAlive = alive();
    if (wasAlive) deleteDlg.close();
    toast(count
      ? plural('column.toast.deleted', count, { name: col.title, target: targetCol?.title ?? '' })
      : t('column.toast.deletedEmpty', { name: col.title }));
    const next = target ?? controller.getColumns()[0]?.id;
    if (wasAlive) refocus(next);
    else refocusIfLost(next);
  }

  /** Lösch-Konflikt (UI-SPEC 7c). @param {any} e @param {string} id @param {string} [target] */
  async function deleteFailed(e, id, target) {
    if (e?.code !== 'NOT_FOUND' && e?.code !== 'CONFLICT') { report(e); return; }
    await controller.reload();
    if (!deleteDlg.open) return;
    // NOT_FOUND kann auch die Zielspalte betreffen: dann bleibt der Dialog mit neuen Zielen offen.
    if (!colOf(id)) { await columnGone(deleteDlg, id); return; }
    if (!(await renderDelete(id, target))) {
      deleteDlg.close();
      refocus(id);
      notify(t('server.conflict.generic'));
      return;
    }
    notify(t('server.delete.columnConflict'), { role: 'alert', focus: false });
    focusKeep();
  }

  /** Aktionen ohne Dialog: das Spaltenmenü ist bis zur Antwort gesperrt (D-13). @param {string} id @param {() => Promise<void>} fn */
  function guarded(id, fn) {
    const button = board.querySelector(`[data-column-menu="${id}"]`);
    return button ? guard(button, fn) : fn();
  }

  /** @param {string} id @param {'left' | 'right'} dir */
  async function move(id, dir) {
    const cols = controller.getColumns();
    const i = cols.findIndex((/** @type {any} */ c) => c.id === id);
    const j = dir === 'left' ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= cols.length) return;
    try {
      await repo.moveColumn(id, dir === 'left' ? { beforeId: cols[j].id, version: cols[i].version } : { afterId: cols[j].id, version: cols[i].version });
      await controller.settled();
      announce(t('column.announce.moved', { name: cols[i].title, n: j + 1, m: cols.length }));
    } catch (error) { await fail(error); }
    refocus(id);
  }

  /** @param {string} id */
  async function toggleDone(id) {
    const col = colOf(id);
    try {
      await repo.setDoneColumn(col?.isDone ? null : id);
      await controller.settled();
    } catch (error) { await fail(error); }
    refocus(id);
  }

  function closeAdd() {
    const slot = board.querySelector('.column-add-slot');
    const btn = /** @type {HTMLElement | null} */ (board.querySelector('[data-action="add-column"]'));
    slot?.replaceChildren();
    btn?.setAttribute('aria-expanded', 'false');
    btn?.focus();
  }

  function openAdd() {
    const slot = board.querySelector('.column-add-slot');
    const btn = board.querySelector('[data-action="add-column"]');
    if (!slot || !btn) return;
    if (slot.firstChild) { closeAdd(); return; }
    const inputId = 'column-add-input';
    const err = h('p', { class: 'field-error', id: `${inputId}-err` }, t('column.error.name'));
    const input = /** @type {HTMLInputElement} */ (h('input', { type: 'text', id: inputId, maxlength: String(NAME_MAX), autocomplete: 'off' }));
    const invalid = (/** @type {string} */ v) => checkName(v, err);
    const form = h('form', { class: 'column-add-form', novalidate: true },
      h('div', { class: 'field' }, h('label', { for: inputId }, t('column.nameLabel')), input, err),
      h('button', { type: 'submit', class: 'btn', 'data-variant': 'primary' }, t('column.create')));
    const submit = /** @type {HTMLButtonElement} */ (form.querySelector('button[type="submit"]'));
    const create = async () => {
      const title = input.value.trim();
      if (invalid(title)) { mark(input, err, true); input.focus(); return; }
      try {
        const created = await repo.columns.create({ title });
        await controller.settled();
        /** @type {HTMLElement | null} */ (board.querySelector(`section.column[data-column-id="${created.id}"] h2`))?.focus();
        announce(t('column.announce.created', { name: title }));
      } catch (error) { await fail(error); }
    };
    form.addEventListener('submit', (e) => { e.preventDefault(); guard(submit, create); });
    form.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeAdd(); } });
    slot.replaceChildren(form);
    btn.setAttribute('aria-expanded', 'true');
    input.focus();
  }

  board.addEventListener('click', (e) => {
    const target = /** @type {Element} */ (e.target);
    if (target.closest('[data-action="add-column"]')) { openAdd(); return; }
    const item = /** @type {HTMLElement | null} */ (target.closest('[data-column-action]'));
    if (!item) return;
    const id = item.closest('section.column')?.getAttribute('data-column-id');
    if (!id || item.getAttribute('aria-disabled') === 'true') return;
    const action = item.getAttribute('data-column-action');
    /** @type {HTMLElement | null} */ (item.closest('.menu[popover]'))?.hidePopover();
    if (action === 'rename') openRename(id);
    else if (action === 'wip') openWip(id);
    else if (action === 'done') guarded(id, () => toggleDone(id));
    else if (action === 'left' || action === 'right') guarded(id, () => move(id, action));
    else if (action === 'delete') openDelete(id).catch(fail);
  });

  // Pfeiltasten im Spaltenmenü (APG Menu), aria-disabled bleibt fokussierbar.
  board.addEventListener('keydown', (e) => {
    const menu = /** @type {HTMLElement | null} */ (/** @type {Element} */ (e.target).closest('.menu[popover]'));
    if (!menu || !menu.closest('section.column')) return;
    const list = /** @type {HTMLElement[]} */ ([...menu.querySelectorAll('.menu-item')]);
    const i = list.indexOf(/** @type {HTMLElement} */ (document.activeElement));
    let next;
    if (e.key === 'ArrowDown') next = (i + 1) % list.length;
    else if (e.key === 'ArrowUp') next = (i - 1 + list.length) % list.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = list.length - 1;
    else if (e.key === 'Tab') {
      const trigger = /** @type {HTMLElement | null} */ (board.querySelector(`[popovertarget="${menu.id}"]`));
      menu.hidePopover();
      trigger?.focus();
      return;
    } else return;
    e.preventDefault();
    list[next]?.focus();
  });

  return { openRename, openWip, openDelete, openAdd };
}
