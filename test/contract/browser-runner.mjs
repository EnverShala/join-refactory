// Führt einen Contract-Fall im Seitenkontext gegen IndexedDB aus (per page.route eingespeist).
import { cases } from './cases.mjs';
import { assert } from './assert.mjs';
import { openRepository } from '/src/data/index.js';

export async function runCase(name) {
  const c = cases.find((x) => x.name === name);
  if (!c) return { ok: false, message: 'unknown case' };
  const opened = [];
  const create = async () => {
    const id = 'test-' + crypto.randomUUID();
    const repo = await openRepository(id, { requestPersistence: false });
    opened.push({ repo, dbName: 'join-' + id });
    return repo;
  };
  try {
    await c.run({ create, assert });
    return { ok: true, message: '' };
  } catch (err) {
    return { ok: false, message: String(err?.stack ?? err) };
  } finally {
    for (const { repo, dbName } of opened) {
      try { repo.close(); } catch { /* ignorieren */ }
      try { indexedDB.deleteDatabase(dbName); } catch { /* ignorieren */ }
    }
  }
}
