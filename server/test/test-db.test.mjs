import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import postgres from 'postgres';
import { assertSafeTestTarget, createTestDb, dbSkipReason, probeDb, TEST_DATABASE_URL } from './helpers/test-db.mjs';

const OK_URL = 'postgres://a:b@127.0.0.1:55433/postgres';

test('assertSafeTestTarget lehnt Nicht-Loopback-Host ab', () => {
  assert.throws(() => assertSafeTestTarget('postgres://a:b@10.0.0.5:5432/postgres', 'join_0a1b2c3d_test', {}), /Loopback/);
});

test('assertSafeTestTarget lehnt Namen ohne _test-Muster ab', () => {
  assert.throws(() => assertSafeTestTarget(OK_URL, 'join', {}), /_test/);
  assert.throws(() => assertSafeTestTarget(OK_URL, 'join_prod', {}), /_test/);
});

test('assertSafeTestTarget lehnt Ziel gleich DATABASE_URL ab', () => {
  const env = { DATABASE_URL: 'postgres://join:x@127.0.0.1:55433/join' };
  assert.throws(() => assertSafeTestTarget(OK_URL, 'join_0a1b2c3d_test', env), /Dev-Datenbank/);
});

test('assertSafeTestTarget akzeptiert sicheres Ziel', () => {
  assert.doesNotThrow(() => assertSafeTestTarget(OK_URL, 'join_0a1b2c3d_test', {}));
});

test('probeDb liefert false bei unerreichbarem Port und wirft nie', async () => {
  assert.equal(await probeDb('postgres://x:y@127.0.0.1:9/postgres'), false);
});

describe('createTestDb gegen Postgres', { skip: await dbSkipReason() }, () => {
  test('legt migrierte DB an und entfernt sie restlos', async () => {
    const db = await createTestDb();
    const [row] = await db.sql`select value from meta where key = 'schema_origin'`;
    assert.equal(row.value, 'join-v2');
    await db.drop();
    const admin = postgres(TEST_DATABASE_URL, { max: 1 });
    try {
      const rows = await admin`select 1 from pg_database where datname = ${db.name}`;
      assert.equal(rows.length, 0);
    } finally {
      await admin.end();
    }
  });
});
