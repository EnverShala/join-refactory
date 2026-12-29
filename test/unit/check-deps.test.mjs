import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkDeps } from '../../tools/check-deps.mjs';

const okPkg = { devDependencies: { eslint: '10.17.0' } };

test('Runtime-Abhaengigkeiten sind Fehler', async () => {
  for (const k of ['dependencies', 'optionalDependencies', 'peerDependencies', 'bundledDependencies']) {
    const e = await checkDeps({ pkg: { [k]: { lodash: '1' } }, files: {} });
    assert.ok(e.length > 0, k);
  }
});

test('devDependency ausserhalb der Allowlist ist Fehler', async () => {
  const e = await checkDeps({ pkg: { devDependencies: { 'left-pad': '1.0.0' } }, files: {} });
  assert.equal(e.length, 1);
});

test('lighthouse und esbuild sind erlaubt', async () => {
  assert.equal((await checkDeps({ pkg: { devDependencies: { lighthouse: '13.9.1' } }, files: {} })).length, 0);
  assert.equal((await checkDeps({ pkg: { devDependencies: { esbuild: '0.28.2' } }, files: {} })).length, 0);
});

test('bare und Remote-Imports sind Fehler', async () => {
  const bad1 = await checkDeps({ pkg: okPkg, files: { 'src/a.js': "import x from 'lit';" } });
  const bad2 = await checkDeps({ pkg: okPkg, files: { 'src/a.js': "await import('https://cdn.example/x.js');" } });
  const good = await checkDeps({
    pkg: okPkg,
    files: { 'src/a.js': "import { t } from '../app/i18n.js';\nexport { y } from '/src/x.js';" },
  });
  assert.equal(bad1.length, 1);
  assert.equal(bad2.length, 1);
  assert.deepEqual(good, []);
});

test('externe HTML-Ressourcen sind Fehler', async () => {
  const bad1 = await checkDeps({ pkg: okPkg, files: { 'x.html': '<script src="https://cdn.example/x.js"></script>' } });
  const bad2 = await checkDeps({ pkg: okPkg, files: { 'x.html': '<link href="//fonts.example/x.css">' } });
  const good = await checkDeps({ pkg: okPkg, files: { 'x.html': '<script src="/src/main.js"></script>' } });
  assert.equal(bad1.length, 1);
  assert.equal(bad2.length, 1);
  assert.deepEqual(good, []);
});

test('echtes Repo ist sauber', async () => {
  assert.deepEqual(await checkDeps(), []);
});

test('WR-08: CSS mit externen url()/@import ist Fehler, lokale Pfade sind ok', async () => {
  const bad = [
    '@import url("https://fonts.googleapis.com/css2?family=Inter");',
    '@import "//cdn.example.com/x.css";',
    '@font-face { src: url(https://example.com/f.woff2) format("woff2"); }',
    '.x { background: url( \'//example.com/a.png\' ); }',
  ];
  for (const css of bad) {
    const e = await checkDeps({ pkg: okPkg, files: { 'styles/x.css': css } });
    assert.equal(e.length, 1, css);
  }
  const good = await checkDeps({ pkg: okPkg, files: { 'styles/x.css': '@import url("./a.css"); .f { src: url(/public/fonts/a.woff2); } .d { background: url(data:image/svg+xml,abc); }' } });
  assert.deepEqual(good, []);
});

test('WR-08: dynamischer Import mit Template-Literal auf fremde URL ist Fehler', async () => {
  const e = await checkDeps({ pkg: okPkg, files: { 'src/a.js': 'await import(`https://cdn.example.com/x.js`);' } });
  assert.equal(e.length, 1);
  const ok = await checkDeps({ pkg: okPkg, files: { 'src/a.js': 'await import(`../i18n/${lang}.js`);' } });
  assert.deepEqual(ok, []);
});

const okServer = { dependencies: { hono: '5.0.5', '@hono/node-server': '2.2.0', postgres: '4.3.0' } };
const srv = (serverPkg, files = {}) => checkDeps({ pkg: okPkg, files, serverPkg });

test('Server: gueltiges server/package.json ist sauber', async () => {
  assert.deepEqual(await srv(okServer), []);
});

test('Server: ^-Pin ist Fehler', async () => {
  const e = await srv({ dependencies: { ...okServer.dependencies, hono: '^5.0.5' } });
  assert.equal(e.length, 1);
  assert.match(e[0], /server\/package\.json.*nicht exakt gepinnt/);
});

test('Server: viertes Paket ist Fehler', async () => {
  const e = await srv({ dependencies: { ...okServer.dependencies, express: '5.0.0' } });
  assert.equal(e.length, 1);
  assert.match(e[0], /nicht in der Server-Allowlist/);
});

test('Server: fehlendes Paket ist Fehler', async () => {
  const e = await srv({ dependencies: { hono: '5.0.5', '@hono/node-server': '2.2.0' } });
  assert.equal(e.length, 1);
  assert.match(e[0], /postgres fehlt/);
});

