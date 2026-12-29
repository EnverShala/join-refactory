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

test('createOnce: Timeout, Formular geändert, erneut speichern, neue Werte gespeichert (Review WR-01)', async () => {
  const repo = new Repository(new MemoryEngine());
  const timeout = Object.assign(new Error('timeout'), { code: 'NETWORK' });
  let lost = true;
  // Erster Versuch kommt an, die Antwort geht verloren.
  const api = {
    create: async (/** @type {any} */ input) => {
      const rec = await repo.contacts.create(input);
      if (lost) { lost = false; throw timeout; }
      return rec;
    },
    get: (/** @type {string} */ id) => repo.contacts.get(id),
    update: (/** @type {string} */ id, /** @type {any} */ patch) => repo.contacts.update(id, patch),
  };
  await assert.rejects(() => createOnce(api, { name: 'Kim', phone: '' }, ID), (e) => e === timeout);
  /** @type {any} */
  let seen = null;
  const saved = await createOnce(api, { name: 'Kim Neu', phone: '0123' }, ID, { onExists: (s) => { seen = s; } });
  assert.equal(seen?.name, 'Kim');
  assert.equal(saved.name, 'Kim Neu');
  assert.equal(saved.phone, '0123');
  assert.equal(saved.version, 2);
  const list = await repo.contacts.list();
  assert.equal(list.length, 1);
  assert.equal(list[0].name, 'Kim Neu');
});

test('createOnce: immutable Felder fehlen im Update, Version kommt von der Basis, nicht vom gespeicherten Stand', async () => {
  /** @type {any[]} */
  const calls = [];
  const api = {
    create: async () => { throw Object.assign(new Error('exists'), { code: 'CONFLICT', reason: 'exists' }); },
    get: async () => ({ id: ID, version: 7, title: 'alt', columnId: 'c1' }),
    update: async (/** @type {string} */ id, /** @type {any} */ patch) => { calls.push([id, patch]); return { id, ...patch }; },
  };
  await createOnce(api, { title: 'neu', columnId: 'c2', version: 9, id: 'x' }, ID, { immutable: ['columnId'] });
  await createOnce(api, { title: 'neu', columnId: 'c2' }, ID, { immutable: ['columnId'], baseVersion: 7 });
  assert.deepEqual(calls, [[ID, { title: 'neu', version: 1 }], [ID, { title: 'neu', version: 7 }]]);
});

test('createOnce: fremde Änderung nach der Anlage ergibt Konflikt statt stillem Überschreiben (Review-Iteration 3, WR-01)', async () => {
  const repo = new Repository(new MemoryEngine());
  const timeout = Object.assign(new Error('timeout'), { code: 'NETWORK' });
  let lost = true;
  const api = {
    create: async (/** @type {any} */ input) => {
      const rec = await repo.contacts.create(input);
      if (lost) { lost = false; throw timeout; }
      return rec;
    },
    get: (/** @type {string} */ id) => repo.contacts.get(id),
    update: (/** @type {string} */ id, /** @type {any} */ patch) => repo.contacts.update(id, patch),
  };
  await assert.rejects(() => createOnce(api, { name: 'Kim' }, ID), (e) => e === timeout);
  // Jemand anderes ändert den angekommenen Datensatz (version 2).
  await repo.contacts.update(ID, { name: 'Kim (B)', version: 1 });
  await assert.rejects(() => createOnce(api, { name: 'Kim' }, ID), (e) => /** @type {any} */ (e)?.code === 'CONFLICT' && /** @type {any} */ (e)?.reason === 'version');
  assert.equal((await repo.contacts.get(ID)).name, 'Kim (B)');
  // Nach der Konfliktmeldung kennt der Aufrufer version 2: Erneutes Speichern überschreibt bewusst.
  const saved = await createOnce(api, { name: 'Kim' }, ID, { baseVersion: 2 });
  assert.equal(saved.name, 'Kim');
  assert.equal(saved.version, 3);
  assert.equal((await repo.contacts.list()).length, 1);
});

test('createOnce: Versionskonflikt beim Nachziehen wird weitergereicht', async () => {
  const conflict = new ConflictError('tasks', ID, { currentVersion: 3 });
  const api = {
    create: async () => { throw new ConflictError('tasks', ID, { reason: 'exists' }); },
    get: async () => ({ id: ID, version: 2 }),
    update: async () => { throw conflict; },
  };
  await assert.rejects(() => createOnce(api, { title: 'neu' }, ID), (e) => e === conflict);
});
