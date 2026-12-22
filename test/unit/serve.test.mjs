import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAppServer } from '../../scripts/serve.mjs';
import { CSP, CSP_META } from '../../tools/csp.mjs';

let server;
let port;

before(async () => {
  server = createAppServer();
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  port = server.address().port;
});
after(() => new Promise((ok) => server.close(ok)));

const raw = (path) => new Promise((ok, fail) => {
  request({ host: '127.0.0.1', port, path, method: 'GET' }, (res) => {
    res.resume();
    res.on('end', () => ok(res));
  }).on('error', fail).end();
});

test('CSP-Konstanten', () => {
  assert.equal(CSP, "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob:; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
  assert.equal(CSP_META, CSP.replace('; frame-ancestors \'none\'', ''));
  assert.ok(!CSP_META.includes('frame-ancestors'));
});

test('GET / liefert HTML mit Sicherheits-Headern', async () => {
  const res = await fetch(`http://127.0.0.1:${port}/`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.equal(res.headers.get('content-security-policy'), CSP);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(res.headers.get('cache-control'), 'no-store');
});

for (const p of ['/package.json', '/.planning/STATE.md', '/node_modules/eslint/package.json', '/test/unit/serve.test.mjs', '/assets/logo-mark.svg']) {
  test(`gesperrt: ${p}`, async () => {
    const res = await raw(p);
    assert.equal(res.statusCode, 404);
    assert.equal(res.headers['content-security-policy'], CSP);
  });
}

for (const p of ['/public/..%2fpackage.json', '/src/%2e%2e/package.json', '/public/%ZZ']) {
  test(`Traversal: ${p}`, async () => {
    assert.equal((await raw(p)).statusCode, 404);
  });
}

test('POST liefert 405', async () => {
  const res = await fetch(`http://127.0.0.1:${port}/`, { method: 'POST' });
  assert.equal(res.status, 405);
});

test('MIME-Typen', async () => {
  const res = await raw('/public/icons/icons.svg');
  assert.equal(res.headers['content-type'], 'image/svg+xml');
  assert.equal((await raw('/src/boot/theme-init.js')).headers['content-type'], 'text/javascript; charset=utf-8');
});

test('/index.html leitet per 301 auf / um', async () => {
  const res = await raw('/index.html');
  assert.equal(res.statusCode, 301);
  assert.equal(res.headers.location, '/');
});

test('/styleguide.html leitet per 301 auf /styleguide um, Query bleibt', async () => {
  const res = await raw('/styleguide.html?x=1');
  assert.equal(res.statusCode, 301);
  assert.equal(res.headers.location, '/styleguide?x=1');
});

test('extensionsloser Pfad wird auf <name>.html aufgeloest', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'serve-'));
  writeFileSync(join(dir, 'styleguide.html'), '<!doctype html><title>sg</title>');
  writeFileSync(join(dir, 'secret.html'), 'x');
  const srv = createAppServer({ root: dir });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  try {
    const base = `http://127.0.0.1:${srv.address().port}`;
    const ok = await fetch(`${base}/styleguide`);
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get('content-type'), 'text/html; charset=utf-8');
    assert.equal((await fetch(`${base}/secret`)).status, 404);
    assert.equal((await fetch(`${base}/package`)).status, 404);
  } finally {
    await new Promise((done) => srv.close(done));
    rmSync(dir, { recursive: true, force: true });
  }
});

test('gesperrte .html-Dateien werden nicht umgeleitet', async () => {
  assert.equal((await raw('/test.html')).statusCode, 404);
});

for (const name of ['login', 'signup', 'dashboard', 'board', 'contacts', 'help', 'settings', 'privacy', 'imprint']) {
  test(`/${name}.html leitet per 301 auf /${name} um, Query bleibt`, async () => {
    const res = await raw(`/${name}.html?contact=x`);
    assert.equal(res.statusCode, 301);
    assert.equal(res.headers.location, `/${name}?contact=x`);
  });
}

test('unbekannte Pfade liefern 404', async () => {
  assert.equal((await raw('/gibtsnicht')).statusCode, 404);
  assert.equal((await raw('/gibtsnicht.html')).statusCode, 404);
});
