import { test, expect } from '@playwright/test';
import { collectNetwork, gotoClean } from './helpers.js';

test('Startseite: richtiger Server, CSP-Header, keine Fremd-Requests', async ({ page }) => {
  const net = await collectNetwork(page);
  const res = await gotoClean(page, '/styleguide');
  expect(res.status()).toBe(200);
  expect(res.headers()['content-security-policy']).toContain("default-src 'self'");
  await expect(page.locator('meta[name="app"][content="join"]')).toHaveCount(1);
  await net.finish();
  expect(net.foreign).toEqual([]);
  expect(net.violations).toEqual([]);
  expect(net.errors).toEqual([]);
});

test('/index.html leitet per 301 auf / um', async ({ page }) => {
  // Seit 03-03 leitet die Startseite per guard root weiter; geprüft wird der Server-Redirect.
  const res = await page.request.get('/index.html', { maxRedirects: 0 });
  expect(res.status()).toBe(301);
  expect(res.headers().location).toBe('/');
});
