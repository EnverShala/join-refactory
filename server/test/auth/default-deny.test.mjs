import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../app.mjs';
import { loadConfig } from '../../config.mjs';
import { PUBLIC_ROUTES } from '../../middleware/session.mjs';

const config = loadConfig({ DATABASE_URL: 'postgres://u:p@127.0.0.1:1/x', REGISTRATION: 'open' });
const user = { id: 'u1', name: 'Max', email: 'max@example.de' };
const VALID = 'A'.repeat(43);
const fakeStore = {
  lookup: async (t) => (t === VALID ? { userId: 'u1', user, remember: false, lastSeen: new Date(), tokenHash: Buffer.alloc(32) } : null),
  touch: async () => false,
  delete: async () => 0,
  rotate: async () => VALID,
};
// sql-Stub: keine Handler sollen die DB erreichen, bevor Schutz greift
const sql = Object.assign(() => Promise.reject(new Error('kein DB-Zugriff')), { begin: () => Promise.reject(new Error('kein DB-Zugriff')) });
const app = createApp({ sql, config, store: fakeStore });

const SAME = { 'sec-fetch-site': 'same-origin', 'content-type': 'application/json' };
const concrete = app.routes
  .filter((r) => r.method !== 'ALL')
  .map((r) => ({ method: r.method, path: r.path.replace(/:[A-Za-z_]+\??/g, 'dummy') }))
  .filter((r) => !r.path.includes('*'));
const isPublic = (r) => PUBLIC_ROUTES.includes(`${r.method} ${r.path}`);
const send = (r, headers) => app.request(r.path, { method: r.method, headers, ...(r.method === 'GET' ? {} : { body: '{}' }) });

describe('Default-deny und CSRF über alle Routen', () => {
  test('Routen wurden gefunden', () => {
    assert.ok(concrete.length >= 8);
    assert.ok(concrete.some((r) => r.path === '/api/auth/password'));
  });

  test('ohne Cookie: 401 außer Allowlist', async () => {
    for (const r of concrete) {
      const res = await send(r, SAME);
      if (isPublic(r)) assert.notEqual(res.status, 401, `${r.method} ${r.path} ist öffentlich`);
      else {
        assert.equal(res.status, 401, `${r.method} ${r.path}`);
        assert.equal((await res.json()).error.code, 'UNAUTHENTICATED');
      }
    }
  });

  test('unsichere Routen mit gültigem Cookie und cross-site: 403 CSRF', async () => {
    for (const r of concrete.filter((x) => !['GET', 'HEAD', 'OPTIONS'].includes(x.method))) {
      const res = await send(r, { 'sec-fetch-site': 'cross-site', 'content-type': 'application/json', cookie: `join_session=${VALID}` });
      assert.equal(res.status, 403, `${r.method} ${r.path}`);
      assert.equal((await res.json()).error.code, 'CSRF');
    }
  });
});
