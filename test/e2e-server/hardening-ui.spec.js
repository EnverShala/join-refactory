/* global document, window */
// Phase 14: E2E-Nachweise D-04/D-05, 13-IN-09, 13-IN-11 (und 13-IN-03) gegen den echten Server.
// Teil Layout: Task-Fuß auf kleinen Viewports und Abstand zwischen Dialog-Hinweis und Inhalt.
import { test, expect } from '@playwright/test';
import de from '../../src/i18n/de.js';
import en from '../../src/i18n/en.js';
import { RUN, CODE, booted, newUserContext, testUser, apiAs } from './helpers.js';

test.describe.configure({ mode: 'serial' });

const BASE = 'http://127.0.0.1:4174';
const FEED = /\/api\/changes\?since=/;
const DESKTOP = { width: 1440, height: 900 };
const SMALL = [{ width: 320, height: 568 }, { width: 375, height: 667 }];
const LANGS = { de, en };

/** @type {Awaited<ReturnType<typeof newUserContext>>} Fremde Änderungen. */
let a;
/** @type {Awaited<ReturnType<typeof newUserContext>>} Geprüfte Seite. */
let b;
/** Angelegte ids: Das Board ist mit den anderen Specs geteilt und wird danach wieder geleert. */
const created = [];

test.beforeAll(async ({ browser }) => {
  [a, b] = await Promise.all([
    newUserContext(browser, BASE, { ...testUser('haerte-a', 'Alma Härte'), code: CODE }),
    newUserContext(browser, BASE, { ...testUser('haerte-b', 'Ben Härte'), code: CODE }),
  ]);
});
test.afterAll(async () => {
  for (const entity of a ? ['tasks', 'columns', 'labels', 'contacts'] : []) {
    for (const record of (await list(`/api/${entity}`)).filter((x) => created.includes(x.id))) {
      await apiAs(a, 'DELETE', `/api/${entity}/${record.id}?version=${record.version}`);
    }
  }
  await Promise.all([a?.context.close(), b?.context.close()]);
});
test.afterEach(async () => {
  await b.context.setOffline(false);
  await b.page.unrouteAll({ behavior: 'ignoreErrors' });
  await b.page.setViewportSize({ width: 1280, height: 800 });
  await b.page.evaluate(() => {
    window.localStorage.removeItem('join.autoRefresh');
    window.localStorage.removeItem('join.lang');
  });
});

const list = async (path) => { const body = await apiAs(a, 'GET', path); return body.data ?? body; };
const columns = async () => (await list('/api/columns')).slice().sort((x, y) => (x.order < y.order ? -1 : 1));
async function record(entity, data) {
  const res = await apiAs(a, 'POST', `/api/${entity}`, data);
  created.push(res.data.id);
  return res.data;
}
const createTask = async (title, extra = {}) => record('tasks', { title, columnId: (await columns())[0].id, ...extra });
const createContact = (tag) => record('contacts', { name: `Hedi ${tag} ${RUN}`, email: `hedi-${tag}-${RUN}@example.de` });

/** B soll von der fremden Änderung erst durch die Antwort auf die eigene Aktion erfahren. */
const muteFeed = () => b.page.route(FEED, (route) => route.abort());

async function open(path) {
  await b.page.goto(path);
  await booted(b.page);
}

const taskDialog = () => b.page.locator('#task-dialog');
const contactDialog = () => b.page.locator('#contact-dialog');
const deleteDialog = () => b.page.locator('#contact-delete-dialog');
const notice = (dialog) => dialog.locator('[data-notice="server"]');

async function editContact(id) {
  await open(`/contacts?contact=${id}`);
  await b.page.locator('#contact-detail [data-action="edit"]').click();
  await expect(contactDialog().locator('#c-name')).toBeFocused();
}

async function openColumnDialog(id, name) {
  await b.page.locator(`[data-column-menu="${id}"]`).click();
  await b.page.locator(`section.column[data-column-id="${id}"] [data-column-action="${name}"]`).click();
}

/** Abstand zwischen Unterkante des Hinweises und erstem sichtbaren Inhalt in .dialog-body. */
const noticeGap = (dialog) => dialog.evaluate((host) => {
  host.scrollTop = 0;
  const box = host.querySelector('[data-notice="server"]');
  const first = [...host.querySelectorAll('.dialog-body > *')].find((el) => el !== box && el.checkVisibility() && el.getBoundingClientRect().height > 0);
  return first.getBoundingClientRect().top - box.getBoundingClientRect().bottom;
});

