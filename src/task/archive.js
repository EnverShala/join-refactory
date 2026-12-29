// @ts-check
// Archiv: Dialog (/board?archive=1), Archivieren im Detail, "Alle Erledigten archivieren" (TSK-06, D-12).
import { h, icon } from '../ui/dom.js';
import { t, fmtDate } from '../app/i18n.js';
import { announce } from '../ui/announcer.js';
import { openDialog } from '../ui/dialog.js';
import { toast, reattachToastRegion } from '../ui/toast.js';
import { reportStorageError } from '../app/storage-notice.js';
import { notify } from '../ui/notify.js';
import { guard } from '../ui/busy.js';
import { createDeleteQueue } from './delete-queue.js';
import { archiveTask, archiveAllDone, unarchive, restoreTask, sortArchived } from './archive-logic.js';

/** @param {{ repo: any, board: any, root?: Document }} ctx */
export function initArchive({ repo, board, root = document }) {
  const dialog = /** @type {HTMLDialogElement} */ (root.getElementById('archive-dialog'));
  dialog.classList.add('dialog');
  const queue = createDeleteQueue(repo);
  /** @type {{ close: () => void } | null} */
  let deleteToast = null;
  const doneColumn = async () => (await repo.columns.list()).find((/** @type {any} */ c) => c.isDone);

  function setUrl(/** @type {boolean} */ open, replace = false) {
    const url = open ? '/board?archive=1' : '/board';
    if (location.pathname + location.search === url) return;
    history[replace ? 'replaceState' : 'pushState'](null, '', url);
  }

  async function render(/** @type {string | null} */ focusAfter = null, /** @type {number} */ index = 0) {
    const all = sortArchived((await repo.tasks.list()).filter((/** @type {any} */ x) => x.archived && !queue.isHidden(x.id)));
    const head = h('div', { class: 'dialog-header' },
      h('h2', { id: 'archive-dialog-title', tabindex: '-1' }, t('archive.title')),
      h('button', { type: 'button', class: 'btn', 'data-variant': 'ghost', 'data-icon-only': true, 'data-action': 'close-archive', 'aria-label': t('task.close') }, icon('x')));
    const body = all.length
      ? h('ul', { class: 'archive-list' }, all.map((tk) => h('li', { class: 'archive-row', 'data-task-id': tk.id },
        h('div', { class: 'archive-text' }, h('span', { class: 'archive-title' }, tk.title),
          h('time', { datetime: tk.updatedAt }, t('archive.date', { date: fmtDate(new Date(tk.updatedAt)) }))),
        h('button', { type: 'button', class: 'btn', 'data-variant': 'secondary', 'data-action': 'restore', 'aria-label': t('archive.restore', { title: tk.title }) }, icon('archive-restore'), t('archive.restoreBtn')),
        h('button', { type: 'button', class: 'btn', 'data-variant': 'danger', 'data-action': 'delete-forever', 'aria-label': t('archive.deleteAria', { title: tk.title }) }, icon('trash-2'), t('archive.deleteForever')))))
      : h('div', { class: 'empty-state', tabindex: '-1', 'data-archive-empty': '' }, icon('archive', { size: 32 }),
        h('h3', {}, t('archive.empty.heading')), h('p', {}, t('archive.empty.body')));
    dialog.replaceChildren(head, body);
    reattachToastRegion(dialog);
    if (focusAfter === 'row') {
      const rows = [...dialog.querySelectorAll('.archive-row')];
      const target = rows[Math.min(index, rows.length - 1)] ?? rows[index - 1];
      /** @type {HTMLElement | null} */ (target?.querySelector('button') ?? dialog.querySelector('[data-archive-empty]')
        ?? dialog.querySelector('#archive-dialog-title'))?.focus();
    }
  }

  async function open(/** @type {HTMLElement | undefined} */ trigger, push = true) {
    if (push) setUrl(true);
    await render();
    if (!dialog.open) openDialog(dialog, trigger);
    /** @type {HTMLElement | null} */ (dialog.querySelector('#archive-dialog-title'))?.focus();
  }

  async function afterChange() { await board.rerender(); }

  const rowIndex = () => Math.max(0, [...dialog.querySelectorAll('.archive-row')]
    .indexOf(/** @type {Element} */ (document.activeElement?.closest('.archive-row'))));

  /** Board und offenes Archiv neu laden. Erst danach melden, sonst verwirft das Rendern den Hinweis. */
  async function refresh(/** @type {number} */ index) {
    await board.rerender().catch((/** @type {unknown} */ e) => console.error(e));
    if (dialog.open) await render('row', index).catch((e) => console.error(e));
  }

  /**
   * Abgelehnte Aktion (UI-SPEC §3): Fremdlöschung und Konflikt sichtbar melden, nie still scheitern.
   * @param {any} error @param {{ index?: number, conflict?: string }} [o]
   */
  async function failed(error, { index = rowIndex(), conflict = 'server.conflict.generic' } = {}) {
    const code = error?.code;
    if (code === 'UNAUTHENTICATED') return;
    await refresh(index);
    if (code === 'NOT_FOUND') notify(t(error.entity === 'columns' ? 'server.gone.column' : 'server.gone.task'));
    else if (code === 'CONFLICT') notify(t(conflict));
    else reportStorageError(error);
  }
  const commitFailed = (/** @type {unknown} */ e) => failed(e, { conflict: 'server.delete.conflict' });

  async function doRestore(/** @type {HTMLElement} */ row) {
    const id = /** @type {string} */ (row.getAttribute('data-task-id'));
    const index = [...dialog.querySelectorAll('.archive-row')].indexOf(row);
    try {
      const col = await doneColumn();
      if (!col) return;
      await restoreTask(repo, { id }, col.id);
      await afterChange();
      await render('row', index);
      toast(t('toast.restored'));
    } catch (e) { await failed(e, { index }); }
  }

  async function doDelete(/** @type {HTMLElement} */ row) {
    const id = /** @type {string} */ (row.getAttribute('data-task-id'));
    const index = [...dialog.querySelectorAll('.archive-row')].indexOf(row);
    try {
      const task = await repo.tasks.get(id);
      // Ein abgelehnter Commit der vorigen Löschung darf diese nicht abbrechen.
      await queue.schedule({ id, version: task.version }).catch(commitFailed);
      await render('row', index);
      deleteToast = toast(t('toast.taskDeleted'), {
        // Das Schließen des Dialogs übernimmt die Löschung, ein "Rückgängig" auf der Seite wäre wirkungslos.
        closeWithDialog: true,
        actionLabel: t('action.undo'),
        onAction: async () => {
          if (!queue.undo(id)) return;
          await board.rerender();
          try {
            await repo.tasks.get(id);
          } catch (e) { await failed(e, { index }); return; }
          await render('row', index);
          // Im offenen Modal ist #announcer inert, hörbar ist nur der Toast im Dialog.
          if (dialog.open) toast(t('toast.restored'));
          else announce(t('toast.restored'));
        },
        onClose: (/** @type {string} */ reason) => {
          if (reason !== 'action' && queue.pendingId() === id) queue.commit().catch(commitFailed);
        },
      });
    } catch (e) { await failed(e, { index }); }
  }

  function undoToast(/** @type {string} */ msg, /** @type {string[]} */ ids) {
    toast(msg, {
      actionLabel: t('action.undo'),
      onAction: async () => {
        try {
          const gone = await unarchive(repo, ids);
          await afterChange();
          if (gone) notify(t('server.gone.task'));
          else announce(t('toast.restored'));
        } catch (e) { await failed(e); }
      },
    });
  }

  async function archiveCurrent() {
    const id = new URLSearchParams(location.search).get('task');
    if (!id) return;
    try {
      const task = await repo.tasks.get(id);
      await archiveTask(repo, task);
      /** @type {HTMLDialogElement | null} */ (root.getElementById('task-dialog'))?.close();
      await afterChange();
      undoToast(t('archive.toast.one'), [id]);
    } catch (e) { await failed(e); }
  }

  async function archiveDone(/** @type {Element} */ btn) {
    if (btn.getAttribute('aria-disabled') === 'true') return;
    const col = await doneColumn();
    if (!col) return;
    try {
      const { ok, failed: skipped } = await archiveAllDone(repo, col.id);
      await afterChange();
      if (ok.length) undoToast(ok.length === 1 ? t('archive.toast.one') : t('archive.toast.other', { n: ok.length }), ok);
      if (skipped) notify(t(repo.remote ? 'server.conflict.generic' : 'task.error.conflict'));
    } catch (e) { await failed(e); }
  }

  dialog.addEventListener('click', (e) => {
    const btn = /** @type {Element} */ (e.target).closest('[data-action]');
    if (!btn) return;
    const row = /** @type {HTMLElement | null} */ (btn.closest('.archive-row'));
    const action = btn.getAttribute('data-action');
    if (action === 'close-archive') dialog.close();
    else if (row && (action === 'restore' || action === 'delete-forever')) {
      // Beide Zeilenaktionen teilen sich die Sperre (D-13).
      guard([...row.querySelectorAll('button')], () => (action === 'restore' ? doRestore(row) : doDelete(row)));
    }
  });
  dialog.addEventListener('close', () => {
    if (new URLSearchParams(location.search).has('archive')) setUrl(false, true);
    deleteToast?.close();
    deleteToast = null;
    queue.commit().catch(commitFailed);
    dialog.replaceChildren();
  });
  root.addEventListener('click', (e) => {
    const el = /** @type {Element} */ (e.target);
    const openBtn = el.closest('[data-action="open-archive"]');
    if (openBtn) { open(/** @type {HTMLElement} */ (openBtn)); return; }
    if (el.closest('[data-action="archive-task"]')) { archiveCurrent(); return; }
    const all = el.closest('[data-action="archive-done"]');
    if (all) archiveDone(all);
  });
  window.addEventListener('popstate', () => {
    const wants = new URLSearchParams(location.search).get('archive') === '1';
    if (wants) open(undefined, false); else if (dialog.open) dialog.close();
  });
  window.addEventListener('pagehide', () => { queue.commit().catch(() => {}); });

  return { open, syncFromUrl: async () => { if (new URLSearchParams(location.search).get('archive') === '1') await open(undefined, false); } };
}
