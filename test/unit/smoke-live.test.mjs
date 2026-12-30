// @ts-check
import test from 'node:test';
import assert from 'node:assert/strict';
import { runSmoke } from '../../tools/smoke-live.mjs';

const BASE = 'https://join.example';
const HEADERS = {
  'content-security-policy': "default-src 'self'",
  'strict-transport-security': 'max-age=31536000',
  'x-content-type-options': 'NoSniff',
  'x-frame-options': 'DENY',
};

/** Antworten einer gesunden Seite je URL. */
function healthy() {
  return {
    [`${BASE}/`]: { status: 200, headers: HEADERS },
    'http://join.example/': { status: 301, headers: { location: `${BASE}/` } },
    [`${BASE}/board`]: { status: 200 },
    [`${BASE}/api/auth/config`]: { status: 404 },
    [`${BASE}/.htaccess`]: { status: 403 },
  };
}

/** @param {Record<string, any>} routes */
const fakeFetch = (routes) => async (/** @type {string} */ url, /** @type {any} */ init) => {
  assert.equal(init.redirect, 'manual');
  assert.equal(init.method, 'GET');
  const route = routes[url];
  if (!route) throw new TypeError(`unbekannte URL ${url}`);
  return new Response(null, { status: route.status, headers: route.headers ?? {} });
};

const run = (/** @type {Record<string, any>} */ routes) => runSmoke({ base: BASE, fetchImpl: fakeFetch(routes) });
const failed = (/** @type {{ results: { name: string, ok: boolean }[] }} */ r) => r.results.filter((x) => !x.ok).map((x) => x.name);

test('gesunde Seite: alle Prüfungen bestehen', async () => {
  const r = await run(healthy());
  assert.equal(r.ok, true);
  assert.deepEqual(r.results.map((x) => x.name), [
    'Startseite', 'HTTP-Weiterleitung', 'Header content-security-policy', 'Header strict-transport-security',
    'Header x-content-type-options', 'Header x-frame-options', '/board', '/api/auth/config', '/.htaccess',
  ]);
});

test('Weiterleitung mit 302 oder falschem Ziel schlägt fehl', async () => {
  for (const route of [{ status: 302, headers: { location: `${BASE}/` } }, { status: 301, headers: { location: 'http://join.example/x' } }]) {
    const r = await run({ ...healthy(), 'http://join.example/': route });
    assert.equal(r.ok, false);
    assert.deepEqual(failed(r), ['HTTP-Weiterleitung']);
  }
});

test('Location ohne Abschlussstrich wird toleriert', async () => {
  const r = await run({ ...healthy(), 'http://join.example/': { status: 301, headers: { location: BASE } } });
  assert.equal(r.ok, true);
});

test('fehlender HSTS-Header und falsches nosniff schlagen fehl', async () => {
  const headers = { ...HEADERS, 'x-content-type-options': 'sniff' };
  delete (/** @type {Record<string, string>} */ (headers))['strict-transport-security'];
  const r = await run({ ...healthy(), [`${BASE}/`]: { status: 200, headers } });
  assert.equal(r.ok, false);
  assert.deepEqual(failed(r), ['Header strict-transport-security', 'Header x-content-type-options']);
});

test('erreichbare .htaccess und vorhandene API schlagen fehl', async () => {
  for (const name of ['/.htaccess', '/api/auth/config']) {
    const r = await run({ ...healthy(), [`${BASE}${name}`]: { status: 200 } });
    assert.equal(r.ok, false);
    assert.deepEqual(failed(r), [name]);
  }
});

test('Netzwerkfehler wird als fehlgeschlagene Prüfung gemeldet', async () => {
  const routes = healthy();
  delete (/** @type {Record<string, unknown>} */ (routes))[`${BASE}/`];
  const r = await run(routes);
  assert.equal(r.ok, false);
  assert.deepEqual(failed(r), ['Startseite', 'Header content-security-policy', 'Header strict-transport-security', 'Header x-content-type-options', 'Header x-frame-options']);
  assert.match(r.results[0].detail, /TypeError/);
});
