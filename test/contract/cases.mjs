// Importfreie Contract-Fälle: laufen unverändert in Node (MemoryEngine) und im Browser (IndexedDB).
// Jeder Fall bekommt { create, assert }; Fehler nur über err.code, nie über instanceof.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

async function bytes(blob) {
  return [...new Uint8Array(await blob.arrayBuffer())];
}

async function col(repo, title = 'To do') {
  return repo.columns.create({ title });
}

async function task(repo, extra = {}) {
  const c = await col(repo);
  return repo.tasks.create({ title: 'Aufgabe', columnId: c.id, ...extra });
}

/** Sammelt change-Ereignisse. */
function listen(repo) {
  const events = [];
  repo.addEventListener('change', (e) => events.push(e.detail));
  return events;
}

export const cases = [
  {
    name: 'create task: UUID, version 1, ISO-Zeitstempel, Defaults',
    async run({ create, assert }) {
      const repo = await create();
      const t = await task(repo);
      assert.ok(UUID_RE.test(t.id));
      assert.equal(t.version, 1);
      assert.equal(t.createdAt, t.updatedAt);
      assert.ok(ISO_RE.test(t.createdAt));
      assert.equal(t.priority, 'medium');
      assert.deepEqual(t.subtasks, []);
      assert.equal(t.archived, false);
      assert.deepEqual(await repo.tasks.get(t.id), t);
    },
  },
  {
    name: 'columns: create, list, get, update, delete',
    async run({ create, assert }) {
      const repo = await create();
      const c = await repo.columns.create({ title: 'Doing' });
      assert.equal((await repo.columns.list()).length, 1);
      assert.equal((await repo.columns.get(c.id)).title, 'Doing');
      const u = await repo.columns.update(c.id, { title: 'In Arbeit', wipLimit: 3, version: c.version });
      assert.equal(u.title, 'In Arbeit');
      assert.equal(u.wipLimit, 3);
      await repo.columns.delete(c.id);
      assert.deepEqual(await repo.columns.list(), []);
    },
  },
  {
    name: 'labels: create, list, get, update, delete',
    async run({ create, assert }) {
      const repo = await create();
      const l = await repo.labels.create({ name: 'Bug', color: 'red' });
      assert.equal((await repo.labels.list()).length, 1);
      assert.equal((await repo.labels.get(l.id)).color, 'red');
      const u = await repo.labels.update(l.id, { name: 'Fehler', version: 1 });
      assert.equal(u.name, 'Fehler');
      await repo.labels.delete(l.id);
      assert.deepEqual(await repo.labels.list(), []);
    },
  },
  {
    name: 'contacts: create, list, get, update, delete',
    async run({ create, assert }) {
      const repo = await create();
      const c = await repo.contacts.create({ name: 'Ada Lovelace', email: 'ada@example.org' });
      assert.equal((await repo.contacts.list()).length, 1);
      assert.equal((await repo.contacts.get(c.id)).email, 'ada@example.org');
      const u = await repo.contacts.update(c.id, { phone: '+49 30 1234', version: 1 });
      assert.equal(u.phone, '+49 30 1234');
      await repo.contacts.delete(c.id);
      assert.deepEqual(await repo.contacts.list(), []);
    },
  },
  {
    name: 'tasks: update erhöht version, Änderung per get sichtbar',
    async run({ create, assert }) {
      const repo = await create();
      const t = await task(repo);
      const u = await repo.tasks.update(t.id, { title: 'Neu', version: t.version });
      assert.equal(u.version, 2);
      assert.ok(u.updatedAt >= u.createdAt);
      assert.equal((await repo.tasks.get(t.id)).title, 'Neu');
      assert.equal((await repo.tasks.get(t.id)).version, 2);
    },
  },
  {
    name: 'update mit veralteter version: CONFLICT, Datensatz unverändert',
    async run({ create, assert }) {
      const repo = await create();
      const t = await task(repo);
      await repo.tasks.update(t.id, { title: 'b', version: 1 });
      await assert.rejectsCode(() => repo.tasks.update(t.id, { title: 'c', version: 1 }), 'CONFLICT');
      const now = await repo.tasks.get(t.id);
      assert.equal(now.title, 'b');
      assert.equal(now.version, 2);
    },
  },
  {
    name: 'update ohne version oder mit id/order: VALIDATION',
    async run({ create, assert }) {
      const repo = await create();
      const t = await task(repo);
      await assert.rejectsCode(() => repo.tasks.update(t.id, { title: 'x' }), 'VALIDATION');
      await assert.rejectsCode(() => repo.tasks.update(t.id, { order: 'a5', version: 1 }), 'VALIDATION');
      await assert.rejectsCode(() => repo.tasks.update(t.id, { id: t.columnId, version: 1 }), 'VALIDATION');
      assert.equal((await repo.tasks.get(t.id)).version, 1);
    },
  },
  {
    name: 'get/update/delete auf unbekannter id: NOT_FOUND',
    async run({ create, assert }) {
      const repo = await create();
      const id = '11111111-1111-4111-8111-111111111111';
      await assert.rejectsCode(() => repo.tasks.get(id), 'NOT_FOUND');
      await assert.rejectsCode(() => repo.tasks.update(id, { title: 'x', version: 1 }), 'NOT_FOUND');
      await assert.rejectsCode(() => repo.tasks.delete(id), 'NOT_FOUND');
    },
  },
  {
    name: 'create task: unbekannte columnId NOT_FOUND, leerer Titel VALIDATION mit fields',
    async run({ create, assert }) {
      const repo = await create();
      await assert.rejectsCode(() => repo.tasks.create({ title: 'x', columnId: '11111111-1111-4111-8111-111111111111' }), 'NOT_FOUND');
      const c = await col(repo);
      let err;
      try { await repo.tasks.create({ title: '  ', columnId: c.id }); } catch (e) { err = e; }
      assert.equal(err.code, 'VALIDATION');
      assert.ok(err.fields.some((f) => f.field === 'title'));
      assert.deepEqual(await repo.tasks.list(), []);
    },
  },
  {
    name: 'create mit vorgegebener id: übernommen, erneut CONFLICT',
    async run({ create, assert }) {
      const repo = await create();
      const id = '22222222-2222-4222-8222-222222222222';
      const l = await repo.labels.create({ id, name: 'A' });
      assert.equal(l.id, id);
      await assert.rejectsCode(() => repo.labels.create({ id, name: 'B' }), 'CONFLICT');
      assert.equal((await repo.labels.get(id)).name, 'A');
    },
  },
  {
    name: 'restore: gelöschter Task kommt unverändert zurück, existierende id CONFLICT',
    async run({ create, assert }) {
      const repo = await create();
      const t = await task(repo);
      const u = await repo.tasks.update(t.id, { title: 'v2', version: 1 });
      await assert.rejectsCode(() => repo.tasks.restore(u), 'CONFLICT');
      await repo.tasks.delete(t.id);
      await assert.rejectsCode(() => repo.tasks.get(t.id), 'NOT_FOUND');
      const r = await repo.tasks.restore(u);
      assert.equal(r.version, u.version);
      assert.equal(r.createdAt, u.createdAt);
      assert.equal(r.order, u.order);
      assert.deepEqual(await repo.tasks.get(t.id), u);
    },
  },
  {
    name: 'order: Tasks einer Spalte aufsteigend nach Anlage, Spalten ebenso',
    async run({ create, assert }) {
      const repo = await create();
      const c1 = await repo.columns.create({ title: 'A' });
      const c2 = await repo.columns.create({ title: 'B' });
      const c3 = await repo.columns.create({ title: 'C' });
      const a = await repo.tasks.create({ title: '1', columnId: c1.id });
      const b = await repo.tasks.create({ title: '2', columnId: c1.id });
      const c = await repo.tasks.create({ title: '3', columnId: c1.id });
      await repo.tasks.create({ title: 'andere', columnId: c2.id });
      const list = await repo.tasks.list({ columnId: c1.id });
      assert.deepEqual(list.map((t) => t.id), [a.id, b.id, c.id]);
      assert.ok(a.order < b.order && b.order < c.order);
      assert.deepEqual((await repo.columns.list()).map((x) => x.id), [c1.id, c2.id, c3.id]);
      assert.ok(c1.order < c2.order && c2.order < c3.order);
    },
  },
  {
    name: 'attachments: Blob-Roundtrip byte-identisch, list nach taskId',
    async run({ create, assert }) {
      const repo = await create();
      const t = await task(repo);
      const other = await task(repo);
      const blob = new Blob([new Uint8Array([1, 2, 3, 250])], { type: 'image/png' });
      const a = await repo.attachments.create({ taskId: t.id, name: 'p.png', blob });
      await repo.attachments.create({ taskId: other.id, name: 'q.png', blob });
      const got = await repo.attachments.get(a.id);
      assert.deepEqual(await bytes(got.blob), [1, 2, 3, 250]);
      assert.equal(got.size, 4);
      assert.equal(got.type, 'image/png');
      const l = await repo.attachments.list({ taskId: t.id });
      assert.equal(l.length, 1);
      assert.equal(l[0].id, a.id);
    },
  },
  {
    name: 'attachments: svg abgelehnt, unbekannter Task NOT_FOUND',
    async run({ create, assert }) {
      const repo = await create();
      const t = await task(repo);
      const svg = new Blob(['<svg/>'], { type: 'image/svg+xml' });
      await assert.rejectsCode(() => repo.attachments.create({ taskId: t.id, name: 'x.svg', blob: svg }), 'VALIDATION');
      const png = new Blob([new Uint8Array([1])], { type: 'image/png' });
      await assert.rejectsCode(
        () => repo.attachments.create({ taskId: '11111111-1111-4111-8111-111111111111', name: 'x.png', blob: png }),
        'NOT_FOUND',
      );
    },
  },
  {
    name: 'Ereignis: create feuert genau ein change, fehlgeschlagenes update keins',
    async run({ create, assert }) {
      const repo = await create();
      const c = await col(repo);
      const events = listen(repo);
      const t = await repo.tasks.create({ title: 'x', columnId: c.id });
      assert.deepEqual(events, [{ entity: 'tasks', op: 'create', id: t.id, remote: false }]);
      await repo.tasks.update(t.id, { title: 'y', version: 1 });
      assert.equal(events.length, 2);
      await assert.rejectsCode(() => repo.tasks.update(t.id, { title: 'z', version: 1 }), 'CONFLICT');
      assert.equal(events.length, 2);
      await assert.rejectsCode(() => repo.tasks.create({ title: '', columnId: c.id }), 'VALIDATION');
      assert.equal(events.length, 2);
    },
  },
  {
    name: 'Ereignis: delete und restore melden ihre Operation',
    async run({ create, assert }) {
      const repo = await create();
      const t = await task(repo);
      const events = listen(repo);
      await repo.tasks.delete(t.id);
      await repo.tasks.restore(t);
      assert.deepEqual(events.map((e) => e.op), ['delete', 'restore']);
    },
  },
  {
    name: 'meta: set/get Roundtrip, unbekannter Schlüssel undefined, kein change',
    async run({ create, assert }) {
      const repo = await create();
      const events = listen(repo);
      await repo.meta.set('x', { a: 1 });
      assert.deepEqual(await repo.meta.get('x'), { a: 1 });
      assert.equal(await repo.meta.get('unknown'), undefined);
      assert.equal(events.length, 0);
    },
  },
  {
    name: 'close: danach STORAGE_UNAVAILABLE',
    async run({ create, assert }) {
      const repo = await create();
      repo.close();
      assert.equal(repo.closed, true);
      await assert.rejectsCode(() => repo.tasks.list(), 'STORAGE_UNAVAILABLE');
      await assert.rejectsCode(() => repo.labels.create({ name: 'x' }), 'STORAGE_UNAVAILABLE');
    },
  },
  {
    name: 'markClosed: feuert closed und sperrt weitere Aufrufe',
    async run({ create, assert }) {
      const repo = await create();
      let reason = null;
      repo.addEventListener('closed', (e) => { reason = e.detail.reason; });
      repo.markClosed('versionchange');
      assert.equal(reason, 'versionchange');
      await assert.rejectsCode(() => repo.tasks.list(), 'STORAGE_UNAVAILABLE');
    },
  },
];
