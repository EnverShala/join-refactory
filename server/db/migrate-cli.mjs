// CLI für "npm run migrate": führt ausstehende Migrationen aus.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig, ConfigError } from '../config.mjs';
import { createSql } from './pool.mjs';
import { runMigrations, MigrationError } from './migrate.mjs';

async function main() {
  const config = loadConfig(process.env);
  const sql = createSql(config);
  try {
    const { applied, skipped } = await runMigrations(sql);
    console.log(`migrate: ${applied.length} angewendet, ${skipped.length} unverändert`);
  } finally {
    await sql.end({ timeout: 5 }).catch(() => {});
  }
}

/** Meldet einen Migrationsfehler ohne Stacktrace und ohne Geheimnisse. */
export function reportMigrateError(err) {
  if (err instanceof ConfigError) {
    console.error('migrate fehlgeschlagen, Konfiguration ungültig:');
    for (const e of err.errors) console.error(`  - ${e}`);
  } else if (err instanceof MigrationError) {
    console.error(`migrate fehlgeschlagen: ${err.message}`);
  } else {
    // Nur Name und Code, nie message oder Stack
    const code = typeof err?.code === 'string' ? ` (${err.code})` : '';
    console.error(`migrate fehlgeschlagen (unerwarteter Fehler). ${err?.name ?? ''}${code}`.trim());
  }
  process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(reportMigrateError);
}
