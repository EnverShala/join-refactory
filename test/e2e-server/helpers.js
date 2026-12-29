// Gemeinsame Helfer der Server-E2E (Port 4174 streng, Port 4175 für die Contract-Suite).
import { expect } from '@playwright/test';

export const RUN = Date.now().toString(36);
export const CODE = 'e2e-team-code';
export const PASSWORD = 'sehr-langes-passwort-1';

/** @param {string} tag eindeutige Kennung innerhalb eines Laufs */
export function testUser(tag, name = 'Erika E2E') {
  return { name, email: `e2e-${tag}-${RUN}@example.de`, password: PASSWORD };
}

/**
 * Registriert über die API. page.request sendet weder Sec-Fetch-Site noch Origin, deshalb wird der
 * Origin der Zielinstanz gesetzt (CSRF-Schutz). Das Sitzungs-Cookie landet im Kontext.
 * @param {{ request: import('@playwright/test').APIRequestContext }} target Seite oder Kontext
 * @param {string} baseURL
 * @param {{ name: string, email: string, password: string, code?: string }} user
 */
export async function apiSignup(target, baseURL, { name, email, password, code }) {
  const res = await target.request.post(`${baseURL}/api/auth/signup`, {
    headers: { origin: baseURL },
    data: { name, email, password, code },
  });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()).user;
}

/** Boot-Signal der App-Seiten. @param {import('@playwright/test').Page} page */
export const booted = (page) => page.locator('html[data-ready]').waitFor({ state: 'attached' });

/**
 * Registriert über die Registrierungsseite; erst dadurch entsteht auch der Server-Marker im Browser.
 * @param {import('@playwright/test').Page} page
 * @param {{ name: string, email: string, password: string, code?: string }} user
 */
export async function signupUser(page, { name, email, password, code = CODE }) {
  await page.goto('/signup');
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  await expect(page.locator('#code')).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('E-Mail').fill(email);
  await page.locator('#code').fill(code);
  await page.locator('#password').fill(password);
  await page.getByLabel(/Datenschutzerklärung/).check();
  await page.getByRole('button', { name: 'Konto erstellen' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await booted(page);
}

/**
 * Eigener Browser-Kontext mit angemeldetem Nutzer. Die Seite wird mitgegeben, weil der Marker ohne
 * "Angemeldet bleiben" im sessionStorage genau dieses Tabs liegt.
 * @param {import('@playwright/test').Browser} browser
 * @param {string} baseURL
 * @param {{ name: string, email: string, password: string, code?: string }} user
 */
export async function newUserContext(browser, baseURL, user) {
  const context = await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 }, locale: 'de-DE' });
  const page = await context.newPage();
  await signupUser(page, user);
  return { context, page };
}
