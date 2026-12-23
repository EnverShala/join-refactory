import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryEngine } from '../../src/data/memory-engine.js';
import { Repository } from '../../src/data/repository.js';
import { buildExport, parseExport } from '../../src/data/export.js';
import { makeExport } from '../fixtures/make-export.mjs';

/** Zwei verbundene Fake-Channel-Enden. */
function channelPair() {
  const a = { onmessage: null, postMessage(d) { queueMicrotask(() => b.onmessage?.({ data: d })); }, close() {} };
  const b = { onmessage: null, postMessage(d) { queueMicrotask(() => a.onmessage?.({ data: d })); }, close() {} };
  return [a, b];
}

const parsedOf = async (opts) => (await parseExport(JSON.stringify(makeExport(opts)))).data;

async function seeded(opts = { tasks: 5, attachments: 1 }, repoOpts = {}) {
  const repo = new Repository(new MemoryEngine(), repoOpts);
  await repo.replaceAll(await parsedOf(opts));
  return repo;
}

test('replaceAll: list() liefert genau die importierten Datensätze, meta nur persist plus Import', async () => {
  const repo = new Repository(new MemoryEngine());
  await repo.meta.set('persist', { asked: true });
  await repo.meta.set('altlast', 1);
  await repo.replaceAll(await parsedOf({ tasks: 5, attachments: 1 }));
  assert.equal((await repo.tasks.list()).length, 5);
  assert.equal((await repo.columns.list()).length, 4);
  assert.equal((await repo.attachments.list()).length, 1);
  assert.deepEqual(await repo.meta.get('persist'), { asked: true });
  assert.equal(await repo.meta.get('altlast'), undefined);
  assert.ok(await repo.meta.get('seeded'));
});

test('exportSnapshot -> buildExport -> parseExport: Round-Trip identisch', async () => {
  const repo = await seeded({ tasks: 6, attachments: 2 });
  await repo.meta.set('persist', true);
  const snap = await repo.exportSnapshot();
  assert.equal(snap.meta.persist, undefined);
  const doc = await buildExport(snap);
  const back = await parseExport(JSON.stringify(doc));
  assert.deepEqual(back.data.tasks.map((t) => [t.id, t.order, t.assigneeIds]), snap.tasks.map((t) => [t.id, t.order, t.assigneeIds]));
  assert.deepEqual(back.data.columns.map((c) => c.id), snap.columns.map((c) => c.id));
  assert.equal(back.counts.attachments, 2);
});

test('replaceAll: Fehler mitten im Ersetzen lässt alten Stand unverändert', async () => {
  const engine = new MemoryEngine();
  let failAt = Infinity;
  let puts = 0;
  const wrapped = {
    close: () => engine.close(),
    tx: (names, mode, fn) => engine.tx(names, mode, (stores) => fn(new Proxy(stores, {
      get(t, name) {
        const st = t[name];
        if (typeof name !== 'string' || !st) return st;
        return { ...st, put: async (r) => { if (++puts >= failAt) throw new Error('boom'); return st.put(r); } };
      },
    }))),
  };
  const repo = new Repository(wrapped);
  await repo.replaceAll(await parsedOf({ tasks: 3 }));
  await repo.meta.set('persist', true);
  const before = JSON.stringify(await repo.exportSnapshot());
  const oldIds = (await repo.tasks.list()).map((t) => t.id);
  puts = 0;
  failAt = 20;
  await assert.rejects(repo.replaceAll(await parsedOf({ tasks: 10, attachments: 2 })), /boom/);
  failAt = Infinity;
  assert.equal(JSON.stringify(await repo.exportSnapshot()), before);
  assert.deepEqual((await repo.tasks.list()).map((t) => t.id), oldIds);
  assert.equal(await repo.meta.get('persist'), true);
});

