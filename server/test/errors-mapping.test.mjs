import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { onError, readJson } from '../middleware/errors.mjs';
import { NotFoundError, ConflictError, ValidationError } from '../../src/data/errors.js';
import { magicMatches } from '../../src/data/export.js';

const ID = '11111111-1111-4111-8111-111111111111';

/** Kleiner Router, dessen GET /x den übergebenen Fehler wirft. */
async function answer(err) {
  const app = new Hono();
  app.onError(onError);
  app.get('/x', () => { throw err; });
  const res = await app.request('/x');
  const text = await res.text();
  return { status: res.status, text, body: JSON.parse(text) };
}

const pgError = (code) => Object.assign(new Error('select geheim from tasks'), {
  name: 'PostgresError', code, severity: 'ERROR', query: 'select geheim',
});

test('NotFoundError: 404 mit entity und id', async () => {
  const r = await answer(new NotFoundError('tasks', ID));
  assert.equal(r.status, 404);
  assert.deepEqual(r.body, { error: { code: 'NOT_FOUND', entity: 'tasks', id: ID } });
});

test('ConflictError exists: 409 mit reason', async () => {
  const r = await answer(new ConflictError('tasks', ID, { reason: 'exists' }));
  assert.equal(r.status, 409);
  assert.equal(r.body.error.reason, 'exists');
});

test('ValidationError: 422 mit fields', async () => {
  const r = await answer(new ValidationError([{ field: 'title', code: 'required' }]));
  assert.equal(r.status, 422);
  assert.deepEqual(r.body.error.fields, [{ field: 'title', code: 'required' }]);
});

test('Postgres-Fehler laufen durch mapPgError und erhalten dessen Status, ohne SQL-Text', async () => {
  for (const [code, status, wireCode] of [
    ['23505', 409, 'CONFLICT'], ['23514', 422, 'VALIDATION'], ['53100', 413, 'QUOTA'],
    ['57P01', 503, 'STORAGE_UNAVAILABLE'], ['42P01', 500, 'INTERNAL'],
  ]) {
    const r = await answer(pgError(code));
    assert.equal(r.status, status, code);
    assert.equal(r.body.error.code, wireCode, code);
    assert.ok(!r.text.includes('geheim'), code);
  }
});

test('unbekannter Fehler: 500 INTERNAL ohne Details', async () => {
  const r = await answer(new Error('geheim SQL'));
  assert.equal(r.status, 500);
  assert.deepEqual(r.body, { error: { code: 'INTERNAL' } });
  assert.ok(!r.text.includes('geheim'));
});

/** Führt fn aus und sammelt jede console.error-Zeile. @param {() => Promise<any>} fn */
async function captureErrors(fn) {
  const original = console.error;
  const lines = [];
  console.error = (...args) => { lines.push(args.map(String).join(' ')); };
  try {
    await fn();
  } finally {
    console.error = original;
  }
  return lines;
}

const secretError = () => Object.assign(new Error('geheim a@example.org pw123'), { code: 'EBOOM' });

test('500: genau eine Logzeile aus Methode, Routenmuster, name und code (D-14)', async () => {
  const app = new Hono();
  app.onError(onError);
  app.get('/api/x/:id', () => { throw secretError(); });
  app.use('/api/y/*', () => { throw secretError(); });
  app.get('/api/y/:id', (c) => c.json({}));
  const lines = await captureErrors(async () => {
    assert.equal((await app.request(`/api/x/${ID}?mail=a@example.org`)).status, 500);
    // Wirft eine Middleware, steht trotzdem das Muster der Route in der Zeile
    assert.equal((await app.request(`/api/y/${ID}`)).status, 500);
  });
  assert.deepEqual(lines, ['500 GET /api/x/:id Error EBOOM', '500 GET /api/y/:id Error EBOOM']);
  for (const leak of ['geheim', 'a@example.org', 'pw123', ID]) assert.ok(!lines.join('\n').includes(leak), leak);
});

test('500 ohne code: nur name; 4xx und 503 erzeugen keine Zeile', async () => {
  const lines = await captureErrors(async () => {
    assert.equal((await answer(new NotFoundError('tasks', ID))).status, 404);
    assert.equal((await answer(new ValidationError([{ field: 'title', code: 'required' }]))).status, 422);
    assert.equal((await answer(pgError('57P01'))).status, 503);
    assert.equal((await answer(new TypeError('geheim'))).status, 500);
  });
  assert.deepEqual(lines, ['500 GET /x TypeError']);
});

test('HTTPException aus readJson bleibt 400 INVALID_JSON', async () => {
  const app = new Hono();
  app.onError(onError);
  app.post('/x', async (c) => c.json(await readJson(c)));
  const res = await app.request('/x', { method: 'POST', body: '{kaputt' });
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: { code: 'INVALID_JSON' } });
});

test('magicMatches ist aus export.js importierbar', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(magicMatches(png, 'image/png'), true);
  assert.equal(magicMatches(new Uint8Array([1, 2, 3]), 'image/png'), false);
});
