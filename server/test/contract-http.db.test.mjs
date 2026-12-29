// Die unveränderte Contract-Suite über HTTP in-process: HttpRepository -> Routen -> Repository -> PgEngine.
import { after, before, describe, test } from 'node:test';
import { createHttpRepository } from '../../src/data/http-repository.js';
import { cases } from '../../test/contract/cases.mjs';
import { DEFAULT_META_KEYS } from '../routes/entities.mjs';
import { apiFetch, loginAs, makeApiApp } from './helpers/api.mjs';
import { assertAdapter, resetDb } from './helpers/pg-repo.mjs';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';

describe('Contract-Suite: HttpRepository über REST', { skip: await dbSkipReason() }, () => {
  let db;
  let fetchImpl;
  before(async () => {
    db = await createTestDb();
    // Lockerungen nur hier: Die Fälle nutzen Fantasie-Bytes als PNG, den Meta-Schlüssel x und restore-record.
    const app = makeApiApp({
      sql: db.sql,
      contractRoutes: true,
      verifyImage: () => true,
      metaKeys: { read: [...DEFAULT_META_KEYS.read, 'x'], write: [...DEFAULT_META_KEYS.write, 'x'] },
    });
    // resetDb lässt Nutzer und Sitzungen stehen, die Anmeldung reicht einmal.
    fetchImpl = apiFetch(app, await loginAs(app));
  });
  after(async () => {
    await db?.drop();
  });

  for (const c of cases) {
    test(c.name, async () => {
      await resetDb(db.sql);
      await c.run({ create: async () => createHttpRepository({ fetchImpl }), assert: assertAdapter });
    });
  }
});
