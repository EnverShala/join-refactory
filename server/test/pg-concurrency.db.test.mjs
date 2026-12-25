import { after, afterEach, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { PgEngine } from '../db/pg-engine.mjs';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';
import { makeRepoFactory, resetDb } from './helpers/pg-repo.mjs';

describe('Parallelität gegen Postgres (SC2)', { skip: await dbSkipReason() }, () => {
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

  const sortKeys = (columnId) =>
    sql`select id, sort_key from tasks where column_id = ${columnId} order by sort_key, id`;

  test('zwei Updates mit gleicher Version: genau ein Sieger, ein CONFLICT mit currentVersion', async () => {
    const a = factory.create({ by: 'a' });
    const b = factory.create({ by: 'b' });
    const column = await a.columns.create({ title: 'Spalte' });
    const t = await a.tasks.create({ title: 'Start', columnId: column.id });
    assert.equal(t.version, 1);

    const results = await Promise.allSettled([
      a.tasks.update(t.id, { title: 'von a', version: 1 }),
      b.tasks.update(t.id, { title: 'von b', version: 1 }),
    ]);
    const won = results.filter((r) => r.status === 'fulfilled');
    const lost = results.filter((r) => r.status === 'rejected');
    assert.equal(won.length, 1);
    assert.equal(lost.length, 1);
    assert.equal(won[0].value.version, 2);
    assert.equal(lost[0].reason.code, 'CONFLICT');
    assert.equal(lost[0].reason.currentVersion, 2);

    const [row] = await sql`select title, version from tasks where id = ${t.id}`;
    assert.equal(row.version, 2);
    assert.equal(row.title, won[0].value.title);
  });

  test('12 parallele moveTask: eindeutige aufsteigende sort_key, Reihenfolge folgt der Commit-Reihenfolge', async () => {
    const seeder = factory.create({ by: 'seed' });
    const c1 = await seeder.columns.create({ title: 'C1' });
    const c2 = await seeder.columns.create({ title: 'C2' });
    const first = await seeder.tasks.create({ title: 'first', columnId: c2.id });
    const movers = [];
    for (let i = 0; i < 12; i++) movers.push(await seeder.tasks.create({ title: `t${i}`, columnId: c1.id }));
    await sql`truncate change_log restart identity`;

    await Promise.all(
      movers.map((m, i) => factory.create({ by: `m${i}` }).moveTask(m.id, { columnId: c2.id, afterId: first.id })),
    );

    const rows = await sortKeys(c2.id);
    assert.equal(rows.length, 13);
    assert.equal(new Set(rows.map((r) => r.id)).size, 13);
    for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].sort_key < rows[i].sort_key, 'sort_key streng aufsteigend');
    assert.equal(rows[0].id, first.id);

    const log = await sql`select min(seq)::int as first_seq, by from change_log
      where entity = 'tasks' and op = 'u' group by by order by first_seq`;
    const commitOrder = log.map((r) => r.by);
    assert.equal(commitOrder.length, 12);
    const byOfTask = new Map(movers.map((m, i) => [m.id, `m${i}`]));
    // Jeder Move setzt direkt hinter `first`: der zuletzt committete steht vorn.
    const actual = rows.slice(1).map((r) => byOfTask.get(r.id));
    assert.deepEqual(actual, [...commitOrder].reverse());
  });

  test('10 parallele tasks.create: verschiedene sort_key, stabile Reihenfolge', async () => {
    const seeder = factory.create({ by: 'seed' });
    const column = await seeder.columns.create({ title: 'C' });
    await Promise.all(
      Array.from({ length: 10 }, (_, i) => factory.create({ by: `c${i}` }).tasks.create({ title: `n${i}`, columnId: column.id })),
    );
    const rows = await sortKeys(column.id);
    assert.equal(rows.length, 10);
    assert.equal(new Set(rows.map((r) => r.sort_key)).size, 10);
    const byColumn = () =>
      new PgEngine(sql, { by: 'read' }).tx(['tasks'], 'readonly', async (st) =>
        (await st.tasks.getAllByIndex('byColumn', column.id)).map((t) => t.id));
    const list1 = await byColumn();
    assert.deepEqual(list1, rows.map((r) => r.id));
    assert.deepEqual(await byColumn(), list1);
    const log = await sql`select count(*)::int as n from change_log where entity = 'tasks' and op = 'i'`;
    assert.equal(log[0].n, 10);
  });
});
