/* global document, getComputedStyle */
// Dialoge auf kleinen Viewports (D-21, D-22; Überträge a und b aus Phase 12): Fokusfeld bleibt sichtbar,
// der Fuß bleibt kompakt und ein Fremd-Hinweis verschiebt das fokussierte Feld nicht.
import { test, expect } from '@playwright/test';
import de from '../../src/i18n/de.js';
import { RUN, CODE, booted, newUserContext, testUser, apiAs, triggerPoll } from './helpers.js';

test.describe.configure({ mode: 'serial' });

const BASE = 'http://127.0.0.1:4174';
const FEED = /\/api\/changes\?since=/;
const SMALL = [{ width: 320, height: 568 }, { width: 375, height: 667 }];
const DESKTOP = { width: 1280, height: 720 };
const LONG = 'Eine längere Beschreibung, damit der Dialog scrollt.\n'.repeat(8);

/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let a;
/** @type {Awaited<ReturnType<typeof newUserContext>>} */
let b;
/** Angelegte ids: Das Board ist mit den anderen Specs geteilt und wird danach wieder geleert. */
const created = [];

test.beforeAll(async ({ browser }) => {
  [a, b] = await Promise.all([
    newUserContext(browser, BASE, { ...testUser('klein-a', 'Alma Klein'), code: CODE }),
    newUserContext(browser, BASE, { ...testUser('klein-b', 'Ben Klein'), code: CODE }),
  ]);
});
test.afterAll(async () => {
  for (const entity of a ? ['tasks', 'columns', 'contacts'] : []) {
    for (const record of (await list(`/api/${entity}`)).filter((x) => created.includes(x.id))) {
      await apiAs(a, 'DELETE', `/api/${entity}/${record.id}?version=${record.version}`);
    }
  }
  await Promise.all([a?.context.close(), b?.context.close()]);
});
test.afterEach(async () => {
  await b.page.unrouteAll({ behavior: 'ignoreErrors' });
  await b.page.setViewportSize({ width: 1280, height: 800 });
});

const list = async (path) => { const body = await apiAs(a, 'GET', path); return body.data ?? body; };
const columns = async () => (await list('/api/columns')).slice().sort((x, y) => (x.order < y.order ? -1 : 1));
async function createTask(title, extra = {}) {
  const { data } = await apiAs(a, 'POST', '/api/tasks', { title, columnId: (await columns())[0].id, ...extra });
  created.push(data.id);
  return data;
}
async function createContact(tag) {
  const { data } = await apiAs(a, 'POST', '/api/contacts', { name: `Dora ${tag} ${RUN}`, email: `dora-${tag}-${RUN}@example.de` });
  created.push(data.id);
  return data;
}

async function open(path) {
  await b.page.goto(path);
  await booted(b.page);
}

const taskDialog = () => b.page.locator('#task-dialog');
const contactDialog = () => b.page.locator('#contact-dialog');
const notice = (dialog) => dialog.locator('[data-notice="server"]');

async function editTask(id) {
  await open(`/board?task=${id}`);
  await taskDialog().locator('[data-action="edit-task"]').click();
  await expect(taskDialog().locator('#title')).toBeFocused();
}

async function editContact(id) {
  await open(`/contacts?contact=${id}`);
  await b.page.locator('#contact-detail [data-action="edit"]').click();
  await expect(contactDialog().locator('#c-name')).toBeFocused();
}

/** Die Feldmitte gehört dem Feld, nicht dem Fuß oder dem Hinweis. */
async function expectReachable(field) {
  await field.focus();
  await expect(field).toBeFocused();
  await expect(field).toBeInViewport();
  const box = await field.boundingBox();
  const hit = await field.evaluate((el, [x, y]) => el.contains(document.elementFromPoint(x, y)),
    [box.x + box.width / 2, box.y + box.height / 2]);
  expect(hit, 'elementFromPoint in der Feldmitte').toBe(true);
}

