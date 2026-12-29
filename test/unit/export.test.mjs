import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CURRENT_SCHEMA_VERSION, EXPORT_LIMITS, ImportError, META_KEYS, buildExport, dataUrlToBlob, exceedsImportLimits,
  exportFileName, migrate, parseExport,
} from '../../src/data/export.js';
import { STEPS } from '../../src/data/export-migrations.js';
import { makeExport } from '../fixtures/make-export.mjs';

/** @param {(d: any) => void} mutate */
async function codeOf(mutate, opts) {
  const doc = makeExport({ tasks: 4, attachments: 1 });
  mutate(doc);
  try {
    await parseExport(JSON.stringify(doc), opts);
  } catch (e) {
    assert.ok(e instanceof ImportError);
    return e;
  }
  assert.fail('expected ImportError');
}

test('exceedsImportLimits: Größe, Anzahl je Entität und Anhänge je Aufgabe', () => {
  const doc = (data = {}) => ({ data: { columns: [], labels: [], contacts: [], tasks: [], attachments: [], ...data } });
  assert.equal(exceedsImportLimits(doc(), 100), false);
  assert.equal(exceedsImportLimits(doc(), EXPORT_LIMITS.fileBytes), false);
  assert.equal(exceedsImportLimits(doc(), EXPORT_LIMITS.fileBytes + 1), true);
  assert.equal(exceedsImportLimits(doc({ labels: Array.from({ length: EXPORT_LIMITS.perEntity + 1 }, () => ({})) }), 100), true);
  const many = (n) => Array.from({ length: n }, () => ({ taskId: 't1' }));
  assert.equal(exceedsImportLimits(doc({ attachments: many(EXPORT_LIMITS.attachmentsPerTask) }), 100), false);
  assert.equal(exceedsImportLimits(doc({ attachments: many(EXPORT_LIMITS.attachmentsPerTask + 1) }), 100), true);
});

test('exportFileName: lokales Datum nullgepolstert', () => {
  assert.equal(exportFileName(new Date(2026, 11, 3)), 'join-export-2026-12-03.json');
});

test('parseExport: gültiges Dokument, counts und Blob-Roundtrip', async () => {
  const r = await parseExport(JSON.stringify(makeExport({ tasks: 8, attachments: 2 })));
  assert.deepEqual(r.counts, { tasks: 8, contacts: 5, labels: 4, columns: 4, attachments: 2 });
  assert.equal(r.data.attachments[0].blob.size, 70);
  assert.equal(r.data.attachments[0].blob.type, 'image/png');
  assert.equal(r.data.attachments[0].data, undefined);
});

test('buildExport: Data-URL statt Blob, meta nur Allowlist, keine Konto-Felder', async () => {
  const parsed = await parseExport(JSON.stringify(makeExport({ tasks: 2, attachments: 1 })));
  const snap = { ...parsed.data, meta: { ...parsed.data.meta, persist: true, account: 'x', hash: 'y' } };
  const doc = await buildExport(snap, { now: new Date('2026-12-23T10:00:00Z') });
  assert.equal(doc.format, 'join-export');
  assert.equal(doc.schemaVersion, 1);
  assert.equal(doc.exportedAt, '2026-12-23T10:00:00.000Z');
  assert.match(doc.data.attachments[0].data, /^data:image\/png;base64,/);
  assert.equal(doc.data.attachments[0].blob, undefined);
  for (const k of Object.keys(doc.data.meta)) assert.ok(META_KEYS.includes(k));
  for (const k of ['hash', 'salt', 'session', 'persist', 'email', 'account']) assert.equal(doc[k], undefined);
  const again = await parseExport(JSON.stringify(doc));
  assert.equal(again.data.tasks.length, 2);
  assert.equal(again.data.attachments[0].blob.size, 70);
});

test('Fehlercode format: kaputtes JSON', async () => {
  await assert.rejects(parseExport('{nope'), { code: 'format' });
});

test('Fehlercode format: falsches Format, Version fehlt/< 1/Bruch', async () => {
  assert.equal((await codeOf((d) => { d.format = 'x'; })).code, 'format');
  assert.equal((await codeOf((d) => { d.schemaVersion = 0; })).code, 'format');
  assert.equal((await codeOf((d) => { d.schemaVersion = 1.5; })).code, 'format');
  assert.equal((await codeOf((d) => { delete d.schemaVersion; })).code, 'format');
  await assert.rejects(parseExport('[]'), { code: 'format' });
});

test('Fehlercode version-newer', async () => {
  assert.equal((await codeOf((d) => { d.schemaVersion = CURRENT_SCHEMA_VERSION + 1; })).code, 'version-newer');
});

test('Fehlercode too-large und read', async () => {
  await assert.rejects(parseExport('x'.repeat(20), { maxChars: 10 }), { code: 'too-large' });
  await assert.rejects(parseExport(null), { code: 'read' });
});

