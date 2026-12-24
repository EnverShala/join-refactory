import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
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

// Port des Dev-Containers aus docker-compose.yml; nie Ziel der Testläufe
export const DEV_PORT = '55432';

// localhost, 127.0.0.1 und ::1 zeigen auf denselben Rechner
const normHost = (h) => (LOOPBACK.has(h) ? 'loopback' : h);

function hostPort(url) {
  const u = new URL(url);
  return `${normHost(u.hostname)}:${u.port || '5432'}`;
}

/** DATABASE_URL aus der Repo-.env (test:server lädt sie nicht in process.env). Wirft nie. */
export function readDotEnvDatabaseUrl(file = fileURLToPath(new URL('../../../.env', import.meta.url))) {
  try {
    const line = readFileSync(file, 'utf8').split(/\r?\n/).find((l) => /^\s*DATABASE_URL\s*=/.test(l));
    if (!line) return undefined;
    const v = line.slice(line.indexOf('=') + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
    return v || undefined;
  } catch {
    return undefined;
  }
}

export function assertSafeTestTarget(adminUrl, dbName, env = process.env) {
  const target = new URL(adminUrl);
  if (!LOOPBACK.has(target.hostname)) throw new Error('Test-DB nur auf Loopback erlaubt');
  if (!NAME_RE.test(dbName)) throw new Error('Test-DB-Name muss auf _test enden');
  if ((target.port || '5432') === DEV_PORT) {
    throw new Error(`TEST_DATABASE_URL zeigt auf den Dev-Port ${DEV_PORT} (Dev-Datenbank); Test-Postgres läuft auf 55433`);
  }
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
  assertSafeTestTarget(TEST_DATABASE_URL, name, {
    ...process.env,
    DATABASE_URL: process.env.DATABASE_URL || readDotEnvDatabaseUrl(),
  });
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
