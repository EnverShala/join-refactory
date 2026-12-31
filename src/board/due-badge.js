// @ts-check
// Gemeinsames Fälligkeits-Badge für Übersicht und Board (BRD-03, WCAG 1.4.1: nie nur Farbe).
import { h, icon } from '../ui/dom.js';
import { t, fmtDate } from '../app/i18n.js';
import { dueStatus } from './due.js';

const DUE_ICON = { overdue: 'triangle-alert', today: 'clock', soon: 'calendar', later: 'calendar' };

/**
 * Überfällige zeigen das Datum (plus Screenreader-Text), heute und bald das Wort, sonst das Datum.
 * @param {string | null | undefined} dueDate YYYY-MM-DD
 * @param {{ now?: Date, done?: boolean, withDate?: boolean }} [opts] done: Erledigt-Spalte, nie überfällig;
 *   withDate: Wort plus Datum (Next-Up, "Priorität und Datum")
 * @returns {HTMLElement | null}
 */
export function dueBadge(dueDate, { now = new Date(), done = false, withDate = false } = {}) {
  if (!dueDate) return null;
  const status = /** @type {'overdue'|'today'|'soon'|'later'} */ (dueStatus(dueDate, now, { done }));
  const word = status === 'today' || status === 'soon' ? t(`due.${status}`) : null;
  const date = fmtDate(new Date(`${dueDate}T00:00:00`));
  return h('span', { class: 'badge', 'data-due': status },
    icon(DUE_ICON[status], { size: 16 }),
    h('time', { datetime: dueDate }, word ? (withDate ? `${word}, ${date}` : word) : date),
    status === 'overdue' ? h('span', { class: 'visually-hidden' }, `, ${t('due.overdueSr')}`) : null);
}
