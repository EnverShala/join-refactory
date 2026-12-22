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
    name: 'ungültige IDs: get/update/delete/move NOT_FOUND, ungültiger list-Filter VALIDATION (Engine-Parität)',
    async run({ create, assert }) {
      const repo = await create();
      const c = await col(repo);
      for (const bad of [undefined, null, {}, Number.NaN, 42, 'kein-uuid']) {
        await assert.rejectsCode(() => repo.tasks.get(bad), 'NOT_FOUND');
        await assert.rejectsCode(() => repo.labels.update(bad, { name: 'x', version: 1 }), 'NOT_FOUND');
        await assert.rejectsCode(() => repo.contacts.delete(bad), 'NOT_FOUND');
        await assert.rejectsCode(() => repo.moveTask(bad, { columnId: c.id }), 'NOT_FOUND');
        await assert.rejectsCode(() => repo.moveColumn(bad), 'NOT_FOUND');
      }
      for (const bad of [null, {}, 42, 'kein-uuid']) {
        await assert.rejectsCode(() => repo.tasks.list({ columnId: bad }), 'VALIDATION');
        await assert.rejectsCode(() => repo.attachments.list({ taskId: bad }), 'VALIDATION');
      }
      assert.deepEqual(await repo.tasks.list({ columnId: c.id }), []);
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
  {
    name: 'moveTask: nach Nachbar einfügen, version+1, Ereignis move',
    async run({ create, assert }) {
      const repo = await create();
      const c = await col(repo);
      const [a, b, d] = [await repo.tasks.create({ title: 'A', columnId: c.id }), await repo.tasks.create({ title: 'B', columnId: c.id }), await repo.tasks.create({ title: 'C', columnId: c.id })];
      const events = listen(repo);
      const m = await repo.moveTask(d.id, { columnId: c.id, afterId: a.id });
      assert.equal(m.version, d.version + 1);
      assert.deepEqual((await repo.tasks.list({ columnId: c.id })).map((t) => t.id), [a.id, d.id, b.id]);
      assert.deepEqual(events, [{ entity: 'tasks', op: 'move', id: d.id, remote: false }]);
    },
  },
  {
    name: 'moveTask: innerhalb derselben Spalte beforeId ohne sich selbst',
    async run({ create, assert }) {
      const repo = await create();
      const c = await col(repo);
      const a = await repo.tasks.create({ title: 'A', columnId: c.id });
      const b = await repo.tasks.create({ title: 'B', columnId: c.id });
      const d = await repo.tasks.create({ title: 'C', columnId: c.id });
      await repo.moveTask(a.id, { columnId: c.id, beforeId: d.id });
      assert.deepEqual((await repo.tasks.list({ columnId: c.id })).map((t) => t.id), [b.id, a.id, d.id]);
    },
  },
  {
    name: 'moveTask: ohne Nachbar ans Ende, auch in leere Spalte',
    async run({ create, assert }) {
      const repo = await create();
      const c = await col(repo);
      const empty = await repo.columns.create({ title: 'Leer' });
      const a = await repo.tasks.create({ title: 'A', columnId: c.id });
      const b = await repo.tasks.create({ title: 'B', columnId: c.id });
      await repo.moveTask(a.id, { columnId: c.id });
      assert.deepEqual((await repo.tasks.list({ columnId: c.id })).map((t) => t.id), [b.id, a.id]);
      await repo.moveTask(a.id, { columnId: empty.id });
      assert.deepEqual((await repo.tasks.list({ columnId: empty.id })).map((t) => t.id), [a.id]);
    },
  },
  {
    name: 'moveTask: andere Spalte setzt columnId, alte Liste ohne Karte',
    async run({ create, assert }) {
      const repo = await create();
      const c1 = await col(repo, 'A');
      const c2 = await col(repo, 'B');
      const t = await repo.tasks.create({ title: 'x', columnId: c1.id });
      const m = await repo.moveTask(t.id, { columnId: c2.id });
      assert.equal(m.columnId, c2.id);
      assert.equal((await repo.tasks.list({ columnId: c1.id })).length, 0);
      assert.equal((await repo.tasks.list({ columnId: c2.id })).length, 1);
    },
  },
  {
    name: 'moveTask: Nachbar aus anderer Spalte CONFLICT, unbekannte Spalte/Task NOT_FOUND, beide Nachbarn VALIDATION',
    async run({ create, assert }) {
      const repo = await create();
      const c1 = await col(repo, 'A');
      const c2 = await col(repo, 'B');
      const t = await repo.tasks.create({ title: 'x', columnId: c1.id });
      const o = await repo.tasks.create({ title: 'o', columnId: c2.id });
      const ghost = '11111111-1111-4111-8111-111111111111';
      await assert.rejectsCode(() => repo.moveTask(t.id, { columnId: c1.id, afterId: o.id }), 'CONFLICT');
      await assert.rejectsCode(() => repo.moveTask(t.id, { columnId: ghost }), 'NOT_FOUND');
      await assert.rejectsCode(() => repo.moveTask(ghost, { columnId: c1.id }), 'NOT_FOUND');
      await assert.rejectsCode(() => repo.moveTask(t.id, { columnId: c2.id, afterId: o.id, beforeId: o.id }), 'VALIDATION');
      assert.equal((await repo.tasks.get(t.id)).version, 1);
    },
  },
  {
    name: 'moveTask: falsche version CONFLICT, ohne version erlaubt',
    async run({ create, assert }) {
      const repo = await create();
      const t = await task(repo);
      await assert.rejectsCode(() => repo.moveTask(t.id, { columnId: t.columnId, version: 9 }), 'CONFLICT');
      const m = await repo.moveTask(t.id, { columnId: t.columnId });
      assert.equal(m.version, 2);
      await repo.moveTask(t.id, { columnId: t.columnId, version: 2 });
    },
  },
  {
    name: 'moveTask: gleiche order-Schlüssel werden neu nummeriert, Reihenfolge bleibt',
    async run({ create, assert }) {
      const repo = await create();
      const c = await col(repo);
      const base = { columnId: c.id, order: 'a0', version: 1, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', description: '', priority: 'medium', dueDate: null, labelIds: [], assigneeIds: [], subtasks: [], archived: false };
      const t1 = await repo.tasks.restore({ ...base, id: '00000000-0000-4000-8000-000000000001', title: '1' });
      const t2 = await repo.tasks.restore({ ...base, id: '00000000-0000-4000-8000-000000000002', title: '2' });
      const t3 = await repo.tasks.create({ title: '3', columnId: c.id });
      await repo.moveTask(t3.id, { columnId: c.id, afterId: t1.id });
      const list = await repo.tasks.list({ columnId: c.id });
      assert.equal(list.length, 3);
      assert.equal(list[0].id, t1.id);
      assert.equal(list[1].id, t3.id);
      assert.equal(list[2].id, t2.id);
      for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].order < list[i].order);
    },
  },
  {
    name: 'moveTask: 60 Verschiebungen hinter dieselbe Karte, order bleibt <= 48 Zeichen',
    async run({ create, assert }) {
      const repo = await create();
      const c = await col(repo);
      const first = await repo.tasks.create({ title: 'first', columnId: c.id });
      const mover = [];
      for (let i = 0; i < 4; i++) mover.push(await repo.tasks.create({ title: `m${i}`, columnId: c.id }));
      for (let i = 0; i < 60; i++) await repo.moveTask(mover[i % 4].id, { columnId: c.id, afterId: first.id });
      const list = await repo.tasks.list({ columnId: c.id });
      assert.equal(list.length, 5);
      assert.equal(list[0].id, first.id);
      // zuletzt verschoben (i = 59 -> mover[3]) steht direkt hinter first
      assert.equal(list[1].id, mover[3].id);
      for (const t of list) assert.ok(t.order.length <= 48);
      for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].order < list[i].order);
    },
  },
  {
    name: 'moveColumn: Reihenfolge ändert sich, unbekannter Nachbar CONFLICT',
    async run({ create, assert }) {
      const repo = await create();
      const a = await repo.columns.create({ title: 'A' });
      const b = await repo.columns.create({ title: 'B' });
      const d = await repo.columns.create({ title: 'C' });
      const m = await repo.moveColumn(d.id, { beforeId: a.id });
      assert.equal(m.version, 2);
      assert.deepEqual((await repo.columns.list()).map((x) => x.id), [d.id, a.id, b.id]);
      await assert.rejectsCode(() => repo.moveColumn(a.id, { afterId: '11111111-1111-4111-8111-111111111111' }), 'CONFLICT');
    },
  },
  {
    name: 'delete task: Anhänge werden mitgelöscht, Ereignisse je Datensatz',
    async run({ create, assert }) {
      const repo = await create();
      const t = await task(repo);
      const blob = new Blob([new Uint8Array([1])], { type: 'image/png' });
      const a1 = await repo.attachments.create({ taskId: t.id, name: 'a.png', blob });
      const a2 = await repo.attachments.create({ taskId: t.id, name: 'b.png', blob });
      const events = listen(repo);
      await repo.tasks.delete(t.id);
      assert.deepEqual(await repo.attachments.list({ taskId: t.id }), []);
      await assert.rejectsCode(() => repo.attachments.get(a1.id), 'NOT_FOUND');
      assert.ok(events.some((e) => e.entity === 'tasks' && e.op === 'delete'));
      assert.deepEqual(events.filter((e) => e.entity === 'attachments' && e.op === 'delete').map((e) => e.id).sort(), [a1.id, a2.id].sort());
    },
  },
  {
    name: 'delete contact: aus assigneeIds aller Tasks entfernt, version+1, Unbeteiligte unverändert',
    async run({ create, assert }) {
      const repo = await create();
      const c = await col(repo);
      const k = await repo.contacts.create({ name: 'Ada' });
      const t1 = await repo.tasks.create({ title: '1', columnId: c.id, assigneeIds: [k.id] });
      const t2 = await repo.tasks.create({ title: '2', columnId: c.id, assigneeIds: [k.id] });
      const t3 = await repo.tasks.create({ title: '3', columnId: c.id });
      await repo.contacts.delete(k.id);
      for (const t of [t1, t2]) {
        const now = await repo.tasks.get(t.id);
        assert.deepEqual(now.assigneeIds, []);
        assert.equal(now.version, 2);
      }
      assert.equal((await repo.tasks.get(t3.id)).version, 1);
    },
  },
  {
    name: 'delete label: aus labelIds entfernt',
    async run({ create, assert }) {
      const repo = await create();
      const c = await col(repo);
      const l = await repo.labels.create({ name: 'Bug' });
      const t = await repo.tasks.create({ title: '1', columnId: c.id, labelIds: [l.id] });
      await repo.labels.delete(l.id);
      const now = await repo.tasks.get(t.id);
      assert.deepEqual(now.labelIds, []);
      assert.equal(now.version, 2);
    },
  },
  {
    name: 'delete column: leer ok, nicht leer CONFLICT, moveTasksTo hängt Tasks in Reihenfolge an',
    async run({ create, assert }) {
      const repo = await create();
      const empty = await repo.columns.create({ title: 'Leer' });
      await repo.columns.delete(empty.id);
      const src = await repo.columns.create({ title: 'Quelle' });
      const dst = await repo.columns.create({ title: 'Ziel' });
      const d0 = await repo.tasks.create({ title: 'd0', columnId: dst.id });
      const s1 = await repo.tasks.create({ title: 's1', columnId: src.id });
      const s2 = await repo.tasks.create({ title: 's2', columnId: src.id });
      await assert.rejectsCode(() => repo.columns.delete(src.id), 'CONFLICT');
      assert.equal((await repo.tasks.list({ columnId: src.id })).length, 2);
      await assert.rejectsCode(() => repo.columns.delete(src.id, { moveTasksTo: src.id }), 'VALIDATION');
      await assert.rejectsCode(() => repo.columns.delete(src.id, { moveTasksTo: '11111111-1111-4111-8111-111111111111' }), 'NOT_FOUND');
      await repo.columns.delete(src.id, { moveTasksTo: dst.id });
      await assert.rejectsCode(() => repo.columns.get(src.id), 'NOT_FOUND');
      assert.deepEqual((await repo.tasks.list({ columnId: dst.id })).map((t) => t.id), [d0.id, s1.id, s2.id]);
    },
  },
  {
    name: 'delete mit falscher version: CONFLICT ohne Kaskade',
    async run({ create, assert }) {
      const repo = await create();
      const c = await col(repo);
      const k = await repo.contacts.create({ name: 'Ada' });
      const t = await repo.tasks.create({ title: '1', columnId: c.id, assigneeIds: [k.id] });
      await assert.rejectsCode(() => repo.contacts.delete(k.id, { version: 7 }), 'CONFLICT');
      assert.deepEqual((await repo.tasks.get(t.id)).assigneeIds, [k.id]);
      assert.equal((await repo.tasks.get(t.id)).version, 1);
      await repo.contacts.get(k.id);
    },
  },
  {
    name: 'Referenzen: unbekannte labelIds/assigneeIds bei create, update und restore NOT_FOUND',
    async run({ create, assert }) {
      const repo = await create();
      const c = await col(repo);
      const l = await repo.labels.create({ name: 'Bug' });
      const k = await repo.contacts.create({ name: 'Ada' });
      const ghost = '11111111-1111-4111-8111-111111111111';
      await assert.rejectsCode(() => repo.tasks.create({ title: 'x', columnId: c.id, labelIds: [ghost] }), 'NOT_FOUND');
      await assert.rejectsCode(() => repo.tasks.create({ title: 'x', columnId: c.id, assigneeIds: [k.id, ghost] }), 'NOT_FOUND');
      assert.deepEqual(await repo.tasks.list(), []);
      const t = await repo.tasks.create({ title: 'x', columnId: c.id, labelIds: [l.id], assigneeIds: [k.id] });
      await assert.rejectsCode(() => repo.tasks.update(t.id, { labelIds: [l.id, ghost], version: 1 }), 'NOT_FOUND');
      await assert.rejectsCode(() => repo.tasks.update(t.id, { assigneeIds: [ghost], version: 1 }), 'NOT_FOUND');
      assert.equal((await repo.tasks.get(t.id)).version, 1);
      const u = await repo.tasks.update(t.id, { assigneeIds: [], version: 1 });
      assert.deepEqual(u.assigneeIds, []);
      await repo.tasks.delete(t.id);
      await repo.labels.delete(l.id);
      await assert.rejectsCode(() => repo.tasks.restore(u), 'NOT_FOUND');
      await assert.rejectsCode(() => repo.tasks.get(t.id), 'NOT_FOUND');
    },
  },
  {
    name: 'restoreDeleted task: Task und Anhänge samt Blob kommen zurück, Ereignisse restore',
    async run({ create, assert }) {
      const repo = await create();
      const t = await task(repo);
      const blob = new Blob([new Uint8Array([7, 8, 9])], { type: 'image/png' });
      const a1 = await repo.attachments.create({ taskId: t.id, name: 'a.png', blob });
      const snap = await repo.tasks.delete(t.id);
      assert.equal(snap.entity, 'tasks');
      assert.equal(snap.record.id, t.id);
      assert.deepEqual(snap.attachments.map((a) => a.id), [a1.id]);
      await assert.rejectsCode(() => repo.attachments.get(a1.id), 'NOT_FOUND');
      const events = listen(repo);
      const r = await repo.tasks.restoreDeleted(snap);
      assert.deepEqual(r, t);
      assert.deepEqual(await repo.tasks.get(t.id), t);
      const got = await repo.attachments.get(a1.id);
      assert.deepEqual(await bytes(got.blob), [7, 8, 9]);
      assert.deepEqual(events.map((e) => `${e.entity}:${e.op}`).sort(), ['attachments:restore', 'tasks:restore']);
      await assert.rejectsCode(() => repo.tasks.restoreDeleted(snap), 'CONFLICT');
      await assert.rejectsCode(() => repo.labels.restoreDeleted(snap), 'VALIDATION');
    },
  },
  {
    name: 'restoreDeleted contact/label: Zuweisungen an alter Position zurück, gelöschte Tasks übersprungen',
    async run({ create, assert }) {
      const repo = await create();
      const c = await col(repo);
      const k1 = await repo.contacts.create({ name: 'Ada' });
      const k2 = await repo.contacts.create({ name: 'Bob' });
      const l = await repo.labels.create({ name: 'Bug' });
      const t1 = await repo.tasks.create({ title: '1', columnId: c.id, assigneeIds: [k1.id, k2.id], labelIds: [l.id] });
      const t2 = await repo.tasks.create({ title: '2', columnId: c.id, assigneeIds: [k1.id] });
      const snap = await repo.contacts.delete(k1.id);
      assert.deepEqual(snap.tasks.map((t) => t.id).sort(), [t1.id, t2.id].sort());
      await repo.tasks.delete(t2.id);
      await repo.contacts.restoreDeleted(snap);
      assert.deepEqual(await repo.contacts.get(k1.id), k1);
      const now = await repo.tasks.get(t1.id);
      assert.deepEqual(now.assigneeIds, [k1.id, k2.id]);
      assert.equal(now.version, 3);
      const ls = await repo.labels.delete(l.id);
      await repo.labels.restoreDeleted(ls);
      assert.deepEqual((await repo.tasks.get(t1.id)).labelIds, [l.id]);
    },
  },
  {
    name: 'restoreDeleted column: verschobene Tasks kehren in alter Reihenfolge zurück, weiterbewegte bleiben',
    async run({ create, assert }) {
      const repo = await create();
      const src = await repo.columns.create({ title: 'Quelle' });
      const dst = await repo.columns.create({ title: 'Ziel' });
      const other = await repo.columns.create({ title: 'Andere' });
      const d0 = await repo.tasks.create({ title: 'd0', columnId: dst.id });
      const s1 = await repo.tasks.create({ title: 's1', columnId: src.id });
      const s2 = await repo.tasks.create({ title: 's2', columnId: src.id });
      const s3 = await repo.tasks.create({ title: 's3', columnId: src.id });
      const snap = await repo.columns.delete(src.id, { moveTasksTo: dst.id });
      assert.equal(snap.moveTasksTo, dst.id);
      await repo.moveTask(s3.id, { columnId: other.id });
      await repo.columns.restoreDeleted(snap);
      assert.deepEqual(await repo.columns.get(src.id), src);
      const back = await repo.tasks.list({ columnId: src.id });
      assert.deepEqual(back.map((t) => t.id), [s1.id, s2.id]);
      assert.deepEqual(back.map((t) => t.order), [s1.order, s2.order]);
      assert.deepEqual((await repo.tasks.list({ columnId: dst.id })).map((t) => t.id), [d0.id]);
      assert.deepEqual((await repo.tasks.list({ columnId: other.id })).map((t) => t.id), [s3.id]);
    },
  },
  {
    name: 'restore mit für den Fractional Index ungültigem order: VALIDATION, create danach möglich',
    async run({ create, assert }) {
      const repo = await create();
      const c = await col(repo);
      const base = { columnId: c.id, version: 1, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', description: '', priority: 'medium', dueDate: null, labelIds: [], assigneeIds: [], subtasks: [], archived: false };
      for (const order of ['b', 'a10', '0']) {
        await assert.rejectsCode(() => repo.tasks.restore({ ...base, id: '00000000-0000-4000-8000-000000000009', title: 'x', order }), 'VALIDATION');
      }
      const t = await repo.tasks.create({ title: 'neu', columnId: c.id });
      assert.equal(t.order, 'a0');
    },
  },
  {
    name: 'Subtasks: doppelte IDs bei create und update VALIDATION/duplicate',
    async run({ create, assert }) {
      const repo = await create();
      const c = await col(repo);
      const X = '00000000-0000-4000-8000-0000000000aa';
      const dup = [{ id: X, title: 'a' }, { id: X, title: 'b' }];
      let err;
      try { await repo.tasks.create({ title: 'x', columnId: c.id, subtasks: dup }); } catch (e) { err = e; }
      assert.equal(err?.code, 'VALIDATION');
      assert.deepEqual(err.fields, [{ field: 'subtasks', code: 'duplicate' }]);
      const t = await repo.tasks.create({ title: 'x', columnId: c.id, subtasks: [{ title: 'a' }, { title: 'b' }] });
      assert.equal(new Set(t.subtasks.map((s) => s.id)).size, 2);
      await assert.rejectsCode(() => repo.tasks.update(t.id, { subtasks: dup, version: 1 }), 'VALIDATION');
      assert.equal((await repo.tasks.get(t.id)).version, 1);
    },
  },
  {
    name: 'seedColumns: atomar, parallele Aufrufe legen genau einmal an',
    async run({ create, assert }) {
      const repo = await create();
      const specs = ['A', 'B', 'C', 'D'].map((title, i) => ({ title, isDone: i === 3 }));
      const events = listen(repo);
      const [a, b] = await Promise.all([repo.seedColumns(specs), repo.seedColumns(specs)]);
      assert.equal(a.length + b.length, 4);
      const cols = await repo.columns.list();
      assert.deepEqual(cols.map((c) => c.title), ['A', 'B', 'C', 'D']);
      assert.deepEqual(cols.map((c) => c.isDone), [false, false, false, true]);
      for (const c of cols) assert.equal(c.version, 1);
      assert.equal(events.filter((e) => e.op === 'create').length, 4);
      assert.ok((await repo.meta.get('seeded')).at);
      assert.deepEqual(await repo.seedColumns(specs), []);
    },
  },
  {
    name: 'seedColumns: vorhandene Spalte setzt nur den Merker',
    async run({ create, assert }) {
      const repo = await create();
      await repo.columns.create({ title: 'Eigene' });
      assert.deepEqual(await repo.seedColumns([{ title: 'A', isDone: false }]), []);
      assert.equal((await repo.columns.list()).length, 1);
      assert.equal((await repo.meta.get('seeded')).skipped, true);
    },
  },
];
