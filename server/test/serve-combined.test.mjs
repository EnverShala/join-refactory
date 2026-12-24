import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { createCombinedServer, reportError } from '../main.mjs';
import { createApp } from '../app.mjs';
import { loadConfig } from '../config.mjs';
import { CSP } from '../../tools/csp.mjs';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';

const mainPath = fileURLToPath(new URL('../main.mjs', import.meta.url));
const config = loadConfig({ DATABASE_URL: 'postgres://u:p@127.0.0.1:1/x', REGISTRATION: 'open' });
const fakeSql = async () => [{ '?column?': 1 }];
let server;
let port;

before(async () => {
  server = createCombinedServer({ app: createApp({ sql: fakeSql, config }) });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  port = server.address().port;
});
after(() => new Promise((ok) => server.close(ok)));

const raw = (path) => new Promise((ok, fail) => {
  request({ host: '127.0.0.1', port, path, method: 'GET' }, (res) => {
    const chunks = [];
    res.on('data', (c) => chunks.push(c));
    res.on('end', () => ok({ res, body: Buffer.concat(chunks).toString('utf8') }));
  }).on('error', fail).end();
});

test('Statik und API unter einer Origin', async () => {
  let r = await raw('/');
  assert.equal(r.res.statusCode, 200);
  assert.match(r.res.headers['content-type'], /text\/html/);
  assert.equal(r.res.headers['content-security-policy'], CSP);

  r = await raw('/board');
  assert.equal(r.res.statusCode, 200);
  assert.equal(r.res.headers['content-security-policy'], CSP);

  r = await raw('/api/health');
  assert.equal(r.res.statusCode, 200);
  assert.deepEqual(JSON.parse(r.body), { status: 'ok' });
  assert.equal(r.res.headers['content-security-policy'], CSP);

  for (const p of ['/api/gibtsnicht', '/api']) {
    r = await raw(p);
    assert.equal(r.res.statusCode, 404);
    assert.deepEqual(JSON.parse(r.body), { error: 'not_found' });
    assert.equal(r.res.headers['content-security-policy'], CSP);
  }

  r = await raw('/apifoo');
  assert.equal(r.res.statusCode, 404);
  assert.match(r.res.headers['content-type'], /text\/plain/);
  assert.equal(r.res.headers['content-security-policy'], CSP);
});

test('Serverdateien und Konfiguration werden nicht ausgeliefert', async () => {
  for (const p of ['/server/main.mjs', '/server/migrations/0001_init.sql', '/.env.example', '/docker-compose.yml']) {
    const r = await raw(p);
    assert.equal(r.res.statusCode, 404, p);
    assert.equal(r.res.headers['content-security-policy'], CSP, p);
  }
});

function runMain(extra) {
  const env = {};
  for (const k of ['PATH', 'Path', 'SystemRoot']) if (process.env[k]) env[k] = process.env[k];
  return spawnSync(process.execPath, [mainPath], { env: { ...env, ...extra }, encoding: 'utf8', timeout: 20000 });
}

test('Start ohne DATABASE_URL: Exit 1, deutsche Meldung, kein Stacktrace', () => {
  const r = runMain({});
  assert.equal(r.status, 1);
  assert.match(r.stderr, /DATABASE_URL/);
  assert.ok(!r.stderr.includes('    at '));
});

test('Start mit unerreichbarer DB: Exit 1, ohne Passwort', () => {
  const r = runMain({ DATABASE_URL: 'postgres://join:geheimesPW@127.0.0.1:9/join', REGISTRATION: 'open' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /nicht erreichbar/);
  assert.match(r.stderr, /127\.0\.0\.1:9/);
  assert.ok(!r.stderr.includes('geheimesPW'));
  assert.ok(!r.stderr.includes('    at '));
});

test('reportError: unerwarteter Fehler nennt Name und Code, nie die Meldung', (t) => {
  const lines = [];
  t.mock.method(console, 'error', (...a) => lines.push(a.join(' ')));
  const before = process.exitCode;
  try {
    reportError(Object.assign(new Error('geheim-789'), { code: 'EPERM' }));
  } finally {
    process.exitCode = before;
  }
  assert.equal(lines.length, 1);
  assert.match(lines[0], /unerwarteter Fehler\)\. Error \(EPERM\)/);
  assert.ok(!lines[0].includes('geheim'));
});

describe('Start gegen Test-Postgres', { skip: await dbSkipReason() }, () => {
  test('WR-01: belegter Port meldet Port und beendet sich sofort (Pool geschlossen)', async () => {
    const db = await createTestDb();
    const blocker = createServer();
    try {
      await new Promise((ok) => blocker.listen(0, '127.0.0.1', ok));
      const busy = blocker.address().port;
      const t0 = Date.now();
      const r = runMain({ DATABASE_URL: db.url, REGISTRATION: 'open', PORT: String(busy), HOST: '127.0.0.1' });
      const ms = Date.now() - t0;
      assert.equal(r.status, 1, r.stderr);
      assert.match(r.stderr, new RegExp(`Port ${busy} auf 127\\.0\\.0\\.1 ist belegt`));
      assert.ok(!r.stderr.includes('    at '));
      // idle_timeout des Pools liegt bei 30 s; ein offener Pool würde den Prozess so lange halten
      assert.ok(ms < 15000, `Prozess lief ${ms} ms`);
    } finally {
      await new Promise((ok) => blocker.close(ok));
      await db.drop();
    }
  });
});
