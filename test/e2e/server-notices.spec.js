// Meldungen im Servermodus (SYNC-07, SYNC-08), lokal nachgestellt: repo.remote wird gesetzt und
// IndexedDB an der Repository-Schicht vorbei geändert.
import { test, expect } from '@playwright/test';
import de from '../../src/i18n/de.js';
import { clearAll, guestBoard, cardOrder, columnIds, waitReady } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await guestBoard(page);
  await page.evaluate(() => { window.joinBoard.repo.remote = true; });
});

const notice = (page) => page.locator('#task-dialog [data-notice="server"]');

/** Ändert einen Datensatz direkt in IndexedDB; ohne patch wird er gelöscht. */
function tamper(page, store, id, patch) {
  return page.evaluate(async ({ store, id, patch }) => {
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open('join-guest');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    await new Promise((res, rej) => {
      const tx = db.transaction(store, 'readwrite');
      const s = tx.objectStore(store);
      if (!patch) s.delete(id);
      else {
        const get = s.get(id);
        get.onsuccess = () => s.put({ ...get.result, ...patch, version: get.result.version + 1 });
      }
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  }, { store, id, patch });
}

async function firstCard(page) {
  const columns = await columnIds(page);
  return { columns, id: (await cardOrder(page))[columns[0]][0] };
}

async function editFirstCard(page) {
  const { id, columns } = await firstCard(page);
  await page.locator(`li[data-task-id="${id}"] h3 a`).click();
  await page.locator('#task-dialog [data-action="edit-task"]').click();
  await page.locator('#task-dialog #title').fill('Meine Eingabe');
  return { id, columns };
}

const save = (page) => page.locator('#task-dialog [type="submit"]').click();

test('Speichern mit Konflikt: Dialog offen, Rückfrage beim Verwerfen bleibt möglich, nur "Erneut anwenden" überschreibt', async ({ page }) => {
  const { id } = await editFirstCard(page);
  await tamper(page, 'tasks', id, { title: 'Fremde Änderung' });
  await save(page);
  await expect(notice(page)).toContainText('Jemand anderes hat diese Aufgabe inzwischen geändert.');
  await expect(page.locator('#task-dialog #title')).toHaveValue('Meine Eingabe');
  // Regression: Der Server-Hinweis darf die Verwerfen-Rückfrage nicht blockieren.
  await page.keyboard.press('Escape');
  await expect(page.locator('#task-dialog [data-action="keep-editing"]')).toBeVisible();
  await page.locator('#task-dialog [data-action="keep-editing"]').click();
  await expect(page.locator('#task-dialog [data-action="keep-editing"]')).toHaveCount(0);
  await expect(notice(page)).toHaveCount(1);
  // Ohne Wahl bleibt die alte Basis-Version: erneut Konflikt, kein stilles Überschreiben (D-10).
  await save(page);
  await expect(notice(page)).toContainText('Jemand anderes hat diese Aufgabe inzwischen geändert.');
  await expect(page.locator('#task-dialog #title')).toHaveValue('Meine Eingabe');
  await notice(page).getByRole('button', { name: de['conflict.reapply'] }).click();
  await expect(page.locator('#task-dialog-title')).toHaveText('Meine Eingabe');
});

test('Speichern einer fremd gelöschten Aufgabe: Meldung im Dialog, Eingaben bleiben, Fokus danach im Board', async ({ page }) => {
  const { id } = await editFirstCard(page);
  await tamper(page, 'tasks', id);
  await save(page);
  await expect(notice(page)).toContainText('Diese Aufgabe wurde bereits von jemand anderem gelöscht.');
  await expect(page.locator('#task-dialog #title')).toHaveValue('Meine Eingabe');
  await expect(page.locator(`li[data-task-id="${id}"]`)).toHaveCount(0);
  await page.locator('#task-dialog [data-action="close-task"]').click();
  await page.locator('#task-dialog [data-action="confirm-discard"]').click();
  await expect.poll(() => page.evaluate(() => document.activeElement !== document.body)).toBe(true);
});

test('Anhang abgelehnt: Meldung je Datei nach Fehlercode', async ({ page }) => {
  await editFirstCard(page);
  await page.evaluate(() => {
    window.joinBoard.repo.attachments.create = () => Promise.reject(Object.assign(new Error('quota'), { code: 'QUOTA', remote: true }));
  });
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  await page.locator('#attach-input').setInputFiles({ name: 'punkt.png', mimeType: 'image/png', buffer: png });
  await expect(page.locator('#task-dialog .thumb')).toHaveCount(1);
  await save(page);
  await expect(notice(page)).toContainText('ist größer als 5 MB');
});

test('Quick-Add in fremd gelöschte Spalte: Meldung, Fokus auf Spaltenüberschrift', async ({ page }) => {
  const column = (await columnIds(page))[0];
  await page.locator(`section[data-column-id="${column}"] .column-head [data-quick-open]`).click();
  await tamper(page, 'columns', column);
  await page.locator(`#quick-${column}`).fill('Zu spät');
  await page.keyboard.press('Enter');
  await expect(page.locator('#toasts')).toContainText('Diese Spalte wurde bereits von jemand anderem gelöscht.');
  await expect(page.locator(`section[data-column-id="${column}"]`)).toHaveCount(0);
  await expect(page.locator('.column-head h2').first()).toBeFocused();
});

test('Lösch-Commit mit Konflikt: Karte erscheint wieder und wird gemeldet', async ({ page }) => {
  const { id } = await firstCard(page);
  await page.locator(`li[data-task-id="${id}"] h3 a`).click();
  await page.locator('#task-dialog [data-action="delete-task"]').click();
  await expect(page.locator(`li[data-task-id="${id}"]`)).toHaveCount(0);
  await tamper(page, 'tasks', id, { title: 'Doch noch gebraucht' });
  await page.locator('#toasts .toast [data-variant="ghost"]').click();
  await expect(page.locator(`li[data-task-id="${id}"]`)).toContainText('Doch noch gebraucht');
  await expect(page.locator('#toasts')).toContainText('Die Aufgabe wurde nicht gelöscht');
});

async function openContactEdit(page) {
  await page.goto('/contacts');
  await waitReady(page);
  const row = page.locator('a.contact-row').filter({ hasNotText: '(Du)' }).first();
  const id = await row.getAttribute('data-id');
  await row.click();
  await page.locator('.contact-actions').getByRole('button', { name: 'Bearbeiten' }).click();
  await page.locator('#contact-form [name="name"]').fill('Meine Eingabe');
  return id;
}

const contactNotice = (page) => page.locator('#contact-dialog [data-notice="server"]');
const contactSave = (page) => page.locator('#contact-form [type="submit"]').click();

test('Kontakt mit Konflikt: Dialog bleibt offen, kein stilles Überschreiben, nur "Erneut anwenden" überschreibt', async ({ page }) => {
  const id = await openContactEdit(page);
  await tamper(page, 'contacts', id, { phone: '+49 30 111' });
  await contactSave(page);
  await expect(contactNotice(page)).toContainText('Jemand anderes hat diesen Kontakt inzwischen geändert.');
  await expect(page.locator('#contact-form [name="name"]')).toHaveValue('Meine Eingabe');
  await contactSave(page);
  await expect(contactNotice(page)).toContainText('Jemand anderes hat diesen Kontakt inzwischen geändert.');
  await expect(page.locator('#contact-dialog')).toBeVisible();
  await contactNotice(page).getByRole('button', { name: de['conflict.reapply'] }).click();
  await expect(page.locator('#contact-dialog')).toBeHidden();
  await expect(page.locator('#contact-detail-title')).toContainText('Meine Eingabe');
});

test('Fremd gelöschter Kontakt: Speichern meldet im Dialog, Löschen meldet per Toast', async ({ page }) => {
  const id = await openContactEdit(page);
  await tamper(page, 'contacts', id);
  await contactSave(page);
  await expect(contactNotice(page)).toContainText('Dieser Kontakt wurde bereits von jemand anderem gelöscht.');
  await expect(page.locator('#contact-form [name="name"]')).toHaveValue('Meine Eingabe');

  await page.goto('/contacts');
  await waitReady(page);
  const row = page.locator('a.contact-row').filter({ hasNotText: '(Du)' }).first();
  const other = await row.getAttribute('data-id');
  await row.click();
  await tamper(page, 'contacts', other);
  await page.locator('.contact-actions [data-variant="danger"]').click();
  await expect(page.locator('#toasts')).toContainText('Dieser Kontakt wurde bereits von jemand anderem gelöscht.');
  await expect(page.locator(`a.contact-row[data-id="${other}"]`)).toHaveCount(0);
});

test('Archiv: Wiederherstellen und endgültiges Löschen melden Fremdlöschung, Fokus bleibt im Dialog', async ({ page }) => {
  const ids = await page.evaluate(async () => {
    const { repo } = window.joinBoard;
    const tasks = (await repo.tasks.list()).slice(0, 2);
    for (const t of tasks) await repo.tasks.update(t.id, { version: t.version, archived: true });
    return tasks.map((t) => t.id);
  });
  await page.locator('[data-action="open-archive"]').first().click();
  const rows = page.locator('#archive-dialog .archive-row');
  await expect(rows).toHaveCount(2);
  for (const [n, action] of ['restore', 'delete-forever'].entries()) {
    await tamper(page, 'tasks', ids[n]);
    await page.locator(`#archive-dialog [data-task-id="${ids[n]}"] [data-action="${action}"]`).click();
    await expect(rows).toHaveCount(1 - n);
    await expect(page.locator('#archive-dialog [data-notice="server"]')).toContainText('bereits von jemand anderem gelöscht');
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('#archive-dialog'))).toBe(true);
  }
});
