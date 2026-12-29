// Führt einen Contract-Fall im Seitenkontext über HTTP gegen den echten Server aus
// (per page.route eingespeist). Cookie, CSRF-Header und Blob-Übertragung kommen vom Browser.
import { cases } from './cases.mjs';
import { assert } from './assert.mjs';
import { createHttpRepository } from '/src/data/http-repository.js';

export async function runCase(name) {
  const c = cases.find((x) => x.name === name);
  if (!c) return { ok: false, message: 'unknown case' };
  const reset = await fetch('/__e2e/reset', { method: 'POST' });
  if (reset.status !== 204) return { ok: false, message: `reset: status ${reset.status}` };
  const opened = [];
  const create = async () => {
    const repo = createHttpRepository();
    opened.push(repo);
    return repo;
  };
  try {
    await c.run({ create, assert });
    return { ok: true, message: '' };
  } catch (err) {
    return { ok: false, message: String(err?.stack ?? err) };
  } finally {
    for (const repo of opened) repo.close();
  }
}
