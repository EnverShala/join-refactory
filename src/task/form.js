// @ts-check
// Aufgabenformular (D-03): reine DOM-Erzeugung per h(), Eingaben nur als value/textContent.
import { h, icon } from '../ui/dom.js';
import { t, plural } from '../app/i18n.js';
import { validate, showErrors } from '../ui/form-errors.js';
import { hueFor, initials } from '../app/contacts/avatar.js';
import { announce, announceDebounced } from '../ui/announcer.js';
import { dueStatus } from '../board/due.js';

export const PRIORITIES = ['urgent', 'medium', 'low'];
const PRIO_ICON = { urgent: 'chevrons-up', medium: 'equal', low: 'chevrons-down' };
const MAX_SUBTASKS = 20;

/** Hängt eine ID an aria-describedby an oder entfernt sie. */
function link(/** @type {HTMLElement} */ el, /** @type {string} */ id, /** @type {boolean} */ on) {
  const rest = (el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((x) => x && x !== id);
  if (on) rest.push(id);
  if (rest.length) el.setAttribute('aria-describedby', rest.join(' '));
  else el.removeAttribute('aria-describedby');
}

/** Sichtbarer Zeichenzähler; angesagt wird nur das Erreichen der Grenze. */
function counter(/** @type {HTMLElement} */ field, /** @type {HTMLInputElement | HTMLTextAreaElement} */ input, /** @type {number} */ max) {
  const id = `${input.id}-count`;
  const p = h('p', { class: 'field-hint char-count', id });
  const paint = () => {
    const n = input.value.length;
    p.textContent = t('form.charCount', { n, max });
    p.toggleAttribute('data-near', n >= max * 0.9);
    return n;
  };
  let full = false;
  input.addEventListener('input', () => {
    const n = paint();
    if (n >= max && !full) announceDebounced(t('form.charLimit', { max }));
    full = n >= max;
  });
  paint();
  field.append(p);
  link(input, id, true);
}

/**
 * @param {any} sub
 * @param {number} i
 */
function subtaskRow(sub, i) {
  const del = h('button', { type: 'button', class: 'btn', 'data-variant': 'ghost', 'data-icon-only': true, 'data-action': 'subtask-delete',
    'aria-label': t('task.subtask.delete', { title: sub.title }) }, icon('trash-2'));
  return h('li', { class: 'subtask-row', 'data-subtask-id': sub.id },
    h('input', { type: 'checkbox', 'data-subtask-done': '', checked: !!sub.done, 'aria-label': sub.title }),
    h('input', { type: 'text', 'data-subtask-title': '', maxlength: '120', value: sub.title, 'aria-label': t('task.subtask.title'), id: `st-${i}-${sub.id}` }),
    del);
}

/**
 * Labels als Pillen mit Checkbox plus Button zum Verwalten (D-03).
 * @param {any[]} labels
 * @param {Set<string>} chosen
 */
export function renderLabelFieldset(labels, chosen) {
  return h('fieldset', { class: 'task-fieldset', 'data-labels-set': '' }, h('legend', {}, t('task.field.labels')),
    h('div', { class: 'choice-chips' }, labels.map((l) => h('label', { class: 'chip choice-chip', 'data-tone': 'neutral' },
      h('input', { type: 'checkbox', name: 'labelIds', value: l.id, checked: chosen.has(l.id) }),
      h('span', { class: 'label-pill', 'data-color': l.color }, l.name)))),
    h('button', { type: 'button', class: 'btn label-manage', 'data-variant': 'secondary', 'data-action': 'manage-labels' }, icon('tag'), t('label.manage')));
}

/**
 * @param {any | null} task Vorbelegung; mit edit=false für einen neuen Task aus einem Entwurf
 * @param {{ labels: any[], contacts: any[], selfId?: string | null, columnId?: string, edit?: boolean }} ctx
 */
export function renderTaskForm(task, { labels, contacts, selfId = null, edit = !!task }) {
  const form = /** @type {HTMLFormElement} */ (h('form', { class: 'task-form', novalidate: true }));

  const title = h('div', { class: 'field' },
    h('label', { for: 'title' }, t('task.field.title')),
    h('input', { id: 'title', name: 'title', type: 'text', maxlength: '120', required: true, autocomplete: 'off', value: task?.title ?? '' }));
  counter(title, /** @type {HTMLInputElement} */ (title.querySelector('input')), 120);
  const desc = h('div', { class: 'field' },
    h('label', { for: 'description' }, t('task.field.description')),
    h('textarea', { id: 'description', name: 'description', maxlength: '2000', rows: '4' }));
  /** @type {HTMLTextAreaElement} */ (desc.querySelector('textarea')).value = task?.description ?? '';
  counter(desc, /** @type {HTMLTextAreaElement} */ (desc.querySelector('textarea')), 2000);
  const due = h('div', { class: 'field' },
    h('label', { for: 'dueDate' }, t('task.field.due')),
    h('input', { id: 'dueDate', name: 'dueDate', type: 'date', value: task?.dueDate ?? '' }));
  // Vergangenheit bleibt erlaubt (04-UI-SPEC Punkt 7): nur ein nicht blockierender Hinweis.
  const dueInput = /** @type {HTMLInputElement} */ (due.querySelector('input'));
  const pastHint = h('p', { class: 'field-hint', id: 'dueDate-past', hidden: true }, t('task.due.pastHint'));
  due.append(pastHint);
  const checkPast = () => {
    const past = dueStatus(dueInput.value || null) === 'overdue';
    pastHint.hidden = !past;
    link(dueInput, 'dueDate-past', past);
  };
  dueInput.addEventListener('input', checkPast);
  dueInput.addEventListener('change', checkPast);
  checkPast();

  const current = task?.priority ?? 'medium';
  const prio = h('fieldset', { class: 'task-fieldset prio-group' }, h('legend', {}, t('task.field.priority')),
    PRIORITIES.map((p) => h('label', { class: 'choice-card', 'data-priority': p },
      h('input', { type: 'radio', name: 'priority', value: p, checked: p === current }),
      icon(PRIO_ICON[/** @type {'urgent'} */ (p)], { size: 20 }), h('span', {}, t(`priority.${p}`)))));

  const assigned = new Set(task?.assigneeIds ?? []);
  const count = h('p', { class: 'hint', 'aria-live': 'polite', 'data-assignee-count': '' }, t('task.assignees.count', { n: assigned.size }));
  const people = h('fieldset', { class: 'task-fieldset' }, h('legend', {}, t('task.field.assignees')),
    h('div', { class: 'choice-list' }, contacts.map((c) => h('label', { class: 'choice-row' },
      h('input', { type: 'checkbox', name: 'assigneeIds', value: c.id, checked: assigned.has(c.id) }),
      h('span', { class: 'avatar', 'data-hue': hueFor(c.id), 'aria-hidden': 'true' }, initials(c.name)),
      h('span', {}, c.name, c.id === selfId ? ` ${t('task.you')}` : '')))), count);
  people.addEventListener('change', () => {
    count.textContent = t('task.assignees.count', { n: people.querySelectorAll('input:checked').length });
  });

  const labelSet = renderLabelFieldset(labels, new Set(task?.labelIds ?? []));

  const list = h('ul', { class: 'subtask-list', 'data-subtasks': '' }, (task?.subtasks ?? []).map(subtaskRow));
  const newInput = h('input', { type: 'text', id: 'subtask-new', maxlength: '120', autocomplete: 'off' });
  const addBtn = h('button', { type: 'button', class: 'btn', 'data-variant': 'secondary', 'data-action': 'subtask-add' }, icon('plus'), t('task.subtask.add'));
  const limitHint = h('p', { class: 'field-hint', id: 'subtask-limit', hidden: true }, t('task.subtask.limit', { max: MAX_SUBTASKS }));
  const syncLimit = () => {
    const full = list.children.length >= MAX_SUBTASKS;
    addBtn.setAttribute('aria-disabled', String(full));
    if (!full) { limitHint.hidden = true; link(newInput, 'subtask-limit', false); }
  };
  const addSub = () => {
    const value = /** @type {HTMLInputElement} */ (newInput).value.trim();
    if (!value) return;
    if (list.children.length >= MAX_SUBTASKS) {
      limitHint.hidden = false;
      link(newInput, 'subtask-limit', true);
      announce(limitHint.textContent ?? '');
      return;
    }
    list.append(subtaskRow({ id: crypto.randomUUID(), title: value, done: false }, list.children.length));
    /** @type {HTMLInputElement} */ (newInput).value = '';
    newInput.focus();
    syncLimit();
  };
  addBtn.addEventListener('click', addSub);
  newInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addSub(); } });
  list.addEventListener('click', (e) => {
    const del = /** @type {Element} */ (e.target).closest('[data-action="subtask-delete"]');
    if (!del) return;
    const row = del.closest('li');
    const next = row?.nextElementSibling ?? row?.previousElementSibling;
    row?.remove();
    syncLimit();
    /** @type {HTMLElement} */ ((next?.querySelector('input[type="text"]')) ?? newInput).focus();
  });
  const subs = h('fieldset', { class: 'task-fieldset' }, h('legend', {}, t('task.field.subtasks')), list,
    h('div', { class: 'subtask-add' }, h('label', { class: 'visually-hidden', for: 'subtask-new' }, t('task.subtask.new')), newInput, addBtn), limitHint);
  syncLimit();

  const footer = h('div', { class: 'dialog-footer task-footer' },
    h('button', { type: 'button', class: 'btn', 'data-variant': 'ghost', 'data-action': 'discard' }, t(edit ? 'task.discard.edit' : 'task.discard.new')),
    edit ? h('button', { type: 'button', class: 'btn', 'data-variant': 'danger', 'data-action': 'delete-task' }, icon('trash-2'), h('span', { class: 'task-delete-label' }, t('task.delete'))) : null,
    h('button', { type: 'submit', class: 'btn', 'data-variant': 'primary', 'data-shine': edit ? null : '' }, t(edit ? 'task.save.edit' : 'task.save.new')));

  form.append(title, desc, h('div', { class: 'task-row' }, prio, due), people, labelSet, subs,
    h('section', { 'data-attachments': '' }), footer);
  return form;
}

