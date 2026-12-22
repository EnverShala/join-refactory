// @ts-check
import { initI18n, t, fmtDate, fmtNumber, plural } from './app/i18n.js';
import { initPrefs } from './app/prefs.js';
import { initDialogs } from './ui/dialog.js';
import { initMenus } from './ui/menu.js';
import { announce } from './ui/announcer.js';
import { toast } from './ui/toast.js';
import { installStorageNotice } from './app/storage-notice.js';

function renderDemos() {
  for (const el of document.querySelectorAll('[data-demo-date]')) el.textContent = fmtDate(new Date(2026, 11, 22));
  for (const el of document.querySelectorAll('[data-demo-number]')) el.textContent = fmtNumber(1234.5);
  for (const el of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('[data-demo-plural]'))) {
    el.textContent = plural('count.tasks', Number(el.dataset.demoPlural));
  }
}

async function boot() {
  await initI18n();
  installStorageNotice(window);
  initPrefs(document);
  initDialogs(document);
  initMenus(document);
  renderDemos();

  document.addEventListener('themechange', (e) => {
    const { theme } = /** @type {CustomEvent} */ (e).detail;
    announce(t('announce.theme', { name: t('theme.' + theme) }));
  });
  document.addEventListener('localechange', (e) => {
    const { announcement, previous } = /** @type {CustomEvent} */ (e).detail;
    announce(announcement, { lang: previous });
    renderDemos();
  });
  document.addEventListener('click', (e) => {
    const target = /** @type {Element} */ (e.target);
    if (target.closest?.('[data-demo-toast]')) {
      toast(t('toast.taskDeleted'), { actionLabel: t('action.undo'), onAction: () => announce(t('toast.restored')) });
    } else if (target.closest?.('[data-demo-error-toast]')) {
      toast(t('error.generic'));
    }
  });
}

boot().catch((err) => console.error(err));
