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
import { purgeUndo } from './db/undo-store.mjs';

const PURGE_INTERVAL_MS = 60 * 60 * 1000;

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

// Netzwerk- und Zeitfehler: Server läuft nicht oder ist nicht erreichbar
const UNREACHABLE = new Set(['ECONNREFUSED', 'ETIMEDOUT', 'CONNECT_TIMEOUT', 'PROBE_TIMEOUT', 'EHOSTUNREACH', 'ENETUNREACH', 'ENOTFOUND', 'EAI_AGAIN', 'ECONNRESET']);

/**
 * Übersetzt einen Fehler der Erreichbarkeitsprobe in eine geheimnisfreie Meldung.
 * Nutzt nur err.code, nie err.message (kann Benutzernamen o. Ä. enthalten).
 * @param {unknown} err
 * @param {string} databaseUrl
 */
export function probeErrorMessage(err, databaseUrl) {
  const where = `Datenbank unter ${redactUrl(databaseUrl)}`;
  const code = /** @type {{ code?: unknown }} */ (err)?.code;
  if (code === '28P01' || code === '28000') {
    return `${where}: Anmeldung abgelehnt. Benutzer und Passwort in DATABASE_URL prüfen.`;
  }
  if (code === '3D000') return `${where} existiert nicht. Datenbanknamen in DATABASE_URL prüfen.`;
  if (typeof code === 'string' && UNREACHABLE.has(code)) {
    return `${where} nicht erreichbar. Läuft "npm run db:up"? DATABASE_URL in .env prüfen.`;
  }
  const suffix = typeof code === 'string' ? ` (${code})` : '';
  return `${where}: Verbindungsprobe fehlgeschlagen${suffix}. DATABASE_URL und Server-Einstellungen (z. B. SSL) prüfen.`;
}

async function probeDb(sql, config) {
  let timer;
  try {
    await Promise.race([
      sql`select 1`,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'PROBE_TIMEOUT' })), 10000);
      }),
    ]);
  } catch (err) {
    throw new StartError(probeErrorMessage(err, config.databaseUrl));
  } finally {
    clearTimeout(timer);
  }
}

async function listen(server, config) {
  try {
    await new Promise((ok, fail) => {
      server.once('error', fail);
      server.listen(config.port, config.host, ok);
    });
  } catch (err) {
    const where = `Port ${config.port} auf ${config.host}`;
    if (err?.code === 'EADDRINUSE') throw new StartError(`${where} ist belegt. Anderen Prozess beenden oder PORT in .env ändern.`);
    if (err?.code === 'EACCES') throw new StartError(`${where}: keine Berechtigung. Einen Port ab 1024 wählen (PORT in .env).`);
    if (err?.code === 'EADDRNOTAVAIL') throw new StartError(`${where}: Adresse nicht verfügbar. HOST in .env prüfen.`);
    throw err;
  }
}

export async function start(env = process.env) {
  const config = loadConfig(env);
  for (const w of config.warnings) console.error(`Warnung: ${w}`);
  const sql = createSql(config);
  let server;
  let purgeTimer;
  try {
    await probeDb(sql, config);
    const { applied } = await runMigrations(sql);
    console.log(`migrate: ${applied.length} neu angewendet`);
    const app = createApp({ sql, config });
    // Abgelaufene Sitzungen, Undo-Einträge und Import-Merker (24 h) aufräumen: einmal beim Start, dann stündlich
    const purge = () => Promise.all([
      app.deps.store.purgeExpired().catch(() => console.error('Sitzungs-Aufräumen fehlgeschlagen.')),
      purgeUndo(sql).catch(() => console.error('Undo-Aufräumen fehlgeschlagen.')),
      sql`delete from imports where created_at < now() - interval '24 hours'`
        .catch(() => console.error('Import-Aufräumen fehlgeschlagen.')),
    ]);
    await purge();
    purgeTimer = setInterval(purge, PURGE_INTERVAL_MS);
    purgeTimer.unref();
    server = createCombinedServer({ app });
    await listen(server, config);
  } catch (err) {
    clearInterval(purgeTimer);
    // Pool immer schließen, sonst hält die offene Verbindung den Prozess bis idle_timeout am Leben
    await sql.end({ timeout: 1 }).catch(() => {});
    throw err;
  }
  console.log(`server: http://${config.host}:${config.port}/`);
  const shutdown = () => {
    clearInterval(purgeTimer);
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
    // Nur Name und Code (keine Geheimnisse), nie message oder Stack
    const code = typeof err?.code === 'string' ? ` (${err.code})` : '';
    console.error(`Start fehlgeschlagen (unerwarteter Fehler). ${err?.name ?? ''}${code}`.trim());
  }
  process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  start().catch(reportError);
}
