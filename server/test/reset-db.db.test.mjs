import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { resetDb } from './helpers/pg-repo.mjs';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';

const skip = await dbSkipReason();

describe('resetDb mit users_contact_fk (Migration 0009)', { skip }, () => {
  let db;
  let sql;

  before(async () => {
    db = await createTestDb();
    sql = db.sql;
  });

  after(() => db?.drop());

  const count = async (table) => {
    const [{ n }] = await sql`select count(*)::int as n from ${sql(table)}`;
    return n;
  };

  test('leert contacts und change_log, Nutzer und Sitzungen bleiben', async () => {
    const linked = randomUUID();
    for (const id of [linked, randomUUID()]) {
      await sql`insert into contacts (id, name, version, created_at, updated_at) values (${id}, 'K', 1, now(), now())`;
    }
    const [user] = await sql`insert into users (name, email, email_norm, password_hash, contact_id)
      values ('Anna', 'anna@example.com', 'anna@example.com', 'x', ${linked}) returning id`;
    await sql`insert into sessions (token_hash, user_id, expires_at, absolute_expires_at)
      values (${randomBytes(32)}, ${user.id}, now() + interval '1 hour', now() + interval '1 day')`;
    assert.ok((await count('change_log')) > 0);

    await resetDb(sql);

    assert.equal(await count('contacts'), 0);
    assert.equal(await count('change_log'), 0);
    assert.equal(await count('users'), 1);
    assert.equal(await count('sessions'), 1);
    const [row] = await sql`select contact_id from users where id = ${user.id}`;
    assert.equal(row.contact_id, null);
  });

  test('zweimal hintereinander ohne Fehler', async () => {
    await resetDb(sql);
    await resetDb(sql);
    assert.equal(await count('contacts'), 0);
  });
});
