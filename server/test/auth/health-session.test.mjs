// WR-06: Der Health-Check darf nicht vom Sitzungs-Lookup abhängen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../app.mjs';
import { loadConfig } from '../../config.mjs';

const config = loadConfig({ DATABASE_URL: 'postgres://u:p@127.0.0.1:1/x', REGISTRATION: 'open' });
const okSql = async () => [{ '?column?': 1 }];
const hang = () => new Promise(() => {});
const headers = { cookie: 'join_session=abc' };

/** Store-Stub, der die Aufrufe von lookup zählt. */
function stubStore(result = async () => null) {
  const store = {
    calls: 0,
    lookup: () => { store.calls += 1; return result(); },
    touch: async () => {},
  };
  return store;
}

const mkApp = (sql, store) => createApp({ sql, config: { ...config, cookieSecure: false }, store, healthTimeoutMs: 50 });

for (const method of ['GET', 'HEAD']) {
  test(`health (${method}) mit Cookie führt keinen Sitzungs-Lookup aus`, async () => {
    const store = stubStore();
    const res = await mkApp(okSql, store).request('/api/health', { method, headers });
    assert.equal(store.calls, 0);
    // WR-01 (Re-Review): HEAD darf nicht am Default-deny scheitern
    assert.equal(res.status, 200);
  });

  test(`health (${method}) ohne Cookie: 200`, async () => {
    const res = await mkApp(okSql, stubStore()).request('/api/health', { method });
    assert.equal(res.status, 200);
  });
}

test('health mit Cookie: 200 bei erreichbarer Datenbank', async () => {
  const res = await mkApp(okSql, stubStore()).request('/api/health', { headers });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: 'ok' });
});

test('health mit Cookie und hängender Datenbank: 503 nach Zeitlimit', { timeout: 2000 }, async () => {
  const t0 = Date.now();
  const res = await mkApp(hang, stubStore(hang)).request('/api/health', { headers });
  assert.ok(Date.now() - t0 < 1000);
  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), { error: { code: 'DB_UNAVAILABLE' } });
});

test('andere Pfade mit Cookie rufen lookup weiterhin auf', async () => {
  const store = stubStore();
  const res = await mkApp(okSql, store).request('/api/auth/me', { headers });
  assert.equal(res.status, 401);
  assert.deepEqual(await res.json(), { error: { code: 'UNAUTHENTICATED' } });
  assert.equal(store.calls, 1);
});
