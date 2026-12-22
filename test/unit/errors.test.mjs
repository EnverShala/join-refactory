import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  RepositoryError, NotFoundError, ConflictError, ValidationError, QuotaError,
  StorageUnavailableError, ERROR_CODES,
} from '../../src/data/errors.js';

test('NotFoundError: code, entity, name, Vererbung', () => {
  const e = new NotFoundError('tasks', 'x');
  assert.equal(e.code, 'NOT_FOUND');
  assert.equal(e.entity, 'tasks');
  assert.equal(e.id, 'x');
  assert.equal(e.name, 'NotFoundError');
  assert.ok(e instanceof Error);
  assert.ok(e instanceof RepositoryError);
});

test('ConflictError: Standardgrund version und currentVersion', () => {
  const e = new ConflictError('tasks', 'x', { currentVersion: 3 });
  assert.equal(e.code, 'CONFLICT');
  assert.equal(e.currentVersion, 3);
  assert.equal(e.reason, 'version');
  assert.equal(new ConflictError('tasks', 'x', { reason: 'exists' }).reason, 'exists');
});

test('ValidationError: fields', () => {
  const e = new ValidationError([{ field: 'title', code: 'required' }]);
  assert.equal(e.code, 'VALIDATION');
  assert.equal(e.fields[0].field, 'title');
});

test('StorageUnavailableError und QuotaError', () => {
  assert.equal(new StorageUnavailableError().reason, 'unavailable');
  assert.equal(new StorageUnavailableError().code, 'STORAGE_UNAVAILABLE');
  const cause = new Error('boom');
  const q = new QuotaError({ cause });
  assert.equal(q.cause, cause);
  assert.equal(q.code, 'QUOTA');
});

test('ERROR_CODES ist eingefroren und vollständig', () => {
  assert.ok(Object.isFrozen(ERROR_CODES));
  assert.deepEqual(Object.keys(ERROR_CODES).sort(),
    ['CONFLICT', 'NOT_FOUND', 'QUOTA', 'STORAGE_UNAVAILABLE', 'VALIDATION']);
});
