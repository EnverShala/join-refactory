import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ServerAuthGateway } from '../../src/app/auth/http-gateway.js';
import { detectServerMode, resetServerModeCache, serverUnreachable } from '../../src/app/auth/server-mode.js';
import { AUTH_CODES, AuthError } from '../../src/app/auth/gateway.js';

const ID = '123e4567-e89b-12d3-a456-426614174000';
const user = { id: ID, name: 'Ada', email: 'ada@example.org' };

const reply = (status, body, headers = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: (k) => ({ 'content-type': 'application/json', ...headers })[k.toLowerCase()] ?? null },
  json: async () => body,
});

function setup(responses, options = {}) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    const r = responses.shift();
    if (r instanceof Error) throw r;
    return r;
  };
  const marks = { written: [], cleared: 0, marker: null, deleted: [] };
  const session = {
    writeSession: (m) => { marks.written.push(m); marks.marker = m; return true; },
    clearSession: () => { marks.cleared++; marks.marker = null; },
    readSession: () => marks.marker,
  };
  const local = { logInGuest: async () => 'guest-called', currentAccount: async () => 'local-acc', renameCurrent: async () => 'local-rename', deleteAccount: async (o) => { marks.deleted.push(o); } };
  const gw = new ServerAuthGateway({ fetchImpl, local, session, ...options });
  return { gw, calls, marks };
}

test('detectServerMode: Server, 404, Netzfehler, Nicht-JSON, Timeout, 5xx, Cache', async () => {
  resetServerModeCache();
  assert.deepEqual(await detectServerMode({ fetchImpl: async () => reply(200, { registration: 'code' }) }), { server: true, registration: 'code' });
  resetServerModeCache();
  assert.deepEqual(await detectServerMode({ fetchImpl: async () => reply(404, {}) }), { server: false });
  resetServerModeCache();
  assert.deepEqual(await detectServerMode({ fetchImpl: async () => { throw new TypeError('net'); } }), { server: false, transient: true });
  resetServerModeCache();
  assert.deepEqual(await detectServerMode({ fetchImpl: async () => reply(200, { registration: 'x' }, { 'content-type': 'text/html' }) }), { server: false, ambiguous: true });
  resetServerModeCache();
  const slow = (_u, { signal }) => new Promise((_, rej) => signal.addEventListener('abort', () => rej(new Error('abort'))));
  assert.deepEqual(await detectServerMode({ fetchImpl: slow, timeoutMs: 20 }), { server: false, transient: true });
  for (const status of [500, 502, 503]) {
    resetServerModeCache();
    assert.deepEqual(await detectServerMode({ fetchImpl: async () => reply(status, {}) }), { server: false, transient: true }, String(status));
  }
  // gecacht
  assert.deepEqual(await detectServerMode({ fetchImpl: async () => reply(200, { registration: 'open' }) }), { server: false, transient: true });
  resetServerModeCache();
});

// WR-03 (Re-Review): Nur 404 heisst eindeutig "kein Server"; andere Antworten sind mehrdeutig.
test('detectServerMode: 4xx ausser 404, Nicht-JSON und JSON ohne registration sind mehrdeutig', async () => {
  for (const status of [400, 401, 403, 405, 408, 429]) {
    resetServerModeCache();
    assert.deepEqual(await detectServerMode({ fetchImpl: async () => reply(status, {}) }), { server: false, ambiguous: true }, String(status));
  }
  resetServerModeCache();
  assert.deepEqual(await detectServerMode({ fetchImpl: async () => reply(200, {}, { 'content-type': 'text/html' }) }), { server: false, ambiguous: true });
  resetServerModeCache();
  assert.deepEqual(await detectServerMode({ fetchImpl: async () => reply(200, { foo: 1 }) }), { server: false, ambiguous: true });
  resetServerModeCache();
  assert.deepEqual(await detectServerMode({ fetchImpl: async () => reply(404, {}, { 'content-type': 'text/plain' }) }), { server: false });
  resetServerModeCache();
});

