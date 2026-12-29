// @ts-check
// Verschieben-Menü (BRD-06, WCAG 2.5.7): ein gemeinsames Popover für Karten und Detail-Dialog.
import { h, icon } from '../ui/dom.js';
import { t } from '../app/i18n.js';
import { positionMenu } from '../ui/menu.js';
import { announce } from '../ui/announcer.js';

const ID_RE = /^[\w-]+$/;

/**
 * @param {{ board: HTMLElement, controller: any }} ctx
 */
export function initMoveMenu({ board, controller }) {
  const menu = h('div', { class: 'menu move-menu', id: 'move-menu', popover: true, role: 'menu' });
  document.body.append(menu);
  /** @type {HTMLElement | null} */ let trigger = null;
  /** @type {string | null} */ let taskId = null;
  /** @type {boolean} */ let inBoard = true;
  /** @type {(() => any) | undefined} */ let done;

  const items = () => /** @type {HTMLElement[]} */ ([...menu.querySelectorAll('.menu-item')]);
  const cardOf = (/** @type {string} */ id) => (ID_RE.test(id) ? /** @type {HTMLElement | null} */ (board.querySelector(`li[data-task-id="${id}"]`)) : null);

  /**
   * @param {string} id
   * @param {HTMLElement} from
   * @param {{ container?: HTMLElement, onDone?: () => any }} [opts]
   */
  function open(id, from, { container = document.body, onDone } = {}) {
    const li = cardOf(id);
    if (!li) {
      // Karte nicht im Board (archiviert, in der Lösch-Queue, Board lädt): nicht stumm bleiben (WR-06).
      announce(t('move.notOnBoard'));
      return;
    }
    const cur = /** @type {string} */ (li.closest('ul.cards')?.getAttribute('data-column-id'));
    const ids = controller.mover.cardIds(cur);
    const pos = ids.indexOf(id);
    taskId = id; trigger = from; done = onDone;
    inBoard = container === document.body;
    if (menu.parentElement !== container) container.append(menu);

    const columns = controller.getColumns().map((/** @type {any} */ c) => {
      const isCur = c.id === cur;
      return h('button', { type: 'button', class: 'menu-item', role: 'menuitem', 'data-move-column': c.id,
        'aria-current': isCur ? 'true' : null, 'aria-disabled': isCur ? 'true' : null },
      icon(isCur ? 'check' : 'move-right', { size: 20 }),
      h('span', {}, isCur ? t('move.current', { column: c.title }) : c.title));
    });
    const dir = (/** @type {string} */ d, /** @type {boolean} */ off, /** @type {string} */ name, /** @type {string} */ key) =>
      h('button', { type: 'button', class: 'menu-item', role: 'menuitem', 'data-move': d, 'aria-disabled': off ? 'true' : null },
        icon(name, { size: 20 }), h('span', {}, t(key)));
    menu.replaceChildren(
      h('p', { class: 'menu-hint', id: 'move-menu-h1' }, t('move.group')),
      h('div', { role: 'group', 'aria-labelledby': 'move-menu-h1' }, columns),
      h('p', { class: 'menu-hint', id: 'move-menu-h2' }, t('move.positionGroup')),
      h('div', { role: 'group', 'aria-labelledby': 'move-menu-h2' },
        dir('up', pos <= 0, 'arrow-up', 'move.up'), dir('down', pos >= ids.length - 1, 'arrow-down', 'move.down')));
    from.setAttribute('aria-expanded', 'true');
    menu.showPopover();
    positionMenu(menu, from);
    (items().find((el) => el.getAttribute('aria-disabled') !== 'true') ?? items()[0])?.focus();
  }

  menu.addEventListener('keydown', (e) => {
    const list = items();
    const i = list.indexOf(/** @type {HTMLElement} */ (document.activeElement));
    let next;
    if (e.key === 'ArrowDown') next = (i + 1) % list.length;
    else if (e.key === 'ArrowUp') next = (i - 1 + list.length) % list.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = list.length - 1;
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); menu.hidePopover(); return; }
    else if (e.key === 'Tab') {
      // APG: Tab schließt das Menü; Fokus zurück zum Auslöser, die Standardaktion geht von dort weiter (WR-08).
      menu.hidePopover();
      if (trigger?.isConnected) trigger.focus();
      return;
    }
    else return;
    e.preventDefault();
    list[next]?.focus();
  });

  // APG: Tab aus dem Menü heraus schließt es, sonst verdeckt es den Fokus (WR-08, WCAG 2.4.11).
  menu.addEventListener('focusout', (e) => {
    const next = /** @type {Node | null} */ (e.relatedTarget);
    if (next && !menu.contains(next) && menu.matches(':popover-open')) menu.hidePopover();
  });

  menu.addEventListener('toggle', (e) => {
    if (/** @type {ToggleEvent} */ (e).newState !== 'closed') return;
    trigger?.setAttribute('aria-expanded', 'false');
    const a = document.activeElement;
    if ((!a || a === document.body || menu.contains(a)) && trigger?.isConnected) trigger.focus();
  });

  menu.addEventListener('click', async (e) => {
    const item = /** @type {HTMLElement | null} */ (/** @type {Element} */ (e.target).closest('.menu-item'));
    if (!item || item.getAttribute('aria-disabled') === 'true' || !taskId) return;
    const id = taskId;
    const li = cardOf(id);
    const column = item.getAttribute('data-move-column');
    const dirKey = item.getAttribute('data-move');
    const cb = done;
    const keepFocus = inBoard;
    menu.hidePopover();
    if (!li) return;
    const mover = controller.mover;
    const origin = mover.captureOrigin(li);
    /** @type {{ columnId: string, index: number } | null} */
    let to = null;
    if (column && ID_RE.test(column)) to = { columnId: column, index: mover.cardIds(column, id).length };
    else if (dirKey === 'up') to = { columnId: origin.columnId, index: origin.index - 1 };
    else if (dirKey === 'down') to = { columnId: origin.columnId, index: origin.index + 1 };
    if (!to) return;
    // Nach einem Fehlschlag läuft cb schon vor der Meldung, damit der Hinweis im Dialog stehen bleibt.
    let refreshed = false;
    const onRollback = async () => { refreshed = true; await cb?.(); };
    await mover.applyMove(id, to, { origin, source: 'menu', focus: keepFocus ? 'menu' : 'keep', onRollback });
    if (!refreshed) await cb?.();
  });

  board.addEventListener('click', (e) => {
    const btn = /** @type {HTMLElement | null} */ (/** @type {Element} */ (e.target).closest('[data-card-menu]'));
    const id = btn?.getAttribute('data-card-menu');
    if (btn && id && ID_RE.test(id)) { e.preventDefault(); open(id, btn, { container: document.body }); }
  });

  return { open };
}
