import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { findPlaceholders } from '../../tools/check-placeholders.mjs';

test('WR-09: findPlaceholders meldet [NAME] und mark.placeholder, ignoriert sauberes HTML', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'join-ph-'));
  try {
    writeFileSync(path.join(dir, 'a.html'), '<p>[NAME]</p>\n<p><mark class="placeholder">x</mark></p>');
    writeFileSync(path.join(dir, 'b.html'), '<p>Alles ausgefüllt [x]</p>');
    const hits = findPlaceholders(pathToFileURL(dir + path.sep));
    assert.deepEqual(hits, ['a.html:1 [NAME]', 'a.html:2 <mark class="placeholder">']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('WR-09: build ist mit Platzhalter-Gate verdrahtet, lighthouse:dist nutzt build:dev', () => {
  const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.scripts.build, 'node tools/build.mjs');
  assert.match(pkg.scripts['build:dev'], /--allow-placeholders/);
  assert.match(pkg.scripts['lighthouse:dist'], /build:dev/);
  const build = readFileSync(new URL('../../tools/build.mjs', import.meta.url), 'utf8');
  assert.match(build, /findPlaceholders\(\)/);
  assert.match(build, /--allow-placeholders/);
});
