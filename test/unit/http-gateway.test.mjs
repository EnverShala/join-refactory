import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ServerAuthGateway } from '../../src/app/auth/http-gateway.js';
import { detectServerMode, resetServerModeCache } from '../../src/app/auth/server-mode.js';
import { AUTH_CODES, AuthError } from '../../src/app/auth/gateway.js';

const ID = '123e4567-e89b-12d3-a456-426614174000';
const user = { id: ID, name: 'Ada', email: 'ada@example.org' };

const reply = (status, body, headers = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: (k) => ({ 'content-type': 'application/json', ...headers })[k.toLowerCase()] ?? null },
  json: async () => body,
});

function setup(responses) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    const r = responses.shift();
    if (r instanceof Error) throw r;
    return r;
  };
  const marks = { seeded: [], written: [], cleared: 0, marker: null };
  const session = {
    writeSession: (m) => { marks.written.push(m); marks.marker = m; return true; },
    clearSession: () => { marks.cleared++; marks.marker = null; },
    readSession: () => marks.marker,
  };
  const local = { logInGuest: async () => 'guest-called', currentAccount: async () => 'local-acc', renameCurrent: async () => 'local-rename' };
  const gw = new ServerAuthGateway({ fetchImpl, local, seed: async (a) => { marks.seeded.push(a.id); }, session });
  return { gw, calls, marks };
}

test('detectServerMode: Server, 404, Netzfehler, Nicht-JSON, Timeout, Cache', async () => {
  resetServerModeCache();
  assert.deepEqual(await detectServerMode({ fetchImpl: async () => reply(200, { registration: 'code' }) }), { server: true, registration: 'code' });
  resetServerModeCache();
  assert.deepEqual(await detectServerMode({ fetchImpl: async () => reply(404, {}) }), { server: false });
  resetServerModeCache();
  assert.deepEqual(await detectServerMode({ fetchImpl: async () => { throw new TypeError('net'); } }), { server: false });
  resetServerModeCache();
  assert.deepEqual(await detectServerMode({ fetchImpl: async () => reply(200, { registration: 'x' }, { 'content-type': 'text/html' }) }), { server: false });
  resetServerModeCache();
  const slow = (_u, { signal }) => new Promise((_, rej) => signal.addEventListener('abort', () => rej(new Error('abort'))));
  assert.deepEqual(await detectServerMode({ fetchImpl: slow, timeoutMs: 20 }), { server: false });
  // gecacht
  assert.deepEqual(await detectServerMode({ fetchImpl: async () => reply(200, { registration: 'open' }) }), { server: false });
  resetServerModeCache();
});

test('logIn: JSON-Request, Marker und Seed', async () => {
  const { gw, calls, marks } = setup([reply(200, { user })]);
  const acc = await gw.logIn({ email: 'ada@example.org', password: 'geheim1234' });
  assert.equal(calls[0].url, '/api/auth/login');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.credentials, 'same-origin');
  assert.equal(calls[0].init.headers['content-type'], 'application/json');
  assert.equal(JSON.parse(calls[0].init.body).email, 'ada@example.org');
  assert.deepEqual(marks.written, [{ accountId: ID }]);
  assert.deepEqual(marks.seeded, [ID]);
  assert.equal(acc.isGuest, false);
});

test('Fehlerabbildung', async () => {
  let { gw } = setup([reply(401, { error: { code: 'INVALID_CREDENTIALS' } })]);
  await assert.rejects(gw.logIn({ email: 'a', password: 'b' }), (e) => e instanceof AuthError && e.code === AUTH_CODES.INVALID_CREDENTIALS);
  ({ gw } = setup([reply(429, { error: { code: 'RATE_LIMITED' } }, { 'retry-after': '60' })]));
  await assert.rejects(gw.logIn({ email: 'a', password: 'b' }), (e) => e.code === AUTH_CODES.RATE_LIMITED && e.retryAfter === 60);
  ({ gw } = setup([reply(500, { error: { code: 'WAT' } })]));
  await assert.rejects(gw.signUp({}), (e) => e.code === AUTH_CODES.STORAGE);
  ({ gw } = setup([new TypeError('net')]));
  await assert.rejects(gw.logIn({}), (e) => e.code === AUTH_CODES.STORAGE);
});

test('currentAccount: Gast lokal, 401 löscht Marker, Erfolg', async () => {
  let { gw, marks } = setup([]);
  marks.marker = { accountId: 'guest' };
  assert.equal(await gw.currentAccount(), 'local-acc');
  ({ gw, marks } = setup([reply(401, { error: { code: 'UNAUTHENTICATED' } })]));
  marks.marker = { accountId: ID };
  assert.equal(await gw.currentAccount(), null);
  assert.equal(marks.cleared, 1);
  ({ gw, marks } = setup([reply(200, { user })]));
  marks.marker = { accountId: ID };
  assert.equal((await gw.currentAccount()).id, ID);
  ({ gw } = setup([]));
  assert.equal(await gw.currentAccount(), null);
});

test('logOut: POST mit JSON-Body {} und Marker weg', async () => {
  const { gw, calls, marks } = setup([reply(204, null)]);
  marks.marker = { accountId: ID };
  await gw.logOut();
  assert.equal(calls[0].url, '/api/auth/logout');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.headers['content-type'], 'application/json');
  assert.equal(calls[0].init.body, '{}');
  assert.equal(marks.marker, null);
});

test('Gast, rename und changePassword', async () => {
  let { gw, calls, marks } = setup([reply(200, { user: { ...user, name: 'Neu' } })]);
  assert.equal(await gw.logInGuest(), 'guest-called');
  marks.marker = { accountId: ID };
  assert.equal((await gw.renameCurrent('Neu')).name, 'Neu');
  assert.equal(calls[0].init.method, 'PATCH');
  assert.equal(calls[0].init.headers['content-type'], 'application/json');
  ({ gw, calls } = setup([reply(204, null)]));
  await gw.changePassword('alt12345', 'neu12345');
  assert.equal(calls[0].url, '/api/auth/password');
  assert.deepEqual(JSON.parse(calls[0].init.body), { oldPassword: 'alt12345', newPassword: 'neu12345' });
  ({ gw } = setup([reply(401, { error: { code: 'INVALID_CREDENTIALS' } })]));
  await assert.rejects(gw.changePassword('x', 'y'), (e) => e.code === AUTH_CODES.INVALID_CREDENTIALS);
});
