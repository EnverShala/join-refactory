import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHttpClient } from '../../src/data/http-client.js';

const INSTANCE = '123e4567-e89b-42d3-a456-426614174000';

const reply = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: () => null },
  json: async () => body,
  blob: async () => body,
});

/** Fake-fetch: Antworten der Reihe nach; Error wird geworfen, Funktion bekommt (url, init). */
function fake(...responses) {
  const calls = [];
  const fetchImpl = (url, init) => {
    calls.push({ url, init });
    const r = responses.length > 1 ? responses.shift() : responses[0];
    if (typeof r === 'function') return r(url, init);
    return r instanceof Error ? Promise.reject(r) : Promise.resolve(r);
  };
  return { calls, fetchImpl };
}

/** Hängt, bis der AbortController auslöst (Verhalten von fetch). */
const hang = (url, init) => new Promise((_, reject) => {
  init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
});

const open = Symbol('offen');
const settled = (promise, ms = 30) => Promise.race([promise, new Promise((r) => setTimeout(() => r(open), ms))]);

describe('http-client', () => {
  const client = (f, extra = {}) => createHttpClient({ fetchImpl: f.fetchImpl, instanceId: INSTANCE, ...extra });

  test('GET startet fetch synchron mit Cookie-, Accept- und Instanz-Header', async () => {
    const f = fake(reply(200, [1]));
    const p = client(f).request('GET', '/api/tasks', { query: { columnId: undefined } });
    assert.equal(f.calls.length, 1);
    const { url, init } = f.calls[0];
    assert.equal(url, '/api/tasks');
    assert.equal(init.method, 'GET');
    assert.equal(init.credentials, 'same-origin');
    assert.equal(init.headers.accept, 'application/json');
    assert.equal(init.headers['x-join-instance'], INSTANCE);
    assert.equal(init.body, undefined);
    assert.equal(init.keepalive, undefined);
    assert.deepEqual(await p, [1]);
  });

  test('query enthält nur definierte Werte', async () => {
    const f = fake(reply(200, []));
    await client(f).request('GET', '/api/tasks', { query: { columnId: 'a b', x: undefined } });
    assert.equal(f.calls[0].url, '/api/tasks?columnId=a+b');
  });

  test('DELETE: keepalive und content-type application/json mit leerem Objekt', async () => {
    const f = fake(reply(200, {}));
    await client(f).request('DELETE', '/api/tasks/1');
    const { init } = f.calls[0];
    assert.equal(init.keepalive, true);
    assert.equal(init.headers['content-type'], 'application/json');
    assert.equal(init.body, '{}');
  });

  test('raw: Blob als Body mit eigenem content-type', async () => {
    const f = fake(reply(200, {}));
    const blob = new Blob([new Uint8Array([1])], { type: 'image/png' });
    await client(f).request('POST', '/api/attachments', { raw: blob, contentType: blob.type });
    assert.equal(f.calls[0].init.body, blob);
    assert.equal(f.calls[0].init.headers['content-type'], 'image/png');
  });

  test('2xx liefert den Body, 204 null, blob: true den Blob', async () => {
    const blob = new Blob(['x']);
    assert.deepEqual(await client(fake(reply(200, { a: 1 }))).request('GET', '/x'), { a: 1 });
    assert.equal(await client(fake(reply(204))).request('GET', '/x'), null);
    assert.equal(await client(fake(reply(200, blob))).request('GET', '/x', { blob: true }), blob);
  });

  test('2xx ohne JSON wird STORAGE_UNAVAILABLE internal', async () => {
    const res = { ...reply(200), json: async () => { throw new SyntaxError('kein JSON'); } };
    await assert.rejects(client(fake(res)).request('GET', '/x'), { code: 'STORAGE_UNAVAILABLE', reason: 'internal', remote: true });
  });

  test('Netzfehler: STORAGE_UNAVAILABLE unavailable, remote', async () => {
    const f = fake(new TypeError('offline'));
    await assert.rejects(client(f).request('GET', '/x'), { code: 'STORAGE_UNAVAILABLE', reason: 'unavailable', remote: true });
    assert.equal(f.calls.length, 1);
  });

  test('Timeout bricht per AbortController ab', async () => {
    const f = fake(hang);
    await assert.rejects(client(f, { timeoutMs: 20 }).request('GET', '/x'), { code: 'STORAGE_UNAVAILABLE', reason: 'unavailable', remote: true });
    assert.equal(f.calls[0].init.signal.aborted, true);
  });

  test('409, 503 und 500 werden abgebildet', async () => {
    const at = (status, body) => client(fake(reply(status, body))).request('GET', '/x');
    await assert.rejects(at(409, { error: { code: 'CONFLICT', currentVersion: 4 } }), { code: 'CONFLICT', currentVersion: 4, remote: true });
    await assert.rejects(at(503, null), { code: 'STORAGE_UNAVAILABLE', reason: 'unavailable' });
    await assert.rejects(at(500, { error: { code: 'INTERNAL' } }), { code: 'STORAGE_UNAVAILABLE', reason: 'internal' });
  });

  test('401 mit Handler: genau ein Aufruf, Promises bleiben offen', async () => {
    let handled = 0;
    const closed = [];
    const c = client(fake(reply(401, {})), { onUnauthenticated: () => { handled++; }, onClosed: (r) => closed.push(r) });
    const results = await Promise.all([settled(c.request('GET', '/a')), settled(c.request('GET', '/b'))]);
    assert.deepEqual(results, [open, open]);
    assert.equal(handled, 1);
    assert.equal(closed[0], 'unauthenticated');
  });

  test('401 ohne Handler: UnauthenticatedError mit remote', async () => {
    await assert.rejects(client(fake(reply(401, {}))).request('GET', '/x'), { code: 'UNAUTHENTICATED', remote: true });
  });
});
