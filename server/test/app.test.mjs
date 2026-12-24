import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app.mjs';
import { loadConfig } from '../config.mjs';
import { CSP } from '../../tools/csp.mjs';

const config = loadConfig({ DATABASE_URL: 'postgres://u:p@127.0.0.1:1/x', REGISTRATION: 'open' });
const okSql = async () => [{ '?column?': 1 }];
const badSql = async () => { throw new Error('verbindung-geheim-456'); };

function assertHeaders(res) {
  assert.equal(res.headers.get('content-security-policy'), CSP);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('x-powered-by'), null);
}

test('health: 200 bei erfolgreichem select 1', async () => {
  const res = await createApp({ sql: okSql, config }).request('/api/health');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /application\/json/);
  assert.deepEqual(await res.json(), { status: 'ok' });
  assertHeaders(res);
});

test('health: 503 db_unavailable ohne Fehlertext', async () => {
  const res = await createApp({ sql: badSql, config }).request('/api/health');
  assert.equal(res.status, 503);
  const text = await res.text();
  assert.deepEqual(JSON.parse(text), { error: 'db_unavailable' });
  assert.ok(!text.includes('geheim'));
  assertHeaders(res);
});

test('API-404 als JSON', async () => {
  const res = await createApp({ sql: okSql, config }).request('/api/gibtsnicht');
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: 'not_found' });
  assertHeaders(res);
});

test('API-500 generisch ohne Fehlertext', async () => {
  const app = createApp({ sql: okSql, config });
  app.get('/api/boom', () => { throw new Error('geheim-123'); });
  const res = await app.request('/api/boom');
  assert.equal(res.status, 500);
  const text = await res.text();
  assert.deepEqual(JSON.parse(text), { error: 'internal' });
  assert.ok(!text.includes('geheim-123'));
  assertHeaders(res);
});
