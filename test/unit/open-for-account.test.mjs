import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openRepositoryFor } from '../../src/data/open-for-account.js';

const TITLES = ['A', 'B', 'C', 'D'];
const SERVER = { id: '123e4567-e89b-12d3-a456-426614174000', mode: 'server' };

function setup({ seeded, createFails, seedFails } = {}) {
  const calls = { local: [], http: 0, create: [], seed: [], titles: 0 };
  const repo = {
    meta: { get: async (key) => (key === 'seeded' ? seeded : undefined) },
    seedColumns: async (specs) => {
      if (seedFails) throw new Error('seed');
      calls.seed.push(specs);
      return specs;
    },
  };
  const deps = {
    titles: () => { calls.titles++; return TITLES; },
    openLocal: async (id) => { calls.local.push(id); return 'local-repo'; },
    loadHttp: async () => {
      calls.http++;
      return {
        createHttpRepository: (opts) => {
          if (createFails) throw new Error('create');
          calls.create.push(opts);
          return repo;
        },
      };
    },
  };
  return { calls, deps, repo };
}

test('Servermodus: HttpRepository, nie IndexedDB', async () => {
  const { calls, deps, repo } = setup({ seeded: { at: 'x' } });
  assert.equal(await openRepositoryFor(SERVER, deps), repo);
  assert.equal(calls.http, 1);
  assert.deepEqual(calls.local, []);
});

test('lokales Konto und Gast: openLocal mit der Konto-ID, HTTP wird nicht geladen', async () => {
  for (const account of [{ id: 'abc-1' }, { id: 'guest' }, { id: 'abc-2', mode: 'local' }]) {
    const { calls, deps } = setup();
    assert.equal(await openRepositoryFor(account, deps), 'local-repo');
    assert.deepEqual(calls.local, [account.id]);
    assert.equal(calls.http, 0);
    assert.equal(calls.titles, 0);
  }
});

test('Servermodus ohne seeded: Standardspalten genau einmal, letzte ist Erledigt', async () => {
  const { calls, deps } = setup();
  await openRepositoryFor(SERVER, deps);
  assert.equal(calls.titles, 1);
  assert.deepEqual(calls.seed, [TITLES.map((title, i) => ({ title, isDone: i === 3 }))]);
});

test('Servermodus mit seeded: kein Seed', async () => {
  const { calls, deps } = setup({ seeded: { at: 'x' } });
  await openRepositoryFor(SERVER, deps);
  assert.deepEqual(calls.seed, []);
  assert.equal(calls.titles, 0);
});

test('Fehler beim Erzeugen oder Seed: Ablehnung ohne Rückfall auf IndexedDB', async () => {
  for (const [options, message] of [[{ createFails: true }, /create/], [{ seedFails: true }, /seed/]]) {
    const { calls, deps } = setup(options);
    await assert.rejects(openRepositoryFor(SERVER, deps), message);
    assert.deepEqual(calls.local, []);
  }
});

test('onUnauthenticated wird an createHttpRepository durchgereicht', async () => {
  const { calls, deps } = setup({ seeded: { at: 'x' } });
  const onUnauthenticated = () => {};
  await openRepositoryFor(SERVER, { ...deps, onUnauthenticated });
  assert.equal(calls.create[0].onUnauthenticated, onUnauthenticated);
});

test('Quelltext: kein IndexedDB, kein catch, HTTP nur dynamisch', () => {
  const src = readFileSync(new URL('../../src/data/open-for-account.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /indexedDB|catch/);
  assert.doesNotMatch(src, /from '\.\/http-repository\.js'/);
  assert.match(src, /import\('\.\/http-repository\.js'\)/);
});
