// Team-Identität gegen den echten Server (ACC-01, D-01 bis D-05): eigener Kontakt je Konto, „(Du)“ je
// Nutzer, Hinweise bei Konto-Kontakten und Namensabgleich. Konto-Kontakte bleiben im geteilten Board.
import { test, expect } from '@playwright/test';
import de from '../../src/i18n/de.js';
import { RUN, CODE, booted, newUserContext, testUser, apiAs, triggerPoll } from './helpers.js';

test.describe.configure({ mode: 'serial' });

const BASE = 'http://127.0.0.1:4174';
const userA = { ...testUser('konto-a', 'Alma Konto'), code: CODE };
const userB = { ...testUser('konto-b', 'Bea Konto'), code: CODE };
const userC = { ...testUser('konto-c', 'Cora Konto'), code: CODE };

/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let a;
/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let b;
/** @type {Awaited<ReturnType<typeof newUserContext>> | undefined} */
let c;
/** Von der Spec angelegte Kontakte und Aufgaben (keine Konto-Kontakte). */
const created = [];

test.beforeAll(async ({ browser }) => {
  [a, b] = await Promise.all([newUserContext(browser, BASE, userA), newUserContext(browser, BASE, userB)]);
});
test.afterAll(async () => {
  for (const entity of a ? ['tasks', 'contacts'] : []) {
    for (const record of (await list(`/api/${entity}`)).filter((x) => created.includes(x.id))) {
      await apiAs(a, 'DELETE', `/api/${entity}/${record.id}?version=${record.version}`);
    }
  }
  await Promise.all([a?.context.close(), b?.context.close(), c?.context.close()]);
});

const list = async (path) => { const body = await apiAs(a, 'GET', path); return body.data ?? body; };
const contactId = async (user) => (await apiAs(user, 'GET', '/api/auth/me')).user.contactId;
const row = (page, id) => page.locator(`.contact-list a.contact-row[data-id="${id}"]`);
const detail = (page) => page.locator('#contact-detail');

async function openContact(page, id) {
  await page.goto(`/contacts?contact=${id}`);
  await booted(page);
  await expect(detail(page).locator('[data-action="edit"]')).toBeVisible();
}

test('Registrierung legt den eigenen Kontakt an, ein gleichnamiger E-Mail-Kontakt bleibt unberührt (D-01, D-02)', async ({ browser }) => {
  const { data: old } = await apiAs(a, 'POST', '/api/contacts', { name: `Cora Alt ${RUN}`, email: userC.email });
  created.push(old.id);
  c = await newUserContext(browser, BASE, userC);
  const own = await contactId(c);
  expect(own).not.toBe(old.id);

  await c.page.goto('/contacts');
  await booted(c.page);
  await expect(c.page.locator('.contact-list a.contact-row', { hasText: userC.email })).toHaveCount(2);
  await expect(row(c.page, own).locator('.contact-name')).toHaveText(`${userC.name} ${de['contacts.you']}`);
  await expect(row(c.page, own).locator('.avatar')).toHaveText('CK');
  await expect(row(c.page, own).locator('.avatar')).toBeVisible();
  await expect(row(c.page, old.id).locator('.contact-name')).toHaveText(old.name);

  const stored = (await list('/api/contacts')).find((x) => x.id === old.id);
  expect([stored.name, stored.version]).toEqual([old.name, old.version]);
});

test('Der eigene Kontakt ist im Task-Dialog sofort zuweisbar und mit „(Du)“ markiert (D-03)', async () => {
  const own = await contactId(c);
  const title = `Konto Aufgabe ${RUN}`;
  await c.page.goto('/board');
  await booted(c.page);
  await c.page.locator('[data-action="new-task"]').first().click();
  const dialog = c.page.locator('#task-dialog');
  const box = dialog.locator(`input[name="assigneeIds"][value="${own}"]`);
  const label = dialog.locator('label', { has: c.page.locator(`input[value="${own}"]`) });
  await expect(label).toContainText(`${userC.name} ${de['task.you']}`);
  await expect(label.locator('.avatar')).toHaveText('CK');

  await dialog.locator('#title').fill(title);
  await box.check();
  const posted = c.page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/api/tasks'));
  await dialog.locator('[type="submit"]').click();
  expect((await posted).ok()).toBe(true);
  const task = (await list('/api/tasks')).find((x) => x.title === title);
  created.push(task.id);
  expect(task.assigneeIds).toEqual([own]);
  await expect(c.page.locator(`[data-task-id="${task.id}"] .avatar-stack .avatar`)).toHaveText(['CK']);
});

