// Server-E2E: echter Node-Server (Statik plus API) mit Wegwerf-DBs.
// Port 4174: strenge Produktions-Prüfungen. Port 4175: lockere Zusatzinstanz nur für die Contract-Suite.
// Nur node:-Imports und relative Imports. Die Wegwerf-DBs kommen aus test-db.mjs (Loopback, _test-Schema).
import { createServer } from 'node:http';
import { loadConfig } from '../server/config.mjs';
import { createApp } from '../server/app.mjs';
import { createCombinedServer } from '../server/main.mjs';
import { DEFAULT_META_KEYS } from '../server/routes/entities.mjs';
import { resetDb } from '../server/test/helpers/pg-repo.mjs';
import { createTestDb, probeDb } from '../server/test/helpers/test-db.mjs';

export const E2E_CODE = 'e2e-team-code';

if (!(await probeDb())) {
  console.error('Test-Postgres nicht erreichbar. Bitte "npm run db:test:up" ausführen.');
  process.exit(1);
}

// Hochgesetzte Limits nur hier (Produktionswerte bleiben in AUTH_LIMITS)
const big = { limit: 10000, windowMs: 60_000 };
const limits = {
  ...Object.fromEntries(
    ['signupIp', 'signupEmail', 'signupCodeIp', 'loginIp', 'loginEmail', 'importUser'].map((k) => [k, big]),
  ),
  // parallele Signups im Lastnachweis (RESEARCH §1, D-09)
  inflightIp: 100,
};

/**
 * Eine Instanz mit eigener Wegwerf-DB. Playwright beendet den webServer unter Windows hart
 * (keine Signale). Deshalb fordert das globalTeardown das Löschen der DB an, solange der Prozess
 * noch lebt. Die /__e2e/-Endpunkte gibt es nur in diesem Testskript, nur auf Loopback.
 */
async function createInstance({ port, env, appOptions = {}, resettable = false }) {
  const db = await createTestDb();
  const config = loadConfig({
    DATABASE_URL: db.url,
    PORT: String(port),
    HOST: '127.0.0.1',
    COOKIE_SECURE: 'false',
    TRUST_PROXY: 'false',
    ...env,
  });
  const app = createApp({ sql: db.sql, config, limits, ...appOptions });
  const handle = createCombinedServer({ app }).listeners('request')[0];

  let dropped;
  const drop = () => {
    dropped ??= db.drop().then(
      () => true,
      () => {
        console.error('Wegwerf-DB konnte nicht gelöscht werden.');
        return false;
      },
    );
    return dropped;
  };
  const server = createServer(async (req, res) => {
    if (req.method === 'POST' && req.url === '/__e2e/drop-db') {
      return res.writeHead((await drop()) ? 204 : 500).end();
    }
    if (resettable && req.method === 'POST' && req.url === '/__e2e/reset') {
      const ok = await resetDb(db.sql).then(() => true, () => false);
      return res.writeHead(ok ? 204 : 500).end();
    }
    return handle(req, res);
  });
  const listen = () => new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(port, '127.0.0.1', () => {
      console.log(`e2e-server: http://127.0.0.1:${port}/`);
      ok();
    });
  });
  const close = async () => {
    server.close();
    server.closeAllConnections?.();
    await drop();
  };
  return { listen, close };
}

const strict = await createInstance({ port: 4174, env: { REGISTRATION: 'code', REGISTRATION_CODE: E2E_CODE } });
// Lockerungen nur für die Contract-Suite: Die Fälle nutzen Fantasie-Bytes als PNG, den Meta-Schlüssel x und restore-record.
const lax = await createInstance({
  port: 4175,
  env: { REGISTRATION: 'open' },
  resettable: true,
  appOptions: {
    contractRoutes: true,
    verifyImage: () => true,
    metaKeys: { read: [...DEFAULT_META_KEYS.read, 'x'], write: [...DEFAULT_META_KEYS.write, 'x'] },
  },
});

async function shutdown() {
  await Promise.all([strict.close(), lax.close()]);
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// 4175 zuerst: Playwright wartet nur auf den Health-Check von 4174.
try {
  await lax.listen();
  await strict.listen();
} catch (err) {
  console.error(`e2e-server: Port nicht verfügbar (${err?.code ?? 'unbekannt'}).`);
  await Promise.all([strict.close(), lax.close()]);
  process.exit(1);
}
