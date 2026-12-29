import nodeAssert from 'node:assert/strict';
import { Repository } from '../../../src/data/repository.js';
import { PgEngine } from '../../db/pg-engine.mjs';

/** Assert-Adapter wie in test/unit/repository-memory.test.mjs. */
export const assertAdapter = {
  equal: nodeAssert.equal,
  deepEqual: nodeAssert.deepEqual,
  ok: nodeAssert.ok,
  rejectsCode: (fn, code) => nodeAssert.rejects(fn, (e) => e?.code === code),
};

/** Leert alle Datentabellen (nur im Test; die Engine nutzt nie Truncate). */
export async function resetDb(sql) {
  // users.contact_id verweist auf contacts (users_contact_fk, Migration 0009): truncate ginge nur mit
  // Mitleeren von users und sessions. delete setzt contact_id auf null, change_log wird danach geleert.
  await sql`delete from contacts`;
  await sql`truncate columns, labels, tasks, attachments, attachment_blobs, change_log, undo_log, undo_blobs restart identity`;
  await sql`delete from meta where key <> 'schema_origin'`;
  // Boden des Änderungsprotokolls (Migration 0010) zum geleerten change_log passend zurücksetzen.
  await sql`update change_log_floor set seq = 0`;
}

/** Fabrik für Repositories auf einem gemeinsamen Pool. */
export function makeRepoFactory(sql) {
  let made = [];
  return {
    create({ by = 'test' } = {}) {
      const repo = new Repository(new PgEngine(sql, { by }));
      made.push(repo);
      return repo;
    },
    closeAll() {
      for (const r of made) r.close();
      made = [];
    },
  };
}
