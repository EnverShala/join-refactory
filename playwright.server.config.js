import { defineConfig, devices } from '@playwright/test';

// Browserkanal der Chromium-Projekte: lokal Edge, CI setzt PW_CHANNEL=chromium.
const CHANNEL = process.env.PW_CHANNEL || 'msedge';
// Weitere Engines nur auf Anforderung; je Lauf genau eine (--project), alle teilen sich sonst eine Server-DB.
const projects = [{ name: 'edge', use: { ...devices['Desktop Chrome'], channel: CHANNEL } }];
if (process.env.ALL_BROWSERS === '1') {
  projects.push(
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  );
}

// Server-E2E (braucht Docker-Test-DB): npm run db:test:up && npm run test:e2e:server
export default defineConfig({
  testDir: 'test/e2e-server',
  globalTeardown: './tools/e2e-teardown.mjs',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: true,
  reporter: 'list',
  webServer: {
    command: 'node tools/e2e-server.mjs',
    url: 'http://127.0.0.1:4174/api/health',
    reuseExistingServer: false,
    timeout: 30000,
  },
  use: { baseURL: 'http://127.0.0.1:4174' },
  projects,
});
