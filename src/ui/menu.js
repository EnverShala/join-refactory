// @ts-check
// Menü als Disclosure mit Popover; Position per JS (kein Anchor Positioning).

/**
 * @param {{ trigger: { left?: number, top?: number, bottom: number, right: number },
 *   menu: { width: number, height: number }, viewport: { width: number, height: number },
 *   gap?: number, margin?: number }} p
 */
export function computeMenuPosition({ trigger, menu, viewport, gap = 4, margin = 8 }) {
  let top = trigger.bottom + gap;
  if (top + menu.height > viewport.height - margin) {
    const triggerTop = trigger.top ?? trigger.bottom;
    const above = triggerTop - gap - menu.height;
    if (above >= margin) top = above;
  }
  const max = viewport.width - menu.width - margin;
  const left = max < margin ? margin : Math.min(Math.max(trigger.right - menu.width, margin), max);
  return { top, left };
}

/** @param {HTMLElement} menu @param {Element} trigger */
export function positionMenu(menu, trigger) {
  const t = trigger.getBoundingClientRect();
  menu.classList.add('menu-measure');
  const m = menu.getBoundingClientRect();
  menu.classList.remove('menu-measure');
  const { top, left } = computeMenuPosition({
    trigger: t,
    menu: { width: m.width, height: m.height },
    viewport: { width: window.innerWidth, height: window.innerHeight },
  });
  menu.style.setProperty('--menu-top', `${top}px`);
  menu.style.setProperty('--menu-left', `${left}px`);
}

/** toggle käme zu spät. @param {Event} e @param {Element | null} trigger */
export function positionBeforeOpen(e, trigger) {
  if (/** @type {ToggleEvent} */ (e).newState === 'open' && trigger) positionMenu(/** @type {HTMLElement} */ (e.target), trigger);
}

/** @param {HTMLElement} menu @param {Document | HTMLElement} root */
function findTrigger(menu, root) {
  if (!/^[\w-]+$/.test(menu.id)) return null;
  return root.querySelector(`[popovertarget="${menu.id}"]`);
}

/** @param {Document | HTMLElement} [root] */
export function initMenus(root = document) {
  const menus = /** @type {HTMLElement[]} */ ([...root.querySelectorAll('.menu[popover]')]);
  for (const menu of menus) {
    menu.addEventListener('beforetoggle', (event) => positionBeforeOpen(event, findTrigger(menu, root)));
    menu.addEventListener('toggle', (event) => {
      if (/** @type {ToggleEvent} */ (event).newState !== 'open') return;
      /** @type {HTMLElement | null} */ (menu.querySelector('.menu-item'))?.focus();
    });
    menu.addEventListener('click', (event) => {
      if (/** @type {Element} */ (event.target).closest('.menu-item')) menu.hidePopover();
    });
  }
  window.addEventListener('resize', () => {
    for (const menu of menus) {
      if (!menu.matches(':popover-open')) continue;
      const trigger = findTrigger(menu, root);
      if (trigger) positionMenu(menu, trigger);
    }
  });
}
