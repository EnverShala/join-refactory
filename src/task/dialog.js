// @ts-check
// Task-Dialog: create/view/edit in einem <dialog>, History-Deep-Links (D-02), Dirty-Hinweis, Deferred Delete (D-11).
import { h, icon } from '../ui/dom.js';
import { t, fmtDate, getLocale } from '../app/i18n.js';
import { announce } from '../ui/announcer.js';
import { openDialog } from '../ui/dialog.js';
import { toast, reattachToastRegion } from '../ui/toast.js';
import { guard, isBusy } from '../ui/busy.js';
import { fromValidationError, showErrors } from '../ui/form-errors.js';
import { selfContactId } from '../app/self-contact.js';
import { reportStorageError } from '../app/storage-notice.js';
import { registerDraftProvider, saveDraft } from '../app/session-expiry.js';
import { notify, clearDialogNotice } from '../ui/notify.js';
import { modalDialogs } from '../ui/modal.js';
import { createAttachmentEditor } from './attachments.js';
import { createId, isUuid } from '../data/schema.js';
import { createOnce, lateMessageKey } from '../data/create-once.js';
import { shortTitle } from '../board/move-logic.js';
import { ObjectUrlScope } from './object-url-scope.js';
import { renderTaskForm, readTaskForm, validateTaskForm, renderLabelFieldset } from './form.js';

const isName = (/** @type {any} */ e, /** @type {string} */ n) => e?.name === n || e?.code === n.replace('Error', '').toUpperCase();

