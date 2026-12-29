import { after, afterEach, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PgEngine } from '../db/pg-engine.mjs';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';
import { makeRepoFactory, resetDb } from './helpers/pg-repo.mjs';

const TS = '2026-01-02T03:04:05.678Z';
const att = (taskId, o = {}) => ({
  id: randomUUID(), taskId, name: 'a.png', type: 'image/png', size: 3,
  blob: new Blob([Uint8Array.from([1, 2, 3])], { type: 'image/png' }), version: 1, createdAt: TS, updatedAt: TS, ...o,
});
const col = (o = {}) => ({
  id: randomUUID(), title: 'C', order: 'a0', isDone: false, wipLimit: null, version: 1, createdAt: TS, updatedAt: TS, ...o,
});

describe('change_log gegen Postgres (SC3)', { skip: await dbSkipReason() }, () => {
  let db;
  let sql;
  let factory;
  before(async () => {
    db = await createTestDb();
    sql = db.sql;
    factory = makeRepoFactory(sql);
  });
  after(async () => {
    await db?.drop();
  });
  beforeEach(() => resetDb(sql));
  afterEach(() => factory.closeAll());

  const log = () => sql`select seq::int as seq, entity, id, op, by from change_log order by seq`;
  const strictlyAscending = (rows) => rows.every((r, i) => i === 0 || rows[i - 1].seq < r.seq);

  test('columns create, update, delete: op i/u/d, seq aufsteigend, Urheber inst-a', async () => {
    const repo = factory.create({ by: 'inst-a' });
    const c = await repo.columns.create({ title: 'A' });
    const u = await repo.columns.update(c.id, { title: 'B', version: c.version });
    await repo.columns.delete(c.id, { version: u.version });
    const rows = (await log()).filter((r) => r.entity === 'columns' && r.id === c.id);
    assert.deepEqual(rows.map((r) => r.op), ['i', 'u', 'd']);
    assert.ok(strictlyAscending(rows));
    assert.ok(rows.every((r) => r.by === 'inst-a'));
  });

  test('Upsert desselben Records zweimal: genau eine i und eine u', async () => {
    const engine = new PgEngine(sql, { by: 'inst-a' });
    const c = col();
    for (let i = 0; i < 2; i++) await engine.tx(['columns'], 'readwrite', (s) => s.columns.put(c));
    assert.deepEqual((await log()).map((r) => r.op), ['i', 'u']);
  });

  test('Kaskade Kontakt: tasks u dann contacts d, zusammenhängend, beide by inst-a', async () => {
    const repo = factory.create({ by: 'inst-a' });
    const c = await repo.columns.create({ title: 'C' });
    const k = await repo.contacts.create({ name: 'Kai' });
    const t = await repo.tasks.create({ title: 'T', columnId: c.id, assigneeIds: [k.id] });
    await sql`truncate change_log restart identity`;
    await repo.contacts.delete(k.id, { version: k.version });
    const rows = await log();
    assert.deepEqual(rows.map((r) => [r.entity, r.op, r.id]), [['tasks', 'u', t.id], ['contacts', 'd', k.id]]);
    assert.ok(rows.every((r) => r.by === 'inst-a'));
    assert.equal(rows[1].seq, rows[0].seq + 1);
  });

  test('Kaskade Task: attachments d und tasks d, nie attachment_blobs', async () => {
    const repo = factory.create({ by: 'inst-a' });
    const engine = new PgEngine(sql, { by: 'inst-a' });
    const c = await repo.columns.create({ title: 'C' });
    const t = await repo.tasks.create({ title: 'T', columnId: c.id });
    const a = att(t.id);
    await engine.tx(['attachments'], 'readwrite', (s) => s.attachments.put(a));
    assert.equal((await sql`select count(*)::int as n from attachment_blobs`)[0].n, 1);
    await sql`truncate change_log restart identity`;
    await repo.tasks.delete(t.id, { version: t.version });
    const rows = await log();
    assert.deepEqual(rows.map((r) => [r.entity, r.op]).sort(), [['attachments', 'd'], ['tasks', 'd']]);
    assert.ok(!rows.some((r) => r.entity === 'attachment_blobs'));
    assert.equal((await sql`select count(*)::int as n from attachment_blobs`)[0].n, 0);
    const all = await sql`select 1 from change_log where entity = 'attachment_blobs'`;
    assert.equal(all.length, 0);
  });

  test('Label löschen mit Task-Referenz: tasks u und labels d', async () => {
    const repo = factory.create({ by: 'inst-a' });
    const c = await repo.columns.create({ title: 'C' });
    const l = await repo.labels.create({ name: 'L' });
    const t = await repo.tasks.create({ title: 'T', columnId: c.id, labelIds: [l.id] });
    await sql`truncate change_log restart identity`;
    await repo.labels.delete(l.id, { version: l.version });
    assert.deepEqual((await log()).map((r) => [r.entity, r.op, r.id]), [['tasks', 'u', t.id], ['labels', 'd', l.id]]);
  });

  test('by-Isolation auf dem Pool: Tx ohne by nach Tx mit by protokolliert null', async () => {
    const noBy = new PgEngine(sql);
    const withBy = new PgEngine(sql, { by: 'x' });
    await noBy.tx(['columns'], 'readwrite', (s) => s.columns.put(col()));
    await withBy.tx(['columns'], 'readwrite', (s) => s.columns.put(col()));
    await noBy.tx(['columns'], 'readwrite', (s) => s.columns.put(col()));
    assert.deepEqual((await log()).map((r) => r.by), [null, 'x', null]);
  });

  test('by mit 100 Zeichen wird auf 64 gekürzt', async () => {
    const long = 'z'.repeat(100);
    await new PgEngine(sql, { by: long }).tx(['columns'], 'readwrite', (s) => s.columns.put(col()));
    assert.equal((await log())[0].by, long.slice(0, 64));
  });

  test('Rollback schreibt nichts ins change_log', async () => {
    const engine = new PgEngine(sql, { by: 'inst-a' });
    await assert.rejects(() =>
      engine.tx(['columns'], 'readwrite', async (s) => {
        await s.columns.put(col());
        throw new Error('abbruch');
      }),
    );
    assert.equal((await log()).length, 0);
  });

  test('Lock-Invariante: 6 parallele Transaktionen bilden zusammenhängende seq-Blöcke je by', async () => {
    await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        new PgEngine(sql, { by: `w${i}` }).tx(['columns'], 'readwrite', async (s) => {
          const c = col({ order: `a${i}` });
          await s.columns.put(c);
          await s.columns.put({ ...c, title: 'neu', version: 2 });
          await s.columns.put(col({ order: `b${i}` }));
        }),
      ),
    );
    const rows = await log();
    assert.equal(rows.length, 18);
    assert.ok(strictlyAscending(rows));
    for (let i = 0; i < 6; i++) {
      const mine = rows.filter((r) => r.by === `w${i}`);
      assert.equal(mine.length, 3);
      assert.equal(mine.at(-1).seq - mine[0].seq, mine.length - 1, `Block w${i} verschränkt`);
    }
  });

  test('Datensparsamkeit: change_log hat genau seq, entity, id, op, by, at, parent (nur Ids, keine Inhalte)', async () => {
    const cols = await sql`select column_name from information_schema.columns
      where table_name = 'change_log' and table_schema = current_schema() order by column_name`;
    assert.deepEqual(cols.map((c) => c.column_name), ['at', 'by', 'entity', 'id', 'op', 'parent', 'seq']);
  });

  test('meta-Änderungen (clearAll) erzeugen keine meta-Zeilen', async () => {
    const repo = factory.create({ by: 'inst-a' });
    await repo.clearAll();
    await new PgEngine(sql, { by: 'inst-a' }).tx(['meta'], 'readwrite', (s) => s.meta.put({ key: 'foo', value: 1 }));
    assert.ok(!(await log()).some((r) => r.entity === 'meta'));
  });
});
