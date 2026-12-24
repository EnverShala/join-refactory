import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const serverDir = path.join(root, 'server');
const FULL_HINT = 'Vollständiger Lauf: npm run db:test:up && npm run test:server:full';

function hasTests(dir) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return false;
  }
  return entries.some((e) => {
    if (e.isDirectory()) return e.name !== 'node_modules' && hasTests(path.join(dir, e.name));
    return e.name.endsWith('.test.mjs');
  });
}

/**
 * Anzahl übersprungener Tests und Suiten aus einem TAP-Protokoll von node --test.
 * Zählt die SKIP-Direktiven, weil "# skipped" am Ende übersprungene describe-Blöcke nicht mitzählt.
 */
export function countSkipped(tap) {
  return (tap.match(/^\s*(?:not )?ok \d+ - .*#\s*SKIP\b/gim) ?? []).length;
}

function banner(lines) {
  const bar = '='.repeat(72);
  console.error(['', bar, ...lines.map((l) => `  ${l}`), bar, ''].join('\n'));
}

/**
 * Führt die Server-Tests aus. Ohne server/node_modules oder Test-Postgres wird übersprungen (Exit 0),
 * mit full = true (bzw. REQUIRE_SERVER=1 / REQUIRE_DB=1) schlägt der Lauf dann fehl.
 */
export function runServerTests({ env = process.env, args = [], full = false } = {}) {
  const childEnv = { ...env };
  if (full) {
    childEnv.REQUIRE_SERVER = '1';
    childEnv.REQUIRE_DB = '1';
  }
  if (!existsSync(path.join(serverDir, 'node_modules', 'hono', 'package.json'))) {
    banner([
      'test:server: server/node_modules fehlt – ALLE Server-Tests übersprungen.',
      'Installieren mit: npm --prefix server ci',
      FULL_HINT,
    ]);
    return childEnv.REQUIRE_SERVER === '1' ? 1 : 0;
  }
  if (!hasTests(path.join(serverDir, 'test'))) {
    console.log('test:server: keine Server-Tests gefunden');
    return 0;
  }
  // Kind soll lesbar ausgeben, nicht über das Test-Protokoll des Eltern-Laufs melden
  delete childEnv.NODE_TEST_CONTEXT;
  // Zweiter Reporter (TAP in eine Temp-Datei), um die Zahl der Skips am Ende deutlich auszugeben
  const tmp = mkdtempSync(path.join(tmpdir(), 'join-server-tests-'));
  const tapFile = path.join(tmp, 'report.tap');
  try {
    const reporters = [
      '--test-reporter=spec', '--test-reporter-destination=stdout',
      '--test-reporter=tap', `--test-reporter-destination=${tapFile}`,
    ];
    const r = spawnSync(process.execPath, ['--test', ...reporters, ...args, 'test/**/*.test.mjs'], {
      cwd: serverDir,
      stdio: 'inherit',
      env: childEnv,
    });
    let skipped = 0;
    try {
      skipped = countSkipped(readFileSync(tapFile, 'utf8'));
    } catch {
      // kein Protokoll: nichts zu melden
    }
    if (skipped > 0) {
      banner([
        `test:server: ${skipped} Test(s) bzw. Suite(n) übersprungen (z. B. Test-Postgres nicht erreichbar).`,
        'Dieser grüne Lauf deckt Migrationsrunner und Test-DB NICHT ab.',
        FULL_HINT,
      ]);
    }
    return r.status ?? 1;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = runServerTests({ full: process.argv.includes('--full') });
}