test('clearAll: leert Entitäten, behält persist und demoSeeded', async () => {
  const repo = await seeded();
  await repo.meta.set('persist', true);
  await repo.meta.set('demoSeeded', true);
  await repo.meta.set('labelsSeeded', true);
  await repo.meta.set('selfContactId', 'x');
  await repo.clearAll();
  for (const e of ['tasks', 'columns', 'labels', 'contacts', 'attachments']) assert.equal((await repo[e].list()).length, 0);
  assert.equal(await repo.meta.get('persist'), true);
  assert.equal(await repo.meta.get('demoSeeded'), true);
  for (const k of ['seeded', 'labelsSeeded', 'selfContactId']) assert.equal(await repo.meta.get(k), undefined);
});

test('lokal: genau ein reset-Event, kein change; Channel bekommt Gesamt-Nachricht', async () => {
  const sent = [];
  const channel = { onmessage: null, postMessage: (m) => sent.push(m), close() {} };
  const repo = new Repository(new MemoryEngine(), { channel });
  const events = [];
  repo.addEventListener('reset', () => events.push('reset'));
  repo.addEventListener('change', () => events.push('change'));
  await repo.replaceAll(await parsedOf({ tasks: 2 }));
  assert.deepEqual(events, ['reset']);
  await repo.clearAll();
  assert.deepEqual(events, ['reset', 'reset']);
  assert.deepEqual(sent[0], { entity: '*', op: 'restore', id: '*', by: repo.instanceId });
});

test('zweites Repository schließt sich bei Gesamt-Nachricht, ohne change', async () => {
  const [ca, cb] = channelPair();
  const a = new Repository(new MemoryEngine(), { channel: ca });
  const b = new Repository(new MemoryEngine(), { channel: cb });
  const events = [];
  b.addEventListener('change', () => events.push('change'));
  b.addEventListener('closed', (e) => events.push(`closed:${e.detail.reason}`));
  await a.clearAll();
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(events, ['closed:closed']);
  await assert.rejects(b.tasks.list(), { code: 'STORAGE_UNAVAILABLE', reason: 'closed' });
});

test('WR-06: Konto-Import ohne eigenen Kontakt legt Self-Kontakt an und setzt selfContactId', async () => {
  const repo = new Repository(new MemoryEngine());
  const parsed = await parsedOf({ tasks: 1 });
  parsed.meta = { ...(parsed.meta ?? {}), selfContactId: parsed.contacts[0]?.id };
  await repo.replaceAll(parsed, { self: { name: 'Anna', email: 'ich@example.com' } });
  const id = await repo.meta.get('selfContactId');
  const me = await repo.contacts.get(id);
  assert.equal(me.email, 'ich@example.com');
  assert.equal((await repo.contacts.list()).length, parsed.contacts.length + 1);
});

test('WR-06: Konto-Import findet eigenen Kontakt per E-Mail (ohne Groß-/Kleinschreibung)', async () => {
  const repo = new Repository(new MemoryEngine());
  const parsed = await parsedOf({ tasks: 1 });
  const target = parsed.contacts.find((c) => c.email);
  assert.ok(target, 'Fixture braucht einen Kontakt mit E-Mail');
  await repo.replaceAll(parsed, { self: { name: 'X', email: ` ${target.email.toUpperCase()} ` } });
  assert.equal(await repo.meta.get('selfContactId'), target.id);
  assert.equal((await repo.contacts.list()).length, parsed.contacts.length);
});

test('WR-06: Gast-Import entfernt selfContactId und erzwingt demoSeeded', async () => {
  const repo = new Repository(new MemoryEngine());
  const parsed = await parsedOf({ tasks: 1 });
  parsed.meta = { ...(parsed.meta ?? {}), selfContactId: parsed.contacts[0]?.id };
  delete parsed.meta.demoSeeded;
  await repo.replaceAll(parsed, { self: null });
  assert.equal(await repo.meta.get('selfContactId'), undefined);
  assert.equal(await repo.meta.get('demoSeeded'), true);
});
