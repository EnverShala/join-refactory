import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createCombinedServer } from '../main.mjs';
import { createApp } from '../app.mjs';
import { loadConfig } from '../config.mjs';
import { CSP } from '../../tools/csp.mjs';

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
