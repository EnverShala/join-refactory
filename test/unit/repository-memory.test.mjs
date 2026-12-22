import { test } from 'node:test';
import nodeAssert from 'node:assert/strict';
import { cases } from '../contract/cases.mjs';
import { createMemoryRepository } from '../../src/data/index.js';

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
