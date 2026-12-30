import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryRepository } from '../../src/data/memory-repository.js';
import { selfContactId } from '../../src/app/self-contact.js';

async function withRepo(run) {
  const repo = createMemoryRepository();
  try {
    await repo.meta.set('selfContactId', 'x');
    await run(repo);
  } finally {
    await repo.close();
  }
}

test('Server-Modus: contactId aus dem Konto, meta wird ignoriert', () => withRepo(async (repo) => {
  assert.equal(await selfContactId(repo, { mode: 'server', contactId: 'c1' }), 'c1');
}));

test('Server-Modus ohne contactId: null, nie meta.selfContactId', () => withRepo(async (repo) => {
  assert.equal(await selfContactId(repo, { mode: 'server' }), null);
  assert.equal(await selfContactId(repo, { mode: 'server', contactId: null }), null);
}));

test('lokal, Gast und ohne Konto: meta.selfContactId', () => withRepo(async (repo) => {
  assert.equal(await selfContactId(repo, { mode: 'local', contactId: 'c1' }), 'x');
  assert.equal(await selfContactId(repo, { id: 'guest', isGuest: true }), 'x');
  assert.equal(await selfContactId(repo, null), 'x');
}));

test('lokal ohne Eintrag oder mit Lesefehler: null', async () => {
  assert.equal(await selfContactId({ meta: { get: async () => undefined } }, null), null);
  assert.equal(await selfContactId({ meta: { get: async () => { throw new Error('zu'); } } }, { mode: 'local' }), null);
});
