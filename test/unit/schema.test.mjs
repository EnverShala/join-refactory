import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ENTITIES, STORE_DEFS, LIMITS, createId, isUuid, normalizeCreate, normalizePatch, validateRecord,
} from '../../src/data/schema.js';

const COL = '3f1c1a52-2a4e-4c3b-9d0f-1a2b3c4d5e6f';
const NOW = '2026-12-22T10:00:00.000Z';

/** @param {() => unknown} fn */
function fieldsOf(fn) {
  try { fn(); } catch (e) {
    assert.equal(e.code, 'VALIDATION');
    return e.fields;
  }
  assert.fail('ValidationError erwartet');
}

test('createId liefert eindeutige UUIDs', () => {
  const ids = new Set(Array.from({ length: 100 }, createId));
  assert.equal(ids.size, 100);
  for (const id of ids) assert.ok(isUuid(id));
});

test('createId-Fallback ohne randomUUID liefert UUID-v4', () => {
  const c = globalThis.crypto;
  const orig = c.randomUUID;
  Object.defineProperty(c, 'randomUUID', { value: undefined, configurable: true, writable: true });
  try {
    for (let i = 0; i < 20; i++) {
      const id = createId();
      assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    }
  } finally {
    Object.defineProperty(c, 'randomUUID', { value: orig, configurable: true, writable: true });
  }
});

test('STORE_DEFS deckt alle Entitäten plus meta ab', () => {
  for (const e of ENTITIES) assert.ok(STORE_DEFS[e]);
  assert.ok(STORE_DEFS.meta);
  assert.equal(STORE_DEFS.tasks.indexes[0].name, 'byColumn');
  assert.equal(STORE_DEFS.columns.indexes[0].name, 'byOrder');
  assert.equal(STORE_DEFS.attachments.indexes[0].name, 'byTask');
});

test('normalizeCreate tasks: Defaults und Trim', () => {
  const t = normalizeCreate('tasks', { title: '  A  ', columnId: COL });
  assert.deepEqual(t, {
    title: 'A', columnId: COL, description: '', priority: 'medium', dueDate: null,
    labelIds: [], assigneeIds: [], subtasks: [], archived: false,
  });
});

test('normalizeCreate: Pflicht, Länge, Enum, Datum, unbekanntes Feld', () => {
  assert.deepEqual(fieldsOf(() => normalizeCreate('tasks', { title: '', columnId: COL })), [{ field: 'title', code: 'required' }]);
  assert.equal(fieldsOf(() => normalizeCreate('tasks', { title: 'x'.repeat(121), columnId: COL }))[0].code, 'too_long');
  assert.equal(fieldsOf(() => normalizeCreate('tasks', { title: 'a', columnId: COL, priority: 'high' }))[0].code, 'enum');
  assert.equal(fieldsOf(() => normalizeCreate('tasks', { title: 'a', columnId: COL, dueDate: '2026-13-01' }))[0].code, 'invalid');
  assert.deepEqual(fieldsOf(() => normalizeCreate('tasks', { title: 'a', columnId: COL, foo: 1 })), [{ field: 'foo', code: 'unknown_field' }]);
});

test('normalizeCreate: __proto__ aus JSON ist unknown_field, keine Pollution', () => {
  const evil = JSON.parse(`{"__proto__":{"x":1},"title":"a","columnId":"${COL}"}`);
  const f = fieldsOf(() => normalizeCreate('tasks', evil));
  assert.deepEqual(f, [{ field: '__proto__', code: 'unknown_field' }]);
  assert.equal(({}).x, undefined);
});

test('normalizeCreate: nur einfache Objekte', () => {
  assert.deepEqual(fieldsOf(() => normalizeCreate('tasks', [])), [{ field: '_', code: 'type' }]);
  assert.deepEqual(fieldsOf(() => normalizeCreate('tasks', new Map())), [{ field: '_', code: 'type' }]);
});

test('Fehler werden gesammelt', () => {
  const f = fieldsOf(() => normalizeCreate('tasks', { title: '', columnId: COL, priority: 'x' }));
  assert.equal(f.length, 2);
});

test('Subtasks: UUID-Vergabe, Standard done, Limit', () => {
  const t = normalizeCreate('tasks', { title: 'a', columnId: COL, subtasks: [{ title: 'S' }] });
  assert.ok(isUuid(t.subtasks[0].id));
  assert.equal(t.subtasks[0].done, false);
  const many = Array.from({ length: 51 }, () => ({ title: 's' }));
  assert.equal(fieldsOf(() => normalizeCreate('tasks', { title: 'a', columnId: COL, subtasks: many }))[0].code, 'too_many');
});

test('normalizePatch: version Pflicht, Whitelist', () => {
  assert.deepEqual(fieldsOf(() => normalizePatch('tasks', { title: 'B' })), [{ field: 'version', code: 'required' }]);
  assert.deepEqual(normalizePatch('tasks', { title: 'B', version: 1 }), { version: 1, changes: { title: 'B' } });
  for (const k of ['id', 'createdAt', 'updatedAt', 'order', 'columnId']) {
    const f = fieldsOf(() => normalizePatch('tasks', { version: 1, [k]: 'x' }));
    assert.equal(f[0].field, k);
    assert.equal(f[0].code, 'invalid');
  }
  assert.equal(fieldsOf(() => normalizePatch('tasks', { version: 1, foo: 1 }))[0].code, 'unknown_field');
});

