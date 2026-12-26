// Parallelität (CR-01, WR-05): Login und Passwortwechsel reservieren vor der Ableitung. Ohne Datenbank.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createApp } from '../../app.mjs';
import { loadConfig } from '../../config.mjs';
import { createPasswordHasher } from '../../auth/password.mjs';
import { AUTH_LIMITS } from '../../middleware/rate-limit.mjs';
import { createCountingHasher, post } from '../helpers/auth.mjs';

const USER = { id: '00000000-0000-4000-8000-000000000001', name: 'Test', email: 'test@example.org' };
const PASSWORD = 'richtiges-passwort-123';
const WRONG = 'falsches-passwort-123';
const COOKIE = { cookie: 'join_session=gueltig' };
const WIDE = 100;

/** Hasher ohne Warteschlange: jede zweite gleichzeitige Ableitung scheitert mit BUSY. */
function createNarrowHasher() {
  const state = { derivations: 0 };
  const scrypt = (pw, salt, len, o, cb) => {
    state.derivations++;
    crypto.scrypt(pw, salt, len, { ...o, N: 1024 }, cb);
  };
  return Object.assign(createPasswordHasher({ argon2: undefined, scrypt, maxConcurrent: 1, maxQueue: 0 }), { state });
}

function stubSql({ hash, fail = () => false } = {}) {
  const sql = async (strings) => {
    if (fail()) throw new Error('db weg');
    const query = strings.join('?');
    if (query.includes('where email_norm')) return hash ? [{ ...USER, password_hash: hash }] : [];
    if (query.includes('select password_hash')) return [{ password_hash: hash }];
    return [];
  };
  sql.begin = async (fn) => fn(sql);
  return sql;
}

const stubStore = {
  async lookup(token) {
    return token === 'gueltig' ? { tokenHash: Buffer.alloc(32), remember: false, user: USER } : null;
  },
  async touch() {},
  async delete() {},
  async rotate() { return 'neu'; },
};

function build({ sql = stubSql(), limits, hasher = createCountingHasher() } = {}) {
  const config = loadConfig({ DATABASE_URL: 'postgres://u:p@127.0.0.1:1/x', REGISTRATION: 'open' });
  const getIp = (c) => c.req.header('x-test-ip') ?? '10.0.0.1';
  const app = createApp({ sql, config, hasher, limits, getIp, store: stubStore });
  return { app, hasher };
}

/** Nutzer mit echtem Hash aus demselben Hasher; der Zähler startet danach bei 0. */
async function buildWithUser({ limits, hasher = createCountingHasher() } = {}) {
  const hash = await hasher.hashPassword(PASSWORD);
  hasher.state.derivations = 0;
  return build({ sql: stubSql({ hash }), limits, hasher });
}

const login = (app, email, { ip = '10.0.0.1', password = WRONG } = {}) =>
  post(app, '/api/auth/login', { email, password }, { 'x-test-ip': ip });

const change = (app) =>
  post(app, '/api/auth/password', { oldPassword: WRONG, newPassword: 'neues-passwort-123' }, COOKIE);

const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

const tally = (responses) => responses.reduce((acc, r) => ({ ...acc, [r.status]: (acc[r.status] ?? 0) + 1 }), {});

function assertRetryAfter(responses, status) {
  for (const r of responses.filter((x) => x.status === status)) assert.ok(Number(r.headers.get('retry-after')) > 0);
}

test('40 parallele Fehlversuche, eine E-Mail (unbekannt): höchstens 5 Ableitungen', async () => {
  const { app, hasher } = build({ limits: { inflightIp: WIDE } });
  const res = await Promise.all(times(40, () => login(app, 'opfer@example.org')));
  assert.ok(hasher.state.derivations <= 5, `derivations=${hasher.state.derivations}`);
  assert.deepEqual(tally(res), { 401: 5, 429: 35 });
  assert.equal((await res.find((r) => r.status === 401).json()).error.code, 'INVALID_CREDENTIALS');
  assertRetryAfter(res, 429);
});

test('40 parallele Fehlversuche, eine E-Mail (bekannt): höchstens 5 Ableitungen', async () => {
  const { app, hasher } = await buildWithUser({ limits: { inflightIp: WIDE } });
  const res = await Promise.all(times(40, () => login(app, USER.email)));
  assert.ok(hasher.state.derivations <= 5, `derivations=${hasher.state.derivations}`);
  assert.deepEqual(tally(res), { 401: 5, 429: 35 });
});

test('IP-Limit: 40 E-Mails von einer IP, höchstens loginIp.limit Ableitungen', async () => {
  const { app, hasher } = build({ limits: { inflightIp: WIDE } });
  const res = await Promise.all(times(40, (i) => login(app, `n${i}@example.org`)));
  const { limit } = AUTH_LIMITS.loginIp;
  assert.ok(hasher.state.derivations <= limit, `derivations=${hasher.state.derivations}`);
  assert.deepEqual(tally(res), { 401: limit, 429: 40 - limit });
});