/** @param {{ repo: any, board: any, account?: any, root?: Document, labelsDialog?: { open: (t?: HTMLElement) => Promise<void> } }} ctx */
export function initTaskDialog({ repo, board, account, root = document, labelsDialog }) {
  const dialog = /** @type {HTMLDialogElement} */ (root.getElementById('task-dialog'));
  dialog.classList.add('dialog');
  /** stored: gespeicherter Stand hinter einem wiederhergestellten Entwurf (Ziel beim Verwerfen). */
  /** pendingId: id der neuen Aufgabe, einmal je Anlege-Sitzung (Wiederholung legt kein Duplikat an). */
  /**
   * base: Version, gegen die gespeichert wird; nur eigene Schreibvorgänge und ausdrückliche Wahl ändern sie (D-10).
   * created: beim Anlegen schon beim Server angekommener Datensatz.
   * conflictVersion: currentVersion der letzten 409-Antwort.
   * notifiedRemote: zuletzt gemeldeter fremder Stand (Version samt Anhängen bzw. 'gone').
   */
  /** @type {{ mode: string, task: any, columnId: string, snapshot: string, stored?: any, pendingId?: string, base?: number | null, created?: any, conflictVersion?: number | null, notifiedRemote?: string }} */
  let state = { mode: 'view', task: null, columnId: '', snapshot: '' };
  /** Spalte einer fremd gelöschten Aufgabe: Ihr Fokusziel verschwindet, beim Schließen neu setzen. */
  /** @type {string | null} */
  let goneColumn = null;
  /** @type {ReturnType<typeof createAttachmentEditor> | null} */
  let editor = null;
  /** Dialogsitzung: steigt bei jedem Neuaufbau und beim Schließen, damit späte Ergebnisse keinen fremden Dialog treffen (CR-01). */
  let session = 0;
  /** Öffnungs-Token (12-IN-12): Bei mehreren Öffnungen während des Ladens gewinnt die zuletzt gestartete. */
  let openSeq = 0;

  /**
   * Bindet einen asynchronen Ablauf an die laufende Dialogsitzung (CR-01). Jeder Pfad, der nach einem
   * await noch Zustand, Inhalt oder Hinweise des Dialogs anfasst, prüft vorher alive().
   */
  function bindSession() {
    const mine = session;
    return { alive: () => mine === session && dialog.open };
  }

  function teardown() { editor?.destroy(); editor = null; }
  async function mountAttachments(/** @type {'view' | 'form'} */ mode, /** @type {string | null} */ taskId) {
    const host = /** @type {HTMLElement | null} */ (dialog.querySelector('[data-attachments]'));
    if (!host) return;
    const ed = createAttachmentEditor({ repo, taskId, mode, scope: new ObjectUrlScope(), host });
    editor = ed;
    try { await ed.load(); } catch (error) { reportStorageError(error); }
  }
  /**
   * Erst nach dem Neurendern/Schließen aufrufen; eine Meldung, weil der Dialog nur einen Hinweis hält.
   * late: Ergebnis einer abgelösten Sitzung, als Toast statt als Hinweis in einem fremden Dialog.
   */
  function reportAttachments(/** @type {import('./attachments.js').AttachmentFailure[]} */ failed, late = false) {
    if (failed.length) (late ? toast : notify)([...new Set(failed.map((f) => t(`attach.error.${f.code}`, { name: f.name })))].join(' '));
  }

  /** Serverfehler ohne eigenen Zweig; nie ein Browser-Speicher-Text (UI-SPEC §4). */
  function reportFailure(/** @type {any} */ error) {
    if (!reportStorageError(error) && error?.code !== 'UNAUTHENTICATED') notify(t('error.generic'));
  }

  function reportGoneTask(/** @type {string | null} */ columnId) {
    goneColumn = columnId;
    board.rerender().catch(reportStorageError);
    notify(t('server.gone.task'));
  }

  const columns = async () => repo.columns.list();
  const selfId = () => selfContactId(repo, account);
  const title = () => /** @type {HTMLElement} */ (dialog.querySelector('#task-dialog-title'));

  function frame(/** @type {string} */ mode, /** @type {string} */ heading, /** @type {HTMLElement} */ body) {
    teardown();
    session += 1;
    state.mode = mode;
    state.notifiedRemote = undefined;
    dialog.dataset.mode = mode;
    const head = h('div', { class: 'dialog-header' },
      h('h2', { id: 'task-dialog-title', tabindex: '-1' }, heading),
      h('button', { type: 'button', class: 'btn', 'data-variant': 'ghost', 'data-icon-only': true, 'data-action': 'close-task', 'aria-label': t('task.close') }, icon('x')));
    dialog.replaceChildren(head, body);
    reattachToastRegion(dialog);
  }

  const dirty = () => (state.mode === 'edit' || state.mode === 'create')
    && (JSON.stringify(readTaskForm(/** @type {HTMLFormElement} */ (dialog.querySelector('form')))) !== state.snapshot || !!editor?.isDirty());

  function setUrl(/** @type {string} */ query, replace = false) {
    // Filterparameter (q, label, ...) bleiben beim Öffnen und Schließen erhalten.
    const keep = new URLSearchParams(location.search);
    for (const k of ['task', 'new', 'column']) keep.delete(k);
    for (const [k, v] of new URLSearchParams(query)) keep.set(k, v);
    const rest = keep.toString();
    const url = `/board${rest ? `?${rest}` : ''}`;
    if (location.pathname + location.search === url) return;
    history[replace ? 'replaceState' : 'pushState'](null, '', url);
  }

  let dialogUrl = '';
  function show(/** @type {HTMLElement | undefined} */ trigger) {
    dialogUrl = location.search;
    if (!dialog.open) openDialog(dialog, trigger);
  }

  function relDue(/** @type {string} */ iso) {
    const d = new Date(`${iso}T00:00:00`);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const days = Math.round((d.getTime() - today.getTime()) / 864e5);
    return `${fmtDate(d)} (${new Intl.RelativeTimeFormat(getLocale(), { numeric: 'auto' }).format(days, 'day')})`;
  }

  async function lookups() {
    const [labels, contacts] = await Promise.all([repo.labels.list(), repo.contacts.list()]);
    return { labels, contacts };
  }

  /** Stabiler Selektor für das fokussierte Element im Dialog, damit es ein Neurendern übersteht (WR-02). */
  function focusKey() {
    const el = dialog.contains(document.activeElement) ? document.activeElement : null;
    for (const name of ['data-action', 'data-subtask-toggle']) {
      const value = el?.getAttribute(name);
      if (value) return `[${name}="${CSS.escape(value)}"]`;
    }
    return el?.id ? `#${CSS.escape(el.id)}` : null;
  }

  /**
   * live: false, sobald die aufrufende Sitzung abgelöst ist; dann weder rendern noch wieder öffnen (CR-01).
   * focusSel null: Übernahme ohne Nutzeraktion. Fokus und stehender Hinweis bleiben, der Fokus wird
   * nur auf das gleiche Element gesetzt, wenn das Neurendern ihn verloren hat (WR-02, WCAG 3.2.2).
   */
  async function renderView(/** @type {any} */ task, /** @type {HTMLElement | undefined} */ trigger, /** @type {string | null} */ focusSel = '#task-dialog-title', live = () => true) {
    const [cols, { labels, contacts }] = await Promise.all([columns(), lookups()]);
    if (!live()) return false;
    const column = cols.find((/** @type {any} */ c) => c.id === task.columnId);
    const done = task.subtasks.filter((/** @type {any} */ s) => s.done).length;
    const names = contacts.filter((/** @type {any} */ c) => task.assigneeIds.includes(c.id)).map((/** @type {any} */ c) => c.name);
    const subs = task.subtasks.length
      ? h('ul', { class: 'subtask-list' }, task.subtasks.map((/** @type {any} */ s) => h('li', { class: 'subtask-row', 'data-subtask-id': s.id },
        h('label', {}, h('input', { type: 'checkbox', 'data-subtask-toggle': s.id, checked: s.done }), h('span', {}, s.title)))))
      : h('p', {}, t('task.subtask.empty'));
    const body = h('div', { class: 'task-detail' },
      h('div', { class: 'card-labels' },
        h('span', { class: 'badge', 'data-priority': task.priority }, t(`priority.${task.priority}`)),
        labels.filter((/** @type {any} */ l) => task.labelIds.includes(l.id)).map((/** @type {any} */ l) => h('span', { class: 'chip', 'data-tone': 'neutral' }, l.name))),
      h('dl', { class: 'task-facts' },
        h('dt', {}, t('task.field.description')), h('dd', { class: 'pre' }, task.description || t('task.noDescription')),
        h('dt', {}, t('task.field.due')), h('dd', {}, task.dueDate ? relDue(task.dueDate) : t('task.noDue')),
        h('dt', {}, t('task.column')), h('dd', {}, column?.title ?? ''),
        h('dt', {}, t('task.field.assignees')), h('dd', {}, names.length ? names.join(', ') : t('task.nobody')),
        h('dt', {}, t('task.field.subtasks')),
        h('dd', {}, task.subtasks.length ? h('progress', { value: done, max: task.subtasks.length, 'aria-label': t('board.subtasks') }) : null, subs)),
      h('section', { 'data-attachments': '' }),
      h('div', { class: 'dialog-footer task-footer' },
        h('button', { type: 'button', class: 'btn', 'data-variant': 'primary', 'data-action': 'edit-task' }, icon('pencil'), t('task.edit')),
        h('button', { type: 'button', class: 'btn', 'data-variant': 'secondary', 'data-action': 'move-task', 'aria-haspopup': 'menu' }, icon('move-right'), t('move.open')),
        column?.isDone ? h('button', { type: 'button', class: 'btn', 'data-variant': 'secondary', 'data-action': 'archive-task' }, icon('archive'), h('span', { class: 'task-archive-label' }, t('archive.action'))) : null,
        h('button', { type: 'button', class: 'btn', 'data-variant': 'danger', 'data-action': 'delete-task' }, icon('trash-2'), h('span', { class: 'task-delete-label' }, t('task.delete')))));
    const keep = focusSel === null ? { key: focusKey(), notice: dialog.querySelector('[data-notice]'), remote: state.notifiedRemote } : null;
    state.task = task;
    state.base = task.version;
    state.created = undefined;
    state.columnId = task.columnId;
    frame('view', task.title, body);
    if (keep?.notice) { dialog.querySelector('.dialog-header')?.after(keep.notice); state.notifiedRemote = keep.remote; }
    show(trigger);
    await mountAttachments('view', task.id);
    if (focusSel !== null) /** @type {HTMLElement | null} */ (dialog.querySelector(focusSel))?.focus();
    else if (!dialog.contains(document.activeElement)) /** @type {HTMLElement | null} */ ((keep?.key && dialog.querySelector(keep.key)) || title())?.focus();
    return true;
  }

  /** live: wie bei renderView; nach Ablösung der aufrufenden Sitzung weder rendern noch wieder öffnen. */
  async function renderEdit(/** @type {any | null} */ task, /** @type {string} */ columnId, /** @type {HTMLElement | undefined} */ trigger, /** @type {any} */ values = task, live = () => true) {
    const { labels, contacts } = await lookups();
    const self = await selfId();
    if (!live()) return;
    const form = renderTaskForm(values, { labels, contacts, selfId: self, edit: !!task });
    state.task = task;
    state.stored = null;
    state.base = task?.version ?? null;
    state.created = undefined;
    state.conflictVersion = null;
    state.columnId = columnId;
    state.pendingId = task ? undefined : createId();
    frame(task ? 'edit' : 'create', t(task ? 'task.dialog.edit' : 'task.dialog.new'), form);
    state.snapshot = JSON.stringify(readTaskForm(form));
    show(trigger);
    await mountAttachments('form', task?.id ?? null);
    /** @type {HTMLElement} */ (form.querySelector('#title')).focus();
  }

  /** Offener Dialog mit ungespeicherten Änderungen: erst nachfragen statt Inhalt zu ersetzen (CR-01). */
  function guardDirty() {
    if (!dialog.open || !dirty()) return false;
    askDiscard();
    return true;
  }

  async function openTask(/** @type {string} */ id, /** @type {HTMLElement | undefined} */ trigger, push = true) {
    if (guardDirty()) return false;
    const mine = ++openSeq;
    const latest = () => mine === openSeq;
    let task;
    let failure = null;
    try { task = await repo.tasks.get(id); } catch (error) { failure = /** @type {any} */ (error); }
    if (!latest()) return false;
    if (!task) {
      setUrl('', true);
      if (failure && failure.code !== 'NOT_FOUND') reportFailure(failure);
      else {
        const column = trigger?.closest('ul.cards')?.getAttribute('data-column-id');
        await board.rerender().catch(reportStorageError);
        if (!latest()) return false;
        if (column) board.focusCardOrFallback(column, 0);
        notify(t(repo.remote ? 'server.gone.task' : 'task.notFound'));
      }
      return false;
    }
    if (push) setUrl(`?task=${id}`);
    return renderView(task, trigger, undefined, latest);
  }

  async function openCreate(/** @type {string | null} */ columnId, /** @type {HTMLElement | undefined} */ trigger, push = true) {
    if (guardDirty()) return;
    const mine = ++openSeq;
    const latest = () => mine === openSeq;
    const cols = await columns();
    if (!latest()) return;
    const col = cols.find((/** @type {any} */ c) => c.id === columnId) ?? cols[0];
    if (!col) return;
    if (push) setUrl(columnId ? `?new=1&column=${col.id}` : '?new=1');
    await renderEdit(null, col.id, trigger, undefined, latest);
  }

  registerDraftProvider(() => {
    if (!dialog.open || !dirty()) return null;
    return {
      kind: 'task',
      id: state.task?.id ?? null,
      columnId: state.columnId,
      // Basis beim Öffnen; eine neuere gilt erst nach eigenem Speichern oder ausdrücklicher Wahl.
      baseVersion: state.base ?? null,
      // Vorab vergebene id: Die Wiederholung nach der Anmeldung legt kein Duplikat an (IN-08).
      pendingId: state.mode === 'create' ? state.pendingId ?? null : null,
      fields: readTaskForm(/** @type {HTMLFormElement} */ (dialog.querySelector('form'))),
      hadNewImages: !!editor?.hasNewImages(),
    };
  });

  /** Nach der Rückkehr von der Anmeldung (AUTH-14). Speichern prüft gegen die Basis-Version. */
  async function restoreDraft(/** @type {import('../app/session-expiry.js').Draft} */ draft) {
    const mine = ++openSeq;
    const latest = () => mine === openSeq;
    // Von einer späteren Öffnung überholt: Der Entwurf ist schon entnommen, fürs nächste Laden behalten.
    const superseded = () => {
      if (latest()) return false;
      saveDraft(draft);
      return true;
    };
    let current = null;
    if (draft.id) {
      try {
        current = await repo.tasks.get(draft.id);
      } catch (error) {
        if (/** @type {any} */ (error)?.code !== 'NOT_FOUND') {
          // Nicht erreichbar heißt nicht gelöscht: Entwurf für das nächste Laden behalten.
          saveDraft(draft);
          reportFailure(error);
          return;
        }
      }
    }
    if (superseded()) return;
    const cols = await columns();
    if (superseded()) return;
    const columnId = current?.columnId ?? (cols.find((/** @type {any} */ c) => c.id === draft.columnId) ?? cols[0])?.id;
    if (!columnId) return;
    setUrl(current ? `?task=${current.id}` : `?new=1&column=${columnId}`, true);
    if (current) {
      await renderEdit({ ...current, ...draft.fields, version: draft.baseVersion }, columnId, undefined, undefined, latest);
      if (superseded()) return;
      state.stored = current;
    } else {
      await renderEdit(null, columnId, undefined, draft.fields, latest);
      if (superseded()) return;
      if (!draft.id) {
        // Aus dem Browser-Speicher: nur eine gültige id übernehmen (12-IN-07).
        state.pendingId = isUuid(draft.pendingId) ? /** @type {string} */ (draft.pendingId) : state.pendingId;
        state.base = draft.baseVersion ?? null;
      }
    }
    state.snapshot = '';
    const texts = [t(draft.id && !current ? 'draft.taskGone' : 'draft.restored')];
    if (draft.hadNewImages) texts.push(t('draft.restored.attachments'));
    notify(texts.join(' '));
  }

  async function syncFromUrl() {
    // Browser-Zurück bei ungespeicherten Änderungen: URL wiederherstellen und nachfragen (WR-05).
    if (dialog.open && dirty() && location.search !== dialogUrl) {
      history.pushState(null, '', `/board${dialogUrl}`);
      askDiscard();
      return;
    }
    const p = new URLSearchParams(location.search);
    if (p.has('task')) await openTask(/** @type {string} */ (p.get('task')), undefined, false);
    else if (p.get('new') === '1') await openCreate(p.get('column'), undefined, false);
    else {
      // Zurück während des Ladens: Die überholte Öffnung darf den Dialog nicht mehr aufmachen.
      openSeq += 1;
      if (dialog.open) dialog.close();
    }
  }

  function closeUi() { if (dialog.open) dialog.close(); }

  dialog.addEventListener('close', () => {
    const column = goneColumn;
    goneColumn = null;
    // Nach dem Fokus-Rücksprung des Browsers: Die Karte der gelöschten Aufgabe gibt es nicht mehr.
    if (column) setTimeout(() => board.focusCardOrFallback(column, 0), 0);
    const p = new URLSearchParams(location.search);
    if (p.has('task') || p.has('new')) setUrl('', true);
    teardown();
    session += 1;
    dialog.replaceChildren();
  });

  dialog.addEventListener('cancel', (event) => {
    if (event.target !== dialog || !dirty()) return;
    event.preventDefault();
    askDiscard();
  });

  /** Verwerfen im Bearbeiten-Modus: zurück zur Ansicht des gespeicherten Stands. */
  async function backToView() {
    const s = bindSession();
    // Nach Konflikt oder fremder Änderung ist der Stand im Dialog veraltet.
    const fresh = repo.remote ? await repo.tasks.get(state.task.id).catch(() => null) : null;
    if (!s.alive()) return;
    await renderView(fresh ?? state.stored ?? state.task, undefined, '[data-action="edit-task"]', s.alive);
  }

  function askDiscard() {
    // Ein Server-Hinweis (data-notice) ist nicht die Rückfrage und darf sie nicht blockieren.
    if (dialog.querySelector('.inline-notice:not([data-notice])')) return;
    const keep = h('button', { type: 'button', class: 'btn', 'data-variant': 'secondary', 'data-action': 'keep-editing' }, t('task.dirty.keep'));
    const drop = h('button', { type: 'button', class: 'btn', 'data-variant': 'danger', 'data-action': 'confirm-discard' }, t('task.dirty.discard'));
    const notice = h('div', { class: 'inline-notice', role: 'alert' }, h('p', {}, t('task.dirty')), h('div', { class: 'notice-actions' }, keep, drop));
    dialog.querySelector('form')?.prepend(notice);
    keep.focus();
  }

  /** id der Aufgabe hinter dem Dialog, auch nach einer angekommenen Anlage. */
  const openId = () => /** @type {string | null} */ (state.task?.id ?? state.created?.id ?? null);
  const submitButton = () => dialog.querySelector('[type="submit"]');

  /** Gemeinsame Sperre gegen Doppel-Submit (D-13): aria statt disabled, der Fokus bleibt. */
  function save(/** @type {HTMLFormElement} */ form) {
    if (!validateTaskForm(form)) return undefined;
    const buttons = [...dialog.querySelectorAll('[type="submit"], [data-action="delete-task"]')];
    return guard(buttons, () => persist(form));
  }

  /**
   * Fremd gelöscht, während die Anlage noch offen war (IN-11): Eingaben bleiben. Die neue id sorgt dafür,
   * dass erst ein bewusstes erneutes Speichern eine neue Aufgabe anlegt statt die gelöschte wiederherzustellen.
   */
  function reportGoneCreate() {
    state.pendingId = createId();
    state.created = undefined;
    state.base = null;
    board.rerender().catch(reportStorageError);
    notify(t('server.gone.task'));
  }

  /** Konflikt: Formular und Basisversion bleiben, überschrieben wird nur auf ausdrückliche Wahl (D-10). */
  function reportConflict(/** @type {number | undefined} */ currentVersion) {
    state.conflictVersion = currentVersion ?? null;
    board.rerender().catch(reportStorageError);
    notify(t('server.conflict.task'), {
      title: t('conflict.title'),
      actions: [{ label: t('conflict.reapply'), onSelect: reapply }, { label: t('conflict.load'), onSelect: loadCurrent }],
    });
  }

  /** NOT_FOUND heißt gelöscht, alles andere ist ein gewöhnlicher Fehler. */
  function reportReadFailure(/** @type {any} */ error) {
    if (error?.code === 'NOT_FOUND') notify(t('server.gone.task'));
    else reportFailure(error);
  }

  /** Gebunden an die Sitzung der Konfliktwahl: Nach dem Lesen nie ein altes Formular auf eine andere Aufgabe speichern (WR-05). */
  async function reapply() {
    const s = bindSession();
    const form = /** @type {HTMLFormElement | null} */ (dialog.querySelector('form.task-form'));
    const id = openId();
    const submit = submitButton();
    if (!form || !id || !submit || isBusy(submit) || !validateTaskForm(form)) return;
    let target = state.conflictVersion;
    if (typeof target !== 'number') {
      try { target = (await repo.tasks.get(id)).version; } catch (error) { if (s.alive()) reportReadFailure(error); return; }
    }
    if (!s.alive() || !form.isConnected || openId() !== id) return;
    state.base = target;
    await save(form);
  }

  async function loadCurrent() {
    const s = bindSession();
    const id = openId();
    if (!id) return;
    let current;
    try { current = await repo.tasks.get(id); } catch (error) { if (s.alive()) reportReadFailure(error); return; }
    if (!s.alive() || openId() !== id) return;
    if (state.mode === 'view') {
      if (!await renderView(current, undefined, undefined, s.alive)) return;
    } else {
      setUrl(`?task=${id}`, true);
      await renderEdit(current, current.columnId, undefined, current, s.alive);
      if (state.task !== current) return;
    }
    notify(t('conflict.loaded'), { role: 'status' });
  }

  /**
   * Fehler einer abgelösten Sitzung (Dialog verworfen oder neu aufgebaut): neutral als Toast,
   * ohne Konfliktaktionen und ohne den Zustand des jetzt angezeigten Dialogs zu berühren (CR-01).
   */
  function reportLate(/** @type {any} */ error, /** @type {string} */ name) {
    board.rerender().catch(reportStorageError);
    if (error?.code === 'UNAUTHENTICATED' || reportStorageError(error)) return;
    toast(t(lateMessageKey(error), { title: name }));
  }

  /** Später Erfolg nach abgelöstem oder geschlossenem Dialog: nennt die Aufgabe (12-IN-09). */
  function reportSavedLate(/** @type {string} */ name) {
    toast(t('task.savedLate', { title: shortTitle(name) }));
  }

  /**
   * Spätes eigenes Ergebnis, während der Dialog dieselbe Aufgabe in der Ansicht zeigt (etwa nach
   * "Verwerfen"): Den neuen Stand samt Version übernehmen, sonst zeigt die Ansicht den alten Stand
   * und das nächste Speichern meldet einen Konflikt gegen den eigenen Schreibvorgang (WR-01).
   * Andere Aufgaben, Formulare und ein schon neuerer Stand bleiben unberührt.
   */
  async function adoptLate(/** @type {any} */ task) {
    if (!task || !dialog.open || state.mode !== 'view' || state.task?.id !== task.id) return false;
    if (!(task.version > (state.task.version ?? 0))) return false;
    // Ohne Nutzeraktion: Fokus und stehende Hinweise bleiben (WR-02).
    return renderView(task, undefined, null, bindSession().alive);
  }

  async function persist(/** @type {HTMLFormElement} */ form, retry = true) {
    // Sitzung und Anhang-Editor beim Start festhalten: Ein spätes Ergebnis darf weder den Zustand
    // eines anderen Dialogs überschreiben noch dessen Bilder hochladen oder ihn schließen (CR-01).
    const { alive } = bindSession();
    const ed = editor;
    const data = readTaskForm(form);
    // Ab dem erfolgreichen Schreiben sind Fehler Folgefehler und kein gescheitertes Speichern (WR-02).
    let wrote = false;
    /** @type {import('./attachments.js').AttachmentFailure[]} */
    let failed = [];
    try {
      if (state.mode === 'create') {
        // Kam der erste Versuch an, zieht createOnce die aktuellen Eingaben als Update nach (Review WR-01).
        // state.created merkt sich das, damit ein Versionskonflikt den Konfliktpfad nimmt.
        // Basis ist ohne eigene Wahl die eigene Anlage (1), sonst überschriebe das Update fremde Änderungen.
        const baseVersion = state.base ?? 1;
        const columnId = state.columnId;
        const pendingId = state.pendingId ?? createId();
        // Schon angekommen und jetzt weg: createOnce legte sie sonst unter derselben id neu an.
        const known = state.created;
        if (known) {
          const gone = await repo.tasks.get(known.id).then(() => false, (/** @type {any} */ e) => {
            if (e?.code === 'NOT_FOUND') return true;
            throw e;
          });
          if (!alive()) return;
          if (gone) { reportGoneCreate(); return; }
        }
        const created = await createOnce(repo.tasks, { ...data, columnId }, pendingId, {
          immutable: ['columnId'], baseVersion,
          onExists: (stored) => { if (alive()) state.created = stored; },
        });
        wrote = true;
        // Läuft die Sitzung beim Bild-Upload ab, darf der Entwurf keine zweite Aufgabe anlegen.
        if (alive()) {
          state.task = created;
          state.base = created.version;
        }
        failed = ed ? await ed.commit(created.id) : [];
        if (!alive()) {
          await board.rerender().catch(reportStorageError);
          reportSavedLate(data.title);
          reportAttachments(failed, true);
          return;
        }
        clearDialogNotice(dialog);
        closeUi();
        await board.rerender().catch(reportStorageError);
        if (board.isHiddenByFilter?.(created.id)) {
          /** @type {HTMLElement | null} */ (root.querySelector('[data-action="new-task"]'))?.focus();
          toast(t('board.hiddenByFilter'));
        } else {
          /** @type {HTMLElement | null} */ (root.querySelector(`[data-task-id="${created.id}"] a`))?.focus();
          toast(t('task.saved'));
        }
        reportAttachments(failed);
      } else {
        const id = state.task.id;
        const updated = await repo.tasks.update(id, { ...data, version: state.base });
        wrote = true;
        // Scheitert ein späterer Schritt, darf erneutes Speichern keinen Schein-Konflikt melden.
        if (updated && alive()) { state.task = updated; state.base = updated.version; state.stored = null; }
        failed = ed ? await ed.commit(id) : [];
        const shown = updated ?? await repo.tasks.get(id).catch(() => null);
        await board.rerender().catch(reportStorageError);
        if (!alive()) {
          await adoptLate(shown).catch((e) => console.error(e));
          reportSavedLate(data.title);
          reportAttachments(failed, true);
          return;
        }
        clearDialogNotice(dialog);
        const rendered = await renderView(shown ?? state.task, undefined, '[data-action="edit-task"]', alive);
        // Hat ein gleichzeitiges "Verwerfen" inzwischen den alten Stand gerendert, den eigenen übernehmen (WR-01).
        if (!rendered) await adoptLate(shown).catch((e) => console.error(e));
        // Der Dialog bleibt offen: Der Toast landet in seiner Region und wird dort angesagt (D-15).
        toast(t('task.saved'));
        reportAttachments(failed, !rendered);
      }
    } catch (error) {
      const err = /** @type {any} */ (error);
      if (wrote) {
        // Der Server hat gespeichert: melden, was stimmt, und nicht zum erneuten Anlegen auffordern.
        board.rerender().catch(reportStorageError);
        if (alive()) {
          // Das Formular bleibt stehen (12-IN-11): Der abgeschickte Stand gilt als gespeichert, damit
          // Schließen nicht nach "Verwerfen" fragt. Spätere Eingaben bleiben ungespeichert.
          state.snapshot = JSON.stringify(data);
          toast(t('task.saved'));
        } else reportSavedLate(data.title);
        reportAttachments(failed, !alive());
        if (!reportStorageError(error)) console.error(error);
      } else if (!alive()) {
        reportLate(error, data.title);
      } else if (isName(error, 'NotFoundError') && state.mode === 'create' && err.entity === 'columns') {
        // Spalte fremd gelöscht: Eingaben bleiben, erneutes Speichern legt in der ersten Spalte an.
        await board.reload();
        if (!alive()) return;
        state.columnId = board.getColumns()[0]?.id ?? state.columnId;
        notify(t('server.gone.column'));
      } else if (isName(error, 'ConflictError') && err.reason === 'gone') {
        reportGoneCreate();
      } else if (isName(error, 'ConflictError') && repo.remote && (state.mode === 'edit' || state.task || state.created)) {
        reportConflict(err.currentVersion);
      } else if (isName(error, 'ConflictError') && !repo.remote) {
        toast(t('task.error.conflict'));
        try {
          const fresh = await repo.tasks.get(/** @type {string} */ (openId()));
          if (alive()) { state.task = fresh; state.base = fresh.version; }
        } catch { /* ignorieren */ }
      } else if (isName(error, 'NotFoundError') && repo.remote && state.mode === 'edit'
        && await repo.tasks.get(state.task.id).then(() => false, (/** @type {any} */ e) => e?.code === 'NOT_FOUND')) {
        if (alive()) reportGoneTask(state.task.columnId);
        else reportLate(error, data.title);
      } else if (isName(error, 'NotFoundError') && retry) {
        const { labels, contacts } = await lookups();
        // Die Wiederholung bände sich sonst an die neue Sitzung.
        if (!alive()) { reportLate(error, data.title); return; }
        const keepIds = (/** @type {string} */ name, /** @type {any[]} */ list) => [...form.querySelectorAll(`[name="${name}"]`)].forEach((i) => {
          if (!list.some((x) => x.id === /** @type {HTMLInputElement} */ (i).value)) /** @type {HTMLInputElement} */ (i).checked = false;
        });
        keepIds('labelIds', labels); keepIds('assigneeIds', contacts);
        return await persist(form, false);
      } else if (isName(error, 'ValidationError')) {
        showErrors(form, fromValidationError(/** @type {any} */ (error)));
      } else if (repo.remote) {
        reportFailure(error);
      } else {
        toast(t('task.error.save'));
        reportStorageError(error);
      }
    }
  }

  /**
   * Gebunden an die Sitzung beim Klick (CR-01): Ein spätes Ergebnis zieht nur das Board nach und
   * schreibt weder in den Zustand noch in den Inhalt eines inzwischen anderen Dialogs.
   */
  async function toggleSubtask(/** @type {string} */ id, /** @type {boolean} */ value) {
    const s = bindSession();
    const apply = (/** @type {any} */ tk) => tk.subtasks.map((/** @type {any} */ x) => (x.id === id ? { ...x, done: value } : x));
    let task = state.task;
    try {
      let updated;
      try {
        updated = await repo.tasks.update(task.id, { version: task.version, subtasks: apply(task) });
      } catch (error) {
        if (!isName(error, 'ConflictError')) throw error;
        task = await repo.tasks.get(task.id);
        updated = await repo.tasks.update(task.id, { version: task.version, subtasks: apply(task) });
      }
      const fresh = updated ?? await repo.tasks.get(task.id);
      board.rerender().catch(reportStorageError);
      if (!s.alive()) { await adoptLate(fresh).catch((e) => console.error(e)); return; }
      state.task = fresh;
      state.base = fresh.version;
      const done = fresh.subtasks.filter((/** @type {any} */ x) => x.done).length;
      const bar = dialog.querySelector('progress');
      if (bar) /** @type {HTMLProgressElement} */ (bar).value = done;
      announce(t('task.subtask.done', { x: done, y: fresh.subtasks.length }));
    } catch (error) {
      if (!s.alive()) { reportLate(error, task.title); return; }
      if (!repo.remote) {
        toast(t('task.error.save'));
        reportStorageError(error);
      }
      // Erst neu rendern, dann melden: Das Rendern verwürfe den Hinweis.
      const box = /** @type {HTMLInputElement | null} */ (dialog.querySelector(`[data-subtask-toggle="${id}"]`));
      if (box) box.checked = !value;
      const current = await repo.tasks.get(task.id).catch(() => state.task);
      // renderView beginnt eine neue Sitzung; gemeldet wird nur, wenn es noch diesen Dialog gerendert hat.
      const rendered = await renderView(current, undefined, '[data-action="edit-task"]', s.alive)
        .catch((e) => { console.error(e); return s.alive(); });
      if (!repo.remote) return;
      if (!rendered) { reportLate(error, task.title); return; }
      const code = /** @type {any} */ (error)?.code;
      if (code === 'NOT_FOUND') reportGoneTask(state.task.columnId);
      else if (code === 'CONFLICT') notify(t('server.conflict.generic'));
      else reportFailure(error);
    }
  }

  async function deleteTask(/** @type {Element} */ button) {
    if (isBusy(button)) return;
    const task = state.task;
    const lis = [...(root.querySelectorAll(`ul.cards[data-column-id="${task.columnId}"] li[data-task-id]`))];
    const index = Math.max(0, lis.findIndex((li) => li.getAttribute('data-task-id') === task.id));
    closeUi();
    await board.deleteQueue.schedule({ id: task.id, version: task.version }).catch(board.handleCommitError);
    await board.rerender();
    board.focusCardOrFallback(task.columnId, index);
    toast(t('toast.taskDeleted'), {
      actionLabel: t('action.undo'),
      onAction: async () => {
        if (!board.deleteQueue.undo(task.id)) return;
        await board.rerender();
        try {
          await repo.tasks.get(task.id);
        } catch (error) {
          // Inzwischen fremd gelöscht: nicht "wiederhergestellt" melden (UI-SPEC §3).
          if (/** @type {any} */ (error)?.code !== 'NOT_FOUND') { reportStorageError(error); return; }
          board.focusCardOrFallback(task.columnId, index);
          notify(t('server.gone.task'));
          return;
        }
        /** @type {HTMLElement | null} */ (root.querySelector(`[data-task-id="${task.id}"] a`))?.focus();
        announce(t('toast.restored'));
      },
      onClose: (/** @type {string} */ reason) => {
        if (reason !== 'action' && board.deleteQueue.pendingId() === task.id) board.deleteQueue.commit().catch(board.handleCommitError);
      },
    });
  }

  dialog.addEventListener('click', async (e) => {
    const btn = /** @type {Element} */ (e.target).closest('[data-action]');
    if (!btn) return;
    const action = btn.getAttribute('data-action');
    if (action === 'close-task') { if (dirty()) askDiscard(); else closeUi(); }
    else if (action === 'discard') { if (dirty()) askDiscard(); else if (state.mode === 'edit') await backToView(); else closeUi(); }
    else if (action === 'confirm-discard') { if (state.mode === 'edit') await backToView(); else closeUi(); }
    else if (action === 'keep-editing') { dialog.querySelector('.inline-notice:not([data-notice])')?.remove(); /** @type {HTMLElement | null} */ (dialog.querySelector('#title'))?.focus(); }
    else if (action === 'edit-task') {
      // Erst das laufende Umschalten derselben Aufgabe abwarten, sonst baut das Formular auf dem
      // Stand davor auf (WR-03). Danach nur, wenn der Dialog weiter diese Aufgabe in der Ansicht zeigt.
      const id = state.task?.id;
      if (pendingToggle?.id === id) await pendingToggle.done;
      if (!dialog.open || state.mode !== 'view' || state.task?.id !== id) return;
      await renderEdit(state.task, state.columnId, undefined, state.task, bindSession().alive);
    }
    else if (action === 'delete-task') await deleteTask(btn);
    else if (action === 'move-task') {
      const s = bindSession();
      const id = state.task.id;
      board.moveMenu.open(id, /** @type {HTMLElement} */ (btn), { container: dialog, onDone: async () => {
        const fresh = await repo.tasks.get(id).catch(() => null);
        if (fresh && s.alive()) await renderView(fresh, undefined, '[data-action="move-task"]', s.alive);
      } });
    }
  });
  /** Laufendes Unteraufgaben-Umschalten; "Bearbeiten" wartet darauf (WR-03). */
  /** @type {{ id: string, done: Promise<unknown> } | null} */
  let pendingToggle = null;
  // Kein zweites Umschalten derselben Unteraufgabe, solange die erste Anfrage läuft (CR-01).
  dialog.addEventListener('click', (e) => {
    const box = /** @type {Element} */ (e.target);
    if (box.hasAttribute?.('data-subtask-toggle') && isBusy(box)) e.preventDefault();
  });
  dialog.addEventListener('change', (e) => {
    const box = /** @type {HTMLInputElement} */ (e.target);
    const id = box.getAttribute?.('data-subtask-toggle');
    const p = id ? guard(box, () => toggleSubtask(id, box.checked)) : undefined;
    if (p) {
      // Mehrere Unteraufgaben derselben Aufgabe gleichzeitig: "Bearbeiten" wartet auf alle.
      const taskId = state.task.id;
      const prev = pendingToggle?.id === taskId ? pendingToggle.done : null;
      const tracked = { id: taskId, done: Promise.all([prev, p.catch((err) => console.error(err))]) };
      tracked.done.finally(() => { if (pendingToggle === tracked) pendingToggle = null; });
      pendingToggle = tracked;
    }
  });
  dialog.addEventListener('click', async (e) => {
    const btn = /** @type {HTMLElement | null} */ (/** @type {Element} */ (e.target).closest('[data-action="manage-labels"]'));
    const form = /** @type {HTMLFormElement | null} */ (dialog.querySelector('form.task-form'));
    if (!btn || !labelsDialog || !form) return;
    const s = bindSession();
    try {
      await labelsDialog.open(btn);
      await adoptLabelOnlyVersion(s.alive);
      const labels = await repo.labels.list();
      if (!s.alive() || !form.isConnected) return;
      const chosen = new Set([...form.querySelectorAll('[name="labelIds"]:checked')].map((i) => /** @type {HTMLInputElement} */ (i).value));
      const next = renderLabelFieldset(labels, new Set([...chosen].filter((id) => labels.some((/** @type {any} */ l) => l.id === id))));
      form.querySelector('[data-labels-set]')?.replaceWith(next);
      /** @type {HTMLElement | null} */ (next.querySelector('[data-action="manage-labels"]'))?.focus();
    } catch (error) { reportStorageError(error); }
  });
  /**
   * Label-Löschen erhöht die Version betroffener Tasks. Hat sich am bearbeiteten Task nur das
   * entfernt, Version und labelIds übernehmen, damit Speichern keinen Schein-Konflikt meldet (WR-05).
   * Echte Fremdänderungen an anderen Feldern bleiben ein Konflikt.
   */
  async function adoptLabelOnlyVersion(live = () => true) {
    if (state.mode !== 'edit' || !state.task) return;
    const fresh = await repo.tasks.get(state.task.id).catch(() => null);
    if (!live() || !fresh || fresh.version === state.task.version) return;
    const rest = (/** @type {any} */ x) => JSON.stringify({ ...x, version: 0, labelIds: 0, updatedAt: 0 });
    // Bei einem Entwurf trägt state.task die Eingaben; verglichen wird mit dem gespeicherten Stand.
    const base = state.stored?.version === state.task.version ? state.stored : state.task;
    if (rest(fresh) !== rest(base)) return;
    state.task = { ...state.task, version: fresh.version, labelIds: fresh.labelIds, updatedAt: fresh.updatedAt };
    state.base = fresh.version;
  }

  /** Fremde Änderung an der offenen Aufgabe: nur melden, Inhalt und Fokus bleiben (D-07). */
  async function onRemote(/** @type {Event} */ event) {
    const { entity, ids = [], deleted = [], reset } = /** @type {CustomEvent} */ (event).detail;
    const id = openId();
    if (!dialog.open || entity !== 'tasks' || !id) return;
    if (!reset && !ids.includes(id) && !deleted.includes(id)) return;
    // Während des eigenen Speicherns stammen Änderungen (Anhänge) von diesem Dialog; Konflikte meldet der 409.
    const saving = () => { const submit = submitButton(); return !!submit && isBusy(submit); };
    if (saving()) return;
    const shown = editor;

    let fresh = null;
    let attachmentIds = /** @type {string[]} */ ([]);
    if (!deleted.includes(id)) {
      try {
        fresh = await repo.tasks.get(id);
        attachmentIds = (await repo.attachments.list({ taskId: id })).map((/** @type {any} */ a) => a.id);
      } catch (error) {
        // Netzfehler bleiben still, dafür gibt es das Banner.
        if (/** @type {any} */ (error)?.code !== 'NOT_FOUND') return;
        fresh = null;
      }
    }
    // Inzwischen geschlossen, neu gerendert oder am Speichern.
    if (!dialog.open || openId() !== id || editor !== shown || saving()) return;

    // Liegt ein anderer Dialog darüber (Labels, Lightbox), erst nach dessen Schließen melden.
    const top = modalDialogs(document).at(-1);
    if (top && top !== dialog) {
      top.addEventListener('close', () => { onRemote(event).catch(reportStorageError); }, { once: true });
      return;
    }
    if (dialog.querySelector('[data-notice="server"][role="alert"]')) return;

    if (!fresh) {
      if (state.notifiedRemote === 'gone') return;
      state.notifiedRemote = 'gone';
      goneColumn = state.columnId;
      notify(t('server.gone.task'), { role: 'status' });
      return;
    }
    const known = shown?.loadedIds() ?? null;
    const sorted = (/** @type {string[]} */ list) => [...list].sort().join(',');
    const filesChanged = known !== null && sorted(known) !== sorted(attachmentIds);
    const version = state.base ?? state.task?.version ?? state.created?.version;
    if (!(fresh.version > version) && !filesChanged) return;
    const signature = `${fresh.version}|${sorted(attachmentIds)}`;
    if (state.notifiedRemote === signature) return;
    state.notifiedRemote = signature;

    const text = `${t('sync.dialog.changedTask')} ${t('sync.dialog.discardHint')}`;
    notify(text, { role: 'status', focus: false, actions: [{ label: t('conflict.load'), onSelect: loadCurrent }] });
  }

  if (repo.remote) {
    repo.addEventListener('remotechange', (/** @type {Event} */ e) => { onRemote(e).catch(reportStorageError); });
  }

  dialog.addEventListener('submit', (e) => {
    e.preventDefault();
    save(/** @type {HTMLFormElement} */ (e.target));
  });

  root.addEventListener('board:open-task', (e) => {
    const { id, trigger } = /** @type {CustomEvent} */ (e).detail;
    openTask(id, trigger).catch(reportStorageError);
  });
  root.addEventListener('click', (e) => {
    const el = /** @type {Element} */ (e.target);
    const newBtn = el.closest('[data-action="new-task"]');
    if (newBtn) { openCreate(null, /** @type {HTMLElement} */ (newBtn)).catch(reportStorageError); return; }
    const link = /** @type {HTMLAnchorElement | null} */ (el.closest('a[href="/board?new=1"]'));
    const me = /** @type {MouseEvent} */ (e);
    if (link && !me.ctrlKey && !me.metaKey && !me.shiftKey && me.button === 0) { e.preventDefault(); openCreate(null, link).catch(reportStorageError); }
    const plus = el.closest('[data-new-in]');
    if (plus) openCreate(plus.getAttribute('data-new-in'), /** @type {HTMLElement} */ (plus)).catch(reportStorageError);
  });
  window.addEventListener('popstate', () => { syncFromUrl().catch(reportStorageError); });

  return { openCreate, openTask, syncFromUrl, restoreDraft, title };
}
