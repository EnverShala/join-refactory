// Kombinierter Same-origin-Server: Statik (scripts/serve.mjs) plus Hono-API unter /api.
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getRequestListener } from '@hono/node-server';
import { createStaticHandler } from '../scripts/serve.mjs';
import { createApp } from './app.mjs';
import { loadConfig, ConfigError, redactUrl } from './config.mjs';
import { createSql } from './db/pool.mjs';
import { runMigrations, MigrationError } from './db/migrate.mjs';

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const API_RE = /^\/api(\/|\?|$)/;

export class StartError extends Error {
  constructor(message) {
    super(message);
    this.name = 'StartError';
  }
}

export function createCombinedServer({ app, root = REPO_ROOT }) {
  const api = getRequestListener(app.fetch);
  const files = createStaticHandler({ root });
  return createServer((req, res) => (API_RE.test(req.url ?? '') ? api(req, res) : files(req, res)));
}

export async function start(env = process.env) {
  const config = loadConfig(env);
  for (const w of config.warnings) console.error(`Warnung: ${w}`);
  const sql = createSql(config);
  let timer;
  try {
    await Promise.race([
      sql`select 1`,
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), 10000); }),
    ]);
  } catch {
    await sql.end({ timeout: 1 }).catch(() => {});
    throw new StartError(`Datenbank unter ${redactUrl(config.databaseUrl)} nicht erreichbar. Läuft "npm run db:up"? DATABASE_URL in .env prüfen.`);
  } finally {
    clearTimeout(timer);
  }
  const { applied } = await runMigrations(sql);
  console.log(`migrate: ${applied.length} neu angewendet`);
  const app = createApp({ sql, config });
  const server = createCombinedServer({ app });
  await new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(config.port, config.host, ok);
  });
  console.log(`server: http://${config.host}:${config.port}/`);
  const shutdown = () => {
    server.close();
    sql.end({ timeout: 5 }).catch(() => {});
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  return { server, sql };
}

/** Meldet einen Startfehler ohne Stacktrace und ohne Geheimnisse. */
export function reportError(err) {
  if (err instanceof ConfigError) {
    console.error('Konfiguration ungültig:');
    for (const e of err.errors) console.error(`  - ${e}`);
  } else if (err instanceof StartError || err instanceof MigrationError) {
    console.error(err.message);
  } else {
    console.error(`Start fehlgeschlagen (unerwarteter Fehler). ${err?.name ?? ''}`.trim());
  }
  process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  start().catch(reportError);
}
