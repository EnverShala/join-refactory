// @ts-check
// DOM-freie Dashboard-Logik (SUM-01, SUM-02).
import { daysUntil, dueStatus } from '../board/due.js';

/**
 * Lokale Tageszeit: 05-11 morning, 12-17 day, sonst evening; ohne Namen mit Suffix „Plain“.
 * @param {Date} date
 * @param {boolean} [named]
 */
export function greetingKey(date, named = true) {
  const h = date.getHours();
  const key = h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 18 ? 'day' : 'evening';
  return `greeting.${key}${named ? '' : 'Plain'}`;
}

const PRIO_RANK = { urgent: 0, medium: 1, low: 2 };

/**
 * Die nächsten fälligen offenen Aufgaben, Überfällige zuerst (frühestes Datum vorn).
 * @param {{ id: string, title?: string, columnId: string, priority: string, dueDate?: string | null, archived?: boolean }[]} tasks
 * @param {{ id: string, isDone?: boolean }[]} columns
 * @param {Date} [now]
 * @param {number} [limit]
 * @returns {{ task: any, date: string, overdue: boolean, days: number }[]}
 */
export function nextUp(tasks, columns, now = new Date(), limit = 3) {
  const doneIds = new Set(columns.filter((c) => c.isDone).map((c) => c.id));
  const rank = (/** @type {string} */ p) => PRIO_RANK[/** @type {'urgent'|'medium'|'low'} */ (p)] ?? 1;
  return tasks
    .filter((t) => !t.archived && t.dueDate && !doneIds.has(t.columnId))
    .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate))
      || rank(a.priority) - rank(b.priority)
      || String(a.title ?? '').localeCompare(String(b.title ?? '')))
    .slice(0, limit)
    .map((task) => {
      const date = /** @type {string} */ (task.dueDate);
      return { task, date, overdue: dueStatus(date, now) === 'overdue', days: daysUntil(date, now) };
    });
}

/**
 * @param {{ id: string, columnId: string, priority: string, dueDate?: string | null, archived?: boolean }[]} tasks
 * @param {{ id: string, title: string, isDone?: boolean, wipLimit?: number | null }[]} columns in Spaltenreihenfolge
 * @param {Date} [now]
 */
export function computeStats(tasks, columns, now = new Date()) {
  const active = tasks.filter((t) => !t.archived);
  const doneIds = new Set(columns.filter((c) => c.isDone).map((c) => c.id));
  const open = active.filter((t) => !doneIds.has(t.columnId));
  const perColumn = columns.map((c) => ({
    id: c.id,
    title: c.title,
    count: active.filter((t) => t.columnId === c.id).length,
    wipLimit: c.wipLimit ?? null,
  }));
  /** Nächste noch nicht überfällige Frist unter den gegebenen Tasks. @param {typeof open} list */
  const nextDue = (list) => {
    /** @type {{ task: any, date: string } | null} */
    let next = null;
    for (const t of list) {
      if (!t.dueDate || daysUntil(t.dueDate, now) < 0) continue;
      if (!next || t.dueDate < next.date) next = { task: t, date: t.dueDate };
    }
    return next;
  };
  const nextDeadline = nextDue(open);
  // Für die Kachel „dringend“: Frist nur aus dringenden Tasks (WR-06).
  const nextUrgentDeadline = nextDue(open.filter((t) => t.priority === 'urgent'));
  const done = active.length - open.length;
  return {
    total: active.length,
    progress: { done, total: active.length, percent: active.length ? Math.round((done / active.length) * 100) : 0 },
    perColumn,
    urgent: open.filter((t) => t.priority === 'urgent').length,
    done,
    overdue: open.filter((t) => dueStatus(t.dueDate, now) === 'overdue').length,
    dueToday: open.filter((t) => dueStatus(t.dueDate, now) === 'today').length,
    nextDeadline,
    nextUrgentDeadline,
    doneColumnId: columns.find((c) => c.isDone)?.id ?? null,
  };
}
