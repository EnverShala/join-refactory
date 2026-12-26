// Server-E2E: echter Node-Server (Statik plus API) auf Port 4174 mit Wegwerf-DB.
// Nur node:-Imports und relative Imports. Die Wegwerf-DB kommt aus test-db.mjs (Loopback, _test-Schema).
import { createServer } from 'node:http';
import { loadConfig } from '../server/config.mjs';
import { createApp } from '../server/app.mjs';
import { createCombinedServer } from '../server/main.mjs';
import { createTestDb, probeDb } from '../server/test/helpers/test-db.mjs';

export const E2E_CODE = 'e2e-team-code';

if (!(await probeDb())) {
  console.error('Test-Postgres nicht erreichbar. Bitte "npm run db:test:up" ausführen.');
  process.exit(1);
}

const db = await createTestDb();
const config = loadConfig({
  DATABASE_URL: db.url,
  PORT: '4174',
  HOST: '127.0.0.1',
  REGISTRATION: 'code',
  REGISTRATION_CODE: E2E_CODE,
  COOKIE_SECURE: 'false',
  TRUST_PROXY: 'false',
});
// Hochgesetzte Limits nur hier (Produktionswerte bleiben in AUTH_LIMITS)
const big = { limit: 10000, windowMs: 60_000 };
const limits = Object.fromEntries(
  ['signupIp', 'signupEmail', 'signupCodeIp', 'loginIp', 'loginEmail'].map((k) => [k, big]),
);
const app = createApp({ sql: db.sql, config, limits });
const combined = createCombinedServer({ app });
const handle = combined.listeners('request')[0];
// Playwright beendet den webServer unter Windows hart (keine Signale). Deshalb fordert das
// globalTeardown das Löschen der DB an, solange der Prozess noch lebt. Nur in diesem Testskript.
const server = createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== '/__e2e/drop-db') return handle(req, res);
  const ok = await dropDb();
  res.writeHead(ok ? 204 : 500).end();
});

let dropped;
function dropDb() {
  dropped ??= db.drop().then(
    () => true,
    () => {
      console.error('Wegwerf-DB konnte nicht gelöscht werden.');
      return false;
    },
  );
  return dropped;
}
async function shutdown() {
  server.close();
  server.closeAllConnections?.();
  await dropDb();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(4174, '127.0.0.1', () => console.log('e2e-server: http://127.0.0.1:4174/'));
