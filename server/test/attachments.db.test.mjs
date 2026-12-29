import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Repository } from '../../src/data/repository.js';
import { PgEngine } from '../db/pg-engine.mjs';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';
import { resetDb } from './helpers/pg-repo.mjs';
import { truncateAuth } from './helpers/auth.mjs';
import { apiFetch, loginAs, makeApiApp } from './helpers/api.mjs';

/** Mini-Datei: echte Signatur plus Füllbytes bis zur Gesamtlänge. */
function image(signature, length = 64) {
  const bytes = new Uint8Array(length).fill(7);
  bytes.set(signature);
  return bytes;
}
const ascii = (text) => [...Buffer.from(text, 'ascii')];
const png = (length) => image([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], length);
const jpeg = () => image([0xff, 0xd8, 0xff, 0xe0]);
const webp = () => image(ascii('RIFF\x00\x00\x00\x00WEBP'));
const gif = () => image(ascii('GIF89a'));

const META_FIELDS = ['createdAt', 'id', 'name', 'size', 'taskId', 'type', 'updatedAt', 'version'];

describe('REST: Anhänge', { skip: await dbSkipReason() }, () => {
  let db;
  let app;
  let smallApp;
  let ada;
  let small;
  let task;
  before(async () => {
    db = await createTestDb();
    app = makeApiApp({ sql: db.sql });
    smallApp = makeApiApp({ sql: db.sql, env: { UPLOAD_MAX_BYTES: '2048', UPLOAD_MAX_PER_TASK: '2' } });
  });
  after(async () => {
    await db?.drop();
  });
  beforeEach(async () => {
    await resetDb(db.sql);
    await truncateAuth(db.sql);
    const cookie = await loginAs(app, { name: 'Ada', email: 'ada@example.org' });
    ada = apiFetch(app, cookie);
    // Dieselbe Sitzung, aber eine App mit kleinen Grenzwerten
    small = apiFetch(smallApp, cookie);
    const repo = new Repository(new PgEngine(db.sql));
    const column = await repo.columns.create({ title: 'Offen' });
    task = await repo.tasks.create({ title: 'T', columnId: column.id });
  });

  const count = async (table) => (await db.sql`select count(*)::int as n from ${db.sql(table)}`)[0].n;

  async function upload(user, bytes, type = 'image/png', query = {}) {
    const params = new URLSearchParams({ taskId: task.id, name: 'bild.png', ...query });
    const res = await user(`/api/attachments?${params}`, { method: 'POST', headers: { 'content-type': type }, body: bytes });
    return { status: res.status, body: await res.json() };
  }

  const json = (user, path, method, body) => user(path, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const contentBytes = async (id) => new Uint8Array(await (await ada(`/api/attachments/${id}/content`)).arrayBuffer());

  test('PATCH ändert nur den Namen, Bytes bleiben, Antwort ohne Bytes', async () => {
    const { body } = await upload(ada, png());
    const path = `/api/attachments/${body.data.id}`;
    const res = await json(ada, path, 'PATCH', { name: 'neu.png', version: 1 });
    assert.equal(res.status, 200);
    const patched = await res.json();
    assert.deepEqual(Object.keys(patched.data).sort(), META_FIELDS);
    assert.equal(patched.data.name, 'neu.png');
    assert.equal(patched.data.version, 2);
    assert.deepEqual(patched.events, [{ entity: 'attachments', op: 'update', id: body.data.id }]);
    assert.deepEqual(await contentBytes(body.data.id), png());
    assert.equal((await json(ada, path, 'PATCH', { name: 'x', version: 1 })).status, 409);
    assert.equal((await json(ada, path, 'PATCH', { blob: 'x', version: 2 })).status, 422);
    assert.equal((await json(ada, path, 'PATCH', { name: 'x'.repeat(300 * 1024), version: 2 })).status, 413);
  });

  test('PNG, JPEG, WebP und GIF werden angenommen, Antwort ohne Bytes', async () => {
    for (const [type, bytes] of [['image/png', png()], ['image/jpeg', jpeg()], ['image/webp', webp()], ['image/gif', gif()]]) {
      const { status, body } = await upload(ada, bytes, type);
      assert.equal(status, 200, `${type}: ${JSON.stringify(body)}`);
      assert.deepEqual(Object.keys(body.data).sort(), META_FIELDS);
      assert.equal(body.data.type, type);
      assert.equal(body.data.size, bytes.length);
      assert.equal(body.data.taskId, task.id);
      assert.deepEqual(body.events, [{ entity: 'attachments', op: 'create', id: body.data.id }]);
    }
    assert.equal(await count('attachments'), 4);
    assert.equal(await count('attachment_blobs'), 4);
  });

  test('vorgegebene id wird übernommen, doppelte id ergibt 409', async () => {
    const id = randomUUID();
    assert.equal((await upload(ada, png(), 'image/png', { id })).body.data.id, id);
    const again = await upload(ada, png(), 'image/png', { id });
    assert.equal(again.status, 409);
    assert.equal(again.body.error.code, 'CONFLICT');
  });

  test('ungültige Query-Parameter ergeben 422 mit Feld', async () => {
    for (const [query, field] of [
      [{ taskId: 'x' }, 'taskId'],
      [{ name: '' }, 'name'],
      [{ name: 'a'.repeat(201) }, 'name'],
      [{ id: 'x' }, 'id'],
    ]) {
      const { status, body } = await upload(ada, png(), 'image/png', query);
      assert.equal(status, 422, field);
      assert.equal(body.error.fields[0].field, field);
    }
    assert.equal(await count('attachments'), 0);
  });

  test('unbekannte taskId ergibt 404 NOT_FOUND', async () => {
    const { status, body } = await upload(ada, png(), 'image/png', { taskId: randomUUID() });
    assert.equal(status, 404);
    assert.equal(body.error.code, 'NOT_FOUND');
    assert.equal(await count('attachments'), 0);
  });

  test('Magic Bytes passen nicht zum deklarierten Typ: 422 VALIDATION blob', async () => {
    for (const bytes of [jpeg(), new Uint8Array([1, 2, 3]), new Uint8Array(0)]) {
      const { status, body } = await upload(ada, bytes, 'image/png');
      assert.equal(status, 422);
      assert.equal(body.error.code, 'VALIDATION');
      assert.equal(body.error.fields[0].field, 'blob');
    }
    assert.equal(await count('attachments'), 0);
  });

  test('SVG wird nie angenommen (415), JSON als Anhang ergibt 422', async () => {
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>');
    assert.equal((await upload(ada, svg, 'image/svg+xml')).status, 415);
    const asJson = await upload(ada, png(), 'application/json');
    assert.equal(asJson.status, 422);
    assert.equal(asJson.body.error.fields[0].field, 'blob');
    assert.equal(await count('attachments'), 0);
  });

  test('fremde Herkunft wird trotz Bildtyp abgewiesen (403 CSRF)', async () => {
    const res = await ada(`/api/attachments?taskId=${task.id}&name=a.png`, { method: 'POST', headers: { 'content-type': 'image/png' }, body: png() });
    assert.equal(res.status, 200);
    const cross = await app.request(`/api/attachments?taskId=${task.id}&name=a.png`, {
      method: 'POST',
      headers: { 'content-type': 'image/png', 'sec-fetch-site': 'cross-site' },
      body: png(),
    });
    assert.equal(cross.status, 403);
  });

  test('Wiederholter Upload mit derselben id: 409 exists, kein zweites Bild', async () => {
    const id = randomUUID();
    assert.equal((await upload(ada, png(), 'image/png', { id })).status, 200);
    const again = await upload(ada, png(), 'image/png', { id });
    assert.equal(again.status, 409);
    assert.equal(again.body.error.reason, 'exists');
    assert.equal(await count('attachments'), 1);
  });

  test('Größenlimit: 2048 Bytes 200, 2049 und 4096 Bytes 413 QUOTA', async () => {
    assert.equal((await upload(small, png(2048))).status, 200);
    // 2049 passiert das Body-Limit (Reserve 1 KB) und scheitert an der harten Prüfung, 4096 schon davor
    for (const length of [2049, 4096]) {
      const { status, body } = await upload(small, png(length));
      assert.equal(status, 413, String(length));
      assert.equal(body.error.code, 'QUOTA');
    }
    assert.equal(await count('attachments'), 1);
  });

  test('Anzahlgrenze je Task: dritter Upload 422 too_many, Bestand bleibt 2', async () => {
    assert.equal((await upload(small, png())).status, 200);
    assert.equal((await upload(small, png())).status, 200);
    const third = await upload(small, png());
    assert.equal(third.status, 422);
    assert.deepEqual(third.body.error.fields, [{ field: 'attachments', code: 'too_many' }]);
    assert.equal(await count('attachments'), 2);
    assert.equal(await count('attachment_blobs'), 2);
  });

  test('Anzahlgrenze ohne Race: zwei parallele Uploads bei Bestand 1', async () => {
    assert.equal((await upload(small, png())).status, 200);
    const results = await Promise.all([upload(small, png()), upload(small, png())]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 422]);
    assert.equal(await count('attachments'), 2);
  });

  test('ohne Sitzung: Upload, Liste, Metadaten und Content 401', async () => {
    const { body } = await upload(ada, png());
    const anon = (path, init = {}) => app.request(path, { ...init, headers: { ...init.headers, 'sec-fetch-site': 'same-origin' } });
    const post = await anon(`/api/attachments?taskId=${task.id}&name=a.png`, { method: 'POST', headers: { 'content-type': 'image/png' }, body: png() });
    assert.equal(post.status, 401);
    for (const path of [`/api/attachments?taskId=${task.id}`, `/api/attachments/${body.data.id}`, `/api/attachments/${body.data.id}/content`]) {
      assert.equal((await anon(path)).status, 401, path);
    }
    assert.equal(await count('attachments'), 1);
  });

  test('Content: identische Bytes mit den vier Schutz-Headern', async () => {
    const bytes = webp();
    const { body } = await upload(ada, bytes, 'image/webp');
    const res = await ada(`/api/attachments/${body.data.id}/content`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'image/webp');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('content-security-policy'), "default-src 'none'; sandbox");
    assert.equal(res.headers.get('cache-control'), 'private, no-cache');
    assert.equal(res.headers.get('etag'), `"${body.data.id}"`);
    assert.equal(res.headers.get('content-length'), String(bytes.length));
    assert.deepEqual(new Uint8Array(await res.arrayBuffer()), bytes);
  });

  test('Content: If-None-Match ergibt 304, nach Löschen 404, ohne Sitzung 401', async () => {
    const { body } = await upload(ada, png());
    const path = `/api/attachments/${body.data.id}/content`;
    const anon = (p, init = {}) => app.request(p, { ...init, headers: { ...init.headers, 'sec-fetch-site': 'same-origin' } });
    const etag = (await ada(path)).headers.get('etag');
    for (const header of [etag, `W/${etag}`, `"x", ${etag}`]) {
      const res = await ada(path, { headers: { 'if-none-match': header } });
      assert.equal(res.status, 304, header);
      assert.equal(res.headers.get('etag'), etag);
      assert.equal(res.headers.get('cache-control'), 'private, no-cache');
    }
    assert.equal((await ada(path, { headers: { 'if-none-match': '"anders"' } })).status, 200);
    assert.equal((await anon(path, { headers: { 'if-none-match': etag } })).status, 401);
    const del = await ada(`/api/attachments/${body.data.id}`, { method: 'DELETE', headers: { 'content-type': 'application/json' } });
    assert.equal(del.status, 200);
    assert.equal((await ada(path, { headers: { 'if-none-match': etag } })).status, 404);
  });

  test('Liste und Metadaten liefern keine Bytes, sortiert nach id', async () => {
    const ids = [(await upload(ada, png())).body.data.id, (await upload(ada, gif(), 'image/gif')).body.data.id].sort();
    const list = await (await ada(`/api/attachments?taskId=${task.id}`)).json();
    assert.deepEqual(list.map((a) => a.id), ids);
    for (const entry of list) assert.deepEqual(Object.keys(entry).sort(), META_FIELDS);
    const one = await (await ada(`/api/attachments/${ids[0]}`)).json();
    assert.deepEqual(one, list[0]);
    assert.deepEqual(await (await ada(`/api/attachments?taskId=${randomUUID()}`)).json(), []);
    for (const path of ['/api/attachments', '/api/attachments?taskId=x']) assert.equal((await ada(path)).status, 422, path);
  });

  test('unbekannte oder ungültige id ergibt 404', async () => {
    for (const id of [randomUUID(), 'x']) {
      for (const path of [`/api/attachments/${id}`, `/api/attachments/${id}/content`]) {
        const res = await ada(path);
        assert.equal(res.status, 404, path);
        assert.equal((await res.json()).error.code, 'NOT_FOUND');
      }
    }
  });

  test('Task löschen entfernt alle Anhang-Zeilen und Blobs', async () => {
    await upload(ada, png());
    await upload(ada, jpeg(), 'image/jpeg');
    assert.equal(await count('attachment_blobs'), 2);
    assert.equal((await json(ada, `/api/tasks/${task.id}`, 'DELETE')).status, 200);
    assert.equal(await count('attachments'), 0);
    assert.equal(await count('attachment_blobs'), 0);
  });

  test('Anhang löschen und per undoId wiederherstellen: Bytes identisch', async () => {
    const bytes = jpeg();
    const { id } = (await upload(ada, bytes, 'image/jpeg')).body.data;
    const del = await json(ada, `/api/attachments/${id}?version=1`, 'DELETE');
    assert.equal(del.status, 200);
    const { data } = await del.json();
    assert.equal(data.record.blob, undefined);
    assert.equal(await count('attachments'), 0);
    assert.equal(await count('attachment_blobs'), 0);
    const restored = await json(ada, `/api/attachments/${id}/restore`, 'POST', { undoId: data.undoId });
    assert.equal(restored.status, 200);
    assert.equal((await restored.json()).data.blob, undefined);
    assert.deepEqual(await contentBytes(id), bytes);
  });

  test('Restore-Body über 256 KB ergibt 413 QUOTA', async () => {
    const res = await json(ada, `/api/attachments/${randomUUID()}/restore`, 'POST', { undoId: 'a'.repeat(257 * 1024) });
    assert.equal(res.status, 413);
    assert.equal((await res.json()).error.code, 'QUOTA');
  });
});
