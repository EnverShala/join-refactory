import { randomBytes } from 'node:crypto';
import postgres from 'postgres';
import { createSql } from '../../db/pool.mjs';
import { runMigrations } from '../../db/migrate.mjs';

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgres://join_test:join_test@127.0.0.1:55433/postgres';

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const NAME_RE = /^join_[0-9a-f]{8}_test$/;
const onnotice = () => {};

/** Prüft Erreichbarkeit der Test-Postgres. Wirft nie. */
export async function probeDb(url = TEST_DATABASE_URL) {
  let sql;
  try {
    sql = postgres(url, { max: 1, connect_timeout: 2, onnotice });
    await sql`select 1`;
    return true;
  } catch {
    return false;
  } finally {
    if (sql) await sql.end({ timeout: 1 }).catch(() => {});
  }
}

/** false, wenn erreichbar; sonst Skip-Text. Mit REQUIRE_DB=1 wird stattdessen geworfen. */
export async function dbSkipReason() {
  if (await probeDb()) return false;
  if (process.env.REQUIRE_DB === '1') {
    throw new Error('REQUIRE_DB=1, aber Test-Postgres nicht erreichbar (npm run db:test:up)');
  }
  return 'Test-Postgres nicht erreichbar (npm run db:test:up); DB-Tests übersprungen';
}

function hostPort(url) {
  const u = new URL(url);
  return `${u.hostname}:${u.port || '5432'}`;
}

export function assertSafeTestTarget(adminUrl, dbName, env = process.env) {
  const host = new URL(adminUrl).hostname;
  if (!LOOPBACK.has(host)) throw new Error('Test-DB nur auf Loopback erlaubt');
  if (!NAME_RE.test(dbName)) throw new Error('Test-DB-Name muss auf _test enden');
  if (env.DATABASE_URL) {
    let dev = null;
    try {
      dev = hostPort(env.DATABASE_URL);
    } catch {
      // nicht parsebar: kein Abgleich möglich
    }
    if (dev && dev === hostPort(adminUrl)) {
      throw new Error('TEST_DATABASE_URL zeigt auf die Dev-Datenbank (DATABASE_URL)');
    }
  }
}

export async function createTestDb({ migrate = true } = {}) {
  const name = `join_${randomBytes(4).toString('hex')}_test`;
  assertSafeTestTarget(TEST_DATABASE_URL, name);
  const admin = postgres(TEST_DATABASE_URL, { max: 1, onnotice });
  const target = new URL(TEST_DATABASE_URL);
  target.pathname = `/${name}`;
  if (!/_test$/.test(target.pathname)) throw new Error('Test-DB-Name muss auf _test enden');
  await admin`create database ${admin(name)}`;
  const url = target.toString();
  const sql = createSql({ databaseUrl: url, dbPoolMax: 4 });
  async function drop() {
    await sql.end({ timeout: 5 });
    try {
      await admin`drop database if exists ${admin(name)} with (force)`;
    } finally {
      await admin.end();
    }
  }
  if (migrate) {
    try {
      await runMigrations(sql);
    } catch (err) {
      await drop();
      throw err;
    }
  }
  return { sql, url, name, drop };
}
