// @ts-check
// DOM-freie Verschiebelogik (BRD-04, BRD-05, BRD-06).

/**
 * Hit-Testing per Spaltenbereich (X) und Karten-Mittelpunkten (Y).
 * @param {{ columns: Array<{ id: string, left: number, right: number, mids: number[] }>, x: number, y: number }} args
 * @returns {{ columnId: string, index: number } | null}
 */
export function computeTarget({ columns, x, y }) {
  if (!Array.isArray(columns) || columns.length === 0) return null;
  let best = columns[0];
  let bestDist = Infinity;
  for (const col of columns) {
    const dist = x < col.left ? col.left - x : x > col.right ? x - col.right : 0;
    if (dist < bestDist) {
      best = col;
      bestDist = dist;
    }
  }
  const index = best.mids.filter((mid) => mid < y).length;
  return { columnId: best.id, index };
}

/**
 * Ein Tastaturschritt. count zählt die Karten ohne die bewegte Karte.
 * @param {{ columns: Array<{ id: string, count: number }>, from: { col: number, index: number }, key: string }} args
 * @returns {{ col: number, index: number, edge: 'top' | 'bottom' | 'left' | 'right' | null }}
 */
export function stepPosition({ columns, from, key }) {
  const { col, index } = from;
  const count = columns[col]?.count ?? 0;
  /** @param {number} c @param {number} i @param {'top'|'bottom'|'left'|'right'|null} [edge] */
  const at = (c, i, edge = null) => ({ col: c, index: i, edge });
  switch (key) {
    case 'ArrowUp':
      return index <= 0 ? at(col, index, 'top') : at(col, index - 1);
    case 'ArrowDown':
      return index >= count ? at(col, index, 'bottom') : at(col, index + 1);
    case 'ArrowLeft':
    case 'ArrowRight': {
      const next = col + (key === 'ArrowLeft' ? -1 : 1);
      if (next < 0) return at(col, index, 'left');
      if (next >= columns.length) return at(col, index, 'right');
      return at(next, Math.min(index, columns[next].count));
    }
    case 'Home':
      return at(col, 0);
    case 'End':
      return at(col, count);
    default:
      return at(col, index);
  }
}

/**
 * Nachbar-Angabe für repo.moveTask. Liefert höchstens einen der Schlüssel.
 * @param {string[]} ids Geschwister ohne die bewegte Karte
 * @param {number} index
 * @returns {{ afterId?: string, beforeId?: string }}
 */
export function neighborIds(ids, index) {
  if (index > 0 && ids[index - 1] !== undefined) return { afterId: ids[index - 1] };
  if (ids.length > 0) return { beforeId: ids[0] };
  return {};
}

/** @param {number} i @param {number} len */
export function clampIndex(i, len) {
  if (Number.isNaN(i)) return len;
  return Math.min(Math.max(i, 0), len);
}

/**
 * @param {{ columnId: string, index: number }} a
 * @param {{ columnId: string, index: number }} b
 */
export function isSamePosition(a, b) {
  return a.columnId === b.columnId && a.index === b.index;
}

/**
 * Index für das Zurücklegen, robust gegen zwischenzeitliche Änderungen.
 * @param {{ prevId: string | null | undefined, nextId: string | null | undefined, ids: string[] }} args
 */
export function resolveUndoIndex({ prevId, nextId, ids }) {
  if (prevId !== null && prevId !== undefined && ids.includes(prevId)) return ids.indexOf(prevId) + 1;
  if (nextId !== null && nextId !== undefined && ids.includes(nextId)) return ids.indexOf(nextId);
  return ids.length;
}

/**
 * Kürzt Titel für Ansagen auf max Zeichen inklusive Ellipse.
 * @param {string} title @param {number} [max]
 */
export function shortTitle(title, max = 60) {
  const s = String(title ?? '').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/**
 * Auto-Scroll-Geschwindigkeit nahe dem Rand: linear bis ±max.
 * @param {{ pos: number, start: number, end: number, zone: number, max?: number }} args
 */
export function autoScrollDelta({ pos, start, end, zone, max = 16 }) {
  if (pos <= start) return -max;
  if (pos >= end) return max;
  if (pos < start + zone) return -Math.min(max, (max * (start + zone - pos)) / zone);
  if (pos > end - zone) return Math.min(max, (max * (pos - (end - zone))) / zone);
  return 0;
}

/**
 * Erfolgsmoment: mindestens eine aktive (nicht archivierte) Aufgabe und alle aktiven liegen in isDone-Spalten.
 * Eine unbekannte Spalten-ID zählt als offen.
 * @param {{ columnId: string, archived?: boolean }[]} tasks @param {{ id: string, isDone?: boolean }[]} columns
 */
export function allTasksDone(tasks, columns) {
  const done = new Set(columns.filter((c) => c.isDone).map((c) => c.id));
  const active = tasks.filter((tk) => !tk.archived);
  return active.length > 0 && active.every((tk) => done.has(tk.columnId));
}