test('serverUnreachable: Server-Marker bleibt bei vorübergehender oder mehrdeutiger Probe', () => {
  const server = { accountId: ID, mode: 'server' };
  const local = { accountId: ID, mode: 'local' };
  for (const path of ['/dashboard', '/board', '/login', '/settings']) {
    assert.equal(serverUnreachable(server, path, { server: false, transient: true }), true, path);
    assert.equal(serverUnreachable(server, path, { server: false, ambiguous: true }), true, path);
    assert.equal(serverUnreachable(server, path, { server: false }), false, path);
    assert.equal(serverUnreachable(server, path, { server: true, registration: 'open' }), false, path);
    assert.equal(serverUnreachable(local, path, { server: false }), false, path);
  }
});

// WR-04 (Re-Review): Ohne Marker auf /login und /signup kein stiller Rückfall auf lokale Konten.
test('serverUnreachable: ohne Marker nur bei vorübergehendem Fehler auf login und signup', () => {
  for (const path of ['/login', '/signup']) {
    assert.equal(serverUnreachable(null, path, { server: false, transient: true }), true, path);
    // Statischer Betrieb (404) und mehrdeutige Antworten (Static-Fallback) bleiben lokal
    assert.equal(serverUnreachable(null, path, { server: false }), false, path);
    assert.equal(serverUnreachable(null, path, { server: false, ambiguous: true }), false, path);
    assert.equal(serverUnreachable(null, path, { server: true, registration: 'open' }), false, path);
  }
  for (const path of ['/settings', '/dashboard', '/']) {
    assert.equal(serverUnreachable(null, path, { server: false, transient: true }), false, path);
  }
  // Lokales Konto oder Gast: keine Probe-Abhängigkeit
  assert.equal(serverUnreachable({ accountId: 'guest' }, '/login', { server: false, transient: true }), false);
});

test('detectServerMode: verwirft den ungelesenen Body', async () => {
  for (const res of [reply(404, {}), reply(503, {}), reply(200, {}, { 'content-type': 'text/html' })]) {
    resetServerModeCache();
    let cancelled = 0;
    res.body = { cancel: async () => { cancelled++; } };
    await detectServerMode({ fetchImpl: async () => res });
    assert.equal(cancelled, 1, String(res.status));
  }
  resetServerModeCache();
});

test('logIn: JSON-Request, Marker und Konto mit mode server', async () => {
  const { gw, calls, marks } = setup([reply(200, { user })]);
  const acc = await gw.logIn({ email: 'ada@example.org', password: 'geheim1234' });
  assert.equal(calls[0].url, '/api/auth/login');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.credentials, 'same-origin');
  assert.equal(calls[0].init.headers['content-type'], 'application/json');
  assert.equal(JSON.parse(calls[0].init.body).email, 'ada@example.org');
  assert.deepEqual(marks.written, [{ accountId: ID, mode: 'server' }]);
  assert.equal(acc.isGuest, false);
  assert.equal(acc.mode, 'server');
});

test('Fehlerabbildung', async () => {
  let { gw } = setup([reply(401, { error: { code: 'INVALID_CREDENTIALS' } })]);
  await assert.rejects(gw.logIn({ email: 'a', password: 'b' }), (e) => e instanceof AuthError && e.code === AUTH_CODES.INVALID_CREDENTIALS);
  ({ gw } = setup([reply(429, { error: { code: 'RATE_LIMITED' } }, { 'retry-after': '60' })]));
  await assert.rejects(gw.logIn({ email: 'a', password: 'b' }), (e) => e.code === AUTH_CODES.RATE_LIMITED && e.retryAfter === 60);
  ({ gw } = setup([reply(500, { error: { code: 'WAT' } })]));
  await assert.rejects(gw.signUp({}), (e) => e.code === AUTH_CODES.SERVER);
  ({ gw } = setup([new TypeError('net')]));
  await assert.rejects(gw.logIn({}), (e) => e.code === AUTH_CODES.NETWORK && e.cause instanceof TypeError);
});

test('Fehlerabbildung: Serverantworten ohne bekannten Code', async () => {
  const cases = [
    [403, 'CSRF', 'SERVER'],
    [413, 'PAYLOAD_TOO_LARGE', 'SERVER'],
    [415, 'UNSUPPORTED_MEDIA_TYPE', 'SERVER'],
    [500, 'INTERNAL', 'SERVER'],
    [500, null, 'SERVER'],
    [502, null, 'NETWORK'],
    [503, 'DB_UNAVAILABLE', 'NETWORK'],
    [504, null, 'NETWORK'],
    [503, 'BUSY', 'BUSY'],
    [503, 'RATE_LIMITED', 'SERVER'],
  ];
  for (const [status, code, expected] of cases) {
    const res = reply(status, code ? { error: { code } } : null);
    if (!code) res.json = async () => { throw new SyntaxError('kein JSON'); };
    const { gw } = setup([res]);
    await assert.rejects(gw.logIn({}), (e) => e.code === AUTH_CODES[expected], `${status} ${code}`);
  }
});