test('In-flight-Grenze: höchstens 4 gleichzeitige Ableitungen je IP', async () => {
  const { app, hasher } = build();
  const res = await Promise.all(times(40, (i) => login(app, `n${i}@example.org`)));
  assert.deepEqual(tally(res), { 401: 4, 503: 36 });
  assert.ok(hasher.state.derivations <= 4, `derivations=${hasher.state.derivations}`);
  assert.equal((await res.find((r) => r.status === 503).json()).error.code, 'BUSY');
  assertRetryAfter(res, 503);
  // Plätze sind wieder frei, abgewiesene Anfragen haben kein Kontingent verbraucht
  assert.equal((await login(app, 'danach@example.org')).status, 401);
});

test('Zwei Quellen füllen die Hasher-Warteschlange nicht', async () => {
  const { app, hasher } = build();
  const wave = (ip, prefix, n) => Promise.all(times(n, (i) => login(app, `${prefix}${i}@example.org`, { ip })));
  const [a, b, c] = await Promise.all([
    wave('10.0.0.1', 'a', 20),
    wave('10.0.0.2', 'b', 20),
    wave('10.0.0.3', 'c', 4),
  ]);
  assert.deepEqual(tally(a), { 401: 4, 503: 16 });
  assert.deepEqual(tally(b), { 401: 4, 503: 16 });
  assert.deepEqual(tally(c), { 401: 4 });
  assert.ok(hasher.state.derivations <= 12, `derivations=${hasher.state.derivations}`);
});

test('25 erfolgreiche Logins nacheinander: kein 429', async () => {
  const { app } = await buildWithUser();
  const statuses = [];
  for (let i = 0; i < 25; i++) statuses.push((await login(app, USER.email, { password: PASSWORD })).status);
  assert.deepEqual(statuses, Array(25).fill(200));
});

test('Passwortwechsel: 40 parallele Fehlversuche, höchstens 5 Ableitungen', async () => {
  const { app, hasher } = await buildWithUser({ limits: { inflightIp: WIDE } });
  const res = await Promise.all(times(40, () => change(app)));
  assert.ok(hasher.state.derivations <= 5, `derivations=${hasher.state.derivations}`);
  assert.deepEqual(tally(res), { 403: 5, 429: 35 });
  assert.equal((await res.find((r) => r.status === 403).json()).error.code, 'INVALID_CREDENTIALS');
  assertRetryAfter(res, 429);
});

test('Passwortwechsel teilt sich die In-flight-Grenze je IP', async () => {
  const { app, hasher } = await buildWithUser();
  const res = await Promise.all(times(20, () => change(app)));
  assert.deepEqual(tally(res), { 403: 4, 503: 16 });
  assert.ok(hasher.state.derivations <= 4, `derivations=${hasher.state.derivations}`);
});

test('Login: BUSY zählt gegen die IP, nicht gegen die E-Mail', async () => {
  const rule = { limit: 3, windowMs: 60000 };
  const { app } = build({ hasher: createNarrowHasher(), limits: { loginIp: rule, loginEmail: rule, inflightIp: WIDE } });
  const res = await Promise.all(times(10, () => login(app, 'x@example.org')));
  assert.deepEqual(tally(res), { 401: 1, 429: 7, 503: 2 });
  assert.equal((await login(app, 'andere@example.org')).status, 429);
  assert.equal((await login(app, 'x@example.org', { ip: '10.0.0.2' })).status, 401);
});

test('Passwortwechsel: BUSY gibt die E-Mail-Reservierung frei', async () => {
  const { app } = await buildWithUser({
    hasher: createNarrowHasher(),
    limits: { loginEmail: { limit: 2, windowMs: 60000 }, inflightIp: WIDE },
  });
  const res = await Promise.all(times(5, () => change(app)));
  assert.ok(res.some((r) => r.status === 503), JSON.stringify(tally(res)));
  assert.equal((await change(app)).status, 403);
});

test('DB-Fehler gibt Reservierungen und In-flight-Platz wieder frei', async (t) => {
  t.mock.method(console, 'error', () => {});
  let down = true;
  const rule = { limit: 1, windowMs: 60000 };
  const { app } = build({ sql: stubSql({ fail: () => down }), limits: { loginIp: rule, loginEmail: rule, inflightIp: 1 } });
  assert.equal((await login(app, 'x@example.org')).status, 500);
  assert.equal((await login(app, 'x@example.org')).status, 500);
  down = false;
  assert.equal((await login(app, 'x@example.org')).status, 401);
});
