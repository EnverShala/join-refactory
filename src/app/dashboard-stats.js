// @ts-check
// DOM-freie Dashboard-Logik (SUM-01, SUM-02).
import { daysUntil, dueStatus } from '../board/due.js';

/**
 * Lokale Tageszeit: 05-11 morning, 12-17 day, sonst evening.
 * @param {Date} date
 */
export function greetingKey(date) {
  const h = date.getHours();
  if (h >= 5 && h < 12) return 'greeting.morning';
  if (h >= 12 && h < 18) return 'greeting.day';
  return 'greeting.evening';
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
  return {
    total: active.length,
    perColumn,
    urgent: open.filter((t) => t.priority === 'urgent').length,
    done: active.length - open.length,
    overdue: open.filter((t) => dueStatus(t.dueDate, now) === 'overdue').length,
    nextDeadline,
    nextUrgentDeadline,
    doneColumnId: columns.find((c) => c.isDone)?.id ?? null,
  };
}
