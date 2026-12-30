import { test, expect } from '@playwright/test';
import { clearAll, collectNetwork, gotoReady } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
});

async function guest(page) {
  await gotoReady(page, '/login');
  await page.getByRole('button', { name: 'Als Gast fortfahren' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/contacts');
  await expect(page.locator('a.contact-row').first()).toBeVisible();
}

const row = (page, name) => page.locator('a.contact-row', { hasText: name });

async function idbContact(page, name) {
  return page.evaluate((n) => new Promise((resolve) => {
    const req = indexedDB.open('join-guest');
    req.onsuccess = () => {
      const g = req.result.transaction('contacts').objectStore('contacts').getAll();
      g.onsuccess = () => { req.result.close(); resolve(g.result.find((c) => c.name === n)?.id); };
    };
  }), name);
}

async function tasksWith(page, id) {
  return page.evaluate((cid) => new Promise((resolve) => {
    const req = indexedDB.open('join-guest');
    req.onsuccess = () => {
      const g = req.result.transaction('tasks').objectStore('tasks').getAll();
      g.onsuccess = () => { req.result.close(); resolve(g.result.filter((t) => t.assigneeIds.includes(cid)).length); };
    };
  }), id);
}

test('Liste: 6 Kontakte, alphabetische Gruppen, Avatare mit stabiler Farbe', async ({ page }) => {
  await guest(page);
  await expect(page.locator('a.contact-row')).toHaveCount(6);
  const letters = await page.locator('.group-title').allTextContents();
  expect(letters).toEqual([...letters].sort((a, b) => a.localeCompare(b, 'de')));
  const hues = await page.locator('a.contact-row .avatar').evaluateAll((els) => els.map((e) => e.dataset.hue));
  for (const h of hues) expect(['1', '2', '3', '4', '5', '6']).toContain(h);
  const before = await row(page, 'Anna Beispiel').locator('.avatar').getAttribute('data-hue');
  await page.reload();
  await expect(row(page, 'Anna Beispiel').locator('.avatar')).toHaveAttribute('data-hue', before);
});

test('Anlegen per Tastatur: Fokus auf Zeile, Toast; leer zeigt Fehlerzusammenfassung', async ({ page }) => {
  await guest(page);
  await page.locator('#contact-new').focus();
  await page.keyboard.press('Enter');
  const dlg = page.locator('#contact-dialog');
  await expect(dlg).toBeVisible();
  await dlg.getByRole('button', { name: 'Anlegen' }).click();
  await expect(dlg.locator('.error-summary')).toBeVisible();
  await dlg.getByLabel('Name', { exact: true }).fill('Zora Neu');
  await dlg.getByLabel('E-Mail').fill('zora@example.com');
  await page.keyboard.press('Enter');
  await expect(dlg).toBeHidden();
  await expect(row(page, 'Zora Neu')).toBeFocused();
  await expect(page.getByText('Kontakt gespeichert.').first()).toBeVisible();
});

test('Bearbeiten: Name in Liste und Detail geändert', async ({ page }) => {
  await guest(page);
  await row(page, 'Ben Muster').click();
  await page.getByRole('button', { name: 'Bearbeiten' }).click();
  await page.locator('#c-name').fill('Ben Mustermann');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(row(page, 'Ben Mustermann')).toBeVisible();
  await expect(page.locator('#contact-detail h2')).toHaveText('Ben Mustermann');
});

test('Löschen: Fokus auf Nachbarzeile, Undo stellt Zeile wieder her', async ({ page }) => {
  await guest(page);
  await row(page, 'Clara Vogel').click();
  await page.getByRole('button', { name: 'Löschen' }).click();
  await expect(row(page, 'Clara Vogel')).toHaveCount(0);
  await expect(page.locator('a.contact-row:focus')).toHaveCount(1);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(row(page, 'Clara Vogel')).toBeFocused();
});

test('CON-04: Zuweisungen werden entfernt und per Undo wiederhergestellt', async ({ page }) => {
  await guest(page);
  const id = await idbContact(page, 'Anna Beispiel');
  expect(await tasksWith(page, id)).toBeGreaterThan(0);
  await row(page, 'Anna Beispiel').click();
  await page.getByRole('button', { name: 'Löschen' }).click();
  await expect(row(page, 'Anna Beispiel')).toHaveCount(0);
  expect(await tasksWith(page, id)).toBe(0);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(row(page, 'Anna Beispiel')).toBeVisible();
  expect(await tasksWith(page, id)).toBeGreaterThan(0);
});

test('Deep-Link, Zurück/Vor und unbekannte ID', async ({ page }) => {
  await guest(page);
  const id = await idbContact(page, 'David Lang');
  await page.goto(`/contacts?contact=${id}`);
  await expect(page.locator('#contact-detail h2')).toHaveText('David Lang');
  await expect(row(page, 'David Lang')).toHaveAttribute('aria-current', 'true');
  await row(page, 'Emma Roth').click();
  await expect(page.locator('#contact-detail h2')).toHaveText('Emma Roth');
  await page.goBack();
  await expect(page.locator('#contact-detail h2')).toHaveText('David Lang');
  await page.goForward();
  await expect(page.locator('#contact-detail h2')).toHaveText('Emma Roth');
  const net = await collectNetwork(page);
  await page.goto('/contacts?contact=unbekannt');
  await expect(page.locator('#contact-detail .empty-title')).toBeVisible();
  expect(net.errors).toEqual([]);
});

test('Mobile 375px: Liste, Detail, Zurück mit Fokus auf vorheriger Zeile', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await guest(page);
  await expect(page.locator('#contact-detail')).toBeHidden();
  await row(page, 'Felix Sommer').click();
  await expect(page.locator('#contact-detail')).toBeVisible();
  await expect(page.locator('.contact-list')).toBeHidden();
  await page.getByRole('button', { name: 'Zurück zu Kontakte' }).click();
  await expect(page.locator('.contact-list')).toBeVisible();
  await expect(row(page, 'Felix Sommer')).toBeFocused();
});

test('Eigenes Konto: (Du), kein Löschen, E-Mail schreibgeschützt, Namensänderung wirkt', async ({ page }) => {
  await page.goto('/signup');
  await page.locator('form[data-ready]').waitFor({ state: 'attached' });
  await page.getByLabel('Name', { exact: true }).fill('Selma Test');
  await page.getByLabel('E-Mail').fill('selma@example.de');
  await page.locator('#password').fill('geheim1234');
  await page.getByLabel(/Datenschutzerklärung/).check();
  await page.getByRole('button', { name: 'Konto erstellen' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/contacts');
  const me = page.locator('a.contact-row', { hasText: '(Du)' });
  await expect(me).toBeVisible();
  await me.click();
  await expect(page.getByRole('button', { name: 'Löschen' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Bearbeiten' }).click();
  await expect(page.locator('#c-email')).toHaveAttribute('readonly', '');
  await expect(page.locator('#c-name')).toHaveJSProperty('maxLength', 60);
  await page.locator('#c-name').fill('Selma Neu');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.locator('#contact-dialog')).toBeHidden();
  // Kopfzeile zieht im lokalen Kontomodus ohne Neuladen nach (14-WR-03)
  await expect(page.locator('[data-user-name]')).toHaveText('Selma Neu');
  await expect(page.locator('[data-avatar]')).toHaveText('SN');
  await page.reload();
  await expect(page.locator('[data-user-name]')).toHaveText('Selma Neu');
});

test('Telefon: Buchstaben werden beim Tippen und Einfügen abgewiesen, Hinweis sichtbar und angesagt', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await guest(page);
  await page.locator('#contact-new').click();
  const phone = page.locator('#c-phone');
  await phone.focus();
  await page.keyboard.type('03a0 b12');
  await expect(phone).toHaveValue('030 12');
  const hint = page.locator('#c-phone-filter-hint');
  await expect(hint).toBeVisible();
  await expect(hint).toContainText('Nur Ziffern, Leerzeichen');
  await expect(phone).toHaveAttribute('aria-describedby', /c-phone-filter-hint/);
  await expect(page.locator('#contact-dialog [data-announcer]')).toContainText('Nur Ziffern');
  // Nach Verlassen des Felds blendet die nächste erlaubte Eingabe den Hinweis aus.
  await page.getByLabel('Name', { exact: true }).focus();
  await expect(hint).toBeVisible();
  await phone.focus();
  await page.keyboard.type('3');
  await expect(hint).toBeHidden();
  // Einfügen gemischter Texte: nur der unerlaubte Teil entfällt.
  await page.evaluate(() => navigator.clipboard.writeText('+49 (30) abc 99'));
  await phone.fill('');
  await phone.focus();
  await page.keyboard.press('ControlOrMeta+V');
  await expect(phone).toHaveValue('+49 (30)  99');
  await expect(hint).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill('Telefon Test');
  await page.getByLabel('E-Mail').fill('telefon@example.com');
  await page.keyboard.press('Enter');
  await expect(page.locator('#contact-dialog')).toBeHidden();
});

test('Doppelte E-Mail wird abgewiesen, Bearbeiten ohne Änderung speichert', async ({ page }) => {
  await guest(page);
  const mail = (await page.locator('.contact-mail').first().innerText()).trim();
  await page.locator('#contact-new').click();
  await page.getByLabel('Name', { exact: true }).fill('Doppelgänger');
  await page.locator('#c-email').fill(mail.toUpperCase());
  await page.keyboard.press('Enter');
  await expect(page.locator('#c-email')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#c-email-error')).toContainText('schon bei');
  await expect(page.locator('#contact-dialog')).toBeVisible();
  await page.locator('#contact-dialog').getByRole('button', { name: 'Änderungen verwerfen' }).click();
  await row(page, 'Ben Muster').click();
  await page.getByRole('button', { name: 'Bearbeiten' }).click();
  await page.locator('#c-name').fill('Ben Muster Neu');
  await page.keyboard.press('Enter');
  await expect(page.locator('#contact-dialog')).toBeHidden();
});

test('Kontakt-Name: maxlength 80 bei neuem Kontakt', async ({ page }) => {
  await guest(page);
  await page.locator('#contact-new').click();
  await expect(page.locator('#c-name')).toHaveJSProperty('maxLength', 80);
});

test('Kontakt-Dialog: X ohne Änderung schließt sofort, Fokus zurück zum Auslöser', async ({ page }) => {
  await guest(page);
  const dlg = page.locator('#contact-dialog');
  const close = dlg.getByRole('button', { name: 'Dialog schließen' });
  await page.locator('#contact-new').click();
  await expect(close).toBeVisible();
  const box = await close.boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(24);
  expect(box.height).toBeGreaterThanOrEqual(24);
  await close.click();
  await expect(dlg).toBeHidden();
  await expect(page.locator('#contact-new')).toBeFocused();
});

test('Kontakt-Dialog: X mit Änderung fragt nach (Weiter bearbeiten, Verwerfen)', async ({ page }) => {
  await guest(page);
  const dlg = page.locator('#contact-dialog');
  const close = dlg.getByRole('button', { name: 'Dialog schließen' });
  const name = dlg.locator('#c-name');
  await row(page, 'Anna Beispiel').click();
  const edit = page.locator('#contact-detail').getByRole('button', { name: 'Bearbeiten' });
  await edit.click();
  await name.fill('Anna Geändert');
  await close.click();
  const ask = dlg.getByRole('alert').filter({ hasText: 'Es gibt ungespeicherte Änderungen.' });
  await expect(ask).toBeVisible();
  await expect(dlg.locator('.dialog-header + .inline-notice[data-discard]')).toHaveCount(1);
  const keep = ask.getByRole('button', { name: 'Weiter bearbeiten' });
  await expect(keep).toBeFocused();
  await close.click();
  await expect(dlg.locator('.inline-notice[data-discard]')).toHaveCount(1);
  await keep.click();
  await expect(ask).toHaveCount(0);
  await expect(dlg).toBeVisible();
  await expect(name).toBeFocused();
  await expect(name).toHaveValue('Anna Geändert');
  await close.click();
  await dlg.locator('.inline-notice[data-discard]').getByRole('button', { name: 'Änderungen verwerfen' }).click();
  await expect(dlg).toBeHidden();
  await expect(edit).toBeFocused();
  await edit.click();
  await expect(name).toHaveValue('Anna Beispiel');
  await expect(dlg.locator('.inline-notice[data-discard]')).toHaveCount(0);
});

test('Kontakt-Dialog: aria-label des X in Englisch', async ({ page }) => {
  await guest(page);
  await page.evaluate(() => localStorage.setItem('join.lang', 'en'));
  await page.reload();
  await expect(page.locator('a.contact-row').first()).toBeVisible();
  await page.locator('#contact-new').click();
  await expect(page.locator('#contact-dialog').getByRole('button', { name: 'Close dialog' })).toBeVisible();
});
