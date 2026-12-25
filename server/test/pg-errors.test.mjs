import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapPgError } from '../db/pg-errors.mjs';
import { NotFoundError, ERROR_CODES } from '../../src/data/errors.js';

test('RepositoryError bleibt dasselbe Objekt', () => {
  const e = new NotFoundError('task', 'x');
  assert.equal(mapPgError(e), e);
});

test('Konflikt-Codes -> CONFLICT/constraint mit cause', () => {
  for (const code of ['23505', '23503', '23P01']) {
    const raw = { code };
    const m = mapPgError(raw);
    assert.equal(m.code, ERROR_CODES.CONFLICT);
    assert.equal(m.reason, 'constraint');
    assert.equal(m.cause, raw);
  }
});

test('Klasse 22 und 23514/23502 -> VALIDATION', () => {
  for (const code of ['22021', '22P05', '22P02', '22001', '22003', '23514', '23502']) {
    const raw = { code };
    const m = mapPgError(raw);
    assert.equal(m.code, ERROR_CODES.VALIDATION, code);
    assert.deepEqual(m.fields, [{ field: '_', code: 'invalid' }]);
    assert.equal(m.cause, raw);
  }
});

test('53100 -> QUOTA', () => {
  assert.equal(mapPgError({ code: '53100' }).code, ERROR_CODES.QUOTA);
});

test('Verbindungs- und Verfügbarkeitscodes -> STORAGE_UNAVAILABLE', () => {
  const codes = ['08006', '08001', '57P01', '57P03', '53300', '40001', '40P01', '55P03', '57014', '25P03', 'ECONNREFUSED', 'ECONNRESET',
    'ETIMEDOUT', 'ENOTFOUND', 'EPIPE', 'CONNECT_TIMEOUT', 'CONNECTION_CLOSED', 'CONNECTION_DESTROYED', 'CONNECTION_ENDED'];
  for (const code of codes) {
    const m = mapPgError({ code });
    assert.equal(m.code, ERROR_CODES.STORAGE_UNAVAILABLE, code);
    assert.match(m.message, /unavailable/);
  }
});

test('AggregateError mit ECONNREFUSED -> STORAGE_UNAVAILABLE', () => {
  const agg = new AggregateError([{ code: 'ECONNREFUSED' }], 'x');
  assert.equal(mapPgError(agg).code, ERROR_CODES.STORAGE_UNAVAILABLE);
});

test('54000 -> QUOTA, 53200 -> STORAGE_UNAVAILABLE/unavailable', () => {
  assert.equal(mapPgError({ code: '54000' }).code, ERROR_CODES.QUOTA);
  assert.match(mapPgError({ code: '53200' }).message, /\(unavailable\)/);
});

test('UNDEFINED_VALUE und NUL_CHARACTER des Treibers -> VALIDATION', () => {
  for (const code of ['UNDEFINED_VALUE', 'NUL_CHARACTER']) {
    const raw = Object.assign(new Error(code), { code });
    const m = mapPgError(raw);
    assert.equal(m.code, ERROR_CODES.VALIDATION, code);
    assert.equal(m.cause, raw);
  }
});

test('Nicht abgebildete Postgres- und Treiberfehler -> STORAGE_UNAVAILABLE/internal (WR-02)', () => {
  const pgErr = Object.assign(new Error('relation "x" does not exist'), {
    name: 'PostgresError', code: '42P01', severity: 'ERROR', query: 'select * from x', table_name: 'x',
  });
  const raws = [pgErr, { code: '42703' }, { code: '25P02' }, { code: '25006' }, { code: 'XX000' },
    Object.assign(new Error('x'), { code: 'MAX_PARAMETERS_EXCEEDED' })];
  for (const raw of raws) {
    const m = mapPgError(raw);
    assert.equal(m.code, ERROR_CODES.STORAGE_UNAVAILABLE, raw.code);
    assert.match(m.message, /\(internal\)/);
    assert.equal(m.cause, raw);
    assert.equal('query' in m, false);
    assert.equal('table_name' in m, false);
  }
});

test('Programmierfehler bleiben unverändert', () => {
  const te = new TypeError('x');
  assert.equal(mapPgError(te), te);
  const plain = new Error('reserved meta key');
  assert.equal(mapPgError(plain), plain);
  const nodeErr = Object.assign(new TypeError('bad arg'), { code: 'ERR_INVALID_ARG_TYPE' });
  assert.equal(mapPgError(nodeErr), nodeErr);
  assert.equal(mapPgError(null), null);
  assert.equal(mapPgError(undefined), undefined);
});
