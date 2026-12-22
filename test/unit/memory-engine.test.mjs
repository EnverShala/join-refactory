import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryEngine, compareKeys } from '../../src/data/memory-engine.js';

const task = (id, columnId, order, extra = {}) => ({ id, columnId, order, ...extra });

test('Rollback: Wurf nach put verwirft die Änderung, derselbe Fehler kommt zurück', async () => {
  const e = new MemoryEngine();
  const boom = new Error('boom');
  await assert.rejects(e.tx(['tasks'], 'readwrite', async (s) => {
    await s.tasks.put(task('a', 'c1', 'a0'));
    throw boom;
  }), (err) => err === boom);
  assert.equal(await e.tx(['tasks'], 'readonly', (s) => s.tasks.get('a')), undefined);
});

test('Serialisierung: zweiter Tx sieht Commit des ersten, Kette übersteht Fehler', async () => {
  const e = new MemoryEngine();
  const first = e.tx(['tasks'], 'readwrite', async (s) => {
    await new Promise((r) => setTimeout(r, 10));
    await s.tasks.put(task('a', 'c1', 'a0'));
  });
  const second = e.tx(['tasks'], 'readwrite', async (s) => (await s.tasks.get('a')) !== undefined);
  await first;
  assert.equal(await second, true);
  await assert.rejects(e.tx(['tasks'], 'readwrite', async () => { throw new Error('x'); }));
  assert.equal(await e.tx(['tasks'], 'readonly', async (s) => (await s.tasks.getAll()).length), 1);
});

test('Klonen: Mutation am Ergebnis und am Eingabeobjekt wirkt nicht auf den Speicher', async () => {
  const e = new MemoryEngine();
  const input = task('a', 'c1', 'a0', { title: 'x' });
  await e.tx(['tasks'], 'readwrite', (s) => s.tasks.put(input));
  input.title = 'geändert';
  const got = await e.tx(['tasks'], 'readonly', (s) => s.tasks.get('a'));
  assert.equal(got.title, 'x');
  got.title = 'y';
  assert.equal((await e.tx(['tasks'], 'readonly', (s) => s.tasks.get('a'))).title, 'x');
});

test('put mit Funktion wirft DataCloneError', async () => {
  const e = new MemoryEngine();
  await assert.rejects(
    e.tx(['tasks'], 'readwrite', (s) => s.tasks.put({ id: 'a', f() {} })),
    (err) => err.name === 'DataCloneError',
  );
});

test('Index byColumn: Filter, Code-Unit-Sortierung, Gleichstand nach id', async () => {
  const e = new MemoryEngine();
  await e.tx(['tasks'], 'readwrite', async (s) => {
    for (const t of [
      task('t5', 'c1', 'a1'), task('t4', 'c1', 'a0V'), task('t3', 'c1', 'a0'),
      task('t2', 'c1', 'Zz'), task('t1', 'c1', 'a0'), task('x', 'c2', 'a0'),
      { id: 'noCol', order: 'a0' },
    ]) await s.tasks.put(t);
  });
  const ids = (await e.tx(['tasks'], 'readonly', (s) => s.tasks.getAllByIndex('byColumn', 'c1'))).map((t) => t.id);
  assert.deepEqual(ids, ['t2', 't1', 't3', 't4', 't5']);
  const all = await e.tx(['tasks'], 'readonly', (s) => s.tasks.getAllByIndex('byColumn'));
  assert.equal(all.length, 6); // Datensatz ohne columnId fehlt im Index
});

test('Index byOrder ohne eq sortiert alle Spalten', async () => {
  const e = new MemoryEngine();
  await e.tx(['columns'], 'readwrite', async (s) => {
    await s.columns.put({ id: 'b', order: 'a1' });
    await s.columns.put({ id: 'a', order: 'a0' });
  });
  const r = await e.tx(['columns'], 'readonly', (s) => s.columns.getAllByIndex('byOrder'));
  assert.deepEqual(r.map((c) => c.id), ['a', 'b']);
});

test('Zugriff auf Store außerhalb des Tx oder unbekannten Store wirft', async () => {
  const e = new MemoryEngine();
  await assert.rejects(e.tx(['tasks'], 'readonly', async (s) => s.columns.get('a')));
  await assert.rejects(e.tx(['nope'], 'readonly', async () => 1));
});

test('readonly-Tx verbietet put und delete', async () => {
  const e = new MemoryEngine();
  await assert.rejects(e.tx(['tasks'], 'readonly', (s) => s.tasks.put(task('a', 'c', 'a0'))));
  await assert.rejects(e.tx(['tasks'], 'readonly', (s) => s.tasks.delete('a')));
});

test('Blob-Roundtrip byte-identisch', async () => {
  const e = new MemoryEngine();
  const blob = new Blob([new Uint8Array([1, 2, 3, 250])], { type: 'image/png' });
  await e.tx(['attachments'], 'readwrite', (s) => s.attachments.put({ id: 'a', taskId: 't', blob }));
  const got = await e.tx(['attachments'], 'readonly', (s) => s.attachments.get('a'));
  assert.deepEqual([...new Uint8Array(await got.blob.arrayBuffer())], [1, 2, 3, 250]);
});

test('compareKeys: Typrang und Arrays', () => {
  assert.ok(compareKeys(1, 'a') < 0);
  assert.ok(compareKeys('a', ['a']) < 0);
  assert.ok(compareKeys(['a'], ['a', 'b']) < 0);
  assert.ok(compareKeys('Zz', 'a0') < 0);
});

test('close lehnt weitere tx ab', async () => {
  const e = new MemoryEngine();
  e.close();
  await assert.rejects(e.tx(['tasks'], 'readonly', async () => 1), /engine closed/);
});
