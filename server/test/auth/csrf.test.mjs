import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { createCsrf } from '../../middleware/csrf.mjs';

const mk = (opts) => {
  const app = new Hono();
  app.use('/api/*', createCsrf(opts));
  app.all('/api/*', (c) => c.text('ok'));
  return app;
};
const J = 'application/json';
const post = (app, path, headers) => app.request(path, { method: 'POST', headers, body: '{}' });
const code = async (r) => (await r.json()).error.code;

describe('csrf', () => {
  test('same-origin plus JSON passiert', async () => {
    assert.equal((await post(mk(), '/api/x', { 'sec-fetch-site': 'same-origin', 'content-type': 'application/json; charset=utf-8' })).status, 200);
  });
  for (const v of ['same-site', 'cross-site', 'none']) {
    test(`Sec-Fetch-Site ${v} ergibt 403 auch bei passendem Origin`, async () => {
      const r = await post(mk(), '/api/x', { 'sec-fetch-site': v, origin: 'http://h.test', host: 'h.test', 'content-type': J });
      assert.equal(r.status, 403);
      assert.equal(await code(r), 'CSRF');
    });
  }
  test('ohne Sec-Fetch-Site: Origin-Host gleich Host passiert', async () => {
    assert.equal((await post(mk(), '/api/x', { origin: 'http://h.test', host: 'h.test', 'content-type': J })).status, 200);
  });
  test('fremder oder fehlender Origin ergibt 403', async () => {
    assert.equal((await post(mk(), '/api/x', { origin: 'http://evil.test', host: 'h.test', 'content-type': J })).status, 403);
    assert.equal((await post(mk(), '/api/x', { host: 'h.test', 'content-type': J })).status, 403);
  });
  test('GET, HEAD, OPTIONS werden nie geprüft', async () => {
    for (const method of ['GET', 'HEAD', 'OPTIONS']) {
      assert.equal((await mk().request('/api/x', { method, headers: { 'sec-fetch-site': 'cross-site' } })).status, 200);
    }
  });
  test('text/plain ergibt 415, 403 hat Vorrang', async () => {
    const r = await post(mk(), '/api/x', { 'sec-fetch-site': 'same-origin', 'content-type': 'text/plain' });
    assert.equal(r.status, 415);
    assert.equal(await code(r), 'UNSUPPORTED_MEDIA_TYPE');
    assert.equal((await post(mk(), '/api/x', { 'sec-fetch-site': 'cross-site', 'content-type': 'text/plain' })).status, 403);
  });
  test('Ausnahmepfade', async () => {
    const app = mk({ contentTypeExceptions: [{ pathPrefix: '/api/upload', types: ['multipart/form-data'] }] });
    const mp = 'multipart/form-data; boundary=x';
    assert.equal((await post(app, '/api/upload/x', { 'sec-fetch-site': 'same-origin', 'content-type': mp })).status, 200);
    assert.equal((await post(app, '/api/auth/login', { 'sec-fetch-site': 'same-origin', 'content-type': mp })).status, 415);
    assert.equal((await post(app, '/api/upload/x', { 'sec-fetch-site': 'cross-site', 'content-type': mp })).status, 403);
  });
  test('trustProxy: X-Forwarded-Host zählt nur dann', async () => {
    const h = { origin: 'http://pub.test', host: 'intern:3000', 'x-forwarded-host': 'pub.test', 'content-type': J };
    assert.equal((await post(mk({ trustProxy: true }), '/api/x', h)).status, 200);
    assert.equal((await post(mk(), '/api/x', h)).status, 403);
  });
});
