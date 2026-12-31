import { test, expect } from '@playwright/test';
import { clearAll, gotoReady, waitReady } from './helpers.js';

const USER = { name: 'Anna Beispiel', email: 'anna@example.de', password: 'geheim1234' };

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
});

async function signUp(page, user = USER) {
  await page.goto('/signup');
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  await page.getByLabel('Name', { exact: true }).fill(user.name);
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  await page.getByLabel('E-Mail').fill(user.email);
  await page.locator('#password').fill(user.password);
  await page.getByLabel(/Datenschutzerklärung/).check();
  await page.getByRole('button', { name: 'Konto erstellen' }).click();
  await Promise.race([page.waitForURL(/\/dashboard$/), page.locator('.error-summary').waitFor()]);
}

async function logOut(page) {
  // signUp endet beim URL-Wechsel: der Abmelden-Knopf ist erst nach dem Boot verdrahtet.
  await waitReady(page);
  await page.locator('[popovertarget="user-menu"]').click();
  await page.locator('button[data-action="logout"]').click();
  await expect(page).toHaveURL(/\/login$/);
}

test('Signup leer: Zusammenfassung fokussiert, Feldfehler verknüpft', async ({ page }) => {
  await page.goto('/signup');
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  await page.getByRole('button', { name: 'Konto erstellen' }).click();
  const summary = page.locator('.error-summary');
  await expect(summary).toBeFocused();
  await expect(summary.getByRole('link')).toHaveCount(4);
  for (const id of ['name', 'email', 'password', 'privacy']) {
    const input = page.locator(`#${id}`);
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(input).toHaveAttribute('aria-describedby', new RegExp(`${id}-error`));
    await expect(page.locator(`#${id}-error`)).toBeVisible();
  }
});

test('Signup gültig: angemeldet auf /dashboard', async ({ page }) => {
  await signUp(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('button', { name: /Anna Beispiel/ })).toBeVisible();
});