test('Server: devDependencies und optionalDependencies muessen leer sein', async () => {
  const a = await srv({ ...okServer, devDependencies: { x: '1.0.0' } });
  const b = await srv({ ...okServer, optionalDependencies: { x: '1.0.0' } });
  assert.equal(a.length, 1);
  assert.equal(b.length, 1);
  assert.match(a[0], /muss leer sein/);
});

test('Server: fremder Import in server/**/*.mjs ist Fehler', async () => {
  const e = await srv(okServer, { 'server/app.mjs': "import x from 'lodash';" });
  assert.equal(e.length, 1);
  assert.match(e[0], /unerlaubter Import "lodash"/);
});

test('Server: erlaubte Imports (Pakete, Unterpfade, node:, relativ) sind sauber', async () => {
  const src = "import {Hono} from 'hono'; import {serve} from '@hono/node-server'; import postgres from 'postgres'; import {x} from 'hono/secure-headers'; import fs from 'node:fs'; import {CSP} from '../tools/csp.mjs';";
  assert.deepEqual(await srv(okServer, { 'server/app.mjs': src }), []);
});

test('Server: ohne server/-Paket (null) keine Server-Fehler', async () => {
  assert.deepEqual(await srv(null), []);
});

test('WR-05: fremder Import in server/**/*.js und *.cjs ist Fehler', async () => {
  const a = await srv(okServer, { 'server/routes/x.js': "import x from 'lodash';" });
  const b = await srv(okServer, { 'server/legacy.cjs': "const x = require('lodash');" });
  const ok = await srv(okServer, { 'server/routes/y.js': "import { Hono } from 'hono'; const fs = require('node:fs');" });
  assert.equal(a.length, 1);
  assert.match(a[0], /server\/routes\/x\.js: unerlaubter Import "lodash"/);
  assert.equal(b.length, 1);
  assert.match(b[0], /server\/legacy\.cjs: unerlaubter Import "lodash"/);
  assert.deepEqual(ok, []);
});

test('WR-05: vom Server importierte Module ausserhalb von server/ unterliegen der Server-Allowlist', async () => {
  const files = {
    'server/app.mjs': "import { h } from '../scripts/helper.mjs';",
    'scripts/helper.mjs': "import { c } from '../tools/deep.mjs'; export const h = 1;",
    'tools/deep.mjs': "import l from 'lodash'; import fs from 'node:fs';",
    'tools/unbenutzt.mjs': "import l from 'left-pad';",
  };
  const e = await srv(okServer, files);
  assert.equal(e.length, 1, e.join('\n'));
  assert.match(e[0], /tools\/deep\.mjs: unerlaubter Import "lodash"/);
});

test('WR-05: Imports aus server/test/ ziehen keine Fremdmodule in die Server-Pruefung', async () => {
  const files = {
    'server/test/x.test.mjs': "import { y } from '../../tools/testhilfe.mjs';",
    'tools/testhilfe.mjs': "import l from 'left-pad';",
  };
  assert.deepEqual(await srv(okServer, files), []);
});

test('WR-05: loadFiles laedt server/**/*.js und transitive Module von der Platte', async () => {
  const root = mkdtempSync(join(tmpdir(), 'deps-'));
  try {
    mkdirSync(join(root, 'server', 'routes'), { recursive: true });
    mkdirSync(join(root, 'scripts'));
    writeFileSync(join(root, 'server', 'routes', 'a.js'), "import { s } from '../../scripts/s.mjs';");
    writeFileSync(join(root, 'scripts', 's.mjs'), "import l from 'lodash'; export const s = 1;");
    const e = await checkDeps({ root, pkg: okPkg, serverPkg: okServer });
    assert.equal(e.length, 1, e.join('\n'));
    assert.match(e[0], /scripts\/s\.mjs: unerlaubter Import "lodash"/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('HTML: nur die festen Anker-Links der Rechtstexte sind erlaubt', async () => {
  const check = (html) => checkDeps({ pkg: {}, serverPkg: null, files: { 'x.html': html } });
  // genau zwei externe Ziele (D-26)
  assert.deepEqual(await check('<a href="https://enver-shala.de/legalnotice">x</a>'), []);
  assert.deepEqual(await check('<a href="https://www.baden-wuerttemberg.datenschutz.de">x</a>'), []);
  for (const bad of [
    '<a href="https://example.com">x</a>',
    '<a href="https://www.schlichtungsstelle-bgg.de">x</a>',
    '<a href="https://enver-shala.de/legalnotice.evil">x</a>',
    '<link href="https://enver-shala.de/legalnotice">',
    '<script src="https://enver-shala.de/legalnotice"></script>',
  ]) assert.equal((await check(bad)).length, 1, bad);
});
