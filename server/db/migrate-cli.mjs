// CLI für "npm run migrate": führt ausstehende Migrationen aus.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../config.mjs';
import { createSql } from './pool.mjs';
import { runMigrations } from './migrate.mjs';
import { reportError } from '../main.mjs';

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

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(reportError);
}
