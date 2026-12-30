import { test } from 'node:test';
import nodeAssert from 'node:assert/strict';
import { cases } from '../contract/cases.mjs';
import { createMemoryRepository } from '../../src/data/memory-repository.js';

const assert = {
  equal: nodeAssert.equal,
  deepEqual: nodeAssert.deepEqual,
  ok: nodeAssert.ok,
  rejectsCode: (fn, code) => nodeAssert.rejects(fn, (e) => e?.code === code),
};

for (const c of cases) {
  test(`memory contract: ${c.name}`, async () => {
    const repos = [];
    try {
      await c.run({
        create: async () => {
          const r = createMemoryRepository();
          repos.push(r);
          return r;
        },
        assert,
      });
    } finally {
      for (const r of repos) r.close();
    }
  });
}

test('Repository: BroadcastChannel-Nachricht anderer Instanz löst remote-change aus, eigene nicht', async () => {
  const posted = [];
  const fake = { postMessage: (m) => posted.push(m), close() {} };
  const repo = createMemoryRepository({ channel: fake });
  const events = [];
  repo.addEventListener('change', (e) => events.push(e.detail));
  fake.onmessage({ data: { entity: 'tasks', op: 'update', id: 'x', by: 'fremd' } });
  fake.onmessage({ data: { entity: 'tasks', op: 'update', id: 'x', by: repo.instanceId } });
  nodeAssert.deepEqual(events, [{ entity: 'tasks', op: 'update', id: 'x', remote: true }]);
  await repo.labels.create({ name: 'L' });
  nodeAssert.equal(posted.length, 1);
  nodeAssert.deepEqual(Object.keys(posted[0]).sort(), ['by', 'entity', 'id', 'op']);
  repo.close();
});

test('Repository: markClosed schließt den Channel, ignoriert Fremdereignisse, feuert closed nur einmal', () => {
  let closedCalls = 0;
  const fake = { postMessage() {}, close() { closedCalls++; } };
  const repo = createMemoryRepository({ channel: fake });
  const events = [];
  const reasons = [];
  repo.addEventListener('change', (e) => events.push(e.detail));
  repo.addEventListener('closed', (e) => reasons.push(e.detail.reason));
  repo.markClosed('versionchange');
  nodeAssert.equal(closedCalls, 1);
  fake.onmessage({ data: { entity: 'tasks', op: 'update', id: 'x', by: 'fremd' } });
  nodeAssert.deepEqual(events, []);
  repo.markClosed('close');
  repo.close();
  nodeAssert.deepEqual(reasons, ['versionchange']);
  nodeAssert.equal(closedCalls, 1);
});

test('Repository: injizierte uuid vergibt auch Subtask-IDs (create und update)', async () => {
  let n = 0;
  const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
  const repo = createMemoryRepository({ uuid });
  const c = await repo.columns.create({ title: 'C' });
  const t = await repo.tasks.create({ title: 'T', columnId: c.id, subtasks: [{ title: 'S' }] });
  nodeAssert.ok(t.subtasks[0].id.startsWith('00000000-0000-4000-8000-'));
  const u = await repo.tasks.update(t.id, { subtasks: [...t.subtasks, { title: 'S2' }], version: 1 });
  nodeAssert.ok(u.subtasks[1].id.startsWith('00000000-0000-4000-8000-'));
  nodeAssert.notEqual(u.subtasks[0].id, u.subtasks[1].id);
  repo.close();
});

test('Repository: kein öffentlicher Schreib-Hook (write/now/uuid), Seed als benannte Methode', () => {
  const repo = createMemoryRepository();
  for (const k of ['write', 'now', 'uuid']) nodeAssert.equal(k in repo, false, k);
  nodeAssert.equal(typeof repo.seedColumns, 'function');
  repo.close();
});

test('setDoneColumn: wechselt die Erledigt-Spalte atomar mit Events', async () => {
  const repo = createMemoryRepository();
  const a = await repo.columns.create({ title: 'A' });
  const b = await repo.columns.create({ title: 'B' });
  await repo.setDoneColumn(a.id);
  const events = [];
  repo.addEventListener('change', (e) => events.push(e.detail));
  const changed = await repo.setDoneColumn(b.id);
  nodeAssert.equal(changed.length, 2);
  const cols = await repo.columns.list();
  nodeAssert.equal(cols.find((c) => c.id === a.id).isDone, false);
  nodeAssert.equal(cols.find((c) => c.id === b.id).isDone, true);
  nodeAssert.deepEqual(events.map((e) => e.id).sort(), [a.id, b.id].sort());
  nodeAssert.ok(events.every((e) => e.entity === 'columns' && e.op === 'update'));
  repo.close();
});

test('setDoneColumn(null): keine Spalte mehr erledigt', async () => {
  const repo = createMemoryRepository();
  const a = await repo.columns.create({ title: 'A' });
  await repo.setDoneColumn(a.id);
  await repo.setDoneColumn(null);
  nodeAssert.equal((await repo.columns.list()).some((c) => c.isDone), false);
  repo.close();
});

test('setDoneColumn: bereits markierte Spalte bleibt ohne Änderung und Events', async () => {
  const repo = createMemoryRepository();
  const a = await repo.columns.create({ title: 'A' });
  await repo.setDoneColumn(a.id);
  const events = [];
  repo.addEventListener('change', (e) => events.push(e.detail));
  const changed = await repo.setDoneColumn(a.id);
  nodeAssert.equal(changed.length, 0);
  nodeAssert.equal(events.length, 0);
  repo.close();
});

test('setDoneColumn: unbekannte oder ungültige ID wird abgelehnt', async () => {
  const repo = createMemoryRepository();
  await nodeAssert.rejects(() => repo.setDoneColumn('00000000-0000-4000-8000-000000000000'), (e) => e?.code === 'not_found' || e?.name === 'NotFoundError');
  await nodeAssert.rejects(() => repo.setDoneColumn('kaputt'), (e) => e?.name === 'NotFoundError' || e?.name === 'ValidationError');
  repo.close();
});

test('WR-04: create/update/restoreDeleted erzeugen nie zwei Erledigt-Spalten', async () => {
  const repo = createMemoryRepository();
  const a = await repo.columns.create({ title: 'A', isDone: true });
  const b = await repo.columns.create({ title: 'B', isDone: true });
  let done = (await repo.columns.list()).filter((c) => c.isDone).map((c) => c.id);
  nodeAssert.deepEqual(done, [b.id]);
  const a2 = (await repo.columns.list()).find((c) => c.id === a.id);
  await repo.columns.update(a.id, { version: a2.version, isDone: true });
  done = (await repo.columns.list()).filter((c) => c.isDone).map((c) => c.id);
  nodeAssert.deepEqual(done, [a.id]);
  const aNow = (await repo.columns.list()).find((c) => c.id === a.id);
  const snap = await repo.columns.delete(a.id, { version: aNow.version });
  await repo.setDoneColumn(b.id);
  await repo.columns.restoreDeleted(snap);
  done = (await repo.columns.list()).filter((c) => c.isDone).map((c) => c.id);
  nodeAssert.deepEqual(done, [b.id]);
  repo.close();
});
