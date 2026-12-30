/* global window, document, MutationObserver */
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
  await expect(page.locator('.error-summary')).toBeFocused();
  await expect(page.locator('#password')).toHaveValue('');
  await expect(page.getByLabel('E-Mail')).toHaveValue(EMAIL);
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

// Gap-Closure: je Test eigener Kontext und eigener Nutzer.
const NETWORK_TEXT = 'Der Server ist nicht erreichbar. Bitte versuche es gleich noch einmal.';

/** @param {import('@playwright/test').Browser} browser @param {string} tag */
async function freshUser(browser, tag) {
  const c = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await c.newPage();
  await p.goto('/signup');
  await ready(p);
  await expect(p.locator('#code')).toBeVisible();
  await p.getByLabel('Name', { exact: true }).fill('Gustav Gap');
  await p.getByLabel('E-Mail').fill(`e2e-${tag}-${RUN}@example.de`);
  await p.locator('#code').fill(CODE);
  await p.locator('#password').fill(PW);
  await p.getByLabel(/Datenschutzerklärung/).check();
  await p.getByRole('button', { name: 'Konto erstellen' }).click();
  await expect(p).toHaveURL(/\/dashboard$/);
  await booted(p);
  return { c, p };
}
const booted = (p) => p.locator('html[data-ready]').waitFor({ state: 'attached' });
const markers = (p) =>
  p.evaluate(() => [sessionStorage.getItem('join.session'), localStorage.getItem('join.session')]);

test('Abmelden mit bereits ungültiger Sitzung leitet beim ersten Klick zum Login', async ({ browser }) => {
  const { c, p } = await freshUser(browser, 'cr02');
  expect((await markers(p)).some(Boolean)).toBe(true);
  await c.clearCookies();
  await p.locator('[popovertarget="user-menu"]').click();
  const logout = p.waitForResponse('**/api/auth/logout');
  await p.locator('button[data-action="logout"]').click();
  // Logout ist öffentlich (Review WR-02): auch ohne gültige Sitzung 204 samt Clear-Site-Data.
  const res = await logout;
  expect(res.status()).toBe(204);
  // headers() blendet sicherheitsrelevante Header aus, allHeaders() nicht.
  expect((await res.allHeaders())['clear-site-data']).toBe('"cache"');
  await expect(p).toHaveURL(/\/login$/);
  expect(await markers(p)).toEqual([null, null]);
  await c.close();
});

// Plan 11-14: Eine Datenanfrage, deren 401 während des Abmeldens eintrifft, ist kein Sitzungsablauf.
// Härtung 2026-12-30 (D-07): Der Test klickte „Abmelden“ noch während des Boots. Unter Last bekam dann
// schon /api/meta/seeded die 401, /api/tasks wurde nie gesendet und der Test hing. Deshalb wird erst
// geklickt, wenn /api/tasks unterwegs ist, und auf beobachtbare Signale gewartet.
test('Abmelden mit noch laufender Datenanfrage meldet keinen Sitzungsablauf', async ({ browser }) => {
  const { c, p } = await freshUser(browser, 'race');
  let held;
  const heldRequest = new Promise((resolve) => { held = resolve; });
  await p.route('**/api/tasks*', (route) => held(route), { times: 1 });
  const urls = [];
  p.on('framenavigated', (frame) => { if (frame === p.mainFrame()) urls.push(frame.url()); });
  await p.route('**/api/auth/logout', async (route) => {
    // Erst beendet der Server die Sitzung, dann erreicht die wartende Anfrage ihn und bekommt 401.
    const response = await route.fetch();
    const answered = p.waitForResponse((r) => r.url().includes('/api/tasks'));
    await (await heldRequest).continue();
    expect((await answered).status()).toBe(401);
    // Positives Signal: die Seite hat die 401 verarbeitet (D-07, keine feste Pause)
    await p.waitForFunction(() => window.__saw401 === true);
    await route.fulfill({ response });
  });
  // Setzt das Signal in einem Makrotask, also erst nach der Fortsetzung des HTTP-Clients.
  await p.addInitScript(() => {
    const original = window.fetch.bind(window);
    window.fetch = async (...args) => {
      const response = await original(...args);
      if (response.status === 401) setTimeout(() => { window.__saw401 = true; });
      return response;
    };
  });
  await p.goto('/dashboard');
  await heldRequest; // erst klicken, wenn /api/tasks wirklich unterwegs ist
  await p.locator('[popovertarget="user-menu"]').click();
  await p.locator('button[data-action="logout"]').click();
  await expect(p).toHaveURL(/\/login$/);
  await ready(p);
  expect(urls.filter((u) => u.includes('reason=expired'))).toEqual([]);
  await c.close();
});