test('Attachments: Typ, Größe, SVG abgelehnt', () => {
  const ok = normalizeCreate('attachments', { taskId: COL, name: 'a.png', blob: new Blob(['x'], { type: 'image/png' }) });
  assert.equal(ok.type, 'image/png');
  assert.equal(ok.size, 1);
  assert.equal(fieldsOf(() => normalizeCreate('attachments', { taskId: COL, name: 'a.svg', blob: new Blob(['<svg/>'], { type: 'image/svg+xml' }) }))[0].code, 'enum');
  const big = new Blob([new Uint8Array(LIMITS.attachmentBytes + 1)], { type: 'image/png' });
  assert.equal(fieldsOf(() => normalizeCreate('attachments', { taskId: COL, name: 'a.png', blob: big }))[0].code, 'too_long');
});

test('Labels, Kontakte, Spalten: Eingaben', () => {
  assert.equal(normalizeCreate('labels', { name: 'Bug' }).color, 'cyan');
  assert.equal(fieldsOf(() => normalizeCreate('labels', { name: 'Bug', color: 'pink2' }))[0].code, 'enum');
  assert.equal(fieldsOf(() => normalizeCreate('contacts', { name: 'A', email: 'nope' }))[0].code, 'invalid');
  assert.equal(normalizeCreate('contacts', { name: 'A', email: '', phone: '+49 (30) 123-4' }).phone, '+49 (30) 123-4');
  assert.equal(fieldsOf(() => normalizeCreate('columns', { title: 'X', wipLimit: 100 }))[0].code, 'invalid');
  assert.equal(normalizeCreate('columns', { title: 'X' }).wipLimit, null);
});

test('validateRecord columns', () => {
  const rec = { id: COL, title: 'X', order: 'a0', isDone: false, wipLimit: null, version: 2, createdAt: NOW, updatedAt: NOW };
  assert.deepEqual(validateRecord('columns', rec), rec);
  const noVersion = { ...rec };
  delete noVersion.version;
  assert.ok(fieldsOf(() => validateRecord('columns', noVersion)).some((f) => f.field === 'version'));
  assert.ok(fieldsOf(() => validateRecord('columns', { ...rec, order: '' })).some((f) => f.field === 'order'));
  assert.ok(fieldsOf(() => validateRecord('columns', { ...rec, createdAt: 'gestern' })).some((f) => f.field === 'createdAt'));
});

test('version: Obergrenze LIMITS.version in record und patch', () => {
  const rec = { id: COL, title: 'X', order: 'a0', isDone: false, wipLimit: null, version: LIMITS.version, createdAt: NOW, updatedAt: NOW };
  assert.equal(validateRecord('columns', rec).version, LIMITS.version);
  assert.deepEqual(fieldsOf(() => validateRecord('columns', { ...rec, version: 2147483647 })), [{ field: 'version', code: 'invalid' }]);
  assert.deepEqual(fieldsOf(() => normalizePatch('tasks', { title: 'B', version: LIMITS.version + 1 })), [{ field: 'version', code: 'invalid' }]);
});

test('validateRecord: order muss für keyBetween gültig sein (sonst VALIDATION statt generischem Error)', () => {
  const rec = { id: COL, title: 'X', isDone: false, wipLimit: null, version: 1, createdAt: NOW, updatedAt: NOW };
  for (const order of ['0', 'A', 'b', 'a10', 'A' + '0'.repeat(26)]) {
    assert.deepEqual(fieldsOf(() => validateRecord('columns', { ...rec, order })), [{ field: 'order', code: 'invalid' }], order);
  }
  for (const order of ['a0', 'a5', 'Zz', 'b00V']) assert.equal(validateRecord('columns', { ...rec, order }).order, order);
});

test('Subtasks: doppelte IDs sind duplicate, neue IDs kommen aus der injizierten uuid', () => {
  const X = '00000000-0000-4000-8000-0000000000aa';
  const dup = [{ id: X, title: 'a' }, { id: X, title: 'b' }];
  assert.deepEqual(fieldsOf(() => normalizeCreate('tasks', { title: 'a', columnId: COL, subtasks: dup })), [{ field: 'subtasks', code: 'duplicate' }]);
  assert.deepEqual(fieldsOf(() => normalizePatch('tasks', { subtasks: dup, version: 1 })), [{ field: 'subtasks', code: 'duplicate' }]);
  let n = 0;
  const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
  const t = normalizeCreate('tasks', { title: 'a', columnId: COL, subtasks: [{ title: 'S' }, { id: X, title: 'T' }] }, { uuid });
  assert.deepEqual(t.subtasks.map((x) => x.id), ['00000000-0000-4000-8000-000000000001', X]);
  const p = normalizePatch('tasks', { subtasks: [{ title: 'U' }], version: 1 }, { uuid });
  assert.equal(p.changes.subtasks[0].id, '00000000-0000-4000-8000-000000000002');
});
