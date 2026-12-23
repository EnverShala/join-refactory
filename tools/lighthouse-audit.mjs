// QLT-01: Lighthouse (Performance, Accessibility) gegen alle Views, Median aus n Laeufen.
// Nutzung: node tools/lighthouse-audit.mjs [--root <dir>] [--runs <n>] [--views </a,/b>]
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import lighthouse from 'lighthouse';
import { createAppServer } from '../scripts/serve.mjs';

const ALL_VIEWS = ['/login', '/signup', '/dashboard', '/board', '/contacts', '/settings', '/imprint.de', '/privacy.de', '/accessibility.de', '/help.de'];
const PORT = 4199;
const CDP_PORT = 9333;
const MIN_PERF = 0.95;
const MIN_A11Y = 1;

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const median = (list) => {
  const s = [...list].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const root = path.resolve(arg('root', path.join(path.dirname(fileURLToPath(import.meta.url)), '..')));
const runs = Math.max(1, Number(arg('runs', '3')));
const views = arg('views', '') ? arg('views', '').split(',').map((v) => v.trim()) : ALL_VIEWS;

const server = createAppServer({ root });
let profileDir;
let ctx;
let exitCode = 0;
try {
  await new Promise((ok, fail) => server.once('error', fail).listen(PORT, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${PORT}`;
  profileDir = await mkdtemp(path.join(tmpdir(), 'join-lh-'));
  ctx = await chromium.launchPersistentContext(profileDir, { channel: 'msedge', args: [`--remote-debugging-port=${CDP_PORT}`] });
  const page = await ctx.newPage();
  // Auth-Seiten ohne Session messen (sonst Weiterleitung), danach Gast-Login fuer geschuetzte Views.
  const AUTH = ['/login', '/signup'];
  let loggedIn = false;
  const login = async () => {
    await page.goto(`${base}/login`);
    await page.getByRole('button', { name: /Gast|guest/i }).click();
    await page.waitForURL(/dashboard/);
    await page.evaluate(() => localStorage.setItem('join.session', JSON.stringify({ accountId: 'guest' })));
    loggedIn = true;
  };

  const result = [];
  const failures = [];
  const ordered = [...views.filter((v) => AUTH.includes(v)), ...views.filter((v) => !AUTH.includes(v))];
  for (const view of ordered) {
    if (!loggedIn && !AUTH.includes(view)) await login();
    const samples = { performance: [], accessibility: [], lcp: [], tbt: [], cls: [] };
    let weak = [];
    for (let i = 0; i < runs; i++) {
      const r = await lighthouse(`${base}${view}`, { port: CDP_PORT, output: 'json', onlyCategories: ['performance', 'accessibility'], disableStorageReset: true, logLevel: 'error' });
      const lhr = r.lhr;
      const finalPath = new URL(lhr.finalDisplayedUrl).pathname;
      if (finalPath !== view && finalPath !== `${view}.html`) {
        console.error(`Session fehlt: ${view} landete auf ${finalPath}`);
        process.exitCode = 2;
        throw new Error('session');
      }
      samples.performance.push(lhr.categories.performance.score ?? 0);
      samples.accessibility.push(lhr.categories.accessibility.score ?? 0);
      samples.lcp.push(lhr.audits['largest-contentful-paint']?.numericValue ?? 0);
      samples.tbt.push(lhr.audits['total-blocking-time']?.numericValue ?? 0);
      samples.cls.push(lhr.audits['cumulative-layout-shift']?.numericValue ?? 0);
      const refs = [...lhr.categories.performance.auditRefs, ...lhr.categories.accessibility.auditRefs];
      weak = refs
        .filter((a) => a.weight > 0 && lhr.audits[a.id].score !== null && lhr.audits[a.id].score < 0.9)
        .sort((a, b) => b.weight - a.weight)
        .slice(0, 3)
        .map((a) => `${a.id} (${lhr.audits[a.id].score})`);
    }
    const row = { path: view };
    for (const k of Object.keys(samples)) row[k] = Number(median(samples[k]).toFixed(k === 'cls' ? 4 : 2));
    result.push(row);
    if (row.performance < MIN_PERF || row.accessibility < MIN_A11Y) failures.push(`${view}: ${weak.join(', ') || 'keine Audits unter 0.9'}`);
  }

  console.log('view'.padEnd(20), 'perf'.padStart(6), 'a11y'.padStart(6), 'lcp ms'.padStart(8), 'tbt ms'.padStart(8), 'cls'.padStart(7));
  for (const r of result) console.log(r.path.padEnd(20), String(r.performance).padStart(6), String(r.accessibility).padStart(6), String(Math.round(r.lcp)).padStart(8), String(Math.round(r.tbt)).padStart(8), String(r.cls).padStart(7));
  const dir = path.resolve('test-results/lighthouse');
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, 'summary.json'), JSON.stringify({ date: new Date().toISOString(), root, runs, views: result }, null, 2));
  if (failures.length) {
    console.error(`\nUnter Zielwert (Performance >= ${MIN_PERF}, Accessibility = ${MIN_A11Y}):\n${failures.join('\n')}`);
    exitCode = 1;
  }
} catch (err) {
  if (err.message !== 'session') {
    console.error(err);
    process.exitCode = 2;
  }
} finally {
  await ctx?.close().catch(() => {});
  await new Promise((ok) => server.close(ok));
  if (profileDir) await rm(profileDir, { recursive: true, force: true }).catch(() => {});
}
if (!process.exitCode && exitCode) process.exitCode = exitCode;
