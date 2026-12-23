// @ts-check
// Reiner Renderer: Spalten und Karten per h(), nur textContent (T-04-12).
import { h, icon } from '../ui/dom.js';
import { t, plural, fmtDate } from '../app/i18n.js';
import { hueFor, initials } from '../app/contacts/avatar.js';
import { dueStatus } from './due.js';
import { subtaskProgress, avatarOverflow, labelOverflow } from './card-logic.js';
import { wipState } from './wip-logic.js';

const DOTS = ['todo', 'progress', 'feedback', 'done'];
const PRIO_ICON = { urgent: 'chevrons-up', medium: 'equal', low: 'chevrons-down' };
const DUE_ICON = { overdue: 'triangle-alert', today: 'clock', soon: 'calendar', later: 'calendar' };

/**
 * @param {any} task
 * @param {{ labels: Map<string, any>, contacts: Map<string, any> }} lookups
 * @param {{ now?: Date, isDone?: boolean }} [opts]
 */
export function renderCard(task, lookups, { now = new Date(), isDone = false } = {}) {
  const { done, total } = subtaskProgress(task);
  const labelIds = (task.labelIds ?? []).filter((/** @type {string} */ id) => lookups.labels.has(id));
  const lab = labelOverflow(labelIds);
  const people = (task.assigneeIds ?? []).map((/** @type {string} */ id) => lookups.contacts.get(id)).filter(Boolean);
  const av = avatarOverflow(people);
  const footId = `foot-${task.id}`;

  const labels = lab.visible.length
    ? h('div', { class: 'card-labels' },
      lab.visible.map((/** @type {string} */ id) => h('span', { class: 'label-pill', 'data-color': lookups.labels.get(id).color }, lookups.labels.get(id).name)),
      lab.rest ? h('span', { class: 'chip', 'data-tone': 'neutral', 'aria-label': t('board.moreLabels', { n: lab.rest }) }, `+${lab.rest}`) : null)
    : null;

  const progress = total
    ? h('div', { class: 'card-progress' },
      h('progress', { value: done, max: total, 'aria-label': t('board.subtasks') }),
      h('span', { class: 'card-progress-text' }, icon('list-checks', { size: 16 }), t('task.progress', { x: done, y: total })))
    : null;

  const status = task.dueDate ? dueStatus(task.dueDate, now, { done: isDone }) : null;
  const dueText = status && status !== 'later' ? t(`due.${status}`) : null;
  const dueBadge = task.dueDate
    ? h('span', { class: 'badge', 'data-due': status },
      icon(DUE_ICON[/** @type {'overdue'|'today'|'soon'|'later'} */ (status)] ?? 'calendar', { size: 16 }),
      h('time', { datetime: task.dueDate }, dueText ?? fmtDate(new Date(`${task.dueDate}T00:00:00`))))
    : null;

  const stack = people.length
    ? h('span', { class: 'avatar-stack' },
      av.visible.map((/** @type {any} */ c) => h('span', { class: 'avatar', 'data-hue': hueFor(c.id), 'aria-hidden': 'true' }, initials(c.name))),
      av.rest ? h('span', { class: 'chip', 'data-tone': 'neutral', 'aria-hidden': 'true' }, `+${av.rest}`) : null,
      h('span', { class: 'visually-hidden' }, t('board.assigned', { names: people.map((/** @type {any} */ c) => c.name).join(', ') })))
    : null;

  return h('article', { class: 'card-task' },
    h('span', { class: 'card-grip', 'aria-hidden': 'true' }, icon('grip-vertical', { size: 16 })),
    labels,
    h('h3', { class: 'card-title' }, h('a', { href: `/board?task=${task.id}`, draggable: 'false', 'aria-describedby': `${footId} drag-help` }, task.title)),
    h('button', { type: 'button', class: 'btn card-menu-btn', 'data-variant': 'ghost', 'data-icon-only': true, 'data-card-menu': task.id,
      'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': t('move.cardMenu', { title: task.title }) }, icon('ellipsis', { size: 20 })),
    task.description ? h('p', { class: 'card-desc' }, task.description) : null,
    progress,
    h('div', { class: 'card-foot', id: footId },
      h('span', { class: 'badge', 'data-priority': task.priority },
        icon(PRIO_ICON[/** @type {'urgent'|'medium'|'low'} */ (task.priority)] ?? 'equal', { size: 16 }), t(`priority.${task.priority}`)),
      dueBadge, stack));
}

/**
 * @param {any} column
 * @param {any[]} tasks
 * @param {{ labels: Map<string, any>, contacts: Map<string, any> }} lookups
 * @param {{ index: number, total?: number, now?: Date }} opts
 */
