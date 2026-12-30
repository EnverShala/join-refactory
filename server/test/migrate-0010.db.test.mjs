import { describe, test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { runMigrations, listMigrations, MIGRATIONS_DIR } from '../db/migrate.mjs';
import { resetDb } from './helpers/pg-repo.mjs';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';

const skip = await dbSkipReason();
const EMOJI = '😀'; // ein Codepoint, zwei UTF-16-Einheiten

describe('Migration 0010: Härtung (Stand 0009)', { skip }, () => {
  let db;
  let dir;
  let sql;

  beforeEach(async () => {
    db = await createTestDb({ migrate: false });
    sql = db.sql;
    dir = mkdtempSync(join(tmpdir(), 'migr-0010-'));
    for (const m of await listMigrations(MIGRATIONS_DIR)) {
      if (m.version <= 9) copyFileSync(m.file, join(dir, m.name));
    }
    await runMigrations(sql, dir);
  });

  afterEach(async () => {
    await db.drop();
    rmSync(dir, { recursive: true, force: true });
  });

  const addContact = async (name) => {
    const id = randomUUID();
    await sql`insert into contacts (id, name, version, created_at, updated_at)
      values (${id}, ${name}, 1, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')`;
    return id;
  };

  const contact = async (id) => {
    const [row] = await sql`select name, version, updated_at from contacts where id = ${id}`;
    return row;
  };

  const updatesOf = async (id) => {
    const [{ n }] = await sql`select count(*)::int as n from change_log
      where entity = 'contacts' and id = ${id} and op = 'u'`;
    return n;
  };

  const addUser = async (email) => {
    const [row] = await sql`insert into users (name, email, email_norm, password_hash)
      values ('N', ${email}, ${email}, 'x') returning id`;
    return row.id;
  };

  test('(a) zu lange Namen werden nach UTF-16 gekürzt, Surrogatpaare bleiben ganz (13-IN-04)', async () => {
    const cases = [
      [EMOJI.repeat(41), EMOJI.repeat(40)],
      // Die Grenze liegt mitten im Zeichen: es fällt ganz weg (79 Einheiten).
      [`a${EMOJI.repeat(40)}`, `a${EMOJI.repeat(39)}`],
      ['a'.repeat(81), 'a'.repeat(80)],
      [`${'a'.repeat(79)} b`, 'a'.repeat(79)],
    ];
    const ids = [];
    for (const [name] of cases) ids.push(await addContact(name));

    await runMigrations(sql);

    for (const [i, [, expected]] of cases.entries()) {
      const row = await contact(ids[i]);
      assert.equal(row.name, expected);
      assert.ok(row.name.length <= 80);
      assert.ok(row.name.isWellFormed(), 'kein einzelnes Surrogat');
      assert.equal(row.version, 2);
      assert.ok(row.updated_at > new Date('2026-01-01T00:00:00Z'));
      assert.equal(await updatesOf(ids[i]), 1, 'offene Clients sehen die Änderung');
    }
  });

  test('(b) Namen bis 80 UTF-16-Einheiten bleiben samt version unverändert', async () => {
    const names = [`${'a'.repeat(78)}${EMOJI}`, EMOJI.repeat(40), 'a'.repeat(80)];
    const ids = [];
    for (const name of names) ids.push(await addContact(name));

    await runMigrations(sql);

    for (const [i, name] of names.entries()) {
      const row = await contact(ids[i]);
      assert.equal(row.name, name);
      assert.equal(row.version, 1);
      assert.deepEqual(row.updated_at, new Date('2026-01-01T00:00:00Z'));
      assert.equal(await updatesOf(ids[i]), 0);
    }
  });

  test('(c) imports: gleiche id je Nutzer, Duplikat desselben Nutzers bleibt Duplikat (13-IN-07)', async () => {
    const a = await addUser('anna@example.com');
    const b = await addUser('ben@example.com');
    const importId = randomUUID();
    // Zeile aus dem alten Schema überlebt den Schlüsselwechsel.
    await sql`insert into imports (id, user_id) values (${importId}, ${a})`;

    await runMigrations(sql);

    const insert = (user) => sql`insert into imports (id, user_id) values (${importId}, ${user})
      on conflict do nothing returning id`;
    assert.equal((await insert(b)).length, 1);
    assert.equal((await insert(a)).length, 0);
    assert.equal((await insert(b)).length, 0);
    const [{ n }] = await sql`select count(*)::int as n from imports where id = ${importId}`;
    assert.equal(n, 2);
  });

  test('(d) change_log_floor hat genau eine Zeile mit 0, resetDb setzt sie zurück', async () => {
    await runMigrations(sql);
    const floor = async () => [...await sql`select seq::int as seq from change_log_floor`];

    assert.deepEqual(await floor(), [{ seq: 0 }]);
    await assert.rejects(sql`insert into change_log_floor default values`, (e) => e.code === '23505');
    await assert.rejects(sql`insert into change_log_floor (id) values (false)`, (e) => e.code === '23514');

    await sql`update change_log_floor set seq = 7`;
    await resetDb(sql);
    assert.deepEqual(await floor(), [{ seq: 0 }]);
  });

  test('(f) 0011 zieht users.name auf den gekürzten verknüpften Kontakt nach (14-WR-02)', async () => {
    const long = EMOJI.repeat(45); // gültiger Kontoname (45 Codepoints), aber 90 UTF-16-Einheiten
    const linkedLong = await addContact(long);
    const linkedShort = await addContact('Anna');
    const unlinked = await addContact(long);
    const addLinked = async (email, name, contactId) => {
      const [row] = await sql`insert into users (name, email, email_norm, password_hash, contact_id)
        values (${name}, ${email}, ${email}, 'x', ${contactId}) returning id`;
      return row.id;
    };
    const a = await addLinked('a@example.com', long, linkedLong);
    const b = await addLinked('b@example.com', 'Anna', linkedShort);
    const c = await addLinked('c@example.com', long, null);

    const res = await runMigrations(sql);

    assert.ok(res.applied.includes('0011_account_name_sync.sql'));
    const nameOf = async (id) => (await sql`select name from users where id = ${id}`)[0].name;
    assert.equal((await contact(linkedLong)).name, EMOJI.repeat(40));
    assert.equal(await nameOf(a), EMOJI.repeat(40), 'Konto spiegelt den gekürzten Kontaktnamen');
    assert.equal(await nameOf(b), 'Anna');
    assert.equal(await nameOf(c), long, 'Konto ohne Verknüpfung bleibt unverändert');
    assert.equal((await contact(unlinked)).name, EMOJI.repeat(40));
  });

  test('(e) ein zweiter Runner-Lauf ändert nichts', async () => {
    const id = await addContact(EMOJI.repeat(41));
    const first = await runMigrations(sql);
    assert.ok(first.applied.includes('0010_hardening.sql'));
    const before = await contact(id);

    const second = await runMigrations(sql);

    assert.deepEqual(second.applied, []);
    assert.deepEqual(await contact(id), before);
    const [{ n }] = await sql`select count(*)::int as n from change_log_floor`;
    assert.equal(n, 1);
  });
});
