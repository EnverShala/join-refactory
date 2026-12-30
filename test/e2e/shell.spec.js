import { test, expect } from '@playwright/test';
import { asGuestSession, gotoReady, waitReady } from './helpers.js';

test('geschützte Seite ohne Session leitet zu /login?next', async ({ page }) => {
  await page.goto('/contacts');
  await expect(page).toHaveURL(/\/login\?next=%2Fcontacts$/);
});

test('Wurzel: ohne Session /login, mit Gast-Session /dashboard', async ({ page, browser }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await asGuestSession(p);
  await p.goto('/');
  await expect(p).toHaveURL(/\/dashboard$/);
  await ctx.close();
});

test('Desktop: Sidebar sichtbar, genau ein navigation-Landmark', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await asGuestSession(page);
  await page.goto('/dashboard');
  await expect(page.locator('.sidebar')).toBeVisible();
  await expect(page.locator('.bottom-nav')).toBeHidden();
  await expect(page.locator('nav:visible:not(.legal-foot nav)')).toHaveCount(1);
});

test('Mobil: Bottom-Nav sichtbar, Sidebar nicht', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await asGuestSession(page);
  await page.goto('/dashboard');
  await expect(page.locator('.bottom-nav')).toBeVisible();
  await expect(page.locator('.sidebar')).toBeHidden();
  await expect(page.locator('nav:visible:not(.legal-foot nav)')).toHaveCount(1);
});

/** Kein programmatischer Fokus beim Seitenstart: Fokus auf body, das erste Tab trifft den Skip-Link. */
async function expectFreshFocus(page) {
  await waitReady(page);
  await expect(page.locator('main h1')).not.toBeFocused();
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip')).toBeFocused();
}

test('Nav-Klick fokussiert keine h1 (Sidebar), erstes Tab trifft den Skip-Link', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await asGuestSession(page);
  await gotoReady(page, '/dashboard');
  await page.locator('.sidebar').getByRole('link', { name: 'Board' }).click();
  await expect(page).toHaveTitle('Board · Join');
  await expectFreshFocus(page);
});

for (const [from, to] of [['/board', '/contacts'], ['/contacts', '/dashboard'], ['/dashboard', '/settings']]) {
  test(`Nav-Klick fokussiert keine h1 (375 px, nach ${to})`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await asGuestSession(page);
    await gotoReady(page, from);
    // Einstellungen stehen nicht in der Bottom-Nav, sondern im Nutzermenü.
    if (to === '/settings') {
      await page.locator('[popovertarget="user-menu"]').click();
      await page.locator('#user-menu a[href="/settings"]').click();
    } else {
      await page.locator(`.bottom-nav a[href="${to}"]`).click();
    }
    await expect(page).toHaveURL(new RegExp(`${to}$`));
    await expectFreshFocus(page);
  });
}

const outline = (locator) => locator.evaluate((el) => getComputedStyle(el).outlineStyle);

test('Sprungziel #daten: Fokus ohne Rahmen, Buttons behalten den Fokusring', async ({ page }) => {
  await asGuestSession(page);
  await gotoReady(page, '/settings#daten');
  const target = page.locator('#set-data');
  await expect(target).toBeFocused();
  expect(await outline(target)).toBe('none');
  await page.keyboard.press('Tab');
  const next = page.locator(':focus');
  expect(await next.evaluate((el) => el.matches('a, button, input, select, textarea, summary'))).toBe(true);
  expect(await outline(next)).toBe('solid');
});

test('Skip-Link: erstes Tab, Enter springt zu #main', async ({ page }) => {
  await asGuestSession(page);
  await page.goto('/dashboard');
  await expect(page.locator('main')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
});

test('Abmelden: /login, Statusmeldung, Zurück zeigt keine geschützte Seite', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await asGuestSession(page);
  await page.goto('/dashboard');
  await expect(page.locator('main')).toBeVisible();
  await page.locator('[popovertarget="user-menu"]').click();
  await page.locator('button[data-action="logout"]').click();
  await expect(page).toHaveURL(/\/login$/);
  // Die Ansage selbst übernimmt bootPage auf /login (login.js folgt in Plan 03-05); hier prüfen wir den Marker.
  expect(await page.evaluate(() => sessionStorage.getItem('join.flash'))).toBe('auth.loggedOut');
  await page.goBack();
  await expect(page).not.toHaveURL(/\/dashboard/);
});

test('Gast-Chip im Header und Name Gast im Menü-Auslöser', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await asGuestSession(page);
  await page.goto('/dashboard');
  await expect(page.locator('.guest-chip')).toContainText('Gastmodus: Daten nur lokal in diesem Browser');
  await expect(page.locator('[data-user-name]')).toHaveText('Gast');
});

test('Logout in Tab 1 leitet Tab 2 per storage-Event um', async ({ browser }) => {
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => {
    if (!localStorage.getItem('e2e.seeded')) {
      localStorage.setItem('e2e.seeded', '1');
      localStorage.setItem('join.session', JSON.stringify({ accountId: 'guest' }));
    }
  });
  const a = await ctx.newPage();
  const b = await ctx.newPage();
  await a.setViewportSize({ width: 1280, height: 800 });
  await a.goto('/dashboard');
  await b.goto('/dashboard');
  await expect(b.locator('main')).toBeVisible();
  await a.locator('[popovertarget="user-menu"]').click();
  await a.locator('button[data-action="logout"]').click();
  await expect(a).toHaveURL(/\/login$/);
  await expect(b).toHaveURL(/\/login$/);
  await ctx.close();
});
