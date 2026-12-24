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
