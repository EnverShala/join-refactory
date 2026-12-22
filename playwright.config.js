import { defineConfig, devices } from '@playwright/test';

const projects = [{ name: 'edge', use: { ...devices['Desktop Chrome'], channel: 'msedge' } }];
if (process.env.ALL_BROWSERS === '1') {
  projects.push(
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  );
}

export default defineConfig({
  testDir: 'test/e2e',
  fullyParallel: true,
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
  projects,
});
