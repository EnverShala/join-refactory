// @ts-check
import { bootPage } from '../app/boot-page.js';
import { openPageRepository, primeSync } from '../app/page-repo.js';
import { computeStats, greetingKey, nextUp } from '../app/dashboard-stats.js';
import { t, plural, pluralKey, getLocale, fmtDate, fmtNumber } from '../app/i18n.js';
import { dueBadge } from '../board/due-badge.js';
import { h, icon, fxOk } from '../ui/dom.js';
import { readLastExport, readSnooze, snoozeReminder, shouldRemind } from '../app/backup-prefs.js';

/** @param {string} id */
const boardUrl = (id) => `/board?column=${encodeURIComponent(id)}`;

/** @param {string} iso */
const fmtIso = (iso) => fmtDate(new Date(`${iso}T00:00:00`));

/**
 * Sichtbar Zahl und Label (aria-hidden); der Name ist ein Satz mit dem sichtbaren Text (2.5.3).
 * @param {{ href: string, value: string, label: string, name: string, iconName?: string, danger?: boolean }} o
 */
function tile({ href, value, label, name, iconName, danger }) {
  return h('a', { class: 'stat-tile', href },
    h('span', { class: 'stat-value', 'data-danger': danger || null, 'aria-hidden': 'true' }, iconName ? icon(iconName, { size: 24 }) : null, value),
    h('span', { class: 'stat-label', 'aria-hidden': 'true' }, label),
    h('span', { class: 'visually-hidden' }, `${name}, ${t('dashboard.tileHint')}`));
}

const PRIO_ICON = { urgent: 'chevrons-up', medium: 'equal', low: 'chevrons-down' };

/** @param {ReturnType<typeof nextUp>} entries @param {Date} now */
function nextUpSection(entries, now) {
  const body = entries.length
    ? h('ol', { class: 'next-up-list' }, entries.map(({ task, date }) => h('li', {},
      h('a', { class: 'next-up-item', href: `/board?task=${encodeURIComponent(task.id)}` },
        h('span', { class: 'next-up-title' }, task.title),
        h('span', { class: 'next-up-meta' },
          h('span', { class: 'badge', 'data-priority': task.priority },
            icon(PRIO_ICON[/** @type {'urgent'|'medium'|'low'} */ (task.priority)] ?? 'equal', { size: 16 }), t(`priority.${task.priority}`)),
          dueBadge(date, { now, withDate: true }))))))
    : h('div', { class: 'next-up-empty' }, icon('illu-calendar', { size: 64 }),
      h('p', {}, t('dashboard.nextUp.empty')),
      h('a', { class: 'btn', 'data-variant': 'secondary', href: '/board?new=1' }, t('action.createTask')));
  return h('section', { class: 'next-up', 'aria-labelledby': 'next-up-title' },
    h('h2', { id: 'next-up-title' }, t('dashboard.nextUp.title')), body);
}

/** Setzt die Platzhalter einer Übersetzung als Elemente ein. @param {string} text @param {Record<string, Node>} nodes */
const withNodes = (text, nodes) => text.split(/(\{\w+\})/).map((part) => nodes[part] ?? part);

/** @param {ReturnType<typeof computeStats>} s */
function progressSection(s) {
  const { done, total } = s.progress;
  const totalNode = h('span', { 'data-total': '' }, fmtNumber(total));
  if (!s.doneColumnId) {
    return h('section', { class: 'dash-progress' },
      h('p', {}, withNodes(t(pluralKey(getLocale(), 'dashboard.total', total), { n: '{n}' }), { '{n}': totalNode })),
      h('p', { class: 'stat-note' }, t('dashboard.noDoneColumn')));
  }
  const text = t('dashboard.progress', { x: '{x}', y: '{y}' });
  return h('section', { class: 'dash-progress' },
    h('p', { id: 'dash-progress-label' }, withNodes(text, { '{x}': h('span', { 'data-done': '' }, fmtNumber(done)), '{y}': totalNode })),
    h('progress', { value: done, max: Math.max(total, 1), 'aria-labelledby': 'dash-progress-label' }));
}

