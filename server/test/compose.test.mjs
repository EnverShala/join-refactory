import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const text = readFileSync(new URL('../../docker-compose.yml', import.meta.url), 'utf8');

test('Port-Mappings sind nur an 127.0.0.1 gebunden', () => {
  const bare = text.split('\n').filter((l) => /^\s*-\s*"?\d+:\d+"?\s*$/.test(l));
  const lines = text.split('\n').filter((l) => /^\s*-\s*"[^"]*:\d+"\s*$/.test(l));
  assert.ok(lines.length >= 2, 'mindestens zwei Port-Mappings erwartet');
  for (const l of lines) assert.match(l, /"127\.0\.0\.1:\d+:\d+"/, `Port nicht an Loopback: ${l}`);
  assert.deepEqual(bare, [], 'Port-Mapping ohne Host-IP gefunden');
});

test('POSTGRES_PASSWORD hat keinen Default und kein :?', () => {
  assert.ok(text.includes('${POSTGRES_PASSWORD:-}'));
  assert.doesNotMatch(text, /\$\{POSTGRES_PASSWORD:-[^}]/);
  assert.doesNotMatch(text, /\$\{[A-Z_]+:\?/);
});

test('kein POSTGRES_HOST_AUTH_METHOD, kein alter Datenpfad, LF', () => {
  assert.ok(!text.includes('POSTGRES_HOST_AUTH_METHOD'));
  assert.ok(!text.includes('/var/lib/postgresql/data'));
  assert.ok(!text.includes('\r'));
});

test('db-test liegt im Profil test', () => {
  const block = text.split(/^ {2}db-test:/m)[1] ?? '';
  assert.match(block, /profiles:\s*\[\s*"test"\s*\]/);
});
