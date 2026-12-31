// Quick 261230-wa5: Reflow-Blocker aus dem UI-Review von Phase 14 (1.4.10).
import { test, expect } from '@playwright/test';
import { asGuestSession, clearAll, gotoReady, guestBoard, waitReady } from './helpers.js';

const LONG_NAME = `IMG_20261230_101532_HDR_PORTRAIT_edited_${'x'.repeat(40)}.json`;

/** Dialog und Seite laufen nicht in die Breite. */
async function expectNoOverflow(page, dialog) {
  const m = await dialog.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth, page: document.documentElement.scrollWidth }));
  expect(m.scroll, JSON.stringify(m)).toBeLessThanOrEqual(m.client);
  expect(m.page, JSON.stringify(m)).toBeLessThanOrEqual(320);
}

test('Import-Dialog 320 px: langer Dateiname bricht um', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await asGuestSession(page);
  await gotoReady(page, '/settings#daten');
  await page.locator('[data-action="import"]').click();
  const dialog = page.locator('#import-dialog');
  await expect(dialog).toBeVisible();
  await dialog.locator('#import-file').setInputFiles({ name: LONG_NAME, mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(dialog.locator('.import-error')).toBeVisible();
  await expectNoOverflow(page, dialog);
  // Schlimmster Fall: derselbe Name in Fehlerbox und Statuszeile.
  await page.evaluate((name) => {
    for (const selector of ['[data-import-error]', '[data-import-summary]']) {
      const el = document.querySelector(selector);
      el.textContent = name;
      el.hidden = false;
    }
  }, LONG_NAME);
  await expectNoOverflow(page, dialog);
});

test('Dialog-Hinweis 320 px: lange Namen brechen um', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await asGuestSession(page);
  await gotoReady(page, '/board');
  // Den Hinweis gibt es nur im Servermodus; hier dieselbe Struktur in einem echten Dialog.
  await page.evaluate(() => {
    const el = (tag, className, text) => {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (text) node.textContent = text;
      return node;
    };
    const name = `${'W'.repeat(24)}${'ohneLeerzeichen'.repeat(2)}`;
    const dialog = el('dialog', 'dialog');
    dialog.id = 'reflow-probe';
    const notice = el('div', 'inline-notice dialog-notice');
    const actions = el('div', 'notice-actions');
    for (const label of ['Meine Änderung erneut anwenden', 'Aktuellen Stand laden']) {
      const button = el('button', 'btn', label);
      button.type = 'button';
      button.dataset.variant = 'secondary';
      actions.append(button);
    }
    notice.append(el('h3', 'notice-title', name), el('p', '', `Das Label „${name}“ wurde inzwischen geändert.`), actions);
    const header = el('div', 'dialog-header');
    header.append(el('h2', '', 'Labels'));
    dialog.append(header, notice, el('div', 'dialog-body', 'Inhalt'));
    document.body.append(dialog);
    dialog.showModal();
  });
  const dialog = page.locator('#reflow-probe');
  await expect(dialog).toBeVisible();
  await expectNoOverflow(page, dialog);
  await dialog.evaluate((el) => el.remove());
});

for (const [lang, widths] of [['de', [320, 375, 401, 414, 430, 480, 540]], ['en', [430]]]) {
  test(`Task-Fuß Erledigt-Spalte ${lang}: kein Überlauf bei ${widths.join(', ')} px`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/login');
    await clearAll(page);
    await guestBoard(page);
    await page.evaluate((value) => localStorage.setItem('join.lang', value), lang);
    await page.reload();
    await waitReady(page);
    await page.locator('section.column:has(.done-mark) .card-task .card-title a').first().click();
    const footer = page.locator('dialog.task-dialog .task-footer');
    await expect(footer.locator('[data-action="archive-task"]')).toBeVisible();
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 });
      const m = await footer.evaluate((el) => ({
        footer: [el.scrollWidth, el.clientWidth],
        buttons: [...el.querySelectorAll(':scope > .btn')].map((b) => [b.dataset.action, b.scrollWidth, b.clientWidth]),
      }));
      const info = `${width}px ${JSON.stringify(m)}`;
      expect(m.buttons, info).toHaveLength(4);
      expect(m.footer[0], info).toBeLessThanOrEqual(m.footer[1]);
      for (const [action, scroll, client] of m.buttons) expect(scroll, `${action} ${info}`).toBeLessThanOrEqual(client);
    }
  });
}

test('Labels 320 px: ein langer Name ohne Leerzeichen läuft weder im Dialog noch in der Auswahl über', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/login');
  await clearAll(page);
  await guestBoard(page);
  await page.locator('.board-toolbar [data-action="manage-labels"]').click();
  const labels = page.locator('#labels-dialog');
  await labels.locator('#label-new-name').fill('W'.repeat(24));
  await labels.locator('#label-new-name').press('Enter');
  await expect(labels.locator('.label-row .label-pill', { hasText: 'W'.repeat(24) })).toBeVisible();
  await expectNoOverflow(page, labels);

  await page.goto('/board?new=1');
  await waitReady(page);
  const task = page.locator('#task-dialog');
  await expect(task.locator('.choice-chip', { hasText: 'W'.repeat(24) })).toBeVisible();
  await expectNoOverflow(page, task);
});
