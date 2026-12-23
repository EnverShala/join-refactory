// @ts-check
// DOM-freie Filterlogik und URL-Zustand (FLT-01..03). UND zwischen Kategorien, ODER innerhalb.
import { daysUntil, dueStatus } from './due.js';
import { PRIORITIES, isUuid } from '../data/schema.js';

/**
 * @typedef {{ q: string, assignee: string[], label: string[], priority: string[],
 *   due: '' | 'overdue' | 'today' | 'week' | 'none', column: string }} Filter
 */

const DUE_VALUES = ['overdue', 'today', 'week', 'none'];
const FILTER_KEYS = ['q', 'assignee', 'label', 'priority', 'due'];
const MAX_Q = 100;

/**
 * Kleinschreibung, ohne Diakritika, getrimmt.
 * @param {string} s
 */
export function normalizeText(s) {
  return String(s ?? '')
    .toLocaleLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .trim();
}

/** @returns {Filter} */
export function emptyFilter() {
  return { q: '', assignee: [], label: [], priority: [], due: '', column: '' };
}

/**
 * column ist nur Hervorhebung und zählt nicht als Filter.
 * @param {Filter} f
 */
export function isFilterActive(f) {
  return Boolean(f.q || f.assignee.length || f.label.length || f.priority.length || f.due);
}

/**
 * @param {{ title?: string, description?: string, priority?: string, dueDate?: string | null,
 *   columnId?: string, assigneeIds?: string[], labelIds?: string[], id?: string }} task
 * @param {Filter} f
 * @param {{ now?: Date, doneIds?: Set<string> }} [opts] doneIds: Task-IDs oder Spalten-IDs der Erledigt-Spalten
 */
export function matches(task, f, { now = new Date(), doneIds = new Set() } = {}) {
  if (f.q) {
    const hay = normalizeText(`${task.title ?? ''} ${task.description ?? ''}`);
    if (!hay.includes(normalizeText(f.q))) return false;
  }
  if (f.priority.length && !f.priority.includes(/** @type {string} */ (task.priority))) return false;
  if (f.assignee.length) {
    const ids = task.assigneeIds ?? [];
    const ok = f.assignee.some((a) => (a === 'none' ? ids.length === 0 : ids.includes(a)));
    if (!ok) return false;
  }
  if (f.label.length) {
    const ids = task.labelIds ?? [];
    if (!f.label.some((l) => ids.includes(l))) return false;
  }
  if (f.due) {
    const due = task.dueDate;
    if (f.due === 'none') return !due;
    if (!due) return false;
    const done = doneIds.has(/** @type {string} */ (task.id)) || doneIds.has(/** @type {string} */ (task.columnId));
    if (f.due === 'overdue') return dueStatus(due, now, { done }) === 'overdue';
    const days = daysUntil(due, now);
    if (f.due === 'today') return days === 0;
    if (f.due === 'week') return days >= 0 && days <= 6;
  }
  return true;
}

/**
 * @param {string | null} value
 * @param {(v: string) => boolean} ok
 */
function list(value, ok) {
  const out = [];
  for (const v of String(value ?? '').split(',')) {
    if (ok(v) && !out.includes(v)) out.push(v);
  }
  return out;
}

/**
 * Whitelist-Parsing von location.search (T-06-01).
 * @param {string} search
 * @returns {Filter}
 */
export function parseQuery(search) {
  const p = new URLSearchParams(search);
  const f = emptyFilter();
  f.q = (p.get('q') ?? '').slice(0, MAX_Q).trim();
  f.priority = list(p.get('priority'), (v) => PRIORITIES.includes(v));
  f.label = list(p.get('label'), isUuid);
  f.assignee = list(p.get('assignee'), (v) => v === 'none' || isUuid(v));
  const due = list(p.get('due'), (v) => DUE_VALUES.includes(v))[0];
  f.due = /** @type {Filter['due']} */ (due ?? '');
  const col = p.get('column');
  f.column = isUuid(col) ? /** @type {string} */ (col) : '';
  return f;
}

/**
 * Ersetzt nur Filterschlüssel; fremde Parameter (task, new, archive, column) bleiben.
 * @param {Filter} f
 * @param {string} [currentSearch]
 * @returns {string}
 */
export function serializeQuery(f, currentSearch = '') {
  const p = new URLSearchParams(currentSearch);
  for (const k of FILTER_KEYS) p.delete(k);
  if (f.q) p.set('q', f.q);
  if (f.assignee.length) p.set('assignee', f.assignee.join(','));
  if (f.label.length) p.set('label', f.label.join(','));
  if (f.priority.length) p.set('priority', f.priority.join(','));
  if (f.due) p.set('due', f.due);
  const s = p.toString();
  return s ? `?${s}` : '';
}