/** @param {any[]} tasks @param {any[]} columns */
function buildTiles(tasks, columns) {
  const now = new Date();
  const s = computeStats(tasks, columns, now);
  const open = s.total - s.done;
  const nd = s.nextUrgentDeadline;
  const urgent = fmtNumber(s.urgent);
  const overdue = fmtNumber(s.overdue);
  const kpis = h('div', { class: 'stat-kpis' },
    tile({
      href: '/board?priority=urgent',
      value: urgent,
      label: nd ? t('dashboard.urgentLabel', { date: fmtIso(nd.date) }) : t('dashboard.urgentLabelNoDue'),
      name: nd ? t('dashboard.urgent', { n: urgent, date: fmtIso(nd.date) }) : t('dashboard.urgentNoDue', { n: urgent }),
    }),
    tile({
      href: '/board?due=overdue',
      value: overdue,
      label: t('dashboard.overdueLabel'),
      name: t('dashboard.overdue', { n: overdue }),
      iconName: s.overdue > 0 ? 'triangle-alert' : undefined,
      danger: s.overdue > 0,
    }));
  const perColumn = h('div', { class: 'stat-columns' }, s.perColumn.map((c) => {
    const n = fmtNumber(c.count);
    const max = c.wipLimit ? fmtNumber(c.wipLimit) : null;
    const name = plural('dashboard.columnSr', c.count, { column: c.title });
    return tile({
      href: boardUrl(c.id),
      value: max ? `${n} / ${max}` : n,
      label: c.title,
      name: max ? `${name}, ${t('column.wip.text', { n, max })}` : name,
    });
  }));
  const tiles = [nextUpSection(nextUp(tasks, columns, now), now), kpis, progressSection(s), perColumn];
  return { tiles, s, open };
}

bootPage({
  guard: 'protected',
  async onReady({ account }) {
    const stats = /** @type {HTMLElement} */ (document.querySelector('.stats'));
    let fx = null;
    if (fxOk()) import('./dashboard-fx.js').then((m) => { fx = m; m.hover(stats); }, () => {});
    const repo = await openPageRepository(account);
    const sync = await primeSync(repo, 'dashboard');
    const name = account.isGuest ? t('shell.guest') : account.name;
    const named = !!name?.trim();
    const heading = /** @type {HTMLElement} */ (document.getElementById('greeting'));
    const subtitle = /** @type {HTMLElement} */ (document.querySelector('.dashboard-subtitle'));
    const reminder = /** @type {HTMLElement} */ (document.querySelector('[data-export-reminder]'));
    /** @type {{ show: boolean, days: number | null }} */
    let remind = { show: false, days: null };
    function paintReminder() {
      reminder.hidden = !remind.show;
      if (!remind.show) return;
      reminder.querySelector('[data-reminder-text]').textContent = remind.days === null ? t('reminder.never') : t('reminder.days', { n: remind.days });
    }
    reminder.querySelector('[data-action="dismiss-reminder"]')?.addEventListener('click', () => {
      snoozeReminder(localStorage, account.id, new Date());
      remind = { show: false, days: null };
      paintReminder();
      heading.focus();
    });
    document.addEventListener('localechange', paintReminder);

    let first = true;
    async function render() {
      const [tasks, columns] = await Promise.all([repo.tasks.list(), repo.columns.list()]);
      const focusHref = document.activeElement?.closest?.('a.stat-tile, a.next-up-item')?.getAttribute('href');
      heading.textContent = t(greetingKey(new Date(), named), named ? { name } : {});
      const { tiles, s, open } = buildTiles(tasks, columns);
      const empty = s.total === 0;
      // Pro Konto in allen Modi, auch Server-Konten (D-06).
      remind = shouldRemind({ lastExport: readLastExport(localStorage, account.id), snoozedUntil: readSnooze(localStorage, account.id), now: new Date(), taskCount: tasks.length });
      paintReminder();
      subtitle.replaceChildren(plural('dashboard.subtitle', open), ' ', h('span', { 'data-due-today': '' }, s.dueToday ? plural('dashboard.dueToday', s.dueToday) : t('dashboard.dueTodayNone')));
      stats.replaceChildren(...(empty
        ? [h('div', { class: 'empty-state' }, icon('illu-tasks', { size: 64 }),
          h('h2', {}, t('dashboard.empty.heading')),
          h('p', {}, t('dashboard.empty.body')),
          h('a', { class: 'btn', 'data-variant': 'primary', href: '/board?new=1' }, t('action.createTask')))]
        : tiles));
      stats.setAttribute('aria-busy', 'false');
      // Nur erster Aufbau, nur wenn geladen: sonst blenden gemalte Kacheln erneut ein.
      if (first) { first = false; fx?.firstPaint(stats); }
      if (focusHref) /** @type {HTMLElement | null} */ (stats.querySelector(`:is(a.stat-tile, a.next-up-item)[href="${CSS.escape(focusHref)}"]`))?.focus();
    }

    let queued = false;
    repo.addEventListener('change', () => {
      if (queued) return;
      queued = true;
      queueMicrotask(() => { queued = false; render().catch((e) => console.error(e)); });
    });
    await render();
    if (sync) {
      // Nur die Zahlen: keine Hervorhebung (D-08).
      sync.attach({ reloadAll: () => render(), settled: () => Promise.resolve() });
      window.joinSync = sync;
      try {
        const { initSyncStatus } = await import('../app/sync-status.js');
        initSyncStatus({ sync, scope: 'dashboard', root: document });
      } catch (e) {
        console.error(e);
      }
    }
  },
}).catch((err) => console.error(err));
