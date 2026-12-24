import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const serverDir = path.join(root, 'server');

function hasTests(dir) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return false;
  }
  return entries.some((e) => {
    if (e.isDirectory()) return e.name !== 'node_modules' && hasTests(path.join(dir, e.name));
    return e.name.endsWith('.test.mjs');
  });
}

export function runServerTests({ env = process.env, args = [] } = {}) {
  if (!existsSync(path.join(serverDir, 'node_modules', 'hono', 'package.json'))) {
    console.error('test:server: server/node_modules fehlt – Server-Tests übersprungen. Installieren mit: npm --prefix server ci');
    return env.REQUIRE_SERVER === '1' ? 1 : 0;
  }
  if (!hasTests(path.join(serverDir, 'test'))) {
    console.log('test:server: keine Server-Tests gefunden');
    return 0;
  }
  // Kind soll lesbar ausgeben, nicht über das Test-Protokoll des Eltern-Laufs melden
  const childEnv = { ...env };
  delete childEnv.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, ['--test', ...args, 'test/**/*.test.mjs'], {
    cwd: serverDir,
    stdio: 'inherit',
    env: childEnv,
  });
  return r.status ?? 1;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = runServerTests();
}
