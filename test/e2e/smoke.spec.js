import { test, expect } from '@playwright/test';
import { collectNetwork, gotoClean } from './helpers.js';

test('Startseite: richtiger Server, CSP-Header, keine Fremd-Requests', async ({ page }) => {
  const net = await collectNetwork(page);
  const res = await gotoClean(page, '/');
  expect(res.status()).toBe(200);
  expect(res.headers()['content-security-policy']).toContain("default-src 'self'");
  await expect(page.locator('meta[name="app"][content="join"]')).toHaveCount(1);
  await net.finish();
  expect(net.foreign).toEqual([]);
  expect(net.violations).toEqual([]);
  expect(net.errors).toEqual([]);
});

test('/index.html leitet auf / um', async ({ page }) => {
  await page.goto('/index.html');
  expect(new URL(page.url()).pathname).toBe('/');
});
