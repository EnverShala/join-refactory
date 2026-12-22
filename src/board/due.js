// @ts-check
// DOM-freie Fälligkeitslogik (BRD-03, D-06). Lokale Tagesgrenze, DST-sicher.

/**
 * Tage von heute (lokal) bis zum Fälligkeitstag. Negativ = überfällig.
 * @param {string} dueDate YYYY-MM-DD
 * @param {Date} [now]
 * @returns {number}
 */
export function daysUntil(dueDate, now = new Date()) {
  const [y, m, d] = String(dueDate).split('-').map(Number);
  const due = new Date(y, m - 1, d);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((due.getTime() - today.getTime()) / 86400000);
}

/**
 * @param {string | null | undefined} dueDate
 * @param {Date} [now]
 * @param {{ done?: boolean }} [opts] done: Erledigt-Spalte, nie überfällig
 * @returns {'overdue' | 'today' | 'soon' | 'later' | 'none'}
 */
export function dueStatus(dueDate, now = new Date(), { done = false } = {}) {
  if (!dueDate) return 'none';
  if (done) return 'later';
  const days = daysUntil(dueDate, now);
  if (days < 0) return 'overdue';
  if (days === 0) return 'today';
  return days <= 2 ? 'soon' : 'later';
}