test('Daten-Abschnitt im Servermodus: ohne Alle-löschen und Ersetzen, Konto-löschen-Zeile sichtbar', async ({ browser }) => {
  const { c, p } = await freshUser(browser, 'cr03');
  await p.goto('/settings');
  await booted(p);
  await expect(p.locator('section#daten')).toBeVisible();
  await expect(p.locator('#account-delete-row')).toBeVisible();
  await expect(p.locator('button[data-action="delete-account"]')).toBeVisible();
  await expect(p.locator('button[data-action="clear-all"], #clear-dialog')).toHaveCount(0);
  await expect(p.locator('#import-dialog [data-i18n="data.import.confirm"]')).toHaveCount(0);
  await expect(p.locator('#import-dialog [data-i18n="data.server.import.confirm"]')).toHaveCount(1);
  await c.close();
});

test('Probe-Ausfall meldet Server-Nutzer nicht ab', async ({ browser }) => {
  const { c, p } = await freshUser(browser, 'wr04');
  await p.route('**/api/auth/config', (r) => r.abort());
  await p.reload();
  await expect(p.locator('.boot-error[role="alert"]')).toContainText(NETWORK_TEXT);
  await expect(p).toHaveURL(/\/dashboard$/);
  const marker = JSON.parse((await markers(p)).find(Boolean) ?? 'null');
  expect(marker?.accountId).toBeTruthy();
  expect(marker?.mode).toBe('server');

  await p.unroute('**/api/auth/config');
  await p.reload();
  await booted(p);
  await expect(p.locator('.boot-error')).toHaveCount(0);
  await expect(p).toHaveURL(/\/dashboard$/);
  await c.close();
});

test('Mehrdeutige Probe-Antwort (403 HTML) meldet Server-Nutzer nicht ab', async ({ browser }) => {
  const { c, p } = await freshUser(browser, 'wr03');
  await p.route('**/api/auth/config', (r) => r.fulfill({ status: 403, contentType: 'text/html', body: '<p>Proxy</p>' }));
  await p.reload();
  await expect(p.locator('.boot-error[role="alert"]')).toContainText(NETWORK_TEXT);
  const marker = JSON.parse((await markers(p)).find(Boolean) ?? 'null');
  expect(marker?.mode).toBe('server');
  await c.close();
});

for (const path of ['/login', '/signup']) {
  test(`Probe-Ausfall ohne Marker auf ${path}: Fehler statt lokalem Konto`, async ({ browser }) => {
    const c = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const p = await c.newPage();
    await p.route('**/api/auth/config', (r) => r.abort());
    // Screenreader sagen ein role=alert nur verlässlich an, wenn es beim Einfügen schon Text trägt.
    await p.addInitScript(() => {
      window.__alerts = [];
      new MutationObserver((mutations) => {
        for (const node of mutations.flatMap((m) => [...m.addedNodes])) {
          if (node.nodeType !== 1) continue;
          const found = node.matches('[role="alert"]') ? [node] : [...node.querySelectorAll('[role="alert"]')];
          for (const el of found) window.__alerts.push(el.textContent);
        }
      }).observe(document, { childList: true, subtree: true });
    });
    await p.goto(path);
    await expect(p.locator('.boot-error[role="alert"]')).toContainText(NETWORK_TEXT);
    const alerts = await p.evaluate(() => window.__alerts);
    expect(alerts.length).toBeGreaterThan(0);
    for (const text of alerts) expect(text).toContain(NETWORK_TEXT);
    await expect(p.locator('html')).not.toHaveAttribute('data-guard', /.*/);
    await expect(p.locator('main form [type="submit"]')).toBeDisabled();
    expect(await markers(p)).toEqual([null, null]);
    const axe = await new AxeBuilder({ page: p }).withTags(TAGS).analyze();
    expect(axe.violations).toEqual([]);

    await p.unroute('**/api/auth/config');
    await p.getByRole('button', { name: 'Erneut versuchen' }).click();
    await ready(p);
    await expect(p.locator('.boot-error')).toHaveCount(0);
    await expect(p.locator('main form [type="submit"]')).toBeEnabled();
    await c.close();
  });
}

