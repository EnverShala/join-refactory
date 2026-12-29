import { describe, test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runMigrations, MIGRATIONS_DIR } from '../db/migrate.mjs';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';

const skip = await dbSkipReason();

describe('Migrationsrunner gegen Postgres', { skip }, () => {
  let db;
  let dir;

  beforeEach(async () => {
    db = await createTestDb({ migrate: false });
    dir = mkdtempSync(join(tmpdir(), 'migr-db-'));
  });

  afterEach(async () => {
    await db.drop();
    rmSync(dir, { recursive: true, force: true });
  });

  const put = (name, text) => writeFileSync(join(dir, name), text);

  test('Idempotenz: zweiter Lauf ändert nichts', async () => {
    put('0001_a.sql', 'create table t (a int);');
    const first = await runMigrations(db.sql, dir);
    assert.deepEqual(first.applied, ['0001_a.sql']);
    const second = await runMigrations(db.sql, dir);
    assert.deepEqual(second.applied, []);
    assert.deepEqual(second.skipped, ['0001_a.sql']);
    const [{ count }] = await db.sql`select count(*)::int as count from schema_migrations`;
    assert.equal(count, 1);
  });

  test('Drift: geänderte angewandte Migration wird abgelehnt', async () => {
    put('0001_a.sql', 'create table t (a int);');
    await runMigrations(db.sql, dir);
    put('0001_a.sql', 'create table t (a int, b int);');
    await assert.rejects(runMigrations(db.sql, dir), /Checksumme geändert/);
    const cols = await db.sql`select column_name from information_schema.columns where table_name = 't'`;
    assert.deepEqual(cols.map((c) => c.column_name), ['a']);
  });

  test('Fehlende Datei wird erkannt', async () => {
    put('0001_a.sql', 'create table t (a int);');
    put('0002_b.sql', 'create table u (a int);');
    await runMigrations(db.sql, dir);
    rmSync(join(dir, '0002_b.sql'));
    await assert.rejects(runMigrations(db.sql, dir), /fehlt im Verzeichnis/);
  });

  test('Rollback: fehlerhafte Migration hinterlässt nichts', async () => {
    put('0001_a.sql', 'create table t (a int);');
    put('0002_b.sql', 'create table ok_teil (a int); select 1/0;');
    await assert.rejects(runMigrations(db.sql, dir), /0002_b\.sql fehlgeschlagen/);
    const [{ reg }] = await db.sql`select to_regclass('ok_teil') as reg`;
    assert.equal(reg, null);
    const rows = await db.sql`select version from schema_migrations order by version`;
    assert.deepEqual(rows.map((r) => r.version), [1]);
  });

  test('Mehrere Statements in einer Datei (A1)', async () => {
    put('0001_a.sql', 'create table m1 (a int); create table m2 (a int); insert into m1 values (1);');
    await runMigrations(db.sql, dir);
    const [{ n }] = await db.sql`select count(*)::int as n from m1`;
    assert.equal(n, 1);
    const [{ reg }] = await db.sql`select to_regclass('m2') as reg`;
    assert.notEqual(reg, null);
  });

  test('Paralleler Doppellauf wendet jede Datei genau einmal an', async () => {
    put('0001_a.sql', 'create table p1 (a int);');
    put('0002_b.sql', 'create table p2 (a int);');
    const [r1, r2] = await Promise.all([runMigrations(db.sql, dir), runMigrations(db.sql, dir)]);
    assert.equal(r1.applied.length + r2.applied.length, 2);
    const [{ count }] = await db.sql`select count(*)::int as count from schema_migrations`;
    assert.equal(count, 2);
  });

  test('Echte Migrationen setzen schema_origin', async () => {
    await runMigrations(db.sql, MIGRATIONS_DIR);
    const [row] = await db.sql`select value from meta where key = 'schema_origin'`;
    assert.equal(row.value, 'join-v2');
  });

  test('0002: Entitäten, Trigger und columns_one_done vorhanden, zweiter Lauf idempotent', async () => {
    const first = await runMigrations(db.sql);
    assert.ok(first.applied.includes('0001_init.sql'));
    assert.ok(first.applied.includes('0002_entities.sql'));
    assert.ok(first.applied.includes('0006_undo.sql'));
    assert.ok(first.applied.includes('0007_undo_used.sql'));
    const second = await runMigrations(db.sql);
    assert.deepEqual(second.applied, []);

    const tables = await db.sql`select table_name from information_schema.tables where table_schema = current_schema()`;
    const names = tables.map((t) => t.table_name);
    for (const t of ['columns', 'labels', 'contacts', 'tasks', 'attachments', 'attachment_blobs', 'change_log', 'undo_log', 'undo_blobs']) {
      assert.ok(names.includes(t), `Tabelle ${t} fehlt`);
    }

    const trig = await db.sql`select tgname from pg_trigger where not tgisinternal order by tgname`;
    assert.deepEqual(
      trig.map((r) => r.tgname),
      ['attachments_log', 'columns_log', 'contacts_log', 'labels_log', 'tasks_log'],
    );

    const [con] = await db.sql`select condeferrable, condeferred from pg_constraint where conname = 'columns_one_done'`;
    assert.equal(con.condeferrable, true);
    assert.equal(con.condeferred, true);

    const [meta] = await db.sql`select value from meta where key = 'schema_origin'`;
    assert.equal(meta.value, 'join-v2');

    const [col] = await db.sql`select collation_name from information_schema.columns where table_name = 'columns' and column_name = 'sort_key' and table_schema = current_schema()`;
    assert.equal(col.collation_name, 'C');
  });

  test('0003: CHECK-Constraints für Anhangstyp, -größe, sort_key und Label-Farbe vorhanden (WR-06)', async () => {
    const first = await runMigrations(db.sql);
    assert.ok([...first.applied, ...first.skipped].includes('0003_invariants.sql'));
    const rows = await db.sql`select conname from pg_constraint where contype = 'c' and conname in
      ('attachments_type', 'attachments_size_max', 'columns_sort_key', 'tasks_sort_key', 'labels_color') order by conname`;
    assert.deepEqual(
      rows.map((r) => r.conname),
      ['attachments_size_max', 'attachments_type', 'columns_sort_key', 'labels_color', 'tasks_sort_key'],
    );
  });

  test('0004: CHECK-Constraint für die Blob-Bytes vorhanden (WR-02, Iteration 2)', async () => {
    const first = await runMigrations(db.sql);
    assert.ok([...first.applied, ...first.skipped].includes('0004_blob_size.sql'));
    const [con] = await db.sql`select pg_get_constraintdef(oid) as def from pg_constraint
      where contype = 'c' and conname = 'attachment_blobs_size_max'`;
    assert.match(con.def, /octet_length\(data\) <= 5242880/);
  });
});
