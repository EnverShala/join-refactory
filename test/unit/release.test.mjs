import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CSP } from '../../tools/csp.mjs';
import { findPlaceholders } from '../../tools/check-placeholders.mjs';
import { assertNoInlineStyles, buildRelease, inlineScriptHashes } from '../../scripts/build-release.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
let outDir;
let result;
let files;

const read = (f) => readFileSync(join(outDir, f), 'utf8');

before(async () => {
  outDir = mkdtempSync(join(tmpdir(), 'join-release-'));
  result = await buildRelease({ outDir });
  files = readdirSync(outDir, { recursive: true })
    .map((f) => String(f).split(sep).join('/'))
    .filter((f) => statSync(join(outDir, f)).isFile());
});
after(() => rmSync(outDir, { recursive: true, force: true }));

test('Pflichtdateien sind vorhanden', () => {
  const pages = ['index', 'login', 'signup', 'dashboard', 'board', 'contacts', 'settings', 'styleguide'].map((n) => `${n}.html`);
  const legal = ['imprint', 'privacy', 'accessibility', 'help'].flatMap((n) => [`${n}.de.html`, `${n}.en.html`]);
  const rest = [
    '.htaccess', 'favicon.ico', 'manifest.webmanifest', 'src/main.js', 'src/boot/theme-init.js', 'src/boot/guard.js',
    'src/pages/board.js', 'styles/00-reset.css', 'styles/legal.css', 'public/fonts/manrope-latin-wght.woff2',
    'public/fonts/OFL.txt', 'public/icons/icons.svg', 'public/icons/LICENSE.txt',
  ];
  for (const f of [...pages, ...legal, ...rest]) assert.ok(files.includes(f), f);
});

test('Ergebnis nennt alle Dateien und die Gesamtgröße', () => {
  assert.deepEqual([...result.files].sort(), [...files].sort());
  assert.equal(result.bytes, files.reduce((sum, f) => sum + statSync(join(outDir, f)).size, 0));
});

test('nichts Verbotenes im Release', () => {
  const dirs = /^(server|test|tools|scripts|docs|\.planning|node_modules|dist|release)\//;
  const names = /(^|\/)(package(-lock)?\.json|\.env[^/]*|docker-compose\.yml|eslint\.config\.js|playwright[^/]*\.config\.js|CLAUDE\.md|[^/]*\.(md|map))$/;
  for (const f of files) {
    assert.doesNotMatch(f, dirs, f);
    assert.doesNotMatch(f, names, f);
    if (!f.startsWith('src/')) assert.doesNotMatch(f, /\.mjs$/, f);
    assert.match(f, /^(\.htaccess|favicon\.ico|manifest\.webmanifest|[a-z]+(\.(de|en))?\.html|(src|styles|public)\/.+)$/, f);
  }
});

test('jede lokale Referenz der HTML-Seiten existiert', () => {
  for (const page of files.filter((f) => f.endsWith('.html'))) {
    const refs = read(page).matchAll(/\b(?:src|href)="(\/(?:src|styles|public)\/[^"#?]+|\/manifest\.webmanifest|\/favicon\.ico)/g);
    for (const [, ref] of refs) assert.ok(existsSync(join(outDir, ref)), `${page}: ${ref}`);
  }
});

test('.htaccess: Header, Redirects, MIME-Typen und Caching', () => {
  const ht = read('.htaccess');
  assert.equal(result.csp, CSP, 'ohne Inline-Skripte keine Hashes');
  const wanted = [
    `Content-Security-Policy "${CSP}"`,
    'Strict-Transport-Security',
    'X-Content-Type-Options "nosniff"',
    'Referrer-Policy "no-referrer"',
    'Permissions-Policy',
    'Cross-Origin-Opener-Policy "same-origin"',
    'Cross-Origin-Resource-Policy "same-origin"',
    'X-Frame-Options "DENY"',
    'Options -Indexes',
    'RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]',
    'RewriteRule ^api(/|$) - [R=404,L]',
    'AddType text/javascript .js .mjs',
    'AddType font/woff2 .woff2',
    'AddType application/manifest+json .webmanifest',
    'AddType image/svg+xml .svg',
    'Header set Cache-Control "no-cache"',
  ];
  for (const w of wanted) assert.ok(ht.includes(w), w);
  assert.ok(!ht.includes('__CSP__'));
  assert.doesNotMatch(ht, /^\s*ErrorDocument/m, 'ein Fallback würde die Servermodus-Probe verfälschen');
  assert.ok(ht.indexOf('^api(/|$)') < ht.indexOf('$1.html [L]'), '404 für /api/ steht vor den Clean-URLs');
});

test('keine Platzhalter im Release', () => {
  assert.deepEqual(findPlaceholders(pathToFileURL(outDir + sep)), []);
});

test('outDir darf weder die Projektwurzel noch ein Quellordner sein', async () => {
  for (const bad of [ROOT, join(ROOT, 'src'), join(ROOT, '..')]) {
    await assert.rejects(buildRelease({ outDir: bad }), /outDir/, bad);
  }
  assert.ok(existsSync(join(ROOT, 'src/main.js')));
});

test('inlineScriptHashes: nur Inline-Skripte zählen', () => {
  const hash = `'sha256-${createHash('sha256').update('a()', 'utf8').digest('base64')}'`;
  assert.deepEqual(inlineScriptHashes('<script>a()</script><script src="/x.js"></script>'), [hash]);
});

test('assertNoInlineStyles: style-Attribut, style-Block und on*-Handler brechen ab', () => {
  for (const html of ['<p style="x">', '<style>p{}</style>', '<button onclick="a()">']) {
    assert.throws(() => assertNoInlineStyles(html, 'x.html'), /x\.html/, html);
  }
  assert.doesNotThrow(() => assertNoInlineStyles('<p class="a">', 'x.html'));
});
