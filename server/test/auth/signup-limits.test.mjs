// Signup-Limits ohne Datenbank: voller Code-Bucket (Re-Review WR-02).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../app.mjs';
import { loadConfig } from '../../config.mjs';
import { createRateLimiter } from '../../middleware/rate-limit.mjs';
import { createCountingHasher, signup } from '../helpers/auth.mjs';

const CODE = 'ein-langer-testcode-123';
const OK = { name: 'Max', email: 'max@example.de', password: 'geheim123' };

/** sql-Stub: insert liefert eine Zeile. */
function stubSql() {
  const sql = async () => {
    return [{ id: '00000000-0000-4000-8000-000000000001', name: 'Max', email: 'max@example.de' }];
  };
  sql.begin = async (fn) => fn(sql);
  return sql;
}

const stubStore = {
  async lookup() { return null; },
  async touch() {},
  async delete() {},
  async rotate() { return 'neu'; },
};

function build({ registration = 'open', sql = stubSql(), limits, limiter, hasher = createCountingHasher() } = {}) {
  const env = { DATABASE_URL: 'postgres://u:p@127.0.0.1:1/x', REGISTRATION: registration };
  if (registration === 'code') env.REGISTRATION_CODE = CODE;
  const config = loadConfig(env);
  const getIp = (c) => c.req.header('x-test-ip') ?? '10.0.0.1';
  return createApp({ sql, config, hasher, limits, limiter, getIp, store: stubStore });
}

const from = (ip) => ({ 'x-test-ip': ip });

test('voller signup-code:ip-Bucket: neue IP mit gültigem Code kommt durch', async () => {
  const app = build({ registration: 'code', limiter: createRateLimiter({ maxKeys: 3 }) });
  const { limit } = app.deps.limits.signupCodeIp;
  // Drei Angreifer-IPs schöpfen ihr Code-Kontingent vollständig aus
  for (const ip of ['10.9.0.1', '10.9.0.2', '10.9.0.3']) {
    for (let i = 0; i < limit; i++) assert.equal((await signup(app, { ...OK, code: 'falsch' }, from(ip))).status, 403);
    assert.equal((await signup(app, { ...OK, code: 'falsch' }, from(ip))).status, 429);
  }
  const res = await signup(app, { ...OK, code: CODE }, from('10.0.0.7'));
  assert.equal(res.status, 201);
});
