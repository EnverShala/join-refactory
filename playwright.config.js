import { defineConfig, devices } from '@playwright/test';

// Browserkanal der Chromium-Projekte: lokal Edge, CI setzt PW_CHANNEL=chromium.
const CHANNEL = process.env.PW_CHANNEL || 'msedge';
const NO_PERF = /perf-.*\.spec\.js/;
const projects = [{ name: 'edge', testIgnore: NO_PERF, use: { ...devices['Desktop Chrome'], channel: CHANNEL } }];
if (process.env.ALL_BROWSERS === '1') {
  projects.push(
    { name: 'firefox', testIgnore: NO_PERF, use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', testIgnore: NO_PERF, use: { ...devices['Desktop Safari'] } },
  );
}

// Worker-Zahl der E2E-Suite: Der frühere Wert '50%' ergab auf diesem Rechner 6 Worker. Sie sprengten den
// Arbeitsspeicher (Abbruch "system is running low on memory") und erzeugten Lastflakies (Quick-Tasks
// 261228-1to, 261228-ivr). Auch mit 3 Workern wurde ein Gesamtlauf wegen Speichermangels beendet
// (261228-lhb), daher Default 2. Override per PW_WORKERS=3 oder PW_WORKERS=50%,
// die CLI-Option --workers hat weiterhin Vorrang.
const rawWorkers = process.env.PW_WORKERS ?? '';
const parsedWorkers = rawWorkers.endsWith('%') ? rawWorkers : Number(rawWorkers);
const WORKERS = typeof parsedWorkers === 'string' || parsedWorkers >= 1 ? parsedWorkers : 2;

export default defineConfig({
  testDir: 'test/e2e',
  fullyParallel: true,
  retries: 1,
  failOnFlakyTests: true,
  workers: WORKERS,
  forbidOnly: true,
  reporter: 'list',
  webServer: {
    command: 'node scripts/serve.mjs',
    url: 'http://127.0.0.1:4173/',
    reuseExistingServer: false,
    env: { PORT: '4173' },
    timeout: 15000,
  },
  use: { baseURL: 'http://127.0.0.1:4173' },
  projects: [
    ...projects,
    // Perf (Event Timing, Chromium-only): seriell, nie parallel zum Hauptlauf starten.
    { name: 'perf', testMatch: NO_PERF, fullyParallel: false, use: { ...devices['Desktop Chrome'], channel: CHANNEL } },
  ],
});
