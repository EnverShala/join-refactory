import { test, expect } from '@playwright/test';
import { clearAll, waitReady } from './helpers.js';

/** Tab-Taste bis das aktive Element den Selektor trifft (max. 80 Schritte). */
async function tabTo(page, selector, text) {
  for (let i = 0; i < 80; i++) {
    const hit = await page.evaluate(([sel, txt]) => {
      const el = document.activeElement;
      return !!el && el.matches(sel) && (!txt || (el.textContent ?? '').includes(txt));
    }, [selector, text ?? null]);
    if (hit) return;
    await page.keyboard.press('Tab');
    await assertFocusVisible(page);
  }
  throw new Error(`Kein Fokus auf ${selector} ${text ?? ''} per Tab erreichbar`);
}

/** WCAG 2.4.11: Das fokussierte Element wird weder von Header, Bottom-Nav noch Toast verdeckt (Hit-Test). */
async function assertFocusVisible(page) {
  const overlap = await page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return null;
    // Verdeckung per Hit-Test an mehreren Punkten innerhalb des Viewports.
    const pts = [[0.5, 0.5], [0.1, 0.5], [0.9, 0.5]].map(([fx, fy]) => [r.left + r.width * fx, r.top + r.height * fy])
      .filter(([x, y]) => x >= 0 && y >= 0 && x < innerWidth && y < innerHeight);
    for (const [x, y] of pts) {
      const top = document.elementFromPoint(x, y);
      if (top && !el.contains(top) && !top.contains(el)) {
        const blocker = top.closest('.app-header, .bottom-nav, #toasts');
        if (blocker && !blocker.contains(el)) return `${el.outerHTML.slice(0, 80)} verdeckt von ${blocker.className || blocker.id}`;
      }
    }
    return null;
  });
  expect(overlap, 'Fokus verdeckt (2.4.11)').toBeNull();
}

async function fill(page, selector, value) {
  await tabTo(page, selector);
  await page.keyboard.type(value);
}

for (const viewport of [{ width: 1280, height: 800 }, { width: 375, height: 800 }]) {
  test(`Tastatur-Komplettablauf bei ${viewport.width} px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/login');
    await clearAll(page);

    // Signup
    await page.goto('/signup');
    await page.locator('form[data-ready]').waitFor({ state: 'attached' });
    await fill(page, '#name', 'Kira Tastatur');
    await fill(page, '#email', 'kira@example.de');
    await fill(page, '#password', 'geheim1234');
    await tabTo(page, '#privacy');
    await page.keyboard.press('Space');
    await expect(page.locator('#privacy')).toBeChecked();
    await tabTo(page, 'button[type="submit"]');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/dashboard$/);
    // Die Nav-Links stehen statisch im HTML; den Klick-Merker für den h1-Fokus gibt es erst nach dem Boot.
    await waitReady(page);

    // Navigation zu Kontakte
    await tabTo(page, 'a[href="/contacts"]');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/contacts/);
    await expect(page.locator('h1')).toBeFocused();
    await expect(page.locator('a.contact-row').first()).toBeVisible();

    // Anlegen
    await tabTo(page, '#contact-new');
    await page.keyboard.press('Enter');
    const dlg = page.locator('#contact-dialog');
    await expect(dlg).toBeVisible();
    await fill(page, '#c-name', 'Tim Taste');
    await fill(page, '#c-email', 'tim@example.com');
    await page.keyboard.press('Enter');
    await expect(dlg).toBeHidden();
    const timRow = page.locator('a.contact-row', { hasText: 'Tim Taste' });
    await expect(timRow).toBeFocused();
    await assertFocusVisible(page);

    // Detail öffnen und bearbeiten
    await page.keyboard.press('Enter');
    await expect(page.locator('#contact-detail h2')).toHaveText('Tim Taste');
    await tabTo(page, 'button', 'Bearbeiten');
    await page.keyboard.press('Enter');
    await expect(dlg).toBeVisible();
    await tabTo(page, '#c-name');
    await page.keyboard.press('Control+A');
    await page.keyboard.type('Tim Tastatur');
    await page.keyboard.press('Enter');
    await expect(dlg).toBeHidden();
    await expect(page.locator('#contact-detail h2')).toHaveText('Tim Tastatur');

    // Löschen und Rückgängig per Toast
    await tabTo(page, 'button', 'Löschen');
    await page.keyboard.press('Enter');
    await expect(page.locator('a.contact-row', { hasText: 'Tim Tastatur' })).toHaveCount(0);
    await expect(page.getByText('Rückgängig').first()).toBeVisible();
    await tabTo(page, '#toasts button', 'Rückgängig');
    await page.keyboard.press('Enter');
    await expect(page.locator('a.contact-row', { hasText: 'Tim Tastatur' })).toBeAttached();

    // Benutzermenü: Esc gibt Fokus zurück, Abmelden
    await tabTo(page, '[popovertarget="user-menu"]');
    await page.keyboard.press('Enter');
    await expect(page.locator('#user-menu:popover-open')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('#user-menu:popover-open')).toHaveCount(0);
    await expect(page.locator('[popovertarget="user-menu"]')).toBeFocused();
    await page.keyboard.press('Enter');
    await tabTo(page, 'button[data-action="logout"]');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/login$/);
  });
}