test('Logout, dann Login mit eingefügtem Passwort', async ({ page }) => {
  await signUp(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  await logOut(page);
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  await page.getByLabel('E-Mail').fill(USER.email);
  await page.locator('#password').focus();
  await page.keyboard.insertText(USER.password);
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('Falsches Passwort: allgemeine Meldung, Passwortfeld geleert', async ({ page }) => {
  await signUp(page);
  await logOut(page);
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  await page.getByLabel('E-Mail').fill(USER.email);
  await page.locator('#password').fill('falschfalsch');
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page.locator('.error-summary')).toContainText('E-Mail oder Passwort stimmt nicht');
  await expect(page.locator('#password')).toHaveValue('');
  await expect(page.getByLabel('E-Mail')).toHaveValue(USER.email);
  await expect(page.locator('.error-summary')).toBeFocused();
  await expect(page.locator('[aria-invalid]')).toHaveCount(0);
});

test('Doppelte E-Mail: Feldfehler am E-Mail-Feld', async ({ page }) => {
  await signUp(page);
  await logOut(page);
  await signUp(page);
  await expect(page.locator('#email')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#email-error')).toContainText('schon ein Konto');
});

test('Angemeldet bleiben wählt localStorage, sonst sessionStorage', async ({ page }) => {
  await signUp(page);
  await logOut(page);
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  await page.getByLabel('E-Mail').fill(USER.email);
  await page.locator('#password').fill(USER.password);
  await page.getByLabel('Angemeldet bleiben').check();
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(await page.evaluate(() => localStorage.getItem('join.session'))).not.toBeNull();
  await logOut(page);
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  await page.getByLabel('E-Mail').fill(USER.email);
  await page.locator('#password').fill(USER.password);
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(await page.evaluate(() => localStorage.getItem('join.session'))).toBeNull();
  expect(await page.evaluate(() => sessionStorage.getItem('join.session'))).not.toBeNull();
});

// Ein Test pro next-Wert: Storage-Löschen während des noch laufenden Boots löste die Guard-Weiterleitung aus.
for (const [next, expected, target] of [
  ['%2Fcontacts', /\/contacts$/, '/contacts'],
  ['%2F%2Fevil.com', /\/dashboard$/, '/dashboard'],
]) {
  test(`?next wird über safeNext beachtet: ${next} -> ${target}`, async ({ page }) => {
    await signUp(page);
    await logOut(page);
    await page.goto(`/login?next=${next}`);
    await page.locator('form[data-ready]').waitFor({ state: 'attached' });
    await page.getByLabel('E-Mail').fill(USER.email);
    await page.locator('#password').fill(USER.password);
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
    await expect(page).toHaveURL(expected);
    // Die Zielseite muss vollständig booten und darf nicht nachträglich weiterleiten.
    await waitReady(page);
  });
}

test('Gast: Demo-Daten und Gast-Chip', async ({ page }) => {
  await gotoReady(page, '/login');
  await expect(page.getByText('Demo-Daten, nur lokal in diesem Browser gespeichert.')).toBeVisible();
  await page.getByRole('button', { name: 'Als Gast fortfahren' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText('Gastmodus: Daten nur lokal in diesem Browser')).toBeVisible();
  const counts = await page.evaluate(() => new Promise((resolve, reject) => {
    const req = indexedDB.open('join-guest');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction(['tasks', 'contacts'], 'readonly');
      const a = tx.objectStore('tasks').count();
      const b = tx.objectStore('contacts').count();
      tx.oncomplete = () => { db.close(); resolve({ tasks: a.result, contacts: b.result }); };
    };
  }));
  expect(counts).toEqual({ tasks: 12, contacts: 6 });
});

test('Passwortschalter wechselt type und Label', async ({ page }) => {
  await gotoReady(page, '/login');
  const toggle = page.getByRole('button', { name: 'Passwort anzeigen' });
  await toggle.click();
  await expect(page.locator('#password')).toHaveAttribute('type', 'text');
  await expect(page.getByRole('button', { name: 'Passwort verbergen' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Passwort verbergen' })).not.toHaveAttribute('aria-pressed', /.*/);
});

test('Angemeldet: /login leitet auf /dashboard', async ({ page }) => {
  await signUp(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/login');
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('Abmelden: Ansage auf /login im Announcer (03-04)', async ({ page }) => {
  await signUp(page);
  await logOut(page);
  await expect(page.locator('#announcer')).toContainText('Du wurdest abgemeldet.');
});

test('CR-02: gesperrte IndexedDB auf geschützter Seite zeigt Fehler statt weißer Seite', async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem('join.session', JSON.stringify({ accountId: 'abc-123' }));
    // IndexedDB simuliert gesperrt (Private Mode o. ä.)
    Object.defineProperty(window, 'indexedDB', { configurable: true, get() { throw new DOMException('blocked', 'SecurityError'); } });
  });
  await page.goto('/contacts');
  await expect(page.locator('.boot-error[role="alert"]')).toBeVisible();
  await expect(page.locator('html')).not.toHaveAttribute('data-guard', /.*/);
});

test('WR-05: Kontowechsel in anderem Tab lädt den alten Tab neu', async ({ page, context }) => {
  // Erst wenn /login fertig verdrahtet ist: ein noch laufender Boot läse sonst den neuen Marker,
  // leitete nach /dashboard um und bräche das folgende goto ab (ERR_ABORTED).
  await gotoReady(page, '/login');
  await page.evaluate(() => localStorage.setItem('join.session', JSON.stringify({ accountId: 'guest' })));
  await page.goto('/settings');
  await expect(page.locator('html')).not.toHaveAttribute('data-guard', /.*/);
  await page.waitForLoadState('load');
  const other = await context.newPage();
  // Seite ohne Guard: /login würde mit gesetztem Marker sofort weiterleiten.
  await other.goto('/imprint.de');
  // anderes (hier unbekanntes) Konto übernimmt den Marker
  await other.evaluate(() => localStorage.setItem('join.session', JSON.stringify({ accountId: 'other-account' })));
  await expect(page).toHaveURL(/\/login/, { timeout: 15000 });
});

test('Eingabegrenzen: E-Mail 254, Passwort 128 (Login und Signup)', async ({ page }) => {
  for (const url of ['/login', '/signup']) {
    await page.goto(url);
    await expect(page.locator('#email')).toHaveAttribute('maxlength', '254');
    await expect(page.locator('#password')).toHaveAttribute('maxlength', '128');
  }
});

test('Stärke-Hinweis: höfliche Live-Region, neuer Text beim Tippen, kein Neuschreiben bei gleicher Stufe', async ({ page }) => {
  await page.clock.install(); // steuert das Entprellen (600 ms)
  await gotoReady(page, '/signup');
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  const out = page.locator('#password-strength');
  await expect(out).toHaveAttribute('role', 'status');
  await expect(out).toHaveAttribute('aria-live', 'polite');
  const input = page.locator('#password');
  const type = async (value) => {
    await input.fill(value);
    await page.clock.runFor(700);
  };
  // PW_MIN = 8, STRONG_LEN = 12 (strength.js): 3 und 4 zu kurz, 8 und 9 "ok", nicht in COMMON_PASSWORDS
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
  expect(await page.evaluate(() => window.__mutationen)).toBe(0);
  await expect(out).toHaveText('Das Passwort erfüllt die Mindestlänge.');
});
