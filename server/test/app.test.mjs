import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp, HEALTH_TIMEOUT_MS } from '../app.mjs';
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
  assert.deepEqual(JSON.parse(text), { error: { code: 'DB_UNAVAILABLE' } });
  assert.ok(!text.includes('geheim'));
  assertHeaders(res);
});

test('WR-04: health liefert 503 nach Zeitlimit, wenn die Abfrage hängt', async () => {
  const hangSql = () => new Promise(() => {});
  const t0 = Date.now();
  const res = await createApp({ sql: hangSql, config, healthTimeoutMs: 50 }).request('/api/health');
  assert.ok(Date.now() - t0 < 1000);
  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), { error: { code: 'DB_UNAVAILABLE' } });
  assertHeaders(res);
});

test('WR-04: Standard-Zeitlimit für health ist kurz (höchstens 5 s)', () => {
  assert.ok(HEALTH_TIMEOUT_MS > 0 && HEALTH_TIMEOUT_MS <= 5000);
});

test('unbekannter API-Pfad ohne Sitzung: 401 statt 404 (kein Orakel)', async () => {
  const res = await createApp({ sql: okSql, config }).request('/api/gibtsnicht');
  assert.equal(res.status, 401);
  assert.deepEqual(await res.json(), { error: { code: 'UNAUTHENTICATED' } });
  assertHeaders(res);
});

test('Nicht-API-Pfad: 404 NOT_FOUND', async () => {
  const res = await createApp({ sql: okSql, config }).request('/gibtsnicht');
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: { code: 'NOT_FOUND' } });
  assertHeaders(res);
});

test('POST cross-site: 403 CSRF mit Headern', async () => {
  const res = await createApp({ sql: okSql, config }).request('/api/health', { method: 'POST', headers: { 'sec-fetch-site': 'cross-site', 'content-type': 'application/json' }, body: '{}' });
  assert.equal(res.status, 403);
  assert.deepEqual(await res.json(), { error: { code: 'CSRF' } });
  assertHeaders(res);
});

test('Auth-Pfad: Body über 16 KB ergibt 413, anderswo nicht', async () => {
  const app = createApp({ sql: okSql, config });
  const big = JSON.stringify({ x: 'a'.repeat(17 * 1024) });
  const init = { method: 'POST', headers: { 'sec-fetch-site': 'same-origin', 'content-type': 'application/json' }, body: big };
  const r1 = await app.request('/api/auth/login', init);
  assert.equal(r1.status, 413);
  assert.deepEqual(await r1.json(), { error: { code: 'PAYLOAD_TOO_LARGE' } });
  assertHeaders(r1);
  const r2 = await app.request('/api/anderes', init);
  assert.equal(r2.status, 401);
});

test('Login-Pfad wird nicht von Default-deny blockiert', async () => {
  const res = await createApp({ sql: okSql, config }).request('/api/auth/login', { method: 'POST', headers: { 'sec-fetch-site': 'same-origin', 'content-type': 'application/json' }, body: '{}' });
  assert.notEqual(res.status, 401);
});

test('API-500 generisch ohne Fehlertext', async () => {
  const boomSql = async () => { throw new Error('geheim-123'); };
  const app = createApp({ sql: boomSql, config });
  const res = await app.request('/api/x', { headers: { cookie: `join_session=${'a'.repeat(43)}` } });
  assert.equal(res.status, 500);
  const text = await res.text();
  assert.deepEqual(JSON.parse(text), { error: { code: 'INTERNAL' } });
  assert.ok(!text.includes('geheim-123'));
  assertHeaders(res);
});

test('von der Route gesetzte Header bleiben erhalten, die übrigen werden ergänzt', async () => {
  const app = createApp({ sql: okSql, config });
  app.get('/probe', () => new Response('x', { headers: { 'cache-control': 'private, max-age=60', 'content-security-policy': "default-src 'none'" } }));
  const res = await app.request('/probe');
  assert.equal(res.headers.get('cache-control'), 'private, max-age=60');
  assert.equal(res.headers.get('content-security-policy'), "default-src 'none'");
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
});

// Angemeldete Sitzung ohne DB: Nur das Cookie VALID gilt.
const VALID = 'A'.repeat(43);
const fakeStore = {
  lookup: async (t) => (t === VALID ? { userId: 'u1', user: { id: 'u1', name: 'Max', email: 'max@example.de' }, remember: false, lastSeen: new Date(), tokenHash: Buffer.alloc(32) } : null),
  touch: async () => false,
};

test('Entitäten-Pfad: Body über 256 KB ergibt 413 QUOTA, Anhangs-Pfad nicht', async () => {
  const app = createApp({ sql: okSql, config, store: fakeStore });
  const headers = { 'sec-fetch-site': 'same-origin', 'content-type': 'application/json', cookie: `join_session=${VALID}` };
  const init = { method: 'POST', headers, body: JSON.stringify({ x: 'a'.repeat(257 * 1024) }) };
  for (const path of ['/api/tasks', '/api/columns/x/move', '/api/labels', '/api/contacts', '/api/meta/x']) {
    const res = await app.request(path, init);
    assert.equal(res.status, 413, path);
    assert.deepEqual(await res.json(), { error: { code: 'QUOTA' } });
    assertHeaders(res);
  }
  // Am Anhangs-Pfad greift das größere Upload-Limit; der JSON-Body scheitert erst in der Route
  assert.notEqual((await app.request('/api/attachments', init)).status, 413);
});

test('ohne Sitzung: großer chunked Upload endet mit 401, ohne den Body zu lesen', async () => {
  const app = createApp({ sql: okSql, config, store: fakeStore });
  for (const [path, type] of [['/api/attachments?taskId=x&name=a.png', 'image/png'], ['/api/tasks', 'application/json']]) {
    let pulled = 0;
    // Ohne content-length, rund 6 MB: bodyLimit müsste ihn vollständig puffern
    const body = new ReadableStream({
      pull(controller) {
        pulled += 1;
        if (pulled > 100) controller.close();
        else controller.enqueue(new Uint8Array(64 * 1024));
      },
    });
    const res = await app.request(path, { method: 'POST', headers: { 'sec-fetch-site': 'same-origin', 'content-type': type }, body, duplex: 'half' });
    assert.equal(res.status, 401, path);
    assert.equal((await res.json()).error.code, 'UNAUTHENTICATED');
    // Höchstens der vom Stream vorab angeforderte Chunk, nie der ganze Body
    assert.ok(pulled <= 2, `${path}: gelesene Chunks ${pulled}`);
  }
});