// IN-04 (Re-Review): Passwortwechsel und Login teilen sich das Limit je E-Mail; die 429-Meldung sagt das.
test('Passwortwechsel: 429-Meldung nennt die mitgesperrte Anmeldung', async ({ browser }) => {
  const { c, p } = await freshUser(browser, 'in04');
  await p.goto('/settings');
  await booted(p);
  await p.route('**/api/auth/password', (r) => r.fulfill({
    status: 429,
    contentType: 'application/json',
    headers: { 'retry-after': '600' },
    body: JSON.stringify({ error: { code: 'RATE_LIMITED' } }),
  }));
  await p.locator('#pw-old').fill('falsches-passwort-99');
  await p.locator('#pw-new').fill(PW2);
  await p.locator('#pw-repeat').fill(PW2);
  await p.locator('#password-form').getByRole('button', { name: 'Passwort ändern' }).click();
  const alert = p.locator('#password-form .error-summary[role="alert"]');
  await expect(alert).toContainText('etwa 10 Minuten');
  await expect(alert).toContainText('auch die Anmeldung');
  await expectLocked(p.locator('#password-form [type="submit"]'));
  await c.close();
});

// 10-UI-SPEC "Login-Fehlerzustände": 429 sperrt den Submit per aria-disabled (Fokus bleibt möglich).
// Playwright wertet aria-disabled als "disabled", deshalb wird die DOM-Eigenschaft geprüft und
// der Klick mit force ausgeführt (sonst wartete click() bis zur Freigabe).
async function expectLocked(button) {
  await expect(button).toHaveAttribute('aria-disabled', 'true');
  await expect(button).toHaveJSProperty('disabled', false);
}

/** 429 für eine Auth-Route mocken; liefert den Anfragezähler. */
async function mock429(p, route, retryAfter) {
  const calls = { n: 0 };
  await p.route(route, (r) => {
    calls.n += 1;
    return r.fulfill({
      status: 429,
      contentType: 'application/json',
      headers: retryAfter ? { 'retry-after': retryAfter } : {},
      body: JSON.stringify({ error: { code: 'RATE_LIMITED' } }),
    });
  });
  return calls;
}

/** Frischer Kontext auf einer Auth-Seite mit steuerbarer Uhr (vor der Navigation installiert). */
async function anonPage(browser, path) {
  const c = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await c.newPage();
  await p.clock.install();
  await p.goto(path);
  await ready(p);
  return { c, p };
}
const freezeClock = async (p) => p.clock.pauseAt((await p.evaluate(() => Date.now())) + 1000);

async function submitLogin(p) {
  await p.getByLabel('E-Mail').fill(EMAIL);
  await p.locator('#password').fill('falsches-passwort-99');
  await p.getByRole('button', { name: 'Anmelden', exact: true }).click();
}

test('Login: 429 sperrt per aria-disabled und gibt nach Retry-After still frei', async ({ browser }) => {
  const { c, p } = await anonPage(browser, '/login');
  const calls = await mock429(p, '**/api/auth/login', '2');
  await freezeClock(p);
  await submitLogin(p);
  const summary = p.locator('#login-form .error-summary[role="alert"]');
  const submit = p.locator('#login-form [type="submit"]');
  await expect(summary).toContainText('etwa 1 Minute');
  await expectLocked(submit);
  await expect(summary).toBeFocused();

  // Klick und Enter werden ignoriert: keine Anfrage, Meldung und Fokus bleiben.
  await summary.evaluate((el) => { el.dataset.seit = 'erste'; });
  await submit.click({ force: true });
  // Tastatur, weil WebKit Knöpfe beim Mausklick nicht fokussiert.
  await submit.press('Enter');
  await expect(submit).toBeFocused();
  await p.keyboard.press('Enter');
  await p.locator('#password').press('Enter');
  await expect(p.locator('#password')).toBeFocused();
  await expect(summary).toHaveAttribute('data-seit', 'erste');
  expect(calls.n).toBe(1);

  // Ansage-Timer auslaufen lassen, dann jede weitere Änderung am Announcer mitzählen.
  await p.clock.runFor(200);
  await p.evaluate(() => {
    window.__ansagen = 0;
    new MutationObserver((m) => { window.__ansagen += m.length; })
      .observe(document.getElementById('announcer'), { childList: true, characterData: true, subtree: true });
  });
  await p.clock.runFor(1000);
  await expectLocked(submit);
  await p.clock.runFor(1500);
  await expect(submit).not.toHaveAttribute('aria-disabled');
  expect(await p.evaluate(() => window.__ansagen)).toBe(0);
  await expect(summary).toHaveAttribute('data-seit', 'erste');
  await expect(p.locator('#password')).toBeFocused();
  expect(calls.n).toBe(1);
  await c.close();
});

