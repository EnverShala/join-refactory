// Kennung des Server-Imports: hängt an Konto und Dateiinhalt, nicht am Dialogzustand (Review WR-01).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importIdFor } from '../../src/app/data-settings-server.js';
import { isUuid } from '../../src/data/schema.js';

test('importIdFor: gültige UUID, stabil je Konto und Inhalt', async () => {
  const a = await importIdFor('konto-1', '{"x":1}');
  assert.ok(isUuid(a), a);
  assert.equal(await importIdFor('konto-1', '{"x":1}'), a);
  assert.notEqual(await importIdFor('konto-1', '{"x":2}'), a);
  assert.notEqual(await importIdFor('konto-2', '{"x":1}'), a);
});
