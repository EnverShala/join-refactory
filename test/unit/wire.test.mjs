import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  NotFoundError, ConflictError, ValidationError, QuotaError, StorageUnavailableError, RepositoryError,
} from '../../src/data/errors.js';
import {
  errorToWire, wireToError, networkError, UnauthenticatedError, WIRE_STATUS,
} from '../../src/data/wire.js';

const ID = '11111111-1111-4111-8111-111111111111';
const FIELDS = [{ field: 'title', code: 'required' }];

/** Server -> JSON -> Client */
const roundtrip = (err) => {
  const { status, body } = errorToWire(err);
  return wireToError(status, JSON.parse(JSON.stringify(body)));
};

const CASES = [
  { make: () => new NotFoundError('tasks', ID), status: 404, error: { code: 'NOT_FOUND', entity: 'tasks', id: ID } },
  {
    make: () => new ConflictError('tasks', ID, { currentVersion: 3, reason: 'version' }),
    status: 409,
    error: { code: 'CONFLICT', entity: 'tasks', id: ID, reason: 'version', currentVersion: 3 },
  },
  {
    make: () => new ConflictError('columns', ID, { reason: 'not_empty' }),
    status: 409,
    error: { code: 'CONFLICT', entity: 'columns', id: ID, reason: 'not_empty' },
  },
  {
    make: () => new ConflictError('contacts', ID, { reason: 'linked' }),
    status: 409,
    error: { code: 'CONTACT_LINKED', entity: 'contacts', id: ID, reason: 'linked' },
  },
  {
    make: () => new ConflictError('imports', ID, { reason: 'duplicate' }),
    status: 409,
    error: { code: 'IMPORT_DUPLICATE', entity: 'imports', id: ID, reason: 'duplicate' },
  },
  { make: () => new ValidationError(FIELDS), status: 422, error: { code: 'VALIDATION', fields: FIELDS } },
  { make: () => new QuotaError(), status: 413, error: { code: 'QUOTA' } },
  { make: () => new UnauthenticatedError(), status: 401, error: { code: 'UNAUTHENTICATED' } },
  {
    make: () => new StorageUnavailableError('unavailable'),
    status: 503,
    error: { code: 'STORAGE_UNAVAILABLE', reason: 'unavailable' },
  },
];

test('WIRE_STATUS: eingefrorene Tabelle mit den vereinbarten Statuscodes', () => {
  assert.ok(Object.isFrozen(WIRE_STATUS));
  assert.deepEqual({ ...WIRE_STATUS }, {
    NOT_FOUND: 404, CONFLICT: 409, VALIDATION: 422, QUOTA: 413,
    UNAUTHENTICATED: 401, STORAGE_UNAVAILABLE: 503, INTERNAL: 500,
  });
});

test('errorToWire: Status und Allowlist-Felder je Fehlerklasse', () => {
  for (const c of CASES) {
    assert.deepEqual(errorToWire(c.make()), { status: c.status, body: { error: c.error } }, c.error.code);
  }
});

test('Rundreise: gleiche Klasse, gleicher Name, gleiche Felder, remote', () => {
  for (const c of CASES) {
    const original = c.make();
    const back = roundtrip(original);
    assert.ok(back instanceof original.constructor, original.name);
    assert.ok(back instanceof RepositoryError, original.name);
    assert.equal(back.name, original.name);
    assert.equal(back.remote, true);
    for (const key of ['code', 'entity', 'id', 'reason', 'currentVersion', 'fields']) {
      assert.deepEqual(back[key], original[key], `${original.name}.${key}`);
    }
  }
});

test('interne und fremde Fehler werden zu 500 INTERNAL ohne weitere Felder', () => {
  const foreign = [
    new StorageUnavailableError('internal'),
    new StorageUnavailableError('closed'),
    Object.assign(new Error('select * from geheim'), { code: 'NOT_FOUND', id: ID }),
    new RepositoryError('toString', 'x'),
    null,
    'text',
  ];
  for (const err of foreign) {
    assert.deepEqual(errorToWire(err), { status: 500, body: { error: { code: 'INTERNAL' } } });
  }
});

