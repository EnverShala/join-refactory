// @ts-check
// Kontaktseite: Liste, Detail, Dialog, Löschen/Undo, Deep-Link (CON-01..04, NAV-04).
import { h, icon } from '../../ui/dom.js';
import { t } from '../i18n.js';
import { bindLightDismiss, openDialog } from '../../ui/dialog.js';
import { toast } from '../../ui/toast.js';
import { announce } from '../../ui/announcer.js';
import { attachInputFilter } from '../../ui/input-filter.js';
import { validate, showErrors, clearErrors, fromValidationError } from '../../ui/form-errors.js';
import { createId, isUuid, PHONE_RE } from '../../data/schema.js';
import { createOnce } from '../../data/create-once.js';
import { ConflictError } from '../../data/errors.js';
import { notify, clearDialogNotice } from '../../ui/notify.js';
import { guard, isBusy } from '../../ui/busy.js';
import { remoteMessageKey, reportStorageError } from '../storage-notice.js';
import { registerDraftProvider, saveDraft } from '../session-expiry.js';
import { selfContactId } from '../self-contact.js';
import { groupContacts } from './group.js';
import { hueFor, initials } from './avatar.js';
import { deleteContact, undoDelete, updateContact } from './actions.js';

const mobile = () => window.matchMedia('(max-width: 860px)').matches;

