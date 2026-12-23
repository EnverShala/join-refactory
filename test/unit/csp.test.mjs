import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { CSP, CSP_META } from '../../tools/csp.mjs';

const ROOT = new URL('../../', import.meta.url);
const htmlFiles = readdirSync(ROOT).filter((f) => f.endsWith('.html'));

test('CSP_META ohne frame-ancestors, CSP ohne unsafe-*', () => {
  assert.ok(!CSP_META.includes('frame-ancestors'));
  assert.ok(!/unsafe-(inline|eval)/.test(CSP));
});

test('es gibt mindestens eine HTML-Datei', () => {
  assert.ok(htmlFiles.length > 0);
});

for (const f of htmlFiles) {
  test(`${f}: genau ein CSP-Meta mit CSP_META`, () => {
    const html = readFileSync(new URL(f, ROOT), 'utf8');
    const tags = html.match(/<meta\s+http-equiv="Content-Security-Policy"[^>]*>/gi) ?? [];
    assert.equal(tags.length, 1);
    const content = /content="([^"]*)"/.exec(tags[0])[1];
    assert.equal(content, CSP_META);
    assert.ok(content.includes("default-src 'self'"));
  });
}

test('docs/hosting-headers.md enthaelt exakt die CSP aus tools/csp.mjs (Drift-Schutz)', () => {
  const doc = readFileSync(new URL('docs/hosting-headers.md', ROOT), 'utf8');
  const line = doc.split(/\r?\n/).find((l) => l.startsWith('Content-Security-Policy: '));
  assert.ok(line, 'CSP-Zeile fehlt in hosting-headers.md');
  assert.equal(line.slice('Content-Security-Policy: '.length), CSP);
});
