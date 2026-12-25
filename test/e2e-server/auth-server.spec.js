import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const CODE = 'e2e-team-code';
const RUN = Date.now().toString(36);
const EMAIL = `e2e-${RUN}@example.de`;
const PW = 'sehr-langes-passwort-1';
const PW2 = 'noch-ein-anderes-passwort-2';

test.describe.configure({ mode: 'serial' });

/** @type {import('@playwright/test').BrowserContext} */
let ctx;
/** @type {import('@playwright/test').Page} */
let page;
let sessionValue = '';

test.beforeAll(async ({ browser }) => {
  ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  page = await ctx.newPage();
});
test.afterAll(async () => {
  await ctx.close();
});

const ready = (p) => p.locator('form[data-ready]').waitFor({ state: 'attached' });
const sessionCookie = async () => (await ctx.cookies()).find((c) => c.name === 'join_session');
const meWith = (request, value) =>
  request.get('/api/auth/me', { headers: { cookie: `join_session=${value}` } });

async function fillSignup(p, { code, password }) {
  await p.getByLabel('Name', { exact: true }).fill('Erika E2E');
  await p.getByLabel('E-Mail').fill(EMAIL);
  await p.locator('#code').fill(code);
  await p.locator('#password').fill(password);
  await p.getByLabel(/Datenschutzerklärung/).check();
}

test('Signup: Code-Feld, falscher Code, Stärke-Hinweis, richtiger Code', async () => {
  await page.goto('/signup');
  await ready(page);
  await expect(page.locator('#code')).toBeVisible();
  await expect(page.locator('#shared-board-hint')).toBeVisible();

  await fillSignup(page, { code: 'falsch', password: 'passwort123' });
  await expect(page.locator('#password-strength')).not.toBeEmpty();
  await page.getByRole('button', { name: 'Konto erstellen' }).click();
  await expect(page.locator('#code-error')).toBeVisible();
  await expect(page.locator('#code')).toHaveAttribute('aria-invalid', 'true');

  await page.locator('#code').fill(CODE);
  await page.locator('#password').fill(PW);
  await page.getByRole('button', { name: 'Konto erstellen' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('Seitenwechsel bleibt angemeldet, Cookie httpOnly und Lax', async () => {
  await page.goto('/board');
  await expect(page).toHaveURL(/\/board$/);
  await page.goto('/settings');
  await expect(page).toHaveURL(/\/settings$/);
  const c = await sessionCookie();
  expect(c?.httpOnly).toBe(true);
  expect(c?.sameSite).toBe('Lax');
  sessionValue = c.value;
});

test('Logout macht den alten Cookie ungültig (401)', async () => {
  await page.goto('/dashboard');
  await page.locator('[popovertarget="user-menu"]').click();
  await page.locator('button[data-action="logout"]').click();
  await expect(page).toHaveURL(/\/login$/);
  const res = await meWith(page.request, sessionValue);
  expect(res.status()).toBe(401);
});

test('Login: falsches Passwort generisch, richtiges Passwort angemeldet', async () => {
  await page.goto('/login');
  await ready(page);
  await page.getByLabel('E-Mail').fill(EMAIL);
  await page.locator('#password').fill('falsches-passwort-99');
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page.locator('.error-summary')).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);

  await page.locator('#password').fill(PW);
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  sessionValue = (await sessionCookie()).value;
});

test('Einstellungen: Passwort ändern, andere Sitzungen werden abgemeldet', async ({ browser }) => {
  await page.goto('/settings');
  await expect(page.locator('#password-section')).toBeVisible();
  await page.locator('#pw-old').fill('falsches-passwort-99');
  await page.locator('#pw-new').fill(PW2);
  await page.locator('#pw-repeat').fill(PW2);
  await page.locator('#password-form').getByRole('button', { name: 'Passwort ändern' }).click();
  await expect(page.locator('#pw-old-error')).toBeVisible();

  // zweite Sitzung (anderer Kontext) anlegen
  const other = await browser.newContext();
  const op = await other.newPage();
  await op.goto('/login');
  await op.locator('form[data-ready]').waitFor({ state: 'attached' });
  await op.getByLabel('E-Mail').fill(EMAIL);
  await op.locator('#password').fill(PW);
  await op.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(op).toHaveURL(/\/dashboard$/);
  const otherValue = (await other.cookies()).find((c) => c.name === 'join_session').value;
  expect((await meWith(page.request, otherValue)).status()).toBe(200);

  await page.locator('#pw-old').fill(PW);
  await page.locator('#password-form').getByRole('button', { name: 'Passwort ändern' }).click();
  await expect(page.locator('#toasts')).toContainText('Passwort geändert');
  expect((await meWith(page.request, otherValue)).status()).toBe(401);
  await other.close();
});

test('CSRF: fremder Origin auf Logout liefert 403', async ({ playwright }) => {
  const api = await playwright.request.newContext({ baseURL: 'http://127.0.0.1:4174' });
  const res = await api.post('/api/auth/logout', { headers: { origin: 'https://evil.example' }, data: {} });
  expect(res.status()).toBe(403);
  await api.dispose();
});

for (const lang of ['de', 'en']) {
  test(`axe ohne Verstöße in ${lang}: Login, Signup, Einstellungen`, async ({ browser }) => {
    const c = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await c.addInitScript((l) => localStorage.setItem('join.lang', l), lang);
    const p = await c.newPage();
    const scan = async () => {
      const { violations } = await new AxeBuilder({ page: p }).withTags(TAGS).analyze();
      const msg = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`).join('\n');
      expect(violations, msg).toEqual([]);
    };
    await p.goto('/login');
    await ready(p);
    await expect(p.locator('html')).toHaveAttribute('lang', lang);
    await scan();
    await p.goto('/signup');
    await ready(p);
    await expect(p.locator('#code')).toBeVisible();
    await scan();
    await p.locator('#password').fill('passwort123');
    await expect(p.locator('#password-strength')).not.toBeEmpty();
    await scan();
    // anmelden, dann Einstellungen
    await p.goto('/login');
    await ready(p);
    await p.locator('#email').fill(EMAIL);
    await p.locator('#password').fill(PW2);
    await p.locator('form#login-form [type=submit]').click();
    await expect(p).toHaveURL(/\/dashboard$/);
    await p.goto('/settings');
    await expect(p.locator('#password-section')).toBeVisible();
    await p.locator('#pw-new').fill('passwort123');
    await expect(p.locator('#new-password-strength')).not.toBeEmpty();
    await scan();
    await c.close();
  });
}
