// @ts-check
// Merge-Regeln für den Import ins Team-Board: nur Hinzufügen, durchweg mit neuen IDs.
// Rein und DOM-frei; dieselbe Funktion dient der Vorschau im Browser und der Server-Route.
// Erwartet die von parseExport geprüften Daten; von meta zählt nur selfContactId.
import { keysBetween } from './fractional-index.js';

/**
 * @typedef {Record<string, any>} Rec
 * @typedef {{ columns: Rec[], labels: Rec[], contacts: Rec[], tasks: Rec[] }} Current
 * @typedef {Object} ImportPlan
 * @property {Rec[]} columns nur neue Spalten
 * @property {Rec[]} labels nur neue Labels
 * @property {Rec[]} contacts nur neue Kontakte
 * @property {Rec[]} tasks
 * @property {Rec[]} attachments
 * @property {{ tasks: number, contacts: number, labels: number, attachments: number, newColumns: number, newLabels: number }} counts
 * @property {{ columns: string[], labels: string[] }} matched Namen vorhandener Ziele
 * @property {{ columns: string[], labels: string[] }} created Namen neu angelegter Ziele
 * @property {boolean} selfMapped
 * @property {number} sameEmail neue Kontakte, deren E-Mail es im Board schon gibt
 */

const collator = new Intl.Collator('de', { sensitivity: 'base' });

/** Vergleichsform eines Namens; Groß-/Kleinschreibung ignoriert erst der Collator. @param {string} s */
export function nameKey(s) {
  return s.trim().normalize('NFC');
}

/** Byte-Ordnung der Fractional-Index-Schlüssel. @param {Rec} a @param {Rec} b */
const byOrder = (a, b) => (a.order < b.order ? -1 : a.order > b.order ? 1 : 0);

/** @param {unknown} email */
const emailKey = (email) => (typeof email === 'string' ? email.trim().toLocaleLowerCase('de') : '');

/** @param {string[]} ids @param {Map<string, string>} map unbekannte Referenzen fallen weg */
const remap = (ids, map) => [...new Set(ids.flatMap((x) => map.get(x) ?? []))];

/**
 * Ordnet Datei-Einträge per Name vorhandenen zu; für den Rest entsteht je Name ein neues Ziel.
 * @param {Rec[]} incoming
 * @param {Rec[]} existing bei Namensgleichheit gewinnt der erste Eintrag
 * @param {'title'|'name'} field
 * @param {() => string} uuid
 */
function matchByName(incoming, existing, field, uuid) {
  /** @type {Map<string, string>} */
  const ids = new Map();
  /** @type {Rec[]} */
  const added = [];
  /** @type {Set<string>} */
  const matched = new Set();
  for (const rec of incoming) {
    const key = nameKey(rec[field]);
    const same = (/** @type {Rec} */ other) => collator.compare(nameKey(other[field]), key) === 0;
    const found = existing.find(same);
    if (found) matched.add(found[field]);
    let target = found ?? added.find(same);
    if (!target) {
      target = { ...rec, id: uuid(), version: 1 };
      added.push(target);
    }
    ids.set(rec.id, target.id);
  }
  return { ids, added, matched: [...matched] };
}

/**
 * Plant den Import: liefert ausschließlich neu anzulegende Datensätze, verändert die Eingaben nicht.
 * @param {{ columns: Rec[], labels: Rec[], contacts: Rec[], tasks: Rec[], attachments: Rec[], meta?: Rec }} file
 *   parseExport(...).data
 * @param {Current} current Stand des Boards
 * @param {{ ownContactId?: string | null, ownEmail?: string | null, uuid?: () => string }} [opts]
 *   ownContactId und ownEmail aus der Sitzung, nie aus der Datei
 * @returns {ImportPlan}
 */
export function planImport(file, current, { ownContactId = null, ownEmail = null, uuid = () => crypto.randomUUID() } = {}) {
  const columns = matchByName([...file.columns].sort(byOrder), [...current.columns].sort(byOrder), 'title', uuid);
  const lastColumn = current.columns.reduce((max, c) => (c.order > max ? c.order : max), '');
  const columnKeys = keysBetween(lastColumn || null, null, columns.added.length);
  // isDone bleibt dem Board vorbehalten (höchstens eine Erledigt-Spalte)
  const newColumns = columns.added.map((c, i) => ({ ...c, order: columnKeys[i], isDone: false }));

  const labels = matchByName(file.labels, current.labels, 'name', uuid);

  // Nur zusammenführen, wenn der eigene Kontakt der Datei dieselbe E-Mail wie das Konto trägt.
  // Sonst stammt die Datei von jemand anderem, und dessen Zuweisungen dürfen nicht hierher wandern.
  const selfFile = ownContactId ? file.contacts.find((c) => c.id === file.meta?.selfContactId) : undefined;
  const ownKey = emailKey(ownEmail);
  const selfId = selfFile && ownKey && emailKey(selfFile.email) === ownKey ? selfFile.id : undefined;
  const knownEmails = new Set(current.contacts.map((c) => emailKey(c.email)).filter(Boolean));
  /** @type {Map<string, string>} */
  const contactIds = new Map();
  /** @type {Rec[]} */
  const contacts = [];
  let selfMapped = false;
  let sameEmail = 0;
  for (const c of file.contacts) {
    if (ownContactId && selfId && c.id === selfId) {
      contactIds.set(c.id, ownContactId);
      selfMapped = true;
      continue;
    }
    const rec = { ...c, id: uuid(), version: 1 };
    contactIds.set(c.id, rec.id);
    contacts.push(rec);
    if (knownEmails.has(emailKey(c.email))) sameEmail += 1;
  }

  /** @type {Map<string, Rec[]>} Zielspalte -> Datei-Tasks */
  const perColumn = new Map();
  for (const t of file.tasks) {
    const columnId = columns.ids.get(t.columnId);
    if (!columnId) continue;
    const group = perColumn.get(columnId);
    if (group) group.push(t);
    else perColumn.set(columnId, [t]);
  }
  /** @type {Map<string, string>} */
  const taskIds = new Map();
  /** @type {Rec[]} */
  const tasks = [];
  for (const [columnId, group] of perColumn) {
    // auch archivierte Tasks belegen Schlüssel
    const last = current.tasks.reduce((max, t) => (t.columnId === columnId && t.order > max ? t.order : max), '');
    const keys = keysBetween(last || null, null, group.length);
    for (const [i, t] of group.sort(byOrder).entries()) {
      const rec = {
        ...t,
        id: uuid(),
        version: 1,
        columnId,
        order: keys[i],
        labelIds: remap(t.labelIds, labels.ids),
        assigneeIds: remap(t.assigneeIds, contactIds),
        subtasks: t.subtasks.map((/** @type {Rec} */ s) => ({ ...s, id: uuid() })),
      };
      taskIds.set(t.id, rec.id);
      tasks.push(rec);
    }
  }

  const attachments = file.attachments.flatMap((a) => {
    const taskId = taskIds.get(a.taskId);
    return taskId ? [{ ...a, id: uuid(), version: 1, taskId }] : [];
  });

  return {
    columns: newColumns,
    labels: labels.added,
    contacts,
    tasks,
    attachments,
    counts: {
      tasks: tasks.length,
      contacts: contacts.length,
      labels: labels.added.length,
      attachments: attachments.length,
      newColumns: newColumns.length,
      newLabels: labels.added.length,
    },
    matched: { columns: columns.matched, labels: labels.matched },
    created: { columns: newColumns.map((c) => c.title), labels: labels.added.map((l) => l.name) },
    selfMapped,
    sameEmail,
  };
}