test('message, cause und stack stehen nie im Body', () => {
  const cause = new Error('geheim-cause');
  const errors = [
    ...CASES.map((c) => c.make()),
    new QuotaError({ cause }),
    new StorageUnavailableError('unavailable', { cause }),
    new Error('geheim-message'),
  ];
  for (const err of errors) {
    const text = JSON.stringify(errorToWire(err).body);
    assert.ok(!text.includes(err.message), err.message);
    assert.ok(!text.includes('geheim'));
    assert.ok(!text.includes('stack'));
  }
});

test('errorToWire: Felder mit falschem Typ werden ausgelassen', () => {
  const err = Object.assign(new ConflictError('tasks', ID), { entity: 5, id: {}, currentVersion: '3', fields: 'x' });
  assert.deepEqual(errorToWire(err).body.error, { code: 'CONFLICT', reason: 'version' });
});

test('wireToError: 502, 503, 504 und unbekannter Body werden unavailable', () => {
  for (const status of [502, 503, 504]) {
    for (const body of [undefined, null, '<html>', {}, { error: { code: 'DB_UNAVAILABLE' } }]) {
      const e = wireToError(status, body);
      assert.ok(e instanceof StorageUnavailableError);
      assert.equal(e.reason, 'unavailable');
      assert.equal(e.remote, true);
    }
  }
});

test('wireToError: 500, 403, 415, 400 und unbekannte Codes werden internal', () => {
  for (const status of [500, 403, 415, 400]) {
    for (const body of [undefined, { error: { code: 'CSRF' } }, { error: { code: '__proto__' } }]) {
      const e = wireToError(status, body);
      assert.ok(e instanceof StorageUnavailableError, String(status));
      assert.equal(e.reason, 'internal');
      assert.equal(e.remote, true);
    }
  }
});

test('wireToError: ohne bekannten Code entscheidet der Status', () => {
  const expected = [
    [401, UnauthenticatedError], [404, NotFoundError], [409, ConflictError],
    [413, QuotaError], [422, ValidationError],
  ];
  for (const [status, Klass] of expected) {
    const e = wireToError(status, { error: { code: 'ANDERS' } });
    assert.ok(e instanceof Klass, String(status));
    assert.equal(e.remote, true);
  }
});

test('wireToError: fields werden bereinigt und auf 50 begrenzt', () => {
  const broken = wireToError(422, { error: { code: 'VALIDATION', fields: 'kaputt' } });
  assert.ok(broken instanceof ValidationError);
  assert.deepEqual(broken.fields, []);
  const mixed = [null, 1, { field: 'a' }, { field: 2, code: 'x' }, { field: 'b', code: 'y', extra: '<img>' }];
  assert.deepEqual(wireToError(422, { error: { code: 'VALIDATION', fields: mixed } }).fields, [{ field: 'b', code: 'y' }]);
  const many = Array.from({ length: 80 }, (_, i) => ({ field: `f${i}`, code: 'x' }));
  assert.equal(wireToError(422, { error: { code: 'VALIDATION', fields: many } }).fields.length, 50);
});

test('wireToError: reason-Allowlist und Integer-Prüfung für currentVersion', () => {
  const e = wireToError(409, { error: { code: 'CONFLICT', reason: 'egal', currentVersion: '7', id: 4 } });
  assert.ok(e instanceof ConflictError);
  assert.equal(e.reason, 'version');
  assert.equal(e.currentVersion, undefined);
  assert.equal(e.entity, '');
  assert.equal(e.id, '');
  for (const reason of ['version', 'exists', 'not_empty', 'neighbor', 'constraint']) {
    assert.equal(wireToError(409, { error: { code: 'CONFLICT', reason } }).reason, reason);
  }
});

test('wireToError: CONTACT_LINKED und IMPORT_DUPLICATE werden nie zum Versionskonflikt', () => {
  for (const [code, reason] of [['CONTACT_LINKED', 'linked'], ['IMPORT_DUPLICATE', 'duplicate']]) {
    const e = wireToError(409, { error: { code } });
    assert.ok(e instanceof ConflictError, code);
    assert.equal(e.reason, reason);
    assert.equal(e.remote, true);
  }
});

test('networkError: unavailable, remote, cause bleibt lokal', () => {
  const cause = new TypeError('fetch failed');
  const e = networkError(cause);
  assert.ok(e instanceof StorageUnavailableError);
  assert.equal(e.reason, 'unavailable');
  assert.equal(e.remote, true);
  assert.equal(e.cause, cause);
});
