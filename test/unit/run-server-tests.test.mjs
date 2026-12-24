import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { countSkipped } from '../../tools/run-server-tests.mjs';

test('WR-07: countSkipped zählt übersprungene Tests und Suiten im TAP-Protokoll', () => {
  const tap = [
    'TAP version 13',
    'ok 1 - probeDb liefert false # 12ms',
    '# Subtest: createTestDb gegen Postgres',
    'ok 2 - createTestDb gegen Postgres # SKIP Test-Postgres nicht erreichbar (npm run db:test:up)',
    '    ok 1 - einzelner Test # SKIP',
    'ok 3 - Rest',
    '# tests 3',
    '# skipped 0',
  ].join('\n');
  assert.equal(countSkipped(tap), 2);
  assert.equal(countSkipped('TAP version 13\nok 1 - a\n# skipped 0\n'), 0);
  assert.equal(countSkipped(''), 0);
});

test('WR-07: test:server:full erzwingt den vollen Lauf', () => {
  const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.scripts['test:server:full'], 'node tools/run-server-tests.mjs --full');
});