async function expectGap16(dialog, label) {
  await expect(notice(dialog).locator('.notice-title')).toBeVisible();
  await expect.poll(async () => Math.abs(await noticeGap(dialog) - 16), { message: `Abstand ${label}` }).toBeLessThanOrEqual(1);
}

/** Kein Button-Inhalt läuft über, der Fuß ist höchstens 72 px hoch, Deko-Icons sind aus (D-04). */
async function expectTaskFooter(dialog, dict, done) {
  const footer = dialog.locator('.dialog-footer');
  await expect(footer.locator('[data-action="edit-task"]')).toHaveText(dict['task.edit']);
  const m = await footer.evaluate((el) => ({
    height: el.offsetHeight,
    buttons: [...el.querySelectorAll(':scope > .btn')].map((btn) => ({
      action: btn.getAttribute('data-action'), scrollWidth: btn.scrollWidth, clientWidth: btn.clientWidth,
    })),
  }));
  expect(m.buttons).toHaveLength(done ? 4 : 3);
  expect(m.height, JSON.stringify(m)).toBeLessThanOrEqual(72);
  for (const btn of m.buttons) expect(btn.scrollWidth, `${btn.action} läuft über`).toBeLessThanOrEqual(btn.clientWidth);
  for (const action of ['edit-task', 'move-task']) await expect(footer.locator(`[data-action="${action}"] svg`)).toBeHidden();
  for (const action of done ? ['delete-task', 'archive-task'] : ['delete-task']) {
    const box = await footer.locator(`[data-action="${action}"]`).boundingBox();
    expect(box.width, action).toBeGreaterThanOrEqual(44);
    expect(box.height, action).toBeGreaterThanOrEqual(44);
  }
}

for (const viewport of SMALL) {
  for (const [lang, dict] of Object.entries(LANGS)) {
    test(`Task-Fuß ${viewport.width}×${viewport.height} ${lang}: kein Überlauf, höchstens 72 px`, async () => {
      await open('/board');
      await b.page.evaluate((value) => window.localStorage.setItem('join.lang', value), lang);
      await b.page.setViewportSize(viewport);
      const done = (await columns()).find((c) => c.isDone);
      const title = `Ein sehr langer Aufgabentitel für die Messung am Fuß ${viewport.width} ${lang} ${RUN}`;
      for (const isDone of [false, true]) {
        const task = await createTask(title, isDone ? { columnId: done.id } : {});
        await open(`/board?task=${task.id}`);
        await expectTaskFooter(taskDialog(), dict, isDone);
      }
    });
  }
}

for (const viewport of [SMALL[1], DESKTOP]) {
  test(`Kontakt-Konflikt-Dialog ${viewport.width}×${viewport.height}: 16 px zwischen Hinweis und Inhalt`, async () => {
    await b.page.setViewportSize(viewport);
    await muteFeed();
    const contact = await createContact(`abstand-${viewport.width}`);
    await editContact(contact.id);
    await contactDialog().locator('#c-name').fill('Meine Eingabe');
    await apiAs(a, 'PATCH', `/api/contacts/${contact.id}`, { name: `Fremd ${viewport.width} ${RUN}`, version: contact.version });
    await contactDialog().locator('[type="submit"]').click();
    await expectGap16(contactDialog(), 'Kontakt');
  });

  test(`Spalten-Dialog ${viewport.width}×${viewport.height}: 16 px zwischen Hinweis und Inhalt`, async () => {
    await b.page.setViewportSize(viewport);
    await muteFeed();
    const column = await record('columns', { title: `Abstand ${viewport.width} ${RUN}` });
    await open('/board');
    await openColumnDialog(column.id, 'rename');
    const dialog = b.page.locator('#column-rename-dialog');
    await dialog.locator('#column-rename-input').fill(`Von B ${viewport.width} ${RUN}`);
    await apiAs(a, 'PATCH', `/api/columns/${column.id}`, { title: `Von A ${viewport.width} ${RUN}`, version: column.version });
    await dialog.locator('[type="submit"]').click();
    await expectGap16(dialog, 'Spalte');
  });
}
