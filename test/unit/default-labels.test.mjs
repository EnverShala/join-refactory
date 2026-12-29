import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryRepository } from '../../src/data/memory-repository.js';
import { DEFAULT_LABEL_IDS, ensureDefaultLabels } from '../../src/app/default-labels.js';
import { isUuid } from '../../src/data/schema.js';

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

test('parallele Erststarts legen genau vier Labels an', async () => {
  const repo = createMemoryRepository();
  try {
    await Promise.all([ensureDefaultLabels(repo, NAMES), ensureDefaultLabels(repo, NAMES)]);
    assert.equal((await repo.labels.list()).length, 4);
    assert.equal(await repo.meta.get('labelsSeeded'), true);
  } finally { await repo.close(); }
});

test('Standard-Labels haben feste, gültige UUIDs', async () => {
  assert.ok(Object.isFrozen(DEFAULT_LABEL_IDS));
  assert.equal(new Set(DEFAULT_LABEL_IDS).size, 4);
  assert.ok(DEFAULT_LABEL_IDS.every(isUuid));
  for (let run = 0; run < 2; run++) {
    const repo = createMemoryRepository();
    try {
      await ensureDefaultLabels(repo, NAMES);
      for (const [i, id] of DEFAULT_LABEL_IDS.entries()) assert.equal((await repo.labels.get(id)).name, NAMES[i]);
    } finally { await repo.close(); }
  }
});

function fakeRepo({ createError, setError } = {}) {
  const set = [];
  return {
    set,
    meta: {
      get: async () => undefined,
      set: async (key) => { if (setError) throw setError; set.push(key); },
    },
    labels: { list: async () => [], create: async () => { if (createError) throw createError; } },
  };
}

const coded = (code) => Object.assign(new Error(code), { code });

test('CONFLICT beim Anlegen oder Merker wird ignoriert', async () => {
  const onCreate = fakeRepo({ createError: coded('CONFLICT') });
  await ensureDefaultLabels(onCreate, NAMES);
  assert.deepEqual(onCreate.set, ['labelsSeeded']);
  await ensureDefaultLabels(fakeRepo({ setError: coded('CONFLICT') }), NAMES);
});

test('andere Fehler werden weitergeworfen', async () => {
  const failing = fakeRepo({ createError: coded('QUOTA') });
  await assert.rejects(ensureDefaultLabels(failing, NAMES), { code: 'QUOTA' });
  assert.deepEqual(failing.set, []);
  await assert.rejects(ensureDefaultLabels(fakeRepo({ setError: coded('QUOTA') }), NAMES), { code: 'QUOTA' });
});
