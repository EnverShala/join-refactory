// @ts-check
import { bootPage } from '../app/boot-page.js';
import { openPageRepository, primeSync } from '../app/page-repo.js';
import { computeStats, greetingKey } from '../app/dashboard-stats.js';
import { t, plural, fmtDate, fmtNumber } from '../app/i18n.js';
import { h, icon } from '../ui/dom.js';
import { readLastExport, readSnooze, snoozeReminder, shouldRemind } from '../app/backup-prefs.js';

/** @param {string} id */
const boardUrl = (id) => `/board?column=${encodeURIComponent(id)}`;

/**
 * @param {{ href?: string | null, wide?: boolean, value: string, label: string, iconName?: string, danger?: boolean, note?: string }} o
 */
function tile({ href, wide, value, label, iconName, danger, note }) {
  const kids = [
    h('span', { class: 'stat-value', 'data-danger': danger || null }, iconName ? icon(iconName, { size: 24 }) : null, value),
    h('span', { class: 'stat-label' }, label),
    note ? h('span', { class: 'stat-note' }, note) : null,
  ];
  if (!href) return h('div', { class: 'stat-tile' }, ...kids);
  // Sichtbarer Text bleibt Teil des Namens (2.5.3), der Hinweis kommt als verborgener Zusatz.
  return h('a', { class: 'stat-tile', href, 'data-wide': wide || null }, ...kids, h('span', { class: 'visually-hidden' }, `, ${t('dashboard.tileHint')}`));
}

/** @param {any[]} tasks @param {any[]} columns */
function buildTiles(tasks, columns) {
  const now = new Date();
  const s = computeStats(tasks, columns, now);
  const open = s.total - s.done;
  /** @type {HTMLElement[]} */
  const tiles = [];
  const nd = s.nextUrgentDeadline;
  tiles.push(tile({
    href: '/board?priority=urgent',
    wide: true,
    value: fmtNumber(s.urgent),
    label: nd ? t('dashboard.urgent', { n: fmtNumber(s.urgent), date: fmtDate(new Date(`${nd.date}T00:00:00`)) }) : t('dashboard.urgentNoDue', { n: fmtNumber(s.urgent) }),
  }));
  tiles.push(tile({
    href: '/board?due=overdue',
    value: fmtNumber(s.overdue),
    label: t('dashboard.overdue', { n: fmtNumber(s.overdue) }),
    iconName: s.overdue > 0 ? 'triangle-alert' : undefined,
    danger: s.overdue > 0,
  }));
  tiles.push(tile({ href: '/board', value: fmtNumber(s.total), label: plural('dashboard.total', s.total) }));
  tiles.push(tile({
    href: s.doneColumnId ? boardUrl(s.doneColumnId) : null,
    value: fmtNumber(s.done),
    label: t('dashboard.done', { n: fmtNumber(s.done) }),
    note: s.doneColumnId ? undefined : t('dashboard.noDoneColumn'),
  }));
  if (nd) {
    tiles.push(tile({
      href: `/board?task=${encodeURIComponent(nd.task.id)}`,
      value: fmtDate(new Date(`${nd.date}T00:00:00`)),
      label: nd.task.title,
    }));
  }
  for (const c of s.perColumn) {
    tiles.push(tile({
      href: boardUrl(c.id),
      value: c.wipLimit ? `${fmtNumber(c.count)} / ${fmtNumber(c.wipLimit)}` : fmtNumber(c.count),
      label: t('dashboard.column', { n: fmtNumber(c.count), column: c.title }),
    }));
  }
  return { tiles, s, open };
}

bootPage({
  guard: 'protected',
  async onReady({ account }) {
    const repo = await openPageRepository(account);
    const sync = await primeSync(repo, 'dashboard');
    const name = account.isGuest ? t('shell.guest') : account.name;
    const heading = /** @type {HTMLElement} */ (document.getElementById('greeting'));
    const subtitle = /** @type {HTMLElement} */ (document.querySelector('.dashboard-subtitle'));
    const stats = /** @type {HTMLElement} */ (document.querySelector('.stats'));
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
    const timer = setTimeout(() => stats.setAttribute('data-loading', ''), 200);

    async function render() {
      const [tasks, columns] = await Promise.all([repo.tasks.list(), repo.columns.list()]);
      const focusHref = document.activeElement?.closest?.('a.stat-tile')?.getAttribute('href');
      heading.textContent = t(greetingKey(new Date()), { name });
      const { tiles, s, open } = buildTiles(tasks, columns);
      const empty = s.total === 0;
      // Im Servermodus gibt es keinen Export, also auch keine Erinnerung daran (UI-SPEC §6).
      if (account.mode !== 'server') remind = shouldRemind({ lastExport: readLastExport(localStorage, account.id), snoozedUntil: readSnooze(localStorage, account.id), now: new Date(), taskCount: tasks.length });
      paintReminder();
      subtitle.textContent = plural('dashboard.subtitle', open);
      stats.replaceChildren(...(empty
        ? [h('div', { class: 'empty-state' }, icon('info', { size: 24 }),
          h('h2', {}, t('dashboard.empty.heading')),
          h('p', {}, t('dashboard.empty.body')),
          h('a', { class: 'btn', 'data-variant': 'primary', href: '/board?new=1' }, t('action.createTask')))]
        : tiles));
      clearTimeout(timer);
      stats.removeAttribute('data-loading');
      stats.setAttribute('aria-busy', 'false');
      if (focusHref) /** @type {HTMLElement | null} */ (stats.querySelector(`a.stat-tile[href="${CSS.escape(focusHref)}"]`))?.focus();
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
