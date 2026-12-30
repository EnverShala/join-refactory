import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dbName, openRepository } from '../../src/data/index.js';
import { createMemoryRepository } from '../../src/data/memory-repository.js';

test('dbName akzeptiert gültige Kennungen', () => {
  assert.equal(dbName('guest'), 'join-guest');
  assert.equal(dbName(`test-${crypto.randomUUID()}`).startsWith('join-test-'), true);
});

test('dbName lehnt ungültige Kennungen ab', () => {
  for (const bad of ['Guest', '../x', '', 'a'.repeat(65), 'a b']) {
    assert.throws(() => dbName(bad), (e) => e.code === 'VALIDATION', bad);
  }
});

test('openRepository ohne indexedDB lehnt ab', async () => {
  const old = globalThis.indexedDB;
  try {
    globalThis.indexedDB = undefined;
    await assert.rejects(openRepository('guest'), (e) => e.code === 'STORAGE_UNAVAILABLE' && e.reason === 'unavailable');
  } finally {
    if (old !== undefined) globalThis.indexedDB = old;
  }
});

test('openRepository mit ungültiger Kennung: VALIDATION', async () => {
  await assert.rejects(openRepository('Bad Id'), (e) => e.code === 'VALIDATION');
});

test('createMemoryRepository funktioniert weiter', () => {
  assert.ok(createMemoryRepository());
});