test('Fehlercode invalid: unbekanntes Feld, Pfad ohne Wert', async () => {
  const e = await codeOf((d) => { d.data.tasks[3].secretValue = 'geheim'; });
  assert.equal(e.code, 'invalid');
  assert.equal(e.path, 'tasks[3].secretValue');
  assert.ok(!e.message.includes('geheim'));
});

test('Fehlercode invalid: doppelte ID', async () => {
  assert.equal((await codeOf((d) => { d.data.tasks[1].id = d.data.tasks[0].id; })).code, 'invalid');
});

test('Fehlercode invalid: unbekannte Referenzen', async () => {
  const u = '11111111-1111-4111-8111-111111111111';
  assert.equal((await codeOf((d) => { d.data.tasks[0].columnId = u; })).code, 'invalid');
  assert.equal((await codeOf((d) => { d.data.tasks[0].labelIds = [u]; })).code, 'invalid');
  assert.equal((await codeOf((d) => { d.data.tasks[0].assigneeIds = [u]; })).code, 'invalid');
  assert.equal((await codeOf((d) => { d.data.attachments[0].taskId = u; })).code, 'invalid');
});

test('Fehlercode invalid: zwei Erledigt-Spalten', async () => {
  assert.equal((await codeOf((d) => { d.data.columns[0].isDone = true; })).code, 'invalid');
});

test('Fehlercode invalid: mehr als 10 Anhänge je Task', async () => {
  const doc = makeExport({ tasks: 1, attachments: EXPORT_LIMITS.attachmentsPerTask + 1 });
  await assert.rejects(parseExport(JSON.stringify(doc)), { code: 'invalid' });
});

test('Fehlercode invalid: SVG, Magic-Bytes, Größe', async () => {
  assert.equal((await codeOf((d) => { d.data.attachments[0].data = 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='; })).code, 'invalid');
  // JPEG-Typ mit PNG-Bytes
  assert.equal((await codeOf((d) => { d.data.attachments[0].data = d.data.attachments[0].data.replace('image/png', 'image/jpeg'); d.data.attachments[0].type = 'image/jpeg'; })).code, 'invalid');
  assert.equal((await codeOf((d) => { d.data.attachments[0].size = 71; })).code, 'invalid');
});

test('Fehlercode invalid: Liste kein Array', async () => {
  assert.equal((await codeOf((d) => { d.data.labels = {}; })).code, 'invalid');
});

test('meta.selfContactId ohne Kontakt wird entfernt', async () => {
  const doc = makeExport({ tasks: 1 });
  doc.data.meta.selfContactId = '11111111-1111-4111-8111-111111111111';
  const r = await parseExport(JSON.stringify(doc));
  assert.equal(r.data.meta.selfContactId, undefined);
  doc.data.meta.selfContactId = doc.data.contacts[0].id;
  assert.equal((await parseExport(JSON.stringify(doc))).data.meta.selfContactId, doc.data.contacts[0].id);
});

test('meta: unbekannte Schlüssel und __proto__ werden verworfen', async () => {
  const text = JSON.stringify(makeExport({ tasks: 1 })).replace('"meta":{', '"meta":{"evil":1,"__proto__":{"x":1},');
  const r = await parseExport(text);
  assert.deepEqual(Object.keys(r.data.meta), ['seeded']);
  assert.equal({}.x, undefined);
});

test('migrate: synthetisches v0-Dokument wird auf v1 gehoben', () => {
  const steps = { 0: (d) => ({ ...d, schemaVersion: 1, data: { ...d.data, labels: [] } }) };
  const out = migrate({ schemaVersion: 0, data: {} }, steps);
  assert.equal(out.schemaVersion, 1);
  assert.deepEqual(out.data.labels, []);
});

test('migrate: fehlender Schritt -> format', () => {
  assert.throws(() => migrate({ schemaVersion: 0, data: {} }, {}), { code: 'format' });
});

test('Kopplung: für jede Version unter CURRENT existiert ein Schritt', () => {
  for (let v = 1; v < CURRENT_SCHEMA_VERSION; v++) assert.equal(typeof STEPS[v], 'function');
});

test('dataUrlToBlob: lehnt zu lange und falsch kodierte URLs ab', () => {
  assert.equal(dataUrlToBlob('data:image/png;base64,' + 'A'.repeat(100), { maxBytes: 10 }), null);
  assert.equal(dataUrlToBlob('data:image/png;base64,!!!'), null);
  assert.equal(dataUrlToBlob(42), null);
});

test('200 Tasks mit Generator sind gültig', async () => {
  const r = await parseExport(JSON.stringify(makeExport()));
  assert.equal(r.counts.tasks, 200);
});

test('WR-04: ungültiges exportedAt wird zu null, der Import bleibt gültig', async () => {
  const doc = makeExport({ tasks: 1 });
  doc.exportedAt = 'kein Datum';
  const r = await parseExport(JSON.stringify(doc));
  assert.equal(r.exportedAt, null);
  assert.equal(r.counts.tasks, 1);
});
