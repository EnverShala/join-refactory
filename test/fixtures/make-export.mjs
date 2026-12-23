// Generator für gültige join-export-v1-Dokumente (Unit, E2E, Perf-Seeding).
import { keysBetween } from '../../src/data/fractional-index.js';

const PNG_1X1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const PNG_BYTES = 70;

let counter = 0;
/** Deterministische UUID v4 aus einem Zähler. @param {number} n */
function uuid(n) {
  const hex = n.toString(16).padStart(12, '0');
  return `00000000-0000-4000-8000-${hex}`;
}

/** @param {{ tasks?: number, attachments?: number, exportedAt?: string }} [options] */
export function makeExport({ tasks = 200, attachments = 0, exportedAt = '2026-12-23T10:00:00.000Z' } = {}) {
  counter = 0;
  const next = () => uuid(++counter);
  const ts = '2026-12-01T08:00:00.000Z';
  const meta = (/** @type {string} */ id) => ({ id, version: 1, createdAt: ts, updatedAt: ts });
  const colKeys = keysBetween(null, null, 4);
  const columns = ['Backlog', 'In Arbeit', 'Review', 'Erledigt'].map((title, i) => ({
    ...meta(next()), title, order: colKeys[i], isDone: i === 3, wipLimit: null,
  }));
  const colors = ['cyan', 'amber', 'violet', 'green'];
  const labels = colors.map((color, i) => ({ ...meta(next()), name: `Label ${i + 1}`, color }));
  const contacts = Array.from({ length: 5 }, (_, i) => ({
    ...meta(next()), name: `Kontakt ${i + 1}`, email: `kontakt${i + 1}@example.test`, phone: '',
  }));
  const priorities = ['urgent', 'medium', 'low'];
  const perColumn = Math.ceil(tasks / columns.length) || 1;
  const keys = keysBetween(null, null, perColumn);
  const taskList = Array.from({ length: tasks }, (_, i) => ({
    ...meta(next()),
    title: `Perf Aufgabe ${i}`,
    description: '',
    columnId: columns[i % columns.length].id,
    order: keys[Math.floor(i / columns.length)],
    priority: priorities[i % 3],
    dueDate: null,
    labelIds: [labels[i % labels.length].id],
    assigneeIds: [contacts[i % contacts.length].id],
    subtasks: [],
    archived: false,
  }));
  const attachmentList = Array.from({ length: attachments }, (_, i) => ({
    ...meta(next()),
    taskId: taskList[i % Math.max(taskList.length, 1)].id,
    name: `bild-${i}.png`,
    type: 'image/png',
    size: PNG_BYTES,
    data: PNG_1X1,
  }));
  return {
    format: 'join-export',
    schemaVersion: 1,
    exportedAt,
    data: { columns, labels, contacts, tasks: taskList, attachments: attachmentList, meta: { seeded: { at: ts } } },
  };
}
