import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { cases } from '../../test/contract/cases.mjs';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';
import { assertAdapter, makeRepoFactory, resetDb } from './helpers/pg-repo.mjs';

describe('Contract-Suite: Repository + PgEngine', { skip: await dbSkipReason() }, () => {
  let db;
  let factory;
  before(async () => {
    db = await createTestDb();
    factory = makeRepoFactory(db.sql);
  });
  after(async () => {
    await db?.drop();
  });

  test('Suite vollständig', () => {
    assert.ok(cases.length > 0);
  });

  for (const c of cases) {
    test(c.name, async () => {
      await resetDb(db.sql);
      try {
        await c.run({ create: async () => factory.create({ by: 'contract' }), assert: assertAdapter });
      } finally {
        factory.closeAll();
      }
    });
  }
});
