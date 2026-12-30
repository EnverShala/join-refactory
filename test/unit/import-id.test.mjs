// Kennung des Server-Imports: hängt an Konto und Dateiinhalt, nicht am Dialogzustand (Review WR-01).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importIdFor, submitErrorKey } from '../../src/app/data-settings-server.js';
import { isUuid } from '../../src/data/schema.js';

test('importIdFor: gültige UUID, stabil je Konto und Inhalt', async () => {
  const a = await importIdFor('konto-1', '{"x":1}');
  assert.ok(isUuid(a), a);
  assert.equal(await importIdFor('konto-1', '{"x":1}'), a);
  assert.notEqual(await importIdFor('konto-1', '{"x":2}'), a);
  assert.notEqual(await importIdFor('konto-2', '{"x":1}'), a);
});

test('submitErrorKey: ausgelastet und zu langsamer Upload mit eigener Meldung (Review WR-01)', () => {
  assert.equal(submitErrorKey({ status: 503, wire: 'BUSY', retryAfter: '1' }), 'data.server.import.error.busy');
  assert.equal(submitErrorKey({ status: 503, wire: 'READ_TIMEOUT' }), 'data.server.import.error.slow');
  assert.equal(submitErrorKey({ status: 503, code: 'STORAGE_UNAVAILABLE' }), 'data.server.import.error.unknown');
  assert.equal(submitErrorKey({ code: 'STORAGE_UNAVAILABLE' }), 'data.server.import.error.unknown');
  assert.equal(submitErrorKey({ status: 429, wire: 'RATE_LIMITED' }), 'data.server.import.error.rate');
});

test('submitErrorKey: zu großer Einzelanhang ist nicht „Datei zu groß“ (13-IN-06)', () => {
  const fields = [{ field: 'attachments', code: 'too_large' }];
  assert.equal(submitErrorKey({ code: 'VALIDATION', fields }), 'data.server.import.error.attachmentSizeGeneric');
  assert.equal(submitErrorKey({ code: 'VALIDATION', fields: [] }), 'data.server.import.error.invalid');
  assert.equal(submitErrorKey({ code: 'QUOTA' }), 'data.import.error.size');
});