/** @param {HTMLFormElement} form */
export function readTaskForm(form) {
  const fd = new FormData(form);
  const subtasks = [...form.querySelectorAll('[data-subtask-id]')].map((li) => ({
    id: /** @type {string} */ (li.getAttribute('data-subtask-id')),
    title: /** @type {HTMLInputElement} */ (li.querySelector('[data-subtask-title]')).value.trim(),
    done: /** @type {HTMLInputElement} */ (li.querySelector('[data-subtask-done]')).checked,
  })).filter((s) => s.title);
  const dueDate = String(fd.get('dueDate') ?? '');
  return {
    title: String(fd.get('title') ?? '').trim(),
    description: String(fd.get('description') ?? '').trim(),
    dueDate: dueDate || null,
    priority: String(fd.get('priority') ?? 'medium'),
    assigneeIds: fd.getAll('assigneeIds').map(String),
    labelIds: fd.getAll('labelIds').map(String),
    subtasks,
  };
}

/** @param {HTMLFormElement} form @returns {boolean} true wenn gültig */
export function validateTaskForm(form) {
  const errors = validate({ title: readTaskForm(form).title }, { title: ['required'] });
  showErrors(form, errors, { messages: { title: t('task.error.title') } });
  return errors.length === 0;
}

export { plural };
