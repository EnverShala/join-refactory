import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeText, emptyFilter, isFilterActive, matches, parseQuery, serializeQuery,
} from '../../src/board/filter.js';

const now = new Date(2026, 11, 23, 0, 5);
const U1 = '11111111-1111-4111-8111-111111111111';
const U2 = '22222222-2222-4222-8222-222222222222';
const base = {
  id: U1, title: 'Ärger beheben', description: 'Übersicht prüfen', priority: 'urgent',
  dueDate: null, columnId: U2, assigneeIds: [], labelIds: [],
};
const f = (o) => ({ ...emptyFilter(), ...o });

test('normalizeText', () => {
  assert.equal(normalizeText('Ärger ÜBER'), 'arger uber');
  assert.equal(normalizeText('  X '), 'x');
});

test('leerer Filter trifft alles und ist inaktiv', () => {
  assert.equal(matches(base, emptyFilter(), { now }), true);
  assert.equal(isFilterActive(emptyFilter()), false);
  assert.equal(isFilterActive(f({ column: U1 })), false);
  assert.equal(isFilterActive(f({ q: 'a' })), true);
});

test('Suche in Titel oder Beschreibung, diakritikfrei', () => {
  assert.equal(matches(base, f({ q: 'arger' }), { now }), true);
  assert.equal(matches(base, f({ q: 'UBERSICHT' }), { now }), true);
  assert.equal(matches(base, f({ q: 'nix' }), { now }), false);
});

test('Priorität ODER innerhalb', () => {
  assert.equal(matches(base, f({ priority: ['urgent', 'low'] }), { now }), true);
  assert.equal(matches(base, f({ priority: ['low'] }), { now }), false);
});

test('Zuweisung inklusive none', () => {
  assert.equal(matches(base, f({ assignee: ['none'] }), { now }), true);
  const t = { ...base, assigneeIds: [U1] };
  assert.equal(matches(t, f({ assignee: ['none'] }), { now }), false);
  assert.equal(matches(t, f({ assignee: ['none', U1] }), { now }), true);
});

test('Label ODER, Kategorien UND', () => {
  const t = { ...base, labelIds: [U1] };
  assert.equal(matches(t, f({ label: [U1, U2] }), { now }), true);
  assert.equal(matches(t, f({ label: [U1], priority: ['low'] }), { now }), false);
});

test('Fälligkeit', () => {
  const od = { ...base, dueDate: '2026-12-22' };
  assert.equal(matches(od, f({ due: 'overdue' }), { now }), true);
  assert.equal(matches(od, f({ due: 'overdue' }), { now, doneIds: new Set([U2]) }), false);
  assert.equal(matches({ ...base, dueDate: '2026-12-23' }, f({ due: 'today' }), { now }), true);
  assert.equal(matches({ ...base, dueDate: '2026-12-29' }, f({ due: 'week' }), { now }), true);
  assert.equal(matches({ ...base, dueDate: '2026-12-30' }, f({ due: 'week' }), { now }), false);
  assert.equal(matches(base, f({ due: 'none' }), { now }), true);
  assert.equal(matches(od, f({ due: 'none' }), { now }), false);
});

test('parseQuery verwirft Ungültiges', () => {
  const r = parseQuery(`?q=abc&priority=urgent,foo&due=week&label=${U1},kaputt&assignee=none,<script>`);
  assert.deepEqual(r.priority, ['urgent']);
  assert.deepEqual(r.label, [U1]);
  assert.deepEqual(r.assignee, ['none']);
  assert.equal(r.due, 'week');
  assert.equal(r.q, 'abc');
});

test('parseQuery: q gekürzt, due einfach, column UUID, Duplikate', () => {
  assert.equal(parseQuery(`?q=${'a'.repeat(150)}`).q.length, 100);
  assert.equal(parseQuery('?due=foo,today,week').due, 'today');
  assert.equal(parseQuery('?column=x').column, '');
  assert.equal(parseQuery(`?column=${U1}`).column, U1);
  assert.deepEqual(parseQuery('?priority=low,low').priority, ['low']);
  assert.equal(parseQuery('?due=<script>').due, '');
});

test('serializeQuery erhält fremde Parameter', () => {
  const s = serializeQuery(f({ priority: ['urgent', 'low'], q: 'x' }), `?task=${U1}&q=alt&column=${U2}`);
  const p = new URLSearchParams(s);
  assert.equal(p.get('task'), U1);
  assert.equal(p.get('column'), U2);
  assert.equal(p.get('q'), 'x');
  assert.equal(p.get('priority'), 'urgent,low');
});

test('serializeQuery leer', () => {
  assert.equal(serializeQuery(emptyFilter(), ''), '');
  assert.equal(serializeQuery(emptyFilter(), '?q=alt&due=week'), '');
  assert.equal(serializeQuery(emptyFilter(), '?new=1'), '?new=1');
});
