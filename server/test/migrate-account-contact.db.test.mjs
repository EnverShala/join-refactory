import { describe, test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { runMigrations, listMigrations, MIGRATIONS_DIR } from '../db/migrate.mjs';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';

const skip = await dbSkipReason();

describe('Migration 0009: eigener Kontakt je Konto (Stand 0008)', { skip }, () => {
  let db;
  let dir;
  let sql;

  beforeEach(async () => {
    db = await createTestDb({ migrate: false });
    sql = db.sql;
    dir = mkdtempSync(join(tmpdir(), 'migr-0009-'));
    for (const m of await listMigrations(MIGRATIONS_DIR)) {
      if (m.version <= 8) copyFileSync(m.file, join(dir, m.name));
    }
    await runMigrations(sql, dir);
  });

  afterEach(async () => {
    await db.drop();
    rmSync(dir, { recursive: true, force: true });
  });

  const addUser = async (name, email, contactId = null) => {
    const [row] = await sql`insert into users (name, email, email_norm, password_hash, contact_id)
      values (${name}, ${email}, ${email.toLowerCase()}, 'x', ${contactId}) returning id`;
    return row.id;
  };

  const addContact = async (id, name, email) => {
    await sql`insert into contacts (id, name, email, phone, version, created_at, updated_at)
      values (${id}, ${name}, ${email}, '123', 3, now(), now())`;
  };

  const contactOf = async (userId) => {
    const [row] = await sql`select c.id, c.name, c.email, c.phone, c.version
      from users u join contacts c on c.id = u.contact_id where u.id = ${userId}`;
    return row;
  };

  test('Bestandskonten bekommen neue Kontakte, gleiche E-Mail wird nicht übernommen (D-01)', async () => {
    const a = await addUser('Anna', 'Anna@example.com');
    const b = await addUser('Ben', 'ben@example.com');
    const existing = randomUUID();
    await addContact(existing, 'Fremde Anna', 'Anna@example.com');
    const [before] = await sql`select * from contacts where id = ${existing}`;

    await runMigrations(sql);

    const ca = await contactOf(a);
    const cb = await contactOf(b);
    assert.ok(ca && cb, 'beide Konten sind verknüpft');
    assert.notEqual(ca.id, existing);
    assert.notEqual(ca.id, cb.id);
    assert.deepEqual(
      [ca, cb].map(({ name, email, phone, version }) => ({ name, email, phone, version })),
      [
        { name: 'Anna', email: 'Anna@example.com', phone: '', version: 1 },
        { name: 'Ben', email: 'ben@example.com', phone: '', version: 1 },
      ],
    );
    const [after] = await sql`select * from contacts where id = ${existing}`;
    assert.deepEqual(after, before);
    const [{ n }] = await sql`select count(*)::int as n from users where contact_id = ${existing}`;
    assert.equal(n, 0);
    const [{ total }] = await sql`select count(*)::int as total from contacts`;
    assert.equal(total, 3);
  });

  test('Verwaiste contact_id wird durch einen neuen Kontakt ersetzt', async () => {
    const orphan = randomUUID();
    const user = await addUser('Cara', 'cara@example.com', orphan);

    await runMigrations(sql);

    const contact = await contactOf(user);
    assert.ok(contact);
    assert.notEqual(contact.id, orphan);
    assert.equal(contact.name, 'Cara');
  });

  test('Ein Kontakt gehört höchstens einem Konto (users_contact_id_key)', async () => {
    const a = await addUser('Anna', 'anna@example.com');
    const b = await addUser('Ben', 'ben@example.com');
    await runMigrations(sql);
    const { id } = await contactOf(a);

    await assert.rejects(
      sql`update users set contact_id = ${id} where id = ${b}`,
      (e) => e.code === '23505' && e.constraint_name === 'users_contact_id_key',
    );
  });

  test('Kontakt löschen setzt users.contact_id auf null (users_contact_fk)', async () => {
    const a = await addUser('Anna', 'anna@example.com');
    await runMigrations(sql);
    const { id } = await contactOf(a);

    await sql`delete from contacts where id = ${id}`;

    const [row] = await sql`select contact_id from users where id = ${a}`;
    assert.equal(row.contact_id, null);
    await assert.rejects(
      sql`update users set contact_id = ${randomUUID()} where id = ${a}`,
      (e) => e.code === '23503' && e.constraint_name === 'users_contact_fk',
    );
  });

  test('imports existiert und wird mit dem Nutzer gelöscht (D-09)', async () => {
    const a = await addUser('Anna', 'anna@example.com');
    await runMigrations(sql);
    const importId = randomUUID();
    await sql`insert into imports (id, user_id) values (${importId}, ${a})`;
    await assert.rejects(sql`insert into imports (id, user_id) values (${importId}, ${a})`, (e) => e.code === '23505');

    await sql`delete from users where id = ${a}`;

    const [{ n }] = await sql`select count(*)::int as n from imports`;
    assert.equal(n, 0);
  });
});
