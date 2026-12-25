import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toRow, fromRow, COLUMNS, RESERVED_META_KEYS, findIllFormedField } from '../db/mappers.mjs';

const ID = '11111111-1111-4111-8111-111111111111';
const ID2 = '22222222-2222-4222-8222-222222222222';
const ID3 = '33333333-3333-4333-8333-333333333333';
const TS = '2026-12-31T23:59:59.999Z';

/** Simuliert die DB-Typen: Zeitstempel als Date. */
const dbTypes = (row) => ({
  ...row,
  created_at: new Date(row.created_at),
  updated_at: new Date(row.updated_at),
});

const task = (over = {}) => ({
  id: ID,
  title: 'T',
  description: '',
  columnId: ID2,
  order: 'a0',
  priority: 'medium',
  dueDate: null,
  archived: false,
  labelIds: [],
  assigneeIds: [],
  subtasks: [],
  version: 1,
  createdAt: TS,
  updatedAt: TS,
  ...over,
});

test('tasks: Round-Trip inklusive dueDate-Grenzen, Reihenfolge, subtasks', () => {
  for (const dueDate of ['0100-03-05', '9999-12-31', null]) {
    const t = task({
      dueDate,
      labelIds: [ID3, ID, ID2],
      assigneeIds: [ID2, ID],
      subtasks: [{ id: ID, title: 'x', done: true }],
    });
    assert.deepEqual(fromRow('tasks', dbTypes(toRow('tasks', t))), t);
  }
  const leer = task();
  assert.deepEqual(fromRow('tasks', dbTypes(toRow('tasks', leer))), leer);
});

test('Zeitstempel: Date wird ms-genau zu ISO-String', () => {
  const r = fromRow('labels', { id: ID, name: 'n', color: 'red', version: 2, created_at: new Date(TS), updated_at: new Date(TS) });
  assert.equal(r.createdAt, '2026-12-31T23:59:59.999Z');
  assert.equal(r.updatedAt, '2026-12-31T23:59:59.999Z');
});

test('columns: wipLimit null und 99, isDone boolean', () => {
  for (const wipLimit of [null, 99]) {
    for (const isDone of [true, false]) {
      const c = { id: ID, title: 'C', order: 'a0', isDone, wipLimit, version: 1, createdAt: TS, updatedAt: TS };
      const row = toRow('columns', c);
      assert.equal(row.sort_key, 'a0');
      assert.deepEqual(fromRow('columns', dbTypes(row)), c);
    }
  }
});

test('contacts: leere email/phone bleiben leer', () => {
  const c = { id: ID, name: 'N', email: '', phone: '', version: 1, createdAt: TS, updatedAt: TS };
  assert.deepEqual(fromRow('contacts', dbTypes(toRow('contacts', c))), c);
});

test('labels: Round-Trip', () => {
  const l = { id: ID, name: 'L', color: 'blue', version: 3, createdAt: TS, updatedAt: TS };
  assert.deepEqual(fromRow('labels', dbTypes(toRow('labels', l))), l);
});

test('attachments: Blob mit gleichen Bytes, type, size; toRow ohne blob', async () => {
  const bytes = Uint8Array.from([1, 2, 3, 250, 0, 7]);
  const a = {
    id: ID, taskId: ID2, name: 'a.png', type: 'image/png', size: bytes.length,
    blob: new Blob([bytes], { type: 'image/png' }), version: 1, createdAt: TS, updatedAt: TS,
  };
  const row = toRow('attachments', a);
  assert.ok(!('blob' in row));
  assert.equal(row.task_id, ID2);
  const back = fromRow('attachments', { ...dbTypes(row), data: Buffer.from(bytes) });
  assert.equal(back.type, 'image/png');
  assert.equal(back.size, bytes.length);
  assert.ok(back.blob instanceof Blob);
  assert.equal(back.blob.type, 'image/png');
  assert.deepEqual(new Uint8Array(await back.blob.arrayBuffer()), bytes);
});

test('keine Zusatzfelder: Schlüsselmenge entspricht dem Record', () => {
  const t = task();
  assert.deepEqual(Object.keys(fromRow('tasks', dbTypes(toRow('tasks', t)))).sort(), Object.keys(t).sort());
  const extra = { ...dbTypes(toRow('tasks', t)), sort_key: 'zz', data: 1 };
  assert.ok(!('sort_key' in fromRow('tasks', extra)));
  assert.ok(!('data' in fromRow('tasks', extra)));
});

test('meta: { key, value } durchgereicht', () => {
  assert.deepEqual(fromRow('meta', { key: 'k', value: { a: [1, null] } }), { key: 'k', value: { a: [1, null] } });
  assert.deepEqual(toRow('meta', { key: 'k', value: 5 }), { key: 'k', value: 5 });
});

test('unbekannter Store wirft', () => {
  assert.throws(() => toRow('nope', {}), /unknown store/);
  assert.throws(() => fromRow('nope', {}), /unknown store/);
});

test('COLUMNS und RESERVED_META_KEYS', () => {
  assert.deepEqual(RESERVED_META_KEYS, ['schema_origin']);
  assert.ok(Object.isFrozen(COLUMNS));
  assert.ok(!COLUMNS.attachments.includes('data'));
  assert.deepEqual(COLUMNS.attachments, ['id', 'task_id', 'name', 'type', 'size', 'version', 'created_at', 'updated_at']);
});

test('findIllFormedField erkennt ungepaarte Surrogate in Feldern, Arrays und Objekten (WR-05)', () => {
  assert.equal(findIllFormedField({ id: ID, title: 'ok \u{1F600}', subtasks: [{ title: 'x' }] }), null);
  assert.equal(findIllFormedField({ id: ID, title: 'a\ud800b' }), 'title');
  assert.equal(findIllFormedField({ id: ID, title: 'T', subtasks: [{ id: ID2, title: '\udc00', done: false }] }), 'subtasks');
  assert.equal(findIllFormedField({ key: 'k', value: { nested: ['\ud83d'] } }), 'value');
  assert.equal(findIllFormedField({ key: 'k', value: { ['\ud800']: 1 } }), 'value');
  assert.equal(findIllFormedField({ key: 'k\ud800', value: 1 }), 'key');
  assert.equal(findIllFormedField({ id: ID, blob: new Blob(['x']) }), null);
  assert.equal(findIllFormedField(null), null);
});
