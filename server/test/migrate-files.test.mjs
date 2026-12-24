import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checksum, listMigrations, MigrationError, MIGRATIONS_DIR } from '../db/migrate.mjs';

async function withDir(files, fn) {
  const dir = mkdtempSync(join(tmpdir(), 'migr-'));
  try {
    for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
    return await fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('checksum: CRLF und LF ergeben dieselbe Summe', () => {
  assert.equal(checksum('a\r\nb\r\n'), checksum('a\nb\n'));
  assert.notEqual(checksum('a'), checksum('b'));
  assert.match(checksum('a'), /^[0-9a-f]{64}$/);
});

test('listMigrations sortiert numerisch und liefert Felder', async () => {
  await withDir({ '0002_b.sql': 'select 2;', '0001_a.sql': 'select 1;' }, async (dir) => {
    const list = await listMigrations(dir);
    assert.deepEqual(list.map((m) => m.version), [1, 2]);
    assert.equal(list[0].name, '0001_a.sql');
    assert.equal(list[0].text, 'select 1;');
    assert.equal(list[0].checksum, checksum('select 1;'));
  });
});

test('Nicht-.sql-Dateien werden ignoriert', async () => {
  await withDir({ '0001_a.sql': 'x', 'README.md': 'y' }, async (dir) => {
    assert.equal((await listMigrations(dir)).length, 1);
  });
});

test('Lücke bricht ab', async () => {
  await withDir({ '0001_a.sql': 'x', '0003_c.sql': 'y' }, async (dir) => {
    await assert.rejects(listMigrations(dir), (e) => e instanceof MigrationError && e.message.includes('0002'));
  });
});

test('Dublette bricht ab', async () => {
  await withDir({ '0001_a.sql': 'x', '0001_b.sql': 'y' }, async (dir) => {
    await assert.rejects(listMigrations(dir), (e) => e instanceof MigrationError && e.message.includes('doppelt'));
  });
});

test('falsche Dateinamen brechen ab', async () => {
  for (const name of ['1_a.sql', '0001-A.sql', '0001_A.sql']) {
    await withDir({ [name]: 'x' }, async (dir) => {
      await assert.rejects(listMigrations(dir), (e) => e instanceof MigrationError && e.message.includes('Dateiname') && e.message.includes(name));
    });
  }
});

test('erste Version muss 0001 sein', async () => {
  await withDir({ '0002_x.sql': 'x' }, async (dir) => {
    await assert.rejects(listMigrations(dir), MigrationError);
  });
});

test('leeres Verzeichnis liefert []', async () => {
  await withDir({}, async (dir) => {
    assert.deepEqual(await listMigrations(dir), []);
  });
});

test('echtes MIGRATIONS_DIR enthält 0001_init.sql', async () => {
  const list = await listMigrations(MIGRATIONS_DIR);
  assert.ok(list.length >= 1);
  assert.equal(list[0].version, 1);
  assert.equal(list[0].name, '0001_init.sql');
});

test('echte 0001_init.sql ist LF-only', () => {
  assert.ok(!readFileSync(join(MIGRATIONS_DIR, '0001_init.sql'), 'utf8').includes('\r'));
});
