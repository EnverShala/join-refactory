import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOnce, isExists } from '../../src/data/create-once.js';
import { ConflictError } from '../../src/data/errors.js';
import { Repository } from '../../src/data/repository.js';
import { MemoryEngine } from '../../src/data/memory-engine.js';

const ID = '00000000-0000-4000-8000-0000000000aa';

test('isExists: nur CONFLICT mit reason exists', () => {
  assert.equal(isExists(new ConflictError('tasks', ID, { reason: 'exists' })), true);
  assert.equal(isExists(new ConflictError('tasks', ID)), false);
  assert.equal(isExists({ code: 'NOT_FOUND' }), false);
  assert.equal(isExists(null), false);
});

test('createOnce: Wiederholung mit derselben id liefert den Datensatz, kein Duplikat', async () => {
  const repo = new Repository(new MemoryEngine());
  const first = await createOnce(repo.contacts, { name: 'Kim' }, ID);
  assert.equal(first.id, ID);
  const again = await createOnce(repo.contacts, { name: 'Kim' }, ID);
  assert.deepEqual(again, first);
  assert.equal((await repo.contacts.list()).length, 1);
});

test('createOnce: andere Fehler werden weitergereicht', async () => {
  const boom = Object.assign(new Error('x'), { code: 'STORAGE_UNAVAILABLE' });
  const api = { create: async () => { throw boom; }, get: async () => assert.fail('get unerwartet') };
  await assert.rejects(() => createOnce(api, {}, ID), (e) => e === boom);
});
