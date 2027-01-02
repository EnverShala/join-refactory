// Screenshots 1440/1920 (hell) für Board, Übersicht und Kontakte zur Sichtkontrolle des linksbündigen Layouts.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { chromium } from '@playwright/test';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const base = 'http://127.0.0.1:4173';

const server = spawn('node', ['scripts/serve.mjs'], { cwd: root, stdio: 'ignore' });
let browser;
try {
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(base + '/')).ok) break; } catch { /* Server startet noch */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' });
  for (const width of [1440, 1920]) {
    const context = await browser.newContext({ viewport: { width, height: width === 1440 ? 900 : 1080 } });
    await context.addInitScript(() => {
      sessionStorage.setItem('join.session', JSON.stringify({ accountId: 'guest' }));
      localStorage.setItem('join.theme', 'light');
    });
    const page = await context.newPage();
    for (const name of ['board', 'dashboard', 'contacts']) {
      await page.goto(`${base}/${name}`);
      await page.locator('html[data-ready]').waitFor({ state: 'attached' });
      await page.waitForLoadState('networkidle');
      await page.screenshot({ path: path.join(here, `${name}-${width}.png`) });
    }
    await context.close();
  }
} finally {
  await browser?.close();
  server.kill();
}
