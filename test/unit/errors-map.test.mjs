import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapError, openIdb } from '../../src/data/idb-engine.js';
import { MIGRATIONS, VERSION } from '../../src/data/migrations.js';
import { ConflictError } from '../../src/data/errors.js';
import { STORE_DEFS } from '../../src/data/schema.js';

const dom = (msg, name) => new DOMException(msg, name);

test('QuotaExceededError wird zu QUOTA mit cause', () => {
  const e = dom('x', 'QuotaExceededError');
  const m = mapError(e);
  assert.equal(m.code, 'QUOTA');
  assert.equal(m.cause, e);
});

test('Altfallback code 22', () => {
  assert.equal(mapError({ name: 'Error', code: 22 }).code, 'QUOTA');
});

test('VersionError ist version-downgrade', () => {
  const m = mapError(dom('x', 'VersionError'));
  assert.equal(m.code, 'STORAGE_UNAVAILABLE');
  assert.equal(m.reason, 'version-downgrade');
});

test('Security, InvalidState, Abort sind unavailable', () => {
  for (const n of ['SecurityError', 'InvalidStateError', 'AbortError']) {
    const m = mapError(dom('x', n));
    assert.equal(m.code, 'STORAGE_UNAVAILABLE');
    assert.equal(m.reason, 'unavailable');
  }
});

test('UnknownError mit preparing Blob ist blob-unsupported', () => {
  const m = mapError(dom('Error Preparing Blob/File data', 'UnknownError'));
  assert.equal(m.reason, 'blob-unsupported');
  assert.equal(mapError(dom('boom', 'UnknownError')).reason, 'unavailable');
});

test('ConstraintError ist CONFLICT constraint', () => {
  const m = mapError(dom('x', 'ConstraintError'));
  assert.equal(m.code, 'CONFLICT');
  assert.equal(m.reason, 'constraint');
});

test('DataError und DataCloneError werden zu VALIDATION mit cause', () => {
  for (const n of ['DataError', 'DataCloneError']) {
    const e = dom('x', n);
    const m = mapError(e);
    assert.equal(m.code, 'VALIDATION');
    assert.equal(m.cause, e);
  }
});

test('RepositoryError und TypeError bleiben unverändert', () => {
  const c = new ConflictError('task', 'a');
  assert.equal(mapError(c), c);
  const t = new TypeError('x');
  assert.equal(mapError(t), t);
});

test('Module sind in Node importierbar, VERSION = 1', () => {
  assert.equal(VERSION, 1);
  assert.equal(MIGRATIONS.length, 1);
});

test('openIdb ohne indexedDB lehnt ab', async () => {
  const old = globalThis.indexedDB;
  try {
    globalThis.indexedDB = undefined;
    await assert.rejects(openIdb('x'), (e) => e.code === 'STORAGE_UNAVAILABLE');
  } finally {
    if (old !== undefined) globalThis.indexedDB = old;
  }
});

/** Minimale IDBDatabase-Attrappe, die angelegte Stores und Indizes protokolliert. */
function fakeDb() {
  const stores = {};
  return {
    stores,
    objectStoreNames: { contains: (n) => Object.hasOwn(stores, n) },
    createObjectStore(name, { keyPath }) {
      if (Object.hasOwn(stores, name)) throw new DOMException('exists', 'ConstraintError');
      const def = { keyPath, indexes: [] };
      stores[name] = def;
      return {
        createIndex(n, kp, opts) {
          if (def.indexes.some((i) => i.name === n)) throw new DOMException('exists', 'ConstraintError');
          assert.equal(opts?.unique, false);
          def.indexes.push({ name: n, keyPath: kp });
        },
      };
    },
    objectStore: (n) => stores[n],
  };
}

test('Alle Migrationsschritte zusammen ergeben STORE_DEFS (neue DB)', () => {
  const db = fakeDb();
  for (const step of MIGRATIONS) step(db, /** @type {any} */ ({ objectStore: db.objectStore }));
  assert.deepEqual(db.stores, JSON.parse(JSON.stringify(STORE_DEFS)));
});