export function renderColumn(column, tasks, lookups, { index, total = 4, now = new Date() }) {
  const hid = `col-${column.id}`;
  const wip = wipState(tasks.length, column.wipLimit);
  const count = h('span', { class: 'chip', 'data-tone': 'neutral' }, String(tasks.length),
    h('span', { class: 'visually-hidden' }, ` ${plural('board.count', tasks.length).replace(/^\S+\s*/, '')}`));
  const items = tasks.length
    ? tasks.map((tk) => h('li', { 'data-task-id': tk.id, 'data-version': tk.version }, renderCard(tk, lookups, { now, isDone: !!column.isDone })))
    : [h('li', { class: 'empty' }, icon('info', { size: 24 }),
      h('strong', {}, t('board.empty.generic.heading')), h('p', {}, t('board.empty.generic.body')),
      h('button', { type: 'button', class: 'btn', 'data-variant': 'ghost', 'data-quick-open': column.id }, t('board.empty.action')))];

  const menuId = `menu-${column.id}`;
  /** @param {string} action @param {string} ic @param {string} label @param {boolean} [disabled] @param {boolean} [danger] */
  const item = (action, ic, label, disabled = false, danger = false) =>
    h('button', { type: 'button', class: 'menu-item', role: 'menuitem', 'data-column-action': action, 'aria-disabled': disabled ? 'true' : null, 'data-tone': danger ? 'danger' : null },
      icon(ic, { size: 20 }), h('span', {}, label));
  const menu = [
    h('button', { type: 'button', class: 'btn', 'data-variant': 'ghost', 'data-column-menu': column.id, popovertarget: menuId,
      'aria-haspopup': 'menu', 'aria-label': t('column.menu', { name: column.title }) }, icon('ellipsis', { size: 20 })),
    h('div', { class: 'menu', id: menuId, popover: true, role: 'menu' },
      item('rename', 'pencil', t('column.rename')),
      item('wip', 'gauge', t('column.wip')),
      item('done', 'check', column.isDone ? t('column.unmarkDone') : t('column.markDone')),
      item('left', 'arrow-left', t('column.moveLeft'), index === 0),
      item('right', 'arrow-right', t('column.moveRight'), index === total - 1),
      item('delete', 'trash-2', total === 1 ? t('column.deleteLast') : t('column.delete'), total === 1, true),
      column.isDone
        ? h('button', { type: 'button', class: 'menu-item', role: 'menuitem', 'data-action': 'archive-done', 'aria-disabled': tasks.length ? null : 'true',
          'aria-describedby': tasks.length ? null : `${menuId}-hint` },
          icon('archive', { size: 20 }), h('span', {}, t('archive.all')))
        : null,
      // Kein freies <p> im role="menu" (WR-10): sichtbar, aber per aria-describedby am Eintrag angesagt.
      column.isDone && !tasks.length ? h('p', { class: 'menu-hint', id: `${menuId}-hint`, 'aria-hidden': 'true' }, t('archive.noneDone')) : null)];

  const wipBadge = wip.limited
    ? h('span', { class: 'wip-badge', 'data-over': wip.over ? '' : null },
      wip.over ? icon('triangle-alert', { size: 16 }) : null,
      t(wip.over ? 'column.wip.over' : 'column.wip.text', { n: wip.count, max: wip.limit ?? 0 }))
    : null;
  const doneMark = column.isDone
    ? h('span', { class: 'done-mark', title: t('column.doneBadge') },
      icon('check', { size: 16 }), h('span', { class: 'visually-hidden' }, t('column.doneBadge')))
    : null;

  return h('section', { class: 'column', 'data-column-id': column.id, 'data-done': column.isDone ? '' : null, 'aria-labelledby': hid },
    h('div', { class: 'column-head' },
      h('span', { class: 'dot', 'data-status': column.isDone ? 'done' : (DOTS[index] ?? 'todo'), 'aria-hidden': 'true' }),
      h('span', { class: 'column-title' }, h('h2', { id: hid, tabindex: '-1' }, column.title), doneMark), count,
      h('span', { class: 'column-actions' },
        h('button', { type: 'button', class: 'btn', 'data-variant': 'ghost', 'data-quick-open': column.id, 'aria-expanded': 'false',
          'aria-label': t('board.columnAdd', { column: column.title }) }, icon('plus', { size: 20 })),
        menu),
      h('span', { class: 'column-meta' }, wipBadge)),
    h('ul', { class: 'cards', 'data-column-id': column.id }, items),
    h('div', { class: 'quick-slot' }));
}
