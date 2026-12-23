import { defineConfig, devices } from '@playwright/test';

const NO_PERF = /perf-.*\.spec\.js/;
const projects = [{ name: 'edge', testIgnore: NO_PERF, use: { ...devices['Desktop Chrome'], channel: 'msedge' } }];
if (process.env.ALL_BROWSERS === '1') {
  projects.push(
    { name: 'firefox', testIgnore: NO_PERF, use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', testIgnore: NO_PERF, use: { ...devices['Desktop Safari'] } },
  );
}

export default defineConfig({
  testDir: 'test/e2e',
  fullyParallel: true,
  retries: 1,
  failOnFlakyTests: true,
  workers: '50%',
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
    { name: 'perf', testMatch: NO_PERF, fullyParallel: false, use: { ...devices['Desktop Chrome'], channel: 'msedge' } },
  ],
});