test('Login: 429 ohne Retry-After nennt keine Zeit, sperrt 30 s, axe ohne Verstöße', async ({ browser }) => {
  const { c, p } = await anonPage(browser, '/login');
  await mock429(p, '**/api/auth/login');
  await submitLogin(p);
  const submit = p.locator('#login-form [type="submit"]');
  await expect(p.locator('#login-form .error-summary[role="alert"]')).toContainText('Bitte warte einen Moment');
  await expectLocked(submit);
  const axe = await new AxeBuilder({ page: p }).withTags(TAGS).analyze();
  expect(axe.violations).toEqual([]);
  await freezeClock(p);
  await expectLocked(submit);
  await p.clock.runFor(30_000);
  await expect(submit).not.toHaveAttribute('aria-disabled');
  await c.close();
});

test('Signup: 429 sperrt wie beim Login', async ({ browser }) => {
  const { c, p } = await anonPage(browser, '/signup');
  const calls = await mock429(p, '**/api/auth/signup', '120');
  await expect(p.locator('#code')).toBeVisible();
  await fillSignup(p, { code: CODE, password: PW });
  const submit = p.locator('#signup-form [type="submit"]');
  await submit.click();
  const summary = p.locator('#signup-form .error-summary[role="alert"]');
  await expect(summary).toContainText('etwa 2 Minuten');
  await expectLocked(submit);
  await expect(summary).toBeFocused();
  await submit.click({ force: true });
  await p.locator('#password').press('Enter');
  await expect(p.locator('#password')).toBeFocused();
  expect(calls.n).toBe(1);
  await c.close();
});

test('Passwortwechsel: Stärke-Hinweis höflich, neuer Text beim Tippen, kein Neuschreiben bei gleicher Stufe', async ({ browser }) => {
  const { c, p } = await freshUser(browser, 'strength');
  await p.clock.install(); // steuert das Entprellen (600 ms)
  await p.goto('/settings');
  await booted(p);
  await expect(p.locator('#password-section')).toBeVisible();
  await assertStrengthHint(p, p.locator('#pw-new'), p.locator('#new-password-strength'));
  await c.close();
});

// PW_MIN = 8, STRONG_LEN = 12 (strength.js): 3 und 4 zu kurz, 8 und 9 "ok", nicht in COMMON_PASSWORDS
async function assertStrengthHint(p, input, out) {
  await expect(out).toHaveAttribute('role', 'status');
  await expect(out).toHaveAttribute('aria-live', 'polite');
  const type = async (value) => {
    await input.fill(value);
    await p.clock.runFor(700);
  };
  await type('xqv');
  await expect(out).toContainText('5');
  await type('xqvz');
  await expect(out).toContainText('4');
  await type('xqvzkrwm');
  await expect(out).toHaveText('Das Passwort erfüllt die Mindestlänge.');
  await out.evaluate((el) => {
    window.__mutationen = 0;
    new MutationObserver((m) => { window.__mutationen += m.length; })
      .observe(el, { childList: true, characterData: true, subtree: true });
  });
  await type('xqvzkrwmt');
  expect(await p.evaluate(() => window.__mutationen)).toBe(0);
  await expect(out).toHaveText('Das Passwort erfüllt die Mindestlänge.');
}
