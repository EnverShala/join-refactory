// @ts-check
// Idempotenter Demo-Seed für den Gast (D-07). Nutzt nur die öffentliche Repository-API.
import { seedDefaultColumns } from '../../data/index.js';

/** @param {Date} d @param {number} days lokales YYYY-MM-DD */
function localDate(d, days) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
  const p = (/** @type {number} */ n) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`;
}

/**
 * Befüllt ein leeres Repository mit Spalten, Labels, Kontakten und Tasks.
 * @param {any} repo
 * @param {{ locale?: string, titles: string[], today?: Date }} opts
 * @returns {Promise<boolean>} true, wenn gesät wurde
 */
export async function seedDemo(repo, { locale = 'de', titles, today = new Date() }) {
  if (await repo.meta.get('demoSeeded')) return false;
  if ((await repo.tasks.list()).length > 0 || (await repo.contacts.list()).length > 0) return false;
  const demo = (await import(locale === 'en' ? './demo-en.js' : './demo-de.js')).default;
  await seedDefaultColumns(repo, titles);
  const columns = (await repo.columns.list()).slice().sort((a, b) => (a.order < b.order ? -1 : a.order > b.order ? 1 : 0));
  const labels = [];
  for (const l of demo.labels) labels.push(await repo.labels.create(l));
  const contacts = [];
  for (const c of demo.contacts) contacts.push(await repo.contacts.create(c));
  for (const t of demo.tasks) {
    await repo.tasks.create({
      title: t.title,
      description: t.description,
      columnId: columns[t.columnIndex].id,
      priority: t.priority,
      dueDate: localDate(today, t.dueInDays),
      assigneeIds: t.contactIdx.map((/** @type {number} */ i) => contacts[i].id),
      labelIds: t.labelIdx.map((/** @type {number} */ i) => labels[i].id),
      subtasks: t.subtasks ?? [],
    });
  }
  await repo.meta.set('demoSeeded', true);
  return true;
}
