import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nameKey, planImport } from '../../src/data/import-merge.js';
import { keysBetween } from '../../src/data/fractional-index.js';
import { validateRecord } from '../../src/data/schema.js';

// Präfix 1 = Datei, 2 = Board, 9 = neu vergeben
const id = (prefix, n) => `${prefix}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const F = (n) => id(1, n);
const B = (n) => id(2, n);

const CREATED = '2026-01-02T03:04:05.000Z';
const UPDATED = '2026-02-03T04:05:06.000Z';
const base = (recId) => ({ id: recId, version: 7, createdAt: CREATED, updatedAt: UPDATED });

const column = (recId, title, order, extra = {}) => ({ ...base(recId), title, order, isDone: false, wipLimit: null, ...extra });
const label = (recId, name, color = 'cyan') => ({ ...base(recId), name, color });
const contact = (recId, name, email = '') => ({ ...base(recId), name, email, phone: '' });
const task = (recId, columnId, order, extra = {}) => ({
  ...base(recId), title: 'Aufgabe', description: '', columnId, order, priority: 'medium', dueDate: null,
  labelIds: [], assigneeIds: [], subtasks: [], archived: false, ...extra,
});
const attachment = (recId, taskId) => {
  const blob = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' });
  return { ...base(recId), taskId, name: 'bild.png', type: blob.type, size: blob.size, blob };
};

const file = (data = {}) => ({ columns: [], labels: [], contacts: [], tasks: [], attachments: [], meta: {}, ...data });
const board = (data = {}) => ({ columns: [], labels: [], contacts: [], tasks: [], ...data });

function counter() {
  let n = 0;
  return () => id(9, ++n);
}
const plan = (f, c = board(), opts = {}) => planImport(f, c, { uuid: counter(), ...opts });
const recordIds = (r) => [...r.columns, ...r.labels, ...r.contacts, ...r.tasks, ...r.attachments].map((x) => x.id);

const fullFile = () => file({
  columns: [column(F(1), 'Offen', 'a0'), column(F(2), 'Fertig', 'a1', { isDone: true, wipLimit: 3 })],
  labels: [label(F(3), 'Bug', 'red')],
  contacts: [contact(F(4), 'Ada', 'ada@example.org'), contact(F(5), 'Ben')],
  tasks: [
    task(F(6), F(1), 'a0', { labelIds: [F(3)], assigneeIds: [F(4), F(5)] }),
    task(F(7), F(1), 'a1', { subtasks: [{ id: F(10), title: 'Teil', done: true }] }),
    task(F(8), F(2), 'a0'),
  ],
  attachments: [attachment(F(9), F(6))],
});

test('leeres Board: alle IDs neu, Referenzen zeigen auf neue IDs, Zahlen stimmen', () => {
  const f = fullFile();
  const r = plan(f);
  const fileIds = new Set(Array.from({ length: 10 }, (_, i) => F(i + 1)));
  assert.deepEqual(recordIds(r).filter((x) => fileIds.has(x)), []);
  assert.equal(new Set(recordIds(r)).size, 9);
  assert.ok(!JSON.stringify(r).includes('10000000-0000-4000-8000-'), 'keine Datei-ID im Ergebnis');
  assert.deepEqual(r.counts, { tasks: 3, contacts: 2, labels: 1, attachments: 1, newColumns: 2, newLabels: 1 });
  const [offen, fertig] = r.columns;
  assert.deepEqual(r.tasks.map((t) => t.columnId), [offen.id, offen.id, fertig.id]);
  assert.deepEqual(r.tasks[0].labelIds, [r.labels[0].id]);
  assert.deepEqual(r.tasks[0].assigneeIds, r.contacts.map((c) => c.id));
  assert.equal(r.attachments[0].taskId, r.tasks[0].id);
});

test('Spalte mit gleichem Titel wird zugeordnet, unbekannte rechts neu angelegt', () => {
  const current = board({ columns: [column(B(1), 'Offen', 'a0'), column(B(2), 'Erledigt', 'a1', { isDone: true })] });
  const f = file({
    columns: [column(F(1), ' erledigt ', 'a0', { isDone: true }), column(F(2), 'Done', 'a1', { isDone: true, wipLimit: 5 })],
    tasks: [task(F(3), F(1), 'a0')],
  });
  const r = plan(f, current);
  assert.deepEqual(r.matched.columns, ['Erledigt']);
  assert.deepEqual(r.created.columns, ['Done']);
  assert.equal(r.columns.length, 1);
  assert.equal(r.columns[0].title, 'Done');
  assert.equal(r.columns[0].isDone, false);
  assert.equal(r.columns[0].wipLimit, 5);
  assert.ok(r.columns[0].order > 'a1');
  assert.equal(r.tasks[0].columnId, B(2));
});

test('mehrere neue Spalten: aufsteigende Schlüssel per keysBetween hinter der letzten Board-Spalte', () => {
  const current = board({ columns: [column(B(2), 'B', 'a5'), column(B(1), 'A', 'a0')] });
  const f = file({ columns: [column(F(2), 'Zwei', 'a1'), column(F(1), 'Eins', 'a0')] });
  const r = plan(f, current);
  assert.deepEqual(r.columns.map((c) => c.title), ['Eins', 'Zwei']);
  assert.deepEqual(r.columns.map((c) => c.order), keysBetween('a5', null, 2));
});

test('gleichnamige Spalten: ein Ziel in der Datei, im Board gewinnt die erste nach order', () => {
  const current = board({ columns: [column(B(2), 'Offen', 'a1'), column(B(1), 'offen', 'a0')] });
  const f = file({
    columns: [column(F(1), 'Offen', 'a0'), column(F(2), 'OFFEN', 'a1'), column(F(3), 'Neu', 'a2'), column(F(4), 'neu', 'a3')],
    tasks: [task(F(5), F(1), 'a0'), task(F(6), F(2), 'a0'), task(F(7), F(3), 'a0'), task(F(8), F(4), 'a0')],
  });
  const r = plan(f, current);
  assert.equal(r.columns.length, 1);
  assert.deepEqual(r.matched.columns, ['offen']);
  assert.deepEqual(r.created.columns, ['Neu']);
  const neu = r.columns[0].id;
  assert.deepEqual(r.tasks.map((t) => t.columnId).sort(), [B(1), B(1), neu, neu].sort());
  assert.equal(new Set(r.tasks.map((t) => `${t.columnId} ${t.order}`)).size, 4, 'Schlüssel je Spalte eindeutig');
});

test('Labels: Zuordnung per Name, Board-Label bleibt, labelIds dedupliziert', () => {
  const existing = label(B(1), 'Bug', 'red');
  const f = file({
    columns: [column(F(1), 'Offen', 'a0')],
    labels: [label(F(2), 'bug', 'blue'), label(F(3), ' BUG ', 'green'), label(F(4), 'Doku', 'teal')],
    tasks: [task(F(5), F(1), 'a0', { labelIds: [F(2), F(3), F(4)] })],
  });
  const r = plan(f, board({ labels: [existing] }));
  assert.equal(r.labels.length, 1);
  assert.equal(r.labels[0].name, 'Doku');
  assert.equal(r.labels[0].color, 'teal');
  assert.deepEqual(r.matched.labels, ['Bug']);
  assert.deepEqual(r.created.labels, ['Doku']);
  assert.deepEqual(r.tasks[0].labelIds, [B(1), r.labels[0].id]);
  assert.deepEqual(existing, label(B(1), 'Bug', 'red'));
});

test('Tasks werden hinter den letzten vorhandenen (auch archivierten) Task angehängt, Byte-Ordnung bleibt', () => {
  const current = board({
    columns: [column(B(1), 'Offen', 'a0')],
    tasks: [task(B(2), B(1), 'a0'), task(B(3), B(1), 'a5', { archived: true })],
  });
  // Byte-Ordnung: 'Zz' < 'a0' < 'a0V' < 'aB' < 'aa' (localeCompare würde anders sortieren)
  const f = file({
    columns: [column(F(1), 'Offen', 'a0')],
    tasks: ['aa', 'a0', 'Zz', 'aB', 'a0V'].map((order, i) => task(F(10 + i), F(1), order, { title: order })),
  });
  const r = plan(f, current);
  assert.deepEqual(r.tasks.map((t) => t.title), ['Zz', 'a0', 'a0V', 'aB', 'aa']);
  assert.deepEqual(r.tasks.map((t) => t.order), keysBetween('a5', null, 5));
  assert.ok(r.tasks.every((t) => t.order > 'a5'));
});

test('selfContactId: eigener Kontakt wird abgebildet, nicht dupliziert, assigneeIds dedupliziert', () => {
  const own = contact(B(1), 'Ich', 'ich@example.org');
  const f = file({
    columns: [column(F(1), 'Offen', 'a0')],
    contacts: [contact(F(2), 'Anderer Name', 'ich@example.org'), contact(F(3), 'Ben')],
    tasks: [task(F(4), F(1), 'a0', { assigneeIds: [F(2), B(1), F(3)] })],
    meta: { selfContactId: F(2) },
  });
  const r = plan(f, board({ contacts: [own] }), { ownContactId: B(1), ownEmail: ' Ich@Example.org ' });
  assert.equal(r.selfMapped, true);
  assert.deepEqual(r.contacts.map((c) => c.name), ['Ben']);
  assert.equal(r.counts.contacts, 1);
  assert.equal(r.sameEmail, 0);
  assert.deepEqual(r.tasks[0].assigneeIds, [B(1), r.contacts[0].id]);
  assert.deepEqual(own, contact(B(1), 'Ich', 'ich@example.org'));
});

test('selfContactId: ohne ownContactId oder ohne selfContactId keine Abbildung', () => {
  const data = {
    columns: [column(F(1), 'Offen', 'a0')],
    contacts: [contact(F(2), 'Ich')],
    tasks: [task(F(3), F(1), 'a0', { assigneeIds: [F(2)] })],
  };
  for (const [meta, ownContactId] of [[{ selfContactId: F(2) }, null], [{ selfContactId: F(2) }, undefined], [{}, B(1)]]) {
    const r = plan(file({ ...data, meta }), board(), { ownContactId });
    assert.equal(r.selfMapped, false);
    assert.equal(r.contacts.length, 1);
    assert.deepEqual(r.tasks[0].assigneeIds, [r.contacts[0].id]);
  }
});

test('selfContactId: fremde Datei (andere E-Mail) wird nicht dem eigenen Konto zugeordnet', () => {
  const own = contact(B(1), 'Ben', 'ben@example.org');
  const f = file({
    columns: [column(F(1), 'Offen', 'a0')],
    contacts: [contact(F(2), 'Anna', 'anna@example.org')],
    tasks: [task(F(3), F(1), 'a0', { assigneeIds: [F(2)] })],
    meta: { selfContactId: F(2) },
  });
  for (const ownEmail of ['ben@example.org', null, '']) {
    const r = plan(f, board({ contacts: [own] }), { ownContactId: B(1), ownEmail });
    assert.equal(r.selfMapped, false);
    assert.deepEqual(r.contacts.map((c) => c.name), ['Anna']);
    assert.deepEqual(r.tasks[0].assigneeIds, [r.contacts[0].id]);
  }
});

test('sameEmail: Kontakt mit vorhandener E-Mail wird trotzdem neu angelegt und gezählt', () => {
  const current = board({ contacts: [contact(B(1), 'Ada', 'Ada@Example.org'), contact(B(2), 'Ohne')] });
  const f = file({ contacts: [contact(F(1), 'Ada', ' ada@example.org '), contact(F(2), 'Ohne'), contact(F(3), 'Neu', 'neu@example.org')] });
  const r = plan(f, current);
  assert.equal(r.contacts.length, 3);
  assert.equal(r.sameEmail, 1);
});

test('Unteraufgaben bekommen neue IDs, Anhänge behalten den Blob', () => {
  const f = fullFile();
  const r = plan(f);
  const sub = r.tasks[1].subtasks[0];
  assert.notEqual(sub.id, F(10));
  assert.deepEqual({ title: sub.title, done: sub.done }, { title: 'Teil', done: true });
  const a = r.attachments[0];
  assert.equal(a.blob, f.attachments[0].blob);
  assert.notEqual(a.id, F(9));
  assert.equal(a.taskId, r.tasks[0].id);
});

test('neue Datensätze: version 1, Zeitstempel aus der Datei, schema-gültig; Eingaben unverändert', () => {
  const f = fullFile();
  const r = plan(f);
  const all = { columns: r.columns, labels: r.labels, contacts: r.contacts, tasks: r.tasks, attachments: r.attachments };
  for (const [entity, list] of Object.entries(all)) {
    for (const rec of list) {
      assert.equal(rec.version, 1);
      assert.equal(rec.createdAt, CREATED);
      assert.equal(rec.updatedAt, UPDATED);
      assert.doesNotThrow(() => validateRecord(entity, rec), entity);
    }
  }
  assert.equal(f.tasks[1].subtasks[0].id, F(10));
  assert.equal(f.tasks[0].columnId, F(1));
  assert.equal(f.columns[1].isDone, true);
});

test('meta wird ignoriert und nur Hinzufügungen werden geliefert', () => {
  const data = { columns: [column(F(1), 'Offen', 'a0')], contacts: [contact(F(2), 'Ada')] };
  const plain = plan(file(data));
  const seeded = plan(file({ ...data, meta: { seeded: true, demoSeeded: true, labelsSeeded: true } }));
  assert.deepEqual(seeded, plain);
  assert.deepEqual(
    Object.keys(plain).sort(),
    ['attachments', 'columns', 'contacts', 'counts', 'created', 'labels', 'matched', 'sameEmail', 'selfMapped', 'tasks'],
  );
});

test('unbekannte Referenzen werden verworfen', () => {
  const f = file({
    columns: [column(F(1), 'Offen', 'a0')],
    tasks: [task(F(2), F(1), 'a0', { labelIds: [B(5)], assigneeIds: [B(6)] }), task(F(3), F(99), 'a1')],
    attachments: [attachment(F(4), F(3))],
  });
  const r = plan(f);
  assert.equal(r.tasks.length, 1);
  assert.deepEqual(r.tasks[0].labelIds, []);
  assert.deepEqual(r.tasks[0].assigneeIds, []);
  assert.deepEqual(r.attachments, []);
});

test('ohne opts.uuid werden zufällige UUIDs vergeben', () => {
  const r = planImport(fullFile(), board(), {});
  assert.equal(new Set(recordIds(r)).size, 9);
});

test('nameKey: trim und NFC, Vergleich über den Collator ohne Groß-/Kleinschreibung', () => {
  const collator = new Intl.Collator('de', { sensitivity: 'base' });
  assert.equal(collator.compare(nameKey('  Ärger '), nameKey('ärger')), 0);
  assert.equal(nameKey('A\u0308rger'), 'Ärger');
});
