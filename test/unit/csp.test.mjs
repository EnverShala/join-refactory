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

/** Liefert alle ```nginx-Bloecke aus der Hosting-Vorlage. */
function nginxBlocks() {
  const doc = readFileSync(new URL('docs/hosting-headers.md', ROOT), 'utf8').replace(/\r\n/g, '\n');
  return [...doc.matchAll(/```nginx\n([\s\S]*?)```/g)].map((m) => m[1]);
}

/** Zerlegt einen nginx-Block in location-Koerper (ohne verschachtelte Bloecke). */
function locationBodies(conf) {
  const out = [];
  const re = /location\b[^{]*\{/g;
  let m;
  while ((m = re.exec(conf))) {
    let depth = 1;
    let i = re.lastIndex;
    while (i < conf.length && depth > 0) {
      if (conf[i] === '{') depth++;
      else if (conf[i] === '}') depth--;
      i++;
    }
    out.push({ head: m[0], body: conf.slice(re.lastIndex, i - 1) });
  }
  return out;
}

test('nginx-Vorlage: Sicherheits-Snippet enthaelt CSP inkl. frame-ancestors und alle Header', () => {
  const snippet = nginxBlocks().find((b) => b.includes('snippets/join-security.conf\n'));
  assert.ok(snippet, 'Snippet join-security.conf fehlt');
  assert.ok(snippet.includes(`add_header Content-Security-Policy "${CSP}" always;`));
  assert.ok(CSP.includes("frame-ancestors 'none'"));
  for (const h of ['X-Content-Type-Options', 'Referrer-Policy', 'Strict-Transport-Security',
    'Permissions-Policy', 'Cross-Origin-Opener-Policy', 'Cross-Origin-Resource-Policy']) {
    assert.ok(snippet.includes(`add_header ${h} `), `${h} fehlt im Snippet`);
  }
});

test('nginx-Vorlage: jede location mit add_header bindet das Sicherheits-Snippet ein', () => {
  const server = nginxBlocks().find((b) => b.includes('server {'));
  assert.ok(server, 'server-Block fehlt');
  assert.ok(server.split('location')[0].includes('include snippets/join-security.conf;'),
    'Server-Ebene bindet das Snippet nicht ein');
  const locs = locationBodies(server);
  assert.ok(locs.length > 0);
  for (const { head, body } of locs) {
    if (!body.includes('add_header')) continue;
    assert.ok(body.includes('include snippets/join-security.conf;'), `${head.trim()} ohne include`);
  }
});

test('WR-07: Hosting-Vorlagen liefern nur release/ aus und sperren Repo-Interna', () => {
  const doc = readFileSync(new URL('docs/hosting-headers.md', ROOT), 'utf8');
  const server = nginxBlocks().find((b) => b.includes('server {'));
  assert.match(server, /^\s*root \/srv\/join\/release;/m);
  assert.match(server, /location ~ \/\\\. \{ deny all; \}/);
  assert.match(server, /tools\|test\|docs\|scripts/);
  assert.match(doc, /root \* \/srv\/join\/release/);
  assert.match(doc, /respond @hidden 404/);
});
