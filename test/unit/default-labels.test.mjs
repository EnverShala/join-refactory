import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryRepository } from '../../src/data/index.js';
import { ensureDefaultLabels } from '../../src/app/default-labels.js';

const NAMES = ['Feature', 'Bug', 'Technik', 'Design'];

test('legt vier Labels an, zweiter Aufruf idempotent', async () => {
  const repo = createMemoryRepository();
  try {
    await ensureDefaultLabels(repo, NAMES);
    assert.deepEqual((await repo.labels.list()).map((l) => l.name).sort(), [...NAMES].sort());
    await ensureDefaultLabels(repo, NAMES);
    assert.equal((await repo.labels.list()).length, 4);
  } finally { await repo.close(); }
});

test('vorhandene Labels bleiben unverändert', async () => {
  const repo = createMemoryRepository();
  try {
    await repo.labels.create({ name: 'Demo', color: 'red' });
    await ensureDefaultLabels(repo, NAMES);
    assert.deepEqual((await repo.labels.list()).map((l) => l.name), ['Demo']);
  } finally { await repo.close(); }
});
