import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const NAME_RE = /^(\d{4})_[a-z0-9_]+\.sql$/;

export const MIGRATIONS_DIR = fileURLToPath(new URL('../migrations/', import.meta.url));

export class MigrationError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = 'MigrationError';
  }
}

/** SHA-256 über LF-normalisierten Text (CRLF/LF-neutral). */
export function checksum(text) {
  return createHash('sha256').update(text.replace(/\r\n/g, '\n')).digest('hex');
}

const pad = (n) => String(n).padStart(4, '0');

export async function listMigrations(dir) {
  const names = (await readdir(dir)).filter((n) => n.endsWith('.sql'));
  const parsed = names.map((name) => {
    const m = NAME_RE.exec(name);
    if (!m) {
      throw new MigrationError(`Ungültiger Dateiname für Migration: ${name} (erwartet NNNN_name.sql, Kleinbuchstaben)`);
    }
    return { name, version: Number(m[1]) };
  });
  parsed.sort((a, b) => a.version - b.version || a.name.localeCompare(b.name));
  for (let i = 0; i < parsed.length; i++) {
    const cur = parsed[i];
    if (i > 0 && parsed[i - 1].version === cur.version) {
      throw new MigrationError(`Migration ${pad(cur.version)} doppelt: ${parsed[i - 1].name}, ${cur.name}`);
    }
    const expected = i === 0 ? 1 : parsed[i - 1].version + 1;
    if (cur.version !== expected) {
      throw new MigrationError(`Migration ${pad(expected)} fehlt (Versionen müssen lückenlos ab 0001 sein)`);
    }
  }
  const out = [];
  for (const { name, version } of parsed) {
    const file = path.join(dir, name);
    const text = await readFile(file, 'utf8');
    out.push({ version, name, file, text, checksum: checksum(text) });
  }
  return out;
}

const LOCK_KEY = 1246710094; // ASCII 'JOIN'
const CREATE_TABLE = 'create table if not exists schema_migrations (version integer primary key, name text not null, checksum text not null, applied_at timestamptz not null default now())';

function driftError(name, version, dbSum, fileSum) {
  return new MigrationError(
    `Checksumme geändert: ${name} (Version ${version}), DB ${dbSum.slice(0, 12)} ≠ Datei ${fileSum.slice(0, 12)}. Angewandte Migrationen nie ändern, neue Datei anlegen.`,
  );
}

async function lockAndEnsure(tx) {
  await tx`select pg_advisory_xact_lock(${LOCK_KEY})`;
  await tx.unsafe(CREATE_TABLE);
}

/**
 * Wendet ausstehende Migrationen an, jede in eigener Transaktion unter Advisory-Lock.
 * Hinweis: tx.unsafe nur mit Repo-eigenem Migrationstext, nie mit Nutzereingaben.
 */
export async function runMigrations(sql, dir = MIGRATIONS_DIR) {
  const files = await listMigrations(dir);
  const byVersion = new Map(files.map((f) => [f.version, f]));

  try {
    await sql.begin(async (tx) => {
      await lockAndEnsure(tx);
      const rows = await tx`select version, name, checksum from schema_migrations order by version`;
      for (const row of rows) {
        const file = byVersion.get(row.version);
        if (!file) {
          throw new MigrationError(`Angewandte Migration ${row.name} (Version ${row.version}) fehlt im Verzeichnis`);
        }
        if (file.checksum !== row.checksum) throw driftError(file.name, row.version, row.checksum, file.checksum);
      }
    });
  } catch (err) {
    if (err instanceof MigrationError) throw err;
    throw new MigrationError(`Migrationsstatus konnte nicht gelesen werden: ${err.message}`, { cause: err });
  }

  const applied = [];
  const skipped = [];
  for (const file of files) {
    try {
      await sql.begin(async (tx) => {
        await lockAndEnsure(tx);
        const [existing] = await tx`select checksum from schema_migrations where version = ${file.version}`;
        if (existing) {
          if (existing.checksum !== file.checksum) throw driftError(file.name, file.version, existing.checksum, file.checksum);
          skipped.push(file.name);
          return;
        }
        await tx.unsafe(file.text);
        await tx`insert into schema_migrations (version, name, checksum) values (${file.version}, ${file.name}, ${file.checksum})`;
        applied.push(file.name);
      });
    } catch (err) {
      if (err instanceof MigrationError) throw err;
      throw new MigrationError(`Migration ${file.name} fehlgeschlagen: ${err.message}`, { cause: err });
    }
  }
  return { applied, skipped };
}
