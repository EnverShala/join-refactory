import { test } from 'node:test';
import assert from 'node:assert/strict';
import { remoteMessageKey, reportStorageError } from '../../src/app/storage-notice.js';

test('Netzfehler im Servermodus: Server nicht erreichbar', () => {
  assert.equal(remoteMessageKey({ remote: true, code: 'STORAGE_UNAVAILABLE', reason: 'unavailable' }), 'server.error.unreachable');
});

test('reiner Lesefehler: neutraler Text statt "nicht gespeichert"', () => {
  const err = { remote: true, code: 'STORAGE_UNAVAILABLE', reason: 'unavailable' };
  assert.equal(remoteMessageKey({ ...err, read: true }), 'server.error.read');
  assert.equal(remoteMessageKey({ ...err, read: false }), 'server.error.unreachable');
});

test('sonstige Serverfehler: error.generic statt Browser-Speicher-Text', () => {
  assert.equal(remoteMessageKey({ remote: true, code: 'STORAGE_UNAVAILABLE', reason: 'internal' }), 'error.generic');
  assert.equal(remoteMessageKey({ remote: true, code: 'QUOTA' }), 'error.generic');
});

test('UNAUTHENTICATED: keine Meldung, gilt aber als behandelt', () => {
  assert.equal(remoteMessageKey({ remote: true, code: 'UNAUTHENTICATED' }), null);
  assert.equal(reportStorageError({ remote: true, code: 'UNAUTHENTICATED' }), true);
});

test('lokale Fehler und fachliche Serverfehler bleiben unberührt', () => {
  assert.equal(remoteMessageKey({ code: 'QUOTA' }), undefined);
  assert.equal(remoteMessageKey({ remote: true, code: 'CONFLICT' }), undefined);
  assert.equal(remoteMessageKey(null), undefined);
  assert.equal(reportStorageError({ remote: true, code: 'CONFLICT' }), false);
});
