/* global document, window */
// Gemeinsame Helfer der Server-E2E (Port 4174 streng, Port 4175 für die Contract-Suite).
import { expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

export const RUN = Date.now().toString(36);
export const CODE = 'e2e-team-code';
export const PASSWORD = 'sehr-langes-passwort-1';

/** axe-Regelsätze für WCAG 2.2 AA (ACC-07). */
export const A11Y_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Alle vier Kombinationen aus Sprache und Theme, als [lang, theme]. */
export const COMBOS = /** @type {const} */ ([['de', 'light'], ['de', 'dark'], ['en', 'light'], ['en', 'dark']]);

/**
 * Setzt Sprache und Theme und lädt die aktuelle Seite neu. Die Seite muss schon auf dem Ziel-Origin sein.
 * @param {import('@playwright/test').Page} page
 * @param {{ lang: 'de' | 'en', theme: 'light' | 'dark' }} prefs
 */
export async function setPrefs(page, { lang, theme }) {
  const url = page.url();
  await page.evaluate(([l, t]) => {
    localStorage.setItem('join.lang', l);
    localStorage.setItem('join.theme', t);
  }, [lang, theme]);
  // Über about:blank, damit auch ein gleicher Anker die Seite neu lädt.
  await page.goto('about:blank');
  await page.goto(url);
  await expect(page.locator('html')).toHaveAttribute('lang', lang);
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
}

/**
 * axe über die ganze Seite. Hinweis: Kontrast auf Glasflächen prüft zuverlässig nur `npm run contrast`.
 * @param {import('@playwright/test').Page} page
 * @param {string} label Zustand und Kombination, steht in der Fehlermeldung
 */
export async function scan(page, label) {
  // Einblendungen beenden, sonst misst axe halbtransparente Farben.
  await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
  const { violations } = await new AxeBuilder({ page }).withTags(A11Y_TAGS).analyze();
  const msg = violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} (${n.failureSummary})`).join(' | ')}`).join('\n');
  expect(violations, `${label}\n${msg}`).toEqual([]);
}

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

/**
 * API-Aufruf als angemeldeter Nutzer mit CSRF-Nachweis und eigener Instanz-Kennung, damit der Feed
 * der Seiten die Änderung als fremd meldet.
 * @param {{ page: import('@playwright/test').Page }} user
 * @param {string} method @param {string} path @param {object} [data] @param {string} [base]
 */
export async function apiAs(user, method, path, data = {}, base = 'http://127.0.0.1:4174') {
  const res = await user.page.request.fetch(`${base}${path}`, {
    method,
    headers: { origin: base, 'x-join-instance': crypto.randomUUID() },
    data: method === 'GET' ? undefined : data,
  });
  expect(res.ok(), `${method} ${path}: ${res.status()}`).toBe(true);
  return res.json();
}

/** Zusätzlicher Abruf des Feeds, ohne auf den Takt zu warten. @param {import('@playwright/test').Page} page */
export const triggerPoll = (page) => page.evaluate(() => window.dispatchEvent(new Event('focus')));

/** Stellt den Tab verborgen oder sichtbar. @param {import('@playwright/test').Page} page @param {boolean} hidden */
export async function setHidden(page, hidden) {
  await page.evaluate((hidden) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

/**
 * Zählt ab jetzt die Requests, deren URL passt.
 * @param {import('@playwright/test').Page} page @param {RegExp} pattern
 * @returns {() => number}
 */
export function countRequests(page, pattern) {
  let count = 0;
  page.on('request', (request) => { if (pattern.test(request.url())) count++; });
  return () => count;
}

/**
 * Feed-Abrufe nacheinander abwarten. Der Poller startet den nächsten erst, wenn er die vorige Antwort
 * verarbeitet hat; nach der dritten Runde ist eine zuvor entstandene Änderung also sicher angekommen.
 * @param {import('@playwright/test').Page} page
 */
export async function pollRounds(page, rounds = 3) {
  for (let i = 0; i < rounds; i++) {
    const answered = page.waitForResponse((r) => /\/api\/changes\?since=/.test(r.url()));
    await triggerPoll(page);
    await answered;
  }
}

/**
 * Takt als Signal statt fester Pause: Ein sichtbarer Vergleichs-Tab fragt dreimal von selbst ab. Danach
 * ist mehr als ein voller Takt (höchstens 6 s) vergangen, auch für jede andere Seite.
 * @param {import('@playwright/test').Page} control
 */
export async function waitTakts(control, takts = 3) {
  for (let i = 0; i < takts; i++) {
    await control.waitForResponse((r) => /\/api\/changes\?since=/.test(r.url()), { timeout: 10000 });
  }
}

/**
 * Reiht eine Marke hinter alle anstehenden Ansagen ein (FIFO) und wartet, bis sie in der Region steht.
 * Eine überzählige Ansage wäre damit schon erschienen.
 * @param {import('@playwright/test').Page} page
 */
export async function flushAnnouncements(page) {
  const marker = `__ende ${crypto.randomUUID()}`;
  await page.evaluate(async (text) => (await import('/src/ui/announcer.js')).announceQueued(text), marker);
  await expect(page.locator('#announcer, dialog[open] > [data-announcer]').filter({ hasText: marker })).toHaveCount(1);
}

/**
 * Ein eigener Request der Seite: Alles, was sie vorher abgeschickt hat, ist dann bei Playwright gemeldet.
 * @param {import('@playwright/test').Page} page
 */
export const roundTrip = (page) => page.evaluate(() => fetch('/api/health').then((r) => r.status));
