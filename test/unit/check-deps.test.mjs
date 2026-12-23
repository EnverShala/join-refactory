import { test } from 'node:test';
import assert from 'node:assert/strict';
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