/** Fuß höchstens 72 px, Ziele mindestens 24 px, kein Überlauf (Dialog, Seite, Beschriftungen). */
async function expectCompactFooter(dialog) {
  const footer = dialog.locator('.dialog-footer');
  await expect(footer).toBeVisible();
  const m = await footer.evaluate((el) => {
    const host = el.closest('dialog');
    const root = document.documentElement;
    return {
      height: el.offsetHeight,
      buttons: [...el.querySelectorAll(':scope > .btn')].map((btn) => ({
        name: btn.textContent.trim(), height: btn.offsetHeight, width: btn.offsetWidth,
        overflow: Math.max(btn.scrollWidth - btn.clientWidth, btn.scrollHeight - btn.clientHeight),
      })),
      pageOverflow: root.scrollWidth - root.clientWidth,
      dialogOverflow: host.scrollWidth - host.clientWidth,
      background: getComputedStyle(el).backgroundColor,
    };
  });
  expect(m.height, JSON.stringify(m)).toBeLessThanOrEqual(72);
  for (const btn of m.buttons) {
    expect(btn.height, btn.name).toBeGreaterThanOrEqual(24);
    expect(btn.width, btn.name).toBeGreaterThanOrEqual(24);
    expect(btn.overflow, `${btn.name} läuft über`).toBeLessThanOrEqual(1);
  }
  expect(m.pageOverflow).toBeLessThanOrEqual(0);
  expect(m.dialogOverflow, JSON.stringify(m)).toBeLessThanOrEqual(0);
  expect(m.background).not.toBe('rgba(0, 0, 0, 0)');
}

/** Unter 400 px: 44×44-Icon-Button mit gezeichnetem Icon, Text bleibt zugänglicher Name. */
async function expectIconDelete(dialog) {
  const del = dialog.locator('[data-action="delete-task"]');
  const box = await del.boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect((await del.locator('svg').boundingBox()).width).toBeGreaterThan(0);
  // getBBox des <use> ist nur > 0, wenn das Symbol aus dem Sprite wirklich geladen wurde.
  await expect.poll(() => del.locator('svg use').evaluate((use) => use.getBBox().width)).toBeGreaterThan(0);
  const label = await del.locator('.task-delete-label').evaluate((el) => ({ width: el.offsetWidth, clip: getComputedStyle(el).clipPath }));
  expect(label).toEqual({ width: 1, clip: 'inset(50%)' });
  await expect(dialog.getByRole('button', { name: de['task.delete'], exact: true })).toHaveCount(1);
}

for (const viewport of SMALL) {
  test(`${viewport.width}×${viewport.height}: Konflikt-Hinweis verdeckt Titel und Beschreibung nicht`, async () => {
    await b.page.setViewportSize(viewport);
    await b.page.route(FEED, (route) => route.abort());
    const task = await createTask(`Klein Konflikt ${viewport.width} ${RUN}`, { description: LONG });
    await editTask(task.id);
    await taskDialog().locator('#title').fill('Meine Eingabe');
    await apiAs(a, 'PATCH', `/api/tasks/${task.id}`, { title: `Fremd ${viewport.width} ${RUN}`, version: task.version });
    await taskDialog().locator('[type="submit"]').click();

    const box = notice(taskDialog());
    await expect(box.locator('.notice-title')).toBeFocused();
    await expect(box).toBeInViewport();
    expect(await box.evaluate((el) => getComputedStyle(el).position)).toBe('static');

    const title = taskDialog().locator('#title');
    const description = taskDialog().locator('#description');
    // Jeweils von der ungünstigsten Scrolllage aus.
    await taskDialog().evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await expectReachable(title);
    await taskDialog().evaluate((el) => { el.scrollTop = 0; });
    await expectReachable(description);
    await expectReachable(title);
  });
}

test('320×568: Fuß im Task-Dialog (neu, ansehen, bearbeiten) ist kompakt, Löschen ist ein Icon-Button', async () => {
  await b.page.setViewportSize(SMALL[0]);
  await open('/board?new=1');
  await expect(taskDialog().locator('#title')).toBeFocused();
  await expectCompactFooter(taskDialog());

  const task = await createTask(`Klein Fuß ${RUN}`);
  await open(`/board?task=${task.id}`);
  await expectCompactFooter(taskDialog());
  await expectIconDelete(taskDialog());

  await taskDialog().locator('[data-action="edit-task"]').click();
  await expect(taskDialog().locator('#title')).toBeFocused();
  await expectCompactFooter(taskDialog());
  await expectIconDelete(taskDialog());
});

test('320×568: auch mit vier Aktionen (Erledigt-Spalte) bleibt der Fuß kompakt', async () => {
  await b.page.setViewportSize(SMALL[0]);
  const done = (await columns()).find((c) => c.isDone);
  const task = await createTask(`Klein erledigt ${RUN}`, { columnId: done.id });
  await open(`/board?task=${task.id}`);
  const archive = taskDialog().getByRole('button', { name: de['archive.action'], exact: true });
  await expect(archive).toBeVisible();
  await expectCompactFooter(taskDialog());
  expect((await archive.boundingBox()).width).toBeGreaterThanOrEqual(44);
  expect((await archive.locator('svg').boundingBox()).width).toBeGreaterThan(0);
  await expectIconDelete(taskDialog());
});

