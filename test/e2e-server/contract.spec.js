// Die unveränderte Contract-Suite im Browser gegen den echten Server (lockere Instanz, Port 4175).
import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { cases } from '../contract/cases.mjs';
import { apiSignup, testUser } from './helpers.js';

const BASE = 'http://127.0.0.1:4175';
// Whitelist: nur diese Dateien werden per page.route eingespeist (kein Path-Traversal).
const ALLOWED = new Set(['cases.mjs', 'assert.mjs', 'http-browser-runner.mjs']);

test.use({ baseURL: BASE });

/** Ein angemeldeter Kontext für alle Fälle. @type {import('@playwright/test').BrowserContext} */
let context;

test.beforeAll(async ({ browser }) => {
  context = await browser.newContext({ baseURL: BASE });
  // Nach einem Fehlschlag startet Playwright den Worker neu; die Adresse muss dann neu sein.
  await apiSignup(context, BASE, testUser(`contract-${crypto.randomUUID().slice(0, 8)}`));
  await context.route('**/__contract/**', async (route) => {
    const name = new URL(route.request().url()).pathname.replace(/^\/__contract\//, '');
    if (name === 'blank') return route.fulfill({ body: '<!doctype html><title>contract</title>', contentType: 'text/html; charset=utf-8' });
    if (!ALLOWED.has(name)) return route.fulfill({ status: 404, body: 'not found' });
    const body = await readFile(new URL(`../contract/${name}`, import.meta.url), 'utf8');
    return route.fulfill({ body, contentType: 'text/javascript; charset=utf-8' });
  });
});

test.afterAll(async () => {
  await context?.close();
});

for (const c of cases) {
  test(`HTTP contract: ${c.name}`, async () => {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (err) => errors.push(String(err)));
    await page.goto('/__contract/blank');
    const res = await page.evaluate(async (name) => (await import('/__contract/http-browser-runner.mjs')).runCase(name), c.name);
    expect(res.message).toBe('');
    expect(res.ok).toBe(true);
    expect(errors).toEqual([]);
    await page.close();
  });
}
