import { chromium } from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
const OLD = 'D:/Developer Akademie/IHK Zertifikat/Join';
const NEW = 'D:/Projekte/join-refactory';
const OUT = process.argv[2];
const mime = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.ico':'image/x-icon', '.woff2':'font/woff2', '.ttf':'font/ttf', '.json':'application/json' };
const oldSrv = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(OLD, p);
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
}).listen(5181);
const newSrv = spawn(process.execPath, ['scripts/serve.mjs'], { cwd: NEW, env: { ...process.env, PORT: '4174' } });
await new Promise((r) => setTimeout(r, 1500));
const browser = await chromium.launch({ channel: 'msedge' });
try {
  const vp = { width: 1440, height: 900 };
  const a = await browser.newPage({ viewport: vp });
  await a.goto('http://127.0.0.1:5181/login.html');
  await a.evaluate(() => sessionStorage.setItem('guestLoggedIn', 'true'));
  await a.goto('http://127.0.0.1:5181/board.html');
  await a.waitForTimeout(4000);
  await a.screenshot({ path: `${OUT}/join-alt-board.png` });
  const b = await browser.newPage({ viewport: vp });
  await b.goto('http://127.0.0.1:4174/login');
  await b.getByRole('button', { name: 'Als Gast fortfahren' }).click();
  await b.waitForURL(/\/dashboard$/);
  await b.goto('http://127.0.0.1:4174/board');
  await b.locator('.board:not([aria-busy="true"])').waitFor();
  await b.waitForTimeout(800);
  await b.screenshot({ path: `${OUT}/join-neu-board.png` });
  await b.emulateMedia({ colorScheme: 'dark' });
  await b.evaluate(() => { localStorage.setItem('join.theme', 'dark'); document.documentElement.dataset.theme = 'dark'; });
  await b.reload(); await b.locator('.board:not([aria-busy="true"])').waitFor(); await b.waitForTimeout(800);
  await b.screenshot({ path: `${OUT}/join-neu-board-dunkel.png` });
} finally { await browser.close(); oldSrv.close(); newSrv.kill(); }
console.log('ok');
