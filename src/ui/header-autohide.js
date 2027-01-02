// @ts-check
// Header-Auto-Hide auf dem Smartphone (Quick 270102-1op). Schaltet nur data-head="hidden" am Wurzelelement,
// das CSS animiert transform und passt scroll-padding an (2.4.11). Lazy aus boot-page.js, nicht im Seitenbudget.

const DOWN = 10;
const UP = 4;

/**
 * Reine Zustandsfunktion: ganz oben immer sichtbar, 10 px runter blendet aus, 4 px hoch blendet ein.
 * @param {{ y: number, lastY: number, hidden: boolean, top: number }} s top = Headerunterkante in px
 * @returns {boolean}
 */
export function nextHidden({ y, lastY, hidden, top }) {
  if (y <= top) return false;
  if (y - lastY >= DOWN) return true;
  if (lastY - y >= UP) return false;
  return hidden;
}

/** @param {Document} doc */
export function installHeaderAutohide(doc) {
  const header = /** @type {HTMLElement | null} */ (doc.querySelector('.app-header'));
  if (!header) return; // Auth-Seiten ohne Shell
  const win = /** @type {Window} */ (doc.defaultView);
  const root = doc.documentElement;
  // Gleicher Breakpoint wie die mobile Shell mit Bottom-Nav.
  const mq = win.matchMedia('(max-width: 860px)');
  let hidden = false;
  let lastY = win.scrollY;
  let top = 0;
  let queued = false;
  /** @type {ReturnType<typeof setTimeout> | 0} */
  let frozen = 0;

  /** @param {boolean} h */
  const set = (h) => {
    if (h === hidden) return;
    hidden = h;
    if (h) root.setAttribute('data-head', 'hidden');
    else root.removeAttribute('data-head');
  };

  const popoverOpen = () => {
    try {
      return !!header.querySelector(':popover-open');
    } catch {
      return false;
    }
  };
  // Fokus im Header oder ein offenes Header-Popover halten ihn sichtbar.
  const held = () => header.contains(doc.activeElement) || popoverOpen();

  // Layout nur bei resize lesen, nie im Scrollpfad.
  const sync = () => {
    if (!mq.matches) return set(false);
    top = header.offsetHeight + parseFloat(getComputedStyle(header).marginBlockStart);
    lastY = win.scrollY;
  };

  const thaw = () => {
    clearTimeout(frozen);
    frozen = 0;
    lastY = win.scrollY;
  };
  // 2.4.11: Der Fokus-Scroll soll den Header nicht über das fokussierte Element schieben.
  const freeze = () => {
    clearTimeout(frozen);
    frozen = setTimeout(thaw, 300);
  };

  const tick = () => {
    queued = false;
    if (!mq.matches) return;
    const y = win.scrollY;
    if (held()) set(false);
    else if (frozen) return freeze();
    else set(nextHidden({ y, lastY, hidden, top }));
    lastY = y;
  };

  win.addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(tick);
  }, { passive: true });
  win.addEventListener('scrollend', () => frozen && thaw(), { passive: true });
  win.addEventListener('resize', sync, { passive: true });

  doc.addEventListener('focusin', (e) => {
    const t = /** @type {Element} */ (e.target);
    if (header.contains(t) || t.closest?.('.skip')) set(false);
    else if (hidden) freeze();
  });
  // toggle blubbert nicht, daher Capture am Header.
  header.addEventListener('toggle', (e) => {
    if (/** @type {ToggleEvent} */ (e).newState === 'open') set(false);
  }, true);

  sync();
}
