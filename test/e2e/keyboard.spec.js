import { test, expect } from '@playwright/test';
import { gotoClean } from './helpers.js';

// Nativer Dialog: Tab am Ende wandert in die Browser-Oberflaeche (activeElement = body), nie auf die Seite dahinter.
const inDialogOrChrome = (page) => page.evaluate(() => {
  const a = document.activeElement;
  return a === document.body || document.getElementById('sg-dialog').contains(a);
});

// Der Toast-Bereich steht am Ende des DOM: per Tab dorthin navigieren.
async function tabInto(page, selector) {
  for (let i = 0; i < 120; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate((s) => !!document.activeElement?.closest(s), selector)) return;
  }
  throw new Error('Fokus erreicht ' + selector + ' nicht');
}

test('Skip-Link: erster Tab, Enter fokussiert main', async ({ page }) => {
  await gotoClean(page, '/styleguide');
  await page.keyboard.press('Tab');
  const skip = page.locator('.skip');
  await expect(skip).toBeFocused();
  const box = await skip.boundingBox();
  const vp = page.viewportSize();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
});

test('Dialog: Fokusfalle, Esc, Fokus-Rückgabe, inert', async ({ page }) => {
  await gotoClean(page, '/styleguide');
  const opener = page.locator('[data-dialog-open="sg-dialog"]');
  const dialog = page.locator('#sg-dialog');
  await opener.focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveAttribute('open', '');
  expect(await inDialogOrChrome(page)).toBe(true);
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('Tab');
    expect(await inDialogOrChrome(page)).toBe(true);
  }
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('Shift+Tab');
    expect(await inDialogOrChrome(page)).toBe(true);
  }
  // Inhalt ausserhalb ist nicht fokussierbar
  const outside = await page.evaluate(() => {
    const b = document.querySelector('[data-demo-toast]');
    b.focus();
    return document.activeElement === b;
  });
  expect(outside).toBe(false);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toHaveAttribute('open', '');
  await expect(opener).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(dialog).toHaveAttribute('open', '');
  await dialog.getByRole('button', { name: 'Änderungen verwerfen' }).click();
  await expect(dialog).not.toHaveAttribute('open', '');
  await expect(opener).toBeFocused();
});

test('Menü: Fokus auf erstem Eintrag, Esc, Enter schließt', async ({ page }) => {
  await gotoClean(page, '/styleguide');
  const trigger = page.locator('[popovertarget="sg-menu"]');
  const menu = page.locator('#sg-menu');
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(menu.locator(':scope:popover-open')).toHaveCount(1);
  await expect(menu.locator('.menu-item').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu.locator(':scope:popover-open')).toHaveCount(0);
  await expect(trigger).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(menu.locator(':scope:popover-open')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(menu.locator(':scope:popover-open')).toHaveCount(0);
});

test('Toast: Rückgängig per Tastatur, Ansage', async ({ page }) => {
  await gotoClean(page, '/styleguide');
  await page.locator('button[data-demo-toast]', { hasText: 'Toast' }).focus();
  await page.keyboard.press('Enter');
  const undo = page.locator('#toasts').getByRole('button', { name: 'Rückgängig' });
  await expect(undo).toBeVisible();
  await tabInto(page, '#toasts');
  await expect(undo).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#toasts .toast')).toHaveCount(0);
  await expect(page.locator('#announcer')).toContainText('Aufgabe wiederhergestellt.');
});

test('Toast ohne Aktion: Pause bei Fokus, sonst Ende nach >= 8 s', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-01-01T10:00:00') });
  await gotoClean(page, '/styleguide');
  // Uhr anhalten: Sonst läuft sie in Echtzeit weiter und verbraucht auf langsamen Rechnern die Reserve.
  await page.clock.pauseAt(new Date('2026-01-01T10:01:00'));
  const toasts = page.locator('#toasts .toast');
  await page.locator('[data-demo-error-toast]').focus();
  await page.keyboard.press('Enter');
  await expect(toasts).toHaveCount(1);
  await page.clock.runFor(7000);
  await expect(toasts).toHaveCount(1);
  // Fokus in den Toast: Timer pausiert
  await tabInto(page, '#toasts');
  await page.clock.runFor(9000);
  await expect(toasts).toHaveCount(1);
  // Fokus raus: laeuft weiter und endet
  await page.keyboard.press('Shift+Tab');
  await page.clock.runFor(8100);
  await expect(toasts).toHaveCount(0);

  // Ohne Fokus verschwindet er erst nach >= 8 s
  await page.locator('[data-demo-error-toast]').focus();
  await page.keyboard.press('Enter');
  await expect(toasts).toHaveCount(1);
  await page.clock.runFor(7900);
  await expect(toasts).toHaveCount(1);
  await page.clock.runFor(300);
  await expect(toasts).toHaveCount(0);
});

test('Segmented Control: Pfeiltaste und Fokusring', async ({ page }) => {
  await gotoClean(page, '/styleguide');
  const dark = page.locator('[data-pref="theme"] input[value="dark"]');
  await page.locator('[data-pref="theme"] input[value="system"]').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('[data-pref="theme"] input[value="light"]')).toBeChecked();
  await page.keyboard.press('ArrowLeft');
  await expect(dark).toBeChecked();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-pref="theme"] input[value="light"]')).toBeChecked();
  const style = await page.evaluate(() => {
    const el = document.querySelector('[data-pref="theme"] .segmented-option:has(:focus-visible)');
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { style: cs.outlineStyle, width: cs.outlineWidth };
  });
  expect(style).not.toBeNull();
  expect(style.style).not.toBe('none');
});