test('401 UNAUTHENTICATED ausserhalb von GET /api/auth/me loescht den Marker', async () => {
  for (const call of [(gw) => gw.renameCurrent('Neu'), (gw) => gw.changePassword('alt12345', 'neu12345')]) {
    const { gw, marks } = setup([reply(401, { error: { code: 'UNAUTHENTICATED' } })]);
    marks.marker = { accountId: ID };
    await assert.rejects(call(gw), (e) => e.code === AUTH_CODES.UNAUTHENTICATED);
    assert.equal(marks.cleared, 1);
    assert.equal(marks.marker, null);
  }
});

test('401 INVALID_CREDENTIALS laesst den Marker stehen', async () => {
  const { gw, marks } = setup([reply(401, { error: { code: 'INVALID_CREDENTIALS' } })]);
  marks.marker = { accountId: ID };
  await assert.rejects(gw.logIn({ email: 'a', password: 'b' }), (e) => e.code === AUTH_CODES.INVALID_CREDENTIALS);
  assert.equal(marks.cleared, 0);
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
  const current = await gw.currentAccount();
  assert.equal(current.id, ID);
  assert.equal(current.mode, 'server');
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

test('logOut: 401 UNAUTHENTICATED gilt als Erfolg', async () => {
  const { gw, marks } = setup([reply(401, { error: { code: 'UNAUTHENTICATED' } })]);
  marks.marker = { accountId: ID };
  await gw.logOut();
  assert.equal(marks.marker, null);
});

test('logOut: Fehler behaelt den Marker, erneuter Aufruf sendet wieder', async () => {
  const { gw, calls, marks } = setup([new TypeError('net'), reply(500, { error: { code: 'INTERNAL' } }), reply(204, null)]);
  marks.marker = { accountId: ID };
  await assert.rejects(gw.logOut(), (e) => e.code === AUTH_CODES.NETWORK);
  assert.deepEqual(marks.marker, { accountId: ID });
  await assert.rejects(gw.logOut(), (e) => e.code === AUTH_CODES.SERVER);
  assert.deepEqual(marks.marker, { accountId: ID });
  await gw.logOut();
  assert.equal(marks.marker, null);
  assert.deepEqual(calls.map((c) => c.url), Array(3).fill('/api/auth/logout'));
});

test('logOut: Gast oder ohne Marker ohne Request', async () => {
  for (const marker of [{ accountId: 'guest' }, null]) {
    const { gw, calls, marks } = setup([]);
    marks.marker = marker;
    await gw.logOut();
    assert.equal(calls.length, 0);
    assert.equal(marks.marker, null);
  }
});

test('deleteAccount: Server-Konto wirft SERVER, Gast delegiert', async () => {
  const { gw, calls, marks } = setup([]);
  marks.marker = { accountId: ID };
  await assert.rejects(async () => gw.deleteAccount(), (e) => e instanceof AuthError && e.code === AUTH_CODES.SERVER);
  assert.equal(marks.deleted.length, 0);
  assert.deepEqual(marks.marker, { accountId: ID });
  assert.equal(calls.length, 0);
  marks.marker = { accountId: 'guest' };
  const opts = { onWaiting: () => {} };
  await gw.deleteAccount(opts);
  assert.deepEqual(marks.deleted, [opts]);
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

test('signUp: Konto mit mode server und Marker', async () => {
  const { gw, marks } = setup([reply(201, { user })]);
  const acc = await gw.signUp({});
  assert.equal(acc.mode, 'server');
  assert.deepEqual(marks.written, [{ accountId: ID, mode: 'server' }]);
});

const unauthenticated = () => reply(401, { error: { code: 'UNAUTHENTICATED' } });
const settled = (promise) => Promise.race([
  promise.then(() => true, () => true),
  new Promise((res) => setTimeout(() => res(false), 20)),
]);

test('onUnauthenticated: einmal aufgerufen, Aufrufe bleiben offen, Marker bleibt für den Handler', async () => {
  let calls = 0;
  const { gw, marks } = setup([unauthenticated(), unauthenticated()], { onUnauthenticated: () => { calls++; } });
  marks.marker = { accountId: ID };
  assert.equal(await settled(gw.renameCurrent('Neu')), false);
  assert.equal(await settled(gw.changePassword('alt12345', 'neu12345')), false);
  assert.equal(calls, 1);
  assert.equal(marks.cleared, 0);
});

test('onUnauthenticated: nachträglich setzbar', async () => {
  let calls = 0;
  const { gw } = setup([unauthenticated()]);
  gw.onUnauthenticated = () => { calls++; };
  assert.equal(await settled(gw.renameCurrent('Neu')), false);
  assert.equal(calls, 1);
});

test('onUnauthenticated: nicht bei GET /me, Logout und falschem Passwort', async () => {
  let calls = 0;
  const options = { onUnauthenticated: () => { calls++; } };
  let { gw, marks } = setup([unauthenticated()], options);
  marks.marker = { accountId: ID };
  assert.equal(await gw.currentAccount(), null);
  ({ gw, marks } = setup([unauthenticated()], options));
  marks.marker = { accountId: ID };
  await gw.logOut();
  assert.equal(marks.marker, null);
  ({ gw } = setup([reply(401, { error: { code: 'INVALID_CREDENTIALS' } })], options));
  await assert.rejects(gw.changePassword('falsch', 'neu12345'), (e) => e.code === AUTH_CODES.INVALID_CREDENTIALS);
  assert.equal(calls, 0);
});

test('contactId: aus Signup-, Login- und me-Antwort, ohne Feld null', async () => {
  const withContact = { ...user, contactId: 'c1' };
  for (const [u, expected] of [[withContact, 'c1'], [user, null]]) {
    let { gw } = setup([reply(201, { user: u })]);
    assert.equal((await gw.signUp({})).contactId, expected);
    ({ gw } = setup([reply(200, { user: u })]));
    assert.equal((await gw.logIn({ email: 'a', password: 'b' })).contactId, expected);
    let marks;
    ({ gw, marks } = setup([reply(200, { user: u })]));
    marks.marker = { accountId: ID };
    assert.equal((await gw.currentAccount()).contactId, expected);
  }
});

test('deleteServerAccount: POST mit Passwort im Body, bei 204 ist die Sitzung weg', async () => {
  const { gw, calls, marks } = setup([reply(204, null)]);
  marks.marker = { accountId: ID };
  assert.equal(await gw.deleteServerAccount('geheim1234'), undefined);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, '/api/auth/delete-account');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.credentials, 'same-origin');
  assert.equal(calls[0].init.headers['content-type'], 'application/json');
  assert.deepEqual(JSON.parse(calls[0].init.body), { password: 'geheim1234' });
  assert.equal(marks.cleared, 1);
  assert.equal(marks.marker, null);
});

test('deleteServerAccount: 403 INVALID_PASSWORD ohne Sitzungsablauf', async () => {
  let expired = 0;
  const { gw, marks } = setup([reply(403, { error: { code: 'INVALID_PASSWORD' } })], { onUnauthenticated: () => { expired++; } });
  marks.marker = { accountId: ID };
  await assert.rejects(gw.deleteServerAccount('falsch'), (e) => e instanceof AuthError && e.code === AUTH_CODES.INVALID_PASSWORD);
  assert.equal(expired, 0);
  assert.equal(marks.cleared, 0);
  assert.deepEqual(marks.marker, { accountId: ID });
});

test('deleteServerAccount: 429 und Netzfehler lassen die Sitzung bestehen', async () => {
  const cases = [
    [reply(429, { error: { code: 'RATE_LIMITED' } }, { 'retry-after': '30' }), 'RATE_LIMITED'],
    [new TypeError('net'), 'NETWORK'],
  ];
  for (const [response, code] of cases) {
    const { gw, marks } = setup([response]);
    marks.marker = { accountId: ID };
    await assert.rejects(gw.deleteServerAccount('pw'), (e) => e.code === AUTH_CODES[code]);
    assert.deepEqual(marks.marker, { accountId: ID });
  }
});
