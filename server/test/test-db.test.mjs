import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assertSafeTestTarget, createTestDb, dbSkipReason, probeDb, readDotEnvDatabaseUrl, TEST_DATABASE_URL } from './helpers/test-db.mjs';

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

test('WR-06: Loopback-Aliase gelten als derselbe Host', () => {
  const name = 'join_0a1b2c3d_test';
  for (const dev of ['localhost', '127.0.0.1', '[::1]']) {
    for (const test of ['localhost', '127.0.0.1', '[::1]']) {
      const env = { DATABASE_URL: `postgres://join:x@${dev}:55433/join` };
      assert.throws(() => assertSafeTestTarget(`postgres://a:b@${test}:55433/postgres`, name, env), /Dev-Datenbank/, `${dev} vs ${test}`);
    }
  }
});

test('WR-06: Dev-Port 55432 ist nie Testziel, auch ohne DATABASE_URL', () => {
  for (const host of ['127.0.0.1', 'localhost', '[::1]']) {
    assert.throws(() => assertSafeTestTarget(`postgres://a:b@${host}:55432/postgres`, 'join_0a1b2c3d_test', {}), /Dev-Port 55432/);
  }
});

test('WR-06: readDotEnvDatabaseUrl liest DATABASE_URL aus einer .env und wirft nie', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dotenv-'));
  try {
    const f = join(dir, '.env');
    writeFileSync(f, '# Kommentar\r\nPOSTGRES_USER=join\r\nDATABASE_URL="postgres://join:x@localhost:55432/join"\r\n');
    assert.equal(readDotEnvDatabaseUrl(f), 'postgres://join:x@localhost:55432/join');
    writeFileSync(f, 'PORT=1\n');
    assert.equal(readDotEnvDatabaseUrl(f), undefined);
    assert.equal(readDotEnvDatabaseUrl(join(dir, 'fehlt.env')), undefined);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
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

const serverDir = fileURLToPath(new URL('..', import.meta.url));
const DEAD = 'postgres://x:y@127.0.0.1:9/postgres';

// NODE_TEST_CONTEXT entfernen, sonst meldet das Kind ueber das interne Protokoll statt auf stdout
function childEnv(extra) {
  const env = { ...process.env, ...extra };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

function runChild(extra) {
  return spawnSync(process.execPath, ['--test', '--test-reporter=spec', 'test/migrate.db.test.mjs'], {
    cwd: serverDir,
    env: childEnv(extra),
    encoding: 'utf8',
  });
}

test('Ohne Test-Postgres: DB-Tests werden übersprungen, Exit 0', () => {
  const r = runChild({ TEST_DATABASE_URL: DEAD, REQUIRE_DB: '' });
  const out = `${r.stdout}\n${r.stderr}`;
  assert.equal(r.status, 0, out);
  assert.match(out, /Test-Postgres nicht erreichbar/, out);
});

test('Mit REQUIRE_DB=1 schlägt der Lauf ohne Test-Postgres fehl', () => {
  const r = runChild({ TEST_DATABASE_URL: DEAD, REQUIRE_DB: '1' });
  assert.notEqual(r.status, 0, `${r.stdout}\n${r.stderr}`);
});
