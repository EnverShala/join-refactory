import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('../../', import.meta.url);

test('Manrope WOFF2: Magic Bytes und Größe', () => {
  const p = new URL('public/fonts/manrope-latin-wght.woff2', ROOT);
  const buf = readFileSync(p);
  assert.deepEqual([...buf.subarray(0, 4)], [0x77, 0x4f, 0x46, 0x32]);
  assert.ok(buf.length > 15000 && buf.length < 40000, `Größe ${buf.length}`);
});

test('OFL-Lizenz liegt bei', () => {
  const s = readFileSync(new URL('public/fonts/OFL.txt', ROOT), 'utf8');
  assert.match(s, /SIL OPEN FONT LICENSE/i);
});

test('package.json enthält kein @fontsource', (t) => {
  const p = new URL('package.json', ROOT);
  if (!existsSync(p)) return t.skip('package.json fehlt');
  const pkg = JSON.parse(readFileSync(p, 'utf8'));
  for (const f of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
    for (const k of Object.keys(pkg[f] ?? {})) assert.ok(!k.includes('@fontsource'), `${f}: ${k}`);
  }
});

test('public/ enthält nur WOFF2-Schriften', () => {
  const walk = (d) =>
    readdirSync(d).flatMap((n) => {
      const full = join(d, n);
      return statSync(full).isDirectory() ? walk(full) : [full];
    });
  const dir = new URL('public/', ROOT);
  const bad = walk(dir.pathname.replace(/^\/(\w:)/, '$1')).filter((f) => /\.(ttf|otf|woff)$/i.test(f));
  assert.deepEqual(bad, []);
});