// Der Import-Dialog ist im Server-Modus noch ausgeblendet; er nutzt denselben .dialog-footer.
test('320×568: Fuß im Kontakt-Dialog (bearbeiten und neu) ist kompakt', async () => {
  await b.page.setViewportSize(SMALL[0]);
  const contact = await createContact('fuss');
  await editContact(contact.id);
  await expectCompactFooter(contactDialog());

  await open('/contacts');
  await b.page.locator('#contact-new').click();
  await expectCompactFooter(contactDialog());
});

/**
 * Fremde Änderung bei fokussiertem Feld: Position bleibt (höchstens 4 px), ein Hinweis mit beiden Sätzen.
 * Ausnahme (Review WR-04): Reicht der Platz über dem Dialog nicht, liegt seine Oberkante genau 8 px unter dem
 * Viewport-Rand an; Kopf und Schließen-Button bleiben sichtbar, ein Restversatz ist dann zulässig.
 * @param {{ clampAllowed?: boolean }} [opts] clampAllowed: false verlangt den vollen Ausgleich ohne Begrenzung
 */
async function expectNoJump(dialog, field, textKey, change, { clampAllowed = true } = {}) {
  await field.focus();
  await b.page.keyboard.press('End');
  await b.page.keyboard.type(' x');
  const before = (await field.boundingBox()).y;
  await change();
  await triggerPoll(b.page);
  const box = notice(dialog);
  await expect(box).toContainText(de[textKey]);
  await expect(box).toContainText(de['sync.dialog.discardHint']);
  await expect(box).toHaveAttribute('role', 'status');
  await expect(box).toHaveCount(1);
  await expect(field).toBeFocused();
  const after = (await field.boundingBox()).y;
  const top = (await dialog.boundingBox()).y;
  expect(top, 'Dialogkopf bleibt im Viewport').toBeGreaterThanOrEqual(0);
  if (clampAllowed && Math.abs(after - before) > 4) {
    expect(top, `Versatz ${before} -> ${after} nur an der 8-px-Grenze zulässig`).toBeGreaterThanOrEqual(7.5);
    expect(top, `Versatz ${before} -> ${after} nur an der 8-px-Grenze zulässig`).toBeLessThanOrEqual(8.5);
    return;
  }
  expect(Math.abs(after - before), `Versatz ${before} -> ${after}`).toBeLessThanOrEqual(4);
}

// Genug Platz über dem Dialog: der Ausgleich über --notice-shift muss voll greifen, ohne Begrenzung (D-22).
test('1280×900: Fremd-Hinweis im Kontakt-Dialog verschiebt das Telefonfeld nicht (voller Ausgleich)', async () => {
  await b.page.setViewportSize({ width: 1280, height: 900 });
  const contact = await createContact('versatz-900');
  await editContact(contact.id);
  await expectNoJump(contactDialog(), contactDialog().locator('#c-phone'), 'sync.dialog.changedContact',
    () => apiAs(a, 'PATCH', `/api/contacts/${contact.id}`, { name: `Versatz fremd 900 ${RUN}`, version: contact.version }),
    { clampAllowed: false });
});

for (const viewport of [DESKTOP, SMALL[1]]) {
  const label = `${viewport.width}×${viewport.height}`;

  test(`${label}: Fremd-Hinweis im Task-Dialog verschiebt das Beschreibungsfeld nicht`, async () => {
    await b.page.setViewportSize(viewport);
    const task = await createTask(`Versatz ${label} ${RUN}`, { description: 'Kurz.' });
    await editTask(task.id);
    await expectNoJump(taskDialog(), taskDialog().locator('#description'), 'sync.dialog.changedTask',
      () => apiAs(a, 'PATCH', `/api/tasks/${task.id}`, { title: `Versatz fremd ${label} ${RUN}`, version: task.version }));
  });

  // Der kurze Kontakt-Dialog scrollt am Desktop nicht: hier wirkt der Ausgleich über --notice-shift.
  test(`${label}: Fremd-Hinweis im Kontakt-Dialog verschiebt das Telefonfeld nicht`, async () => {
    await b.page.setViewportSize(viewport);
    const contact = await createContact(`versatz-${viewport.width}`);
    await editContact(contact.id);
    await expectNoJump(contactDialog(), contactDialog().locator('#c-phone'), 'sync.dialog.changedContact',
      () => apiAs(a, 'PATCH', `/api/contacts/${contact.id}`, { name: `Versatz fremd ${label} ${RUN}`, version: contact.version }));
  });
}