/** @param {{ repo: any, gateway: any, account?: any, root: Document }} ctx */
export async function initContacts({ repo, gateway, account, root }) {
  const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (root.getElementById(id));
  const wrap = /** @type {HTMLElement} */ (root.querySelector('.contacts'));
  const listEl = /** @type {HTMLElement} */ (root.querySelector('.contact-list'));
  const detailEl = $('contact-detail');
  const dialog = /** @type {HTMLDialogElement} */ ($('contact-dialog'));
  const form = /** @type {HTMLFormElement} */ ($('contact-form'));
  /** @type {any[]} */
  let contacts = [];
  /** @type {string | null} */
  let selfId = null;
  /** Kontakte, die zu einem Konto gehören (nur Server-Modus, D-05). */
  let linked = new Set();
  /** @type {string | null} */
  let selectedId = null;
  /** @type {string | null} */
  let editingId = null;
  /** id des neuen Kontakts, einmal je Dialogsitzung (Wiederholung legt kein Duplikat an). */
  let pendingId = '';
  /** Basis für das Nachziehen einer schon angekommenen Anlage: 1 (eigene Anlage), nach Konflikt der geladene Stand. */
  let pendingBase = 1;
  /** version beim Öffnen des Dialogs, nie die der inzwischen neu geladenen Liste (kein stilles Überschreiben). */
  /** @type {number | undefined} */
  let baseVersion;
  /** Formularwerte beim Öffnen; '' gilt immer als ungespeichert (wiederhergestellter Entwurf). */
  let snapshot = '';
  /** Zähler der Dialogsitzungen: späte Antworten dürfen keinen neu geöffneten Dialog verändern. */
  let formSession = 0;
  /** id einer fremd gelöschten eigenen Anlage, zählt nie als vergebene E-Mail (IN-10). */
  let previousPendingId = '';
  /** version aus dem letzten Konflikt, nur "erneut anwenden" nutzt sie (D-10). */
  /** @type {number | null} */
  let conflictVersion = null;
  /** Fremde version, die im offenen Dialog schon gemeldet wurde (D-07). */
  let reportedVersion = 0;
  /** Schließt den offenen Konfliktdialog beim Löschen; null, wenn keiner offen ist. */
  /** @type {(() => void) | null} */
  let closeDialog = null;
  /** Sperre für fremde Änderungen, setzt die Sync-Schicht (D-05). */
  let applyGate = () => true;
  let deferred = false;
  let applyRound = 0;
  /** @type {Promise<void>} */
  let applying = Promise.resolve();
  let focusMessage = '';
  /** Hervorgehobene ids mit Ablauf-Timer, übersteht ein Neurendern (D-08). */
  /** @type {Map<string, ReturnType<typeof setTimeout>>} */
  const highlights = new Map();
  /** Die Liste wurde bei offenem Dialog neu gerendert: Der Auslöser des Dialogs ist nicht mehr im DOM. */
  let lostTrigger = false;
  const submitBtn = /** @type {HTMLElement} */ (form.querySelector('[type="submit"]'));
  /** Speichern und Löschen werden gemeinsam gesperrt (D-13). */
  const busyTargets = () => [submitBtn, detailEl.querySelector('.btn[data-variant="danger"]')].filter((b) => b !== null);
  const phoneFilter = attachInputFilter(/** @type {HTMLInputElement} */ (form.elements.namedItem('phone')), { rule: 'phone', hintKey: 'input.filter.phone' });

  const rowFor = (/** @type {string | null} */ id) =>
    id ? /** @type {HTMLElement | null} */ (listEl.querySelector(`a.contact-row[data-id="${CSS.escape(id)}"]`)) : null;

  /** Ohne Antwort bleibt die Liste nutzbar; der Server verweigert das Löschen ohnehin. */
  const loadLinked = async () => {
    try {
      return new Set(await repo.linkedContactIds?.());
    } catch (err) {
      console.warn('linkedContactIds', err);
      return new Set();
    }
  };

  const fetchAll = () => Promise.all([repo.contacts.list(), selfContactId(repo, account), loadLinked()]);

  async function load() {
    [contacts, selfId, linked] = await fetchAll();
  }

  function renderList() {
    listEl.replaceChildren();
    if (!contacts.length) {
      const add = h('button', { type: 'button', class: 'btn', 'data-variant': 'primary', 'data-action': 'empty-add-contact' }, t('contacts.add'));
      add.addEventListener('click', () => $('contact-new').click());
      listEl.append(h('div', { class: 'empty-state' }, icon('illu-contacts', { size: 64 }), h('p', { class: 'empty-title' }, t('contacts.empty')), h('p', {}, t('contacts.emptyHint')), add));
      return;
    }
    for (const g of groupContacts(contacts)) {
      const hid = `group-${g.letter === '#' ? 'other' : g.letter}`;
      const ul = h('ul');
      for (const c of g.items) {
        const name = h('span', { class: 'contact-name' }, c.name, c.id === selfId ? ` ${t('contacts.you')}` : '');
        const a = h('a', {
          class: highlights.has(c.id) ? 'contact-row is-remote-changed' : 'contact-row', href: `?contact=${c.id}`, 'data-id': c.id, 'aria-controls': 'contact-detail',
          'aria-current': c.id === selectedId ? 'true' : false,
        },
        h('span', { class: 'avatar', 'data-hue': hueFor(c.id), 'data-size': 40, 'aria-hidden': 'true' }, initials(c.name)),
        h('span', { class: 'contact-text' }, name, h('span', { class: 'contact-mail' }, c.email)));
        ul.append(h('li', {}, a));
      }
      listEl.append(h('section', { class: 'contact-group', 'aria-labelledby': hid }, h('h2', { class: 'group-title', id: hid }, g.letter), ul));
    }
  }

  function row(/** @type {string} */ label, /** @type {string} */ value, /** @type {HTMLElement | null} */ link) {
    return [h('dt', {}, label), h('dd', {}, link ?? (value || t('contacts.notGiven')))];
  }

  function renderDetail() {
    const c = contacts.find((x) => x.id === selectedId);
    detailEl.replaceChildren();
    if (!c) {
      detailEl.append(h('p', { class: 'empty-title' }, t('contacts.select')));
      return;
    }
    const mail = h('a', { href: 'mailto:' + encodeURIComponent(c.email).replace('%40', '@'), 'data-action': 'mail' }, c.email);
    const digits = String(c.phone ?? '').replace(/[^+0-9]/g, '');
    const tel = digits ? h('a', { href: 'tel:' + digits, 'data-action': 'tel' }, c.phone) : null;
    const back = h('button', { type: 'button', class: 'btn contact-back', 'data-variant': 'ghost', 'data-action': 'back' }, icon('chevron-left'), h('span', {}, t('contacts.back')));
    back.addEventListener('click', () => history.back());
    const title = h('h2', { tabindex: '-1', id: 'contact-detail-title', 'data-action': 'title' }, c.name, c.id === selfId ? ` ${t('contacts.you')}` : '');
    const edit = h('button', { type: 'button', class: 'btn', 'data-variant': 'secondary', 'data-action': 'edit' }, icon('pencil'), h('span', {}, t('contacts.edit')));
    edit.addEventListener('click', () => openForm(c, edit));
    const actions = h('div', { class: 'contact-actions' }, edit);
    // Konto-Kontakte verschwinden nur mit ihrem Konto: kein Löschen-Button (D-05).
    const server = account?.mode === 'server';
    if (c.id === selfId) {
      actions.append(server
        ? h('p', { class: 'field-hint' }, `${t('contacts.selfNoteServer')} `, h('a', { href: '/settings#daten' }, t('contacts.selfNoteLink')))
        : h('p', { class: 'field-hint' }, t('contacts.selfNote')));
    } else if (server && linked.has(c.id)) {
      actions.append(h('p', { class: 'field-hint' }, t('contacts.linkedNote', { name: c.name })));
    } else {
      const del = h('button', { type: 'button', class: 'btn', 'data-variant': 'danger', 'data-action': 'delete' }, icon('trash-2'), h('span', {}, t('contacts.delete')));
      del.addEventListener('click', () => remove(c.id, c.version));
      actions.append(del);
    }
    detailEl.append(back,
      h('div', { class: 'contact-head' }, h('span', { class: 'avatar', 'data-hue': hueFor(c.id), 'data-size': 80, 'aria-hidden': 'true' }, initials(c.name)), title),
      h('dl', { class: 'contact-details' }, row(t('field.email'), c.email, mail), row(t('contacts.phone'), c.phone, tel)),
      actions);
  }

  function mark() {
    for (const a of listEl.querySelectorAll('a.contact-row')) {
      if (a.getAttribute('data-id') === selectedId) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    }
  }

  /** Zustand aus der URL übernehmen (NAV-04, T-03-27). */
  function applyUrl({ focus = false } = {}) {
    const raw = new URLSearchParams(location.search).get('contact');
    const prev = selectedId;
    let id = raw && isUuid(raw) && contacts.some((c) => c.id === raw) ? raw : null;
    if (raw && !id) history.replaceState(null, '', location.pathname);
    selectedId = id;
    mark();
    renderDetail();
    wrap.dataset.view = id && mobile() ? 'detail' : 'list';
    if (!focus) return;
    if (id && mobile()) /** @type {HTMLElement | null} */ (detailEl.querySelector('h2'))?.focus();
    else if (id) rowFor(id)?.focus();
    else if (prev) rowFor(prev)?.focus();
  }

  listEl.addEventListener('click', (e) => {
    const a = /** @type {HTMLElement} */ (e.target).closest('a.contact-row');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    history.pushState(null, '', `?contact=${a.getAttribute('data-id')}`);
    applyUrl({ focus: true });
  });
  window.addEventListener('popstate', () => applyUrl({ focus: true }));

  function formFields() {
    const f = /** @type {any} */ (form.elements);
    return { name: String(f.name.value), email: String(f.email.value), phone: String(f.phone.value) };
  }

  /** E-Mail fest mit Hinweis als Feldbeschreibung, Name in der Kontogrenze. @param {boolean} lock @param {boolean} self */
  function lockFields(lock, self) {
    const f = /** @type {any} */ (form.elements);
    f.name.maxLength = lock ? 60 : 80;
    f.email.readOnly = lock;
    if (lock) f.email.setAttribute('aria-describedby', 'c-email-note');
    else f.email.removeAttribute('aria-describedby');
    const note = $('c-email-note');
    note.hidden = !lock;
    const noteKey = self ? 'contacts.emailReadonly' : 'contacts.emailReadonlyLinked';
    note.dataset.i18n = noteKey;
    note.textContent = t(noteKey);
  }

  /** Formular mit dem Stand eines Kontakts füllen (null: neuer Kontakt). @param {any | null} c */
  function fillForm(c) {
    const self = !!c && c.id === selfId;
    // Mit Konto verknüpft (auch fremd): E-Mail fest, Name in der Kontogrenze; der Server erzwingt es.
    const lock = self || (!!c && linked.has(c.id));
    clearDiscardAsk();
    clearErrors(form);
    form.reset();
    phoneFilter.reset();
    const f = /** @type {any} */ (form.elements);
    f.name.value = c?.name ?? '';
    f.email.value = c?.email ?? '';
    f.phone.value = c?.phone ?? '';
    lockFields(lock, self);
    $('contact-dialog-title').textContent = t(c ? 'contacts.dialog.edit' : 'contacts.dialog.new');
    $('c-submit-label').textContent = t(c ? 'contacts.save' : 'contacts.create');
    snapshot = JSON.stringify(formFields());
  }

  /** @param {any | null} c @param {HTMLElement} trigger */
  function openForm(c, trigger) {
    formSession += 1;
    editingId = c?.id ?? null;
    pendingId = c ? '' : createId();
    previousPendingId = '';
    pendingBase = 1;
    conflictVersion = null;
    reportedVersion = 0;
    baseVersion = c?.version;
    lostTrigger = false;
    fillForm(c);
    openDialog(dialog, trigger);
    /** @type {any} */ (form.elements).name.focus();
  }

  registerDraftProvider(() => {
    if (!dialog.open || JSON.stringify(formFields()) === snapshot) return null;
    return { kind: 'contact', id: editingId, columnId: null, baseVersion: baseVersion ?? null, fields: formFields(), hadNewImages: false, pendingId: editingId ? null : pendingId || null };
  });

  /** Nach der Rückkehr von der Anmeldung (AUTH-14). Speichern prüft gegen die Basis-Version. */
  async function restoreDraft(/** @type {import('../session-expiry.js').Draft} */ draft) {
    let current = null;
    if (draft.id) {
      try {
        current = await repo.contacts.get(draft.id);
      } catch (err) {
        if (/** @type {any} */ (err)?.code !== 'NOT_FOUND') {
          // Nicht erreichbar heißt nicht gelöscht: Entwurf für das nächste Laden behalten.
          saveDraft(draft);
          reportFailure(err);
          return;
        }
      }
    }
    openForm(current, rowFor(current?.id ?? null) ?? $('contact-new'));
    // Dieselbe id wie vor der Anmeldung: eine angekommene Anlage wird nicht verdoppelt (IN-08).
    if (!current && draft.pendingId && isUuid(draft.pendingId)) pendingId = draft.pendingId;
    const f = /** @type {any} */ (form.elements);
    f.name.value = String(draft.fields.name ?? '');
    // Beim eigenen Kontakt bleibt die Konto-E-Mail.
    if (!f.email.readOnly) f.email.value = String(draft.fields.email ?? '');
    f.phone.value = String(draft.fields.phone ?? '');
    if (current) baseVersion = draft.baseVersion ?? undefined;
    snapshot = '';
    notify(t(draft.id && !current ? 'draft.contactGone' : 'draft.restored'));
  }

  $('contact-new').addEventListener('click', (e) => openForm(null, /** @type {HTMLElement} */ (e.currentTarget)));

  const clearDiscardAsk = () => dialog.querySelector('[data-discard]')?.remove();

  /** Rückfrage unter dem Dialogkopf: Titel und Schließen-X bleiben oben (D-11). */
  function askDiscard() {
    if (dialog.querySelector('[data-discard]')) return;
    const session = formSession;
    const keep = h('button', { type: 'button', class: 'btn', 'data-variant': 'secondary' }, t('task.dirty.keep'));
    const drop = h('button', { type: 'button', class: 'btn', 'data-variant': 'danger' }, t('task.dirty.discard'));
    keep.addEventListener('click', () => {
      if (session !== formSession) return;
      clearDiscardAsk();
      /** @type {any} */ (form.elements).name.focus();
    });
    drop.addEventListener('click', () => {
      if (session === formSession) dialog.close();
    });
    const notice = h('div', { class: 'inline-notice', role: 'alert', 'data-discard': true },
      h('p', {}, t('task.dirty')), h('div', { class: 'notice-actions' }, keep, drop));
    dialog.querySelector('.dialog-header')?.after(notice);
    keep.focus();
  }

  // Bewusst ohne data-dialog-close: Der globale Handler würde ohne Rückfrage schließen.
  const closeLikeX = () => {
    if (JSON.stringify(formFields()) === snapshot) dialog.close();
    else askDiscard();
  };
  dialog.querySelector('[data-action="close-contact"]')?.addEventListener('click', closeLikeX);
  bindLightDismiss(dialog, closeLikeX);

  dialog.addEventListener('close', () => {
    clearDiscardAsk();
    if (!lostTrigger) return;
    lostTrigger = false;
    setTimeout(() => (rowFor(editingId) ?? $('contact-new')).focus(), 0);
  });

  /** Liste hinter dem offenen Dialog neu laden. Vor der Meldung aufrufen. */
  async function reloadBehindDialog() {
    await load();
    renderList();
    applyUrl();
    lostTrigger = true;
  }

  async function refocusRow(/** @type {string} */ id) {
    await new Promise((r) => setTimeout(r, 0));
    const target = !mobile() || wrap.dataset.view === 'list' ? rowFor(id) : /** @type {HTMLElement | null} */ (detailEl.querySelector('h2'));
    target?.focus();
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    save();
  });

  /** Ein Speicherlauf zur Zeit; weitere Aktivierungen werden ignoriert. */
  function save() {
    return guard(busyTargets(), runSave);
  }

  async function runSave() {
    clearErrors(form);
    const session = formSession;
    const target = editingId;
    const f = /** @type {any} */ (form.elements);
    const self = target !== null && target === selfId;
    const lock = self || (target !== null && linked.has(target));
    const values = { 'c-name': f.name.value.trim(), 'c-email': f.email.value.trim(), 'c-phone': f.phone.value.trim() };
    const errors = validate(values, {
      'c-name': ['required', ['maxLength', lock ? 60 : 80]],
      'c-email': ['required', 'email'],
    });
    if (!PHONE_RE.test(values['c-phone'])) errors.push({ field: 'c-phone', code: 'phone' });
    const mail = values['c-email'].toLowerCase();
    // Die eigene Anlage (auch nach Timeout angekommen) ist nie "vergeben" (IN-10).
    const own = [target, pendingId, previousPendingId];
    // Gesperrte oder unveränderte E-Mail: Dubletten erlaubt (D-02, Review CR-01).
    const was = contacts.find((c) => c.id === target);
    const other = !lock && mail !== String(was?.email ?? '').trim().toLowerCase() && mail && !errors.some((x) => x.field === 'c-email')
      ? contacts.find((c) => !own.includes(c.id) && String(c.email).trim().toLowerCase() === mail) : null;
    if (other) errors.push({ field: 'c-email', code: 'emailTaken' });
    if (errors.length) {
      showErrors(form, errors, other ? { messages: { 'c-email': t('contacts.error.emailTaken', { name: other.name }) } } : undefined);
      return;
    }
    const data = { name: values['c-name'], email: values['c-email'], phone: values['c-phone'] };
    const sent = JSON.stringify(formFields());
    try {
      let saved;
      let accountStale = false;
      if (target) {
        saved = await updateContact(repo, target, { ...data, version: baseVersion }, { account });
        // Im Server-Modus spiegelt PATCH /api/contacts den Namen schon in derselben Tx (Review WR-01).
        if (self && account?.mode !== 'server') {
          // Den tatsächlich gespeicherten (ggf. gekürzten) Namen übernehmen; die Kopfzeile zieht im
          // lokalen Kontomodus ebenfalls ohne Neuladen nach (14-WR-03).
          try {
            const renamed = await gateway.renameCurrent(saved.name);
            if (account && renamed?.name) {
              account.name = renamed.name;
              document.dispatchEvent(new Event('accountchange'));
            }
          } catch (err) { console.warn('renameCurrent', err); accountStale = true; }
        } else if (self) {
          // Kopfzeile und Benutzermenü zeigen den neuen Namen ohne Neuladen (13-IN-11).
          account.name = saved.name;
          document.dispatchEvent(new Event('accountchange'));
        }
      } else {
        // Kam die Anlage schon an, überschreibt das Nachziehen keine fremden Änderungen (Review WR-01).
        saved = await createOnce(repo.contacts, data, pendingId || createId(), { baseVersion: pendingBase });
      }
      // Später Erfolg (Dialog abgelöst oder geschlossen) nennt den Namen (12-IN-09).
      const late = () => toast(accountStale ? t('toast.contactSavedAccountStale') : t('toast.contactSavedLate', { name: saved.name }));
      if (session === formSession) {
        // Gespeichert: Ein Sitzungsablauf ab hier braucht keinen Entwurf mehr.
        snapshot = sent;
        await load();
      }
      // Inzwischen ein neuer Dialog: nur die Liste nachziehen, ihn nicht anfassen.
      if (session !== formSession) {
        await reloadBehindDialog();
        late();
        return;
      }
      if (target) {
        selectedId = saved.id;
      } else if (!mobile()) {
        selectedId = saved.id;
        history.pushState(null, '', `?contact=${saved.id}`);
      }
      renderList();
      renderDetail();
      wrap.dataset.view = selectedId && mobile() ? 'detail' : 'list';
      clearDialogNotice(dialog);
      lostTrigger = false;
      // Während der Anfrage kann der Dialog schon geschlossen worden sein.
      const closed = !dialog.open;
      if (!closed) {
        await new Promise((r) => {
          dialog.addEventListener('close', () => setTimeout(r, 0), { once: true });
          dialog.close();
        });
      }
      await refocusRow(saved.id);
      if (closed) late();
      else toast(t(accountStale ? 'toast.contactSavedAccountStale' : 'toast.contactSaved'));
    } catch (err) {
      const anyErr = /** @type {any} */ (err);
      if (anyErr?.code === 'VALIDATION' && isCurrent(session)) showErrors(form, fromValidationError(anyErr).map((x) => ({ field: 'c-' + x.field, code: x.field === 'phone' && x.code !== 'required' ? 'phone' : x.code })));
      else await saveFailed(err, session);
    }
  }

  const isCurrent = (/** @type {number} */ session) => session === formSession && dialog.open;

  /**
   * Abgelöste Sitzung: als Toast melden, nie als Hinweis im Dialog eines anderen Kontakts (12-IN-10).
   * @param {number} session @param {string} text @param {Parameters<typeof notify>[1]} [options]
   */
  function say(session, text, options) {
    if (isCurrent(session)) notify(text, options);
    else toast(text);
  }

  /** Wie reportStorageError, aber an die Sitzung gebunden. @param {any} err @param {number} session */
  function sayFailure(err, session) {
    const key = remoteMessageKey(err);
    if (key) say(session, t(key));
    else if (key === undefined && !reportStorageError(err) && err?.code !== 'UNAUTHENTICATED') say(session, t('error.generic'));
  }

  /** Zugriff der nachgeladenen Konfliktbehandlung auf den Dialogzustand. */
  const conflictCtx = {
    repo, form, dialog, submitBtn,
    get formSession() { return formSession; },
    get contacts() { return contacts; },
    get linked() { return linked; },
    get editingId() { return editingId; },
    set editingId(v) { editingId = v; },
    get pendingId() { return pendingId; },
    set pendingId(v) { pendingId = v; },
    get conflictVersion() { return conflictVersion; },
    set conflictVersion(v) { conflictVersion = v; },
    set previousPendingId(v) { previousPendingId = v; },
    set pendingBase(v) { pendingBase = v; },
    set baseVersion(v) { baseVersion = v; },
    isCurrent, say, sayFailure, reloadBehindDialog, lockFields, fillForm, save,
  };

  /**
   * Konflikte und fremd Gelöschtes behandelt save-conflict.js (D-11, erst bei Bedarf geladen).
   * Netz- und Speicherfehler bleiben hier: offline ließe sich das Modul nicht nachladen.
   * @param {any} err @param {number} session
   */
  async function saveFailed(err, session) {
    try {
      if (err instanceof ConflictError || err?.code === 'NOT_FOUND') {
        const { handleSaveConflict } = await import('./save-conflict.js');
        await handleSaveConflict(conflictCtx, err, session);
      } else sayFailure(err, session);
    } catch (error) { sayFailure(error, session); }
  }

  function reportFailure(/** @type {any} */ err) {
    if (!reportStorageError(err)) notify(t('error.generic'));
  }

  /** @param {string} id @param {number} [version] beim Anzeigen bekannte version (D-23) */
  function remove(id, version) {
    return guard(busyTargets(), () => runRemove(id, version));
  }

  /** @param {string} id @param {number} [version] */
  async function runRemove(id, version) {
    const order = [...listEl.querySelectorAll('a.contact-row')];
    const idx = order.findIndex((a) => a.getAttribute('data-id') === id);
    const neighbour = /** @type {HTMLElement | undefined} */ (order[idx + 1] ?? order[idx - 1]);
    const neighbourId = neighbour?.getAttribute('data-id') ?? null;
    let snap;
    try {
      snap = await deleteContact(repo, id, { version, account });
    } catch (err) {
      const anyErr = /** @type {any} */ (err);
      if (anyErr?.code === 'CONFLICT' && anyErr.reason === 'version') {
        await openConflict(id, anyErr, neighbourId).catch(reportFailure);
        return;
      }
      // Alles andere beendet den Konflikt; erst schließen, dann melden.
      const wasOpen = closeConflict();
      if (anyErr?.code === 'NOT_FOUND') {
        await showWithout(neighbourId).catch(reportFailure);
        notify(t('server.gone.contact'));
      } else if (anyErr?.code === 'CONFLICT' && anyErr.reason === 'linked') {
        // Inzwischen mit einem Konto verknüpft (D-05): kein Konfliktdialog.
        toast(t('contacts.error.linked'));
        await showCurrent(id, neighbourId).catch(reportFailure);
      } else {
        reportFailure(err);
        if (wasOpen) await refocusRow(id);
      }
      return;
    }
    closeConflict();
    await showWithout(neighbourId);
    toast(t('toast.contactDeleted'), {
      actionLabel: t('action.undo'),
      async onAction() {
        try {
          await undoDelete(repo, snap);
          await load();
          renderList();
          rowFor(id)?.focus();
          announce(t('toast.contactRestored'));
        } catch (err) {
          const code = /** @type {any} */ (err)?.code;
          if (code === 'NOT_FOUND') notify(t('undo.error.expired'));
          else if (code === 'CONFLICT') {
            await load().then(renderList).catch(reportFailure);
            notify(t('undo.error.conflict'));
          } else if (code !== 'UNAUTHENTICATED') reportFailure(err);
        }
      },
    });
  }

  /** Liste ohne den gelöschten Kontakt, Fokus auf der Nachbarzeile. */
  async function showWithout(/** @type {string | null} */ neighbourId) {
    await load();
    selectedId = null;
    history.replaceState(null, '', location.pathname);
    renderList();
    renderDetail();
    wrap.dataset.view = 'list';
    (rowFor(neighbourId) ?? $('contact-new')).focus();
  }

  /**
   * Serverstand zeigen, Fokus auf den Kontakt, sonst auf den Nachbarn (nie body).
   * @param {string} id @param {string | null} neighbourId
   * @returns {Promise<boolean>} false, wenn der Kontakt fremd gelöscht wurde
   */
  async function showCurrent(id, neighbourId) {
    await refresh();
    if (contacts.some((c) => c.id === id)) {
      await refocusRow(id);
      return true;
    }
    (rowFor(neighbourId) ?? $('contact-new')).focus();
    notify(t('server.gone.contact'));
    return false;
  }

  /** @returns {boolean} true, wenn ein Konfliktdialog offen war */
  function closeConflict() {
    const close = closeDialog;
    closeDialog = null;
    close?.();
    return close !== null;
  }

  /**
   * Jemand anderes hat den Kontakt geändert: nichts löschen, die Wahl anbieten (D-23).
   * @param {string} id @param {any} err @param {string | null} neighbourId
   */
  async function openConflict(id, err, neighbourId) {
    let current, openDeleteConflict;
    try {
      [current, { openDeleteConflict }] = await Promise.all([repo.contacts.get(id), import('./delete-conflict.js')]);
    } catch (error) {
      const wasOpen = closeConflict();
      if (/** @type {any} */ (error)?.code === 'NOT_FOUND') {
        await showWithout(neighbourId);
        notify(t('server.gone.contact'));
      } else {
        reportFailure(error);
        if (wasOpen) await refocusRow(id);
      }
      return;
    }
    closeDialog = openDeleteConflict({
      root,
      contact: current,
      // Nur gegen die angezeigte Version löschen (13-IN-03).
      currentVersion: current.version,
      async onLoad() {
        closeConflict();
        try {
          if (await showCurrent(id, neighbourId)) toast(t('conflict.loaded'));
        } catch (error) { reportFailure(error); }
      },
      onDeleteAnyway: (version) => remove(id, version),
      // Schließen oder Esc: nichts löschen, neu laden, Fokus auf den Kontakt.
      onDismiss() {
        closeDialog = null;
        showCurrent(id, neighbourId).catch(reportFailure);
      },
    });
  }

  async function refresh() {
    await load();
    renderList();
    applyUrl();
  }
  /**
   * Liste und Detail synchron tauschen; Fokus und Scroll bleiben (D-06).
   * @param {any[]} list @param {string | null} self @param {Set<string>} accounts
   */
  function swapContacts(list, self, accounts) {
    const active = /** @type {HTMLElement | null} */ (document.activeElement);
    const activeRow = active && listEl.contains(active) ? active.closest('a.contact-row') : null;
    const rowId = activeRow?.getAttribute('data-id') ?? null;
    const detailKey = active && detailEl.contains(active) ? active.getAttribute('data-action') : null;
    const order = [...listEl.querySelectorAll('a.contact-row')].map((el) => el.getAttribute('data-id'));
    const scroll = { x: window.scrollX, y: window.scrollY, list: listEl.scrollTop, detail: detailEl.scrollTop };
    const exists = (/** @type {string | null} */ id) => list.some((c) => c.id === id);
    const selectedGone = selectedId !== null && !exists(selectedId);
    const rowGone = rowId !== null && !exists(rowId);
    const goneId = rowGone ? rowId : selectedId;

    contacts = list;
    selfId = self;
    linked = accounts;
    if (selectedGone) {
      selectedId = null;
      history.replaceState(null, '', location.pathname);
      wrap.dataset.view = 'list';
    }
    renderList();
    renderDetail();
    // Der Auslöser eines offenen Dialogs ist jetzt nicht mehr im DOM.
    if (dialog.open) lostTrigger = true;
    if (selectedGone || rowGone) focusMessage = t('sync.focus.contactGone');

    /** @type {HTMLElement | null} */
    let target = null;
    if (rowGone || (detailKey && selectedGone)) {
      const at = order.indexOf(goneId);
      const neighbour = [...order.slice(at + 1), ...order.slice(0, Math.max(at, 0)).reverse()].find((id) => exists(id));
      target = rowFor(neighbour ?? null) ?? $('contact-new');
    } else if (rowId) target = rowFor(rowId);
    else if (detailKey) {
      target = detailEl.querySelector(`[data-action="${CSS.escape(detailKey)}"]`) ?? detailEl.querySelector('h2');
    }
    target?.focus({ preventScroll: true });
    listEl.scrollTop = scroll.list;
    detailEl.scrollTop = scroll.detail;
    window.scrollTo(scroll.x, scroll.y);
  }

  /** Zweiphasig: erst laden, dann Sperre prüfen, dann tauschen. @param {boolean} gated */
  function applyRemote(gated) {
    const round = ++applyRound;
    applying = (async () => {
      let list, self, accounts;
      try {
        [list, self, accounts] = await fetchAll();
      } catch (error) {
        // Der Feed ist schon weitergerückt: retryPending() holt den Stand im nächsten Abruf nach (WR-02).
        if (gated && round === applyRound) deferred = true;
        throw error;
      }
      // Eine neuere Runde hat den frischeren Stand. Ein laufender eigener Schreibvorgang sperrt mit (D-05).
      if (round !== applyRound) return;
      deferred = gated && (isBusy(submitBtn) || !applyGate());
      if (!deferred) swapContacts(list, self, accounts);
    })();
    return applying;
  }

  repo.addEventListener('change', (e) => {
    const { remote, entity } = /** @type {CustomEvent} */ (e).detail ?? {};
    // '*': Wiederherstellung aus einem anderen Tab betrifft auch die Kontakte.
    if (remote && (entity === 'contacts' || entity === '*')) applyRemote(true).catch(reportFailure);
  });

  /** Fremde Änderung am Kontakt im offenen Dialog: nur hinweisen, nie den Inhalt anfassen (D-07). */
  async function onRemoteChange(/** @type {Event} */ e) {
    const { entity, ids = [], deleted = [], reset = false } = /** @type {CustomEvent} */ (e).detail ?? {};
    const id = editingId;
    if (entity !== 'contacts' || !dialog.open || !id) return;
    const gone = () => notify(t('server.gone.contact'), { role: 'status' });
    if (deleted.includes(id)) { gone(); return; }
    if (!reset && !ids.includes(id)) return;
    const session = formSession;
    let current;
    try {
      current = await repo.contacts.get(id);
    } catch (err) {
      // Andere Fehler zeigt der Verbindungs-Banner, das Speichern prüft die Version ohnehin.
      if (/** @type {any} */ (err)?.code === 'NOT_FOUND' && session === formSession && dialog.open) gone();
      return;
    }
    if (session !== formSession || !dialog.open) return;
    if (!(current.version > (baseVersion ?? 0)) || current.version === reportedVersion) return;
    // Ein stehender Konflikt-Hinweis bietet die Wahl schon an.
    if (dialog.querySelector('[data-notice="server"][role="alert"]')) return;
    reportedVersion = current.version;
    notify(`${t('sync.dialog.changedContact')} ${t('sync.dialog.discardHint')}`, {
      role: 'status',
      focus: false,
      actions: [{
        label: t('conflict.load'),
        onSelect: () => import('./save-conflict.js').then((m) => m.loadCurrent(conflictCtx)).catch(reportFailure),
      }],
    });
  }
  if (repo.remote) repo.addEventListener('remotechange', onRemoteChange);

  /** @param {string[]} ids @param {number} [ms] */
  function highlightRemote(ids, ms = 2000) {
    for (const id of ids) {
      clearTimeout(highlights.get(id));
      highlights.set(id, setTimeout(() => {
        highlights.delete(id);
        rowFor(id)?.classList.remove('is-remote-changed');
      }, ms));
      rowFor(id)?.classList.add('is-remote-changed');
    }
  }

  /** Einmal abholen; die Sync-Schicht verbindet die Meldung mit ihrer Sammelansage. */
  function takeFocusMessage() {
    const message = focusMessage;
    focusMessage = '';
    return message;
  }

  /** Liste und Detail neu laden. Mit gated wartet der Tausch auf die Sperre (Reset). */
  function reloadAll({ gated = false } = {}) {
    return applyRemote(gated);
  }

  /** @param {() => boolean} fn */
  function setApplyGate(fn) {
    applyGate = fn;
  }

  /** Wirft nie, wie beim Board: Sonst bräche check() der Sync-Schicht vor tryApply()/present() ab (WR-03). */
  async function retryPending() {
    // deferred bleibt bei einem Ladefehler gesetzt; der nächste Check versucht es erneut.
    if (deferred) await applyRemote(true).catch((error) => console.error(error));
  }

  /** Ende der laufenden Übernahme; Ladefehler meldet der jeweilige Auslöser. */
  function settled() {
    return applying.catch(() => {});
  }

  document.addEventListener('localechange', () => { renderList(); renderDetail(); });

  await refresh();
  history.scrollRestoration = 'auto';
  return { restoreDraft, highlightRemote, takeFocusMessage, reloadAll, setApplyGate, retryPending, settled };
}
