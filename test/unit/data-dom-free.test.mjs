import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DATA_DIR = fileURLToPath(new URL('../../src/data/', import.meta.url));
const FILES = readdirSync(DATA_DIR).filter((f) => f.endsWith('.js')).sort();

// Node besitzt selbst BroadcastChannel, localStorage und navigator: Fallen statt typeof-Prüfung.
const TRAPS = `
const names = ['window','self','document','location','history','indexedDB','IDBKeyRange','localStorage',
  'sessionStorage','BroadcastChannel','HTMLElement','Element','navigator','customElements','requestAnimationFrame'];
for (const k of names) {
  Object.defineProperty(globalThis, k, { configurable: true, get() { throw new Error('DOM-Zugriff beim Import: ' + k); } });
}
`;

const run = (script, env = {}) =>
  spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });

test('src/data: alle Module importierbar ohne DOM-Globals', () => {
  assert.ok(FILES.length > 0);
  for (const must of ['repository.js', 'schema.js', 'memory-engine.js', 'memory-repository.js']) assert.ok(FILES.includes(must), must);
  const urls = FILES.map((f) => pathToFileURL(DATA_DIR + f).href);
  const script = `${TRAPS}
const urls = JSON.parse(process.env.DATA_MODULES);
for (const u of urls) await import(u);
const { createMemoryRepository } = await import(urls.find((u) => u.endsWith('/memory-repository.js')));
const repo = createMemoryRepository();
await repo.columns.create({ title: 'Spalte' });
if ((await repo.columns.list()).length !== 1) throw new Error('Smoke fehlgeschlagen');
repo.close();
`;
  const r = run(script, { DATA_MODULES: JSON.stringify(urls) });
  assert.equal(r.status, 0, r.stderr);
});

test('Positivkontrolle: die Falle greift bei DOM-Zugriff', () => {
  const r = run(`${TRAPS}\nvoid globalThis.document;`);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /DOM-Zugriff/);
});