test('„(Du)“ nur beim eigenen Kontakt; Konto-Kontakte ohne Löschen-Button (D-04, D-05)', async () => {
  const [ownA, ownB] = await Promise.all([contactId(a), contactId(b)]);
  expect(ownA).not.toBe(ownB);

  await openContact(a.page, ownB);
  await expect(a.page.locator('.contact-list .contact-name', { hasText: de['contacts.you'] })).toHaveCount(1);
  await expect(row(a.page, ownA).locator('.contact-name')).toHaveText(`${userA.name} ${de['contacts.you']}`);
  await expect(row(a.page, ownB).locator('.contact-name')).toHaveText(userB.name);
  await expect(detail(a.page)).toContainText(de['contacts.linkedNote'].replace('{name}', userB.name));
  await expect(detail(a.page).locator('[data-action="delete"]')).toHaveCount(0);

  await openContact(a.page, ownA);
  await expect(detail(a.page)).toContainText(de['contacts.selfNoteServer']);
  await expect(detail(a.page).getByRole('link', { name: de['contacts.selfNoteLink'] })).toHaveAttribute('href', '/settings#daten');
  await expect(detail(a.page).locator('[data-action="delete"]')).toHaveCount(0);

  await openContact(b.page, ownB);
  await expect(b.page.locator('.contact-list .contact-name', { hasText: de['contacts.you'] })).toHaveCount(1);
  await expect(row(b.page, ownB).locator('.contact-name')).toHaveText(`${userB.name} ${de['contacts.you']}`);
});

test('Umbenennung im Konto erscheint beim anderen Nutzer nach dem Poll (D-05)', async () => {
  const ownB = await contactId(b);
  const name = 'Bea Umbenannt';
  await openContact(a.page, ownB);
  await apiAs(b, 'PATCH', '/api/auth/me', { name });
  await triggerPoll(a.page);
  await expect(row(a.page, ownB).locator('.contact-name')).toHaveText(name);
  await expect(row(a.page, ownB).locator('.avatar')).toHaveText('BU');
  await expect(detail(a.page).locator('#contact-detail-title')).toHaveText(name);
  await expect(detail(a.page)).toContainText(de['contacts.linkedNote'].replace('{name}', name));
});

test('Umbenennen des eigenen Kontakts gleicht den Kontonamen ohne zweiten Aufruf ab (Review WR-01)', async () => {
  const own = await contactId(b);
  const name = `Bea Neu ${RUN}`.slice(0, 60);
  const renames = [];
  b.page.on('request', (r) => { if (r.method() === 'PATCH' && r.url().endsWith('/api/auth/me')) renames.push(r); });
  await openContact(b.page, own);
  await detail(b.page).locator('[data-action="edit"]').click();
  const dialog = b.page.locator('#contact-dialog');
  await dialog.locator('#c-name').fill(name);
  const saved = b.page.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().endsWith(`/api/contacts/${own}`));
  await dialog.locator('[type="submit"]').click();
  expect((await saved).ok()).toBe(true);
  await expect(dialog).toBeHidden();
  await expect(b.page.locator('#toasts .toast p')).toHaveText(de['toast.contactSaved']);
  expect(renames).toHaveLength(0);
  expect((await apiAs(b, 'GET', '/api/auth/me')).user.name).toBe(name);
});

test('Eigener Kontakt bleibt speicherbar, wenn ein älterer Kontakt dieselbe E-Mail trägt (Review CR-01)', async () => {
  const own = await contactId(c);
  const name = `Cora Neu ${RUN}`.slice(0, 60);
  await openContact(c.page, own);
  await detail(c.page).locator('[data-action="edit"]').click();
  const dialog = c.page.locator('#contact-dialog');
  await expect(dialog.locator('#c-email')).toHaveValue(userC.email);
  await dialog.locator('#c-name').fill(name);
  const saved = c.page.waitForResponse((r) => r.request().method() === 'PATCH' && r.url().endsWith(`/api/contacts/${own}`));
  await dialog.locator('[type="submit"]').click();
  expect((await saved).ok()).toBe(true);
  await expect(dialog).toBeHidden();
  await expect(c.page.locator('#toasts .toast p')).toHaveText(de['toast.contactSaved']);
  expect((await apiAs(c, 'GET', '/api/auth/me')).user.name).toBe(name);
  await expect(c.page.locator('.contact-list a.contact-row', { hasText: userC.email })).toHaveCount(2);
});

test('Der Server verweigert das Löschen eines Konto-Kontakts mit CONTACT_LINKED (D-05)', async () => {
  const ownB = await contactId(b);
  const before = (await list('/api/contacts')).find((x) => x.id === ownB);
  const res = await a.page.request.delete(`${BASE}/api/contacts/${ownB}?version=${before.version}`, {
    headers: { origin: BASE, 'x-join-instance': crypto.randomUUID() },
    data: {},
  });
  expect(res.status()).toBe(409);
  expect((await res.json()).error.code).toBe('CONTACT_LINKED');
  expect((await list('/api/contacts')).some((x) => x.id === ownB)).toBe(true);
});
