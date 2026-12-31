// @ts-check
// Mobile Sprungleiste über dem Board: Spalten mit Anzahl, Sprung per Tipp, aktive Spalte beim Wischen.
import { h, icon } from '../ui/dom.js';
import { t, plural } from '../app/i18n.js';

/** @param {{ nav: HTMLElement | null, board: HTMLElement }} ctx */
export function initColumnJump({ nav, board }) {
  const list = nav?.querySelector('ul');
  if (!nav || !list) return null;
  /** @type {Map<Element, number>} sichtbarer Anteil je Ziel */
  const ratios = new Map();
  /** @type {Element[]} */ let targets = [];
  let active = '';

  const idOf = (/** @type {Element} */ el) => el.getAttribute('data-column-id') ?? 'add';
  const buttons = () => /** @type {HTMLElement[]} */ ([...list.querySelectorAll('button')]);
  const buttonOf = (/** @type {string} */ id) => buttons().find((b) => b.dataset.jump === id);

  /** @param {string} id */
  function mark(id) {
    const changed = id !== active;
    active = id;
    for (const b of buttons()) {
      if (b.dataset.jump === id) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    }
    const btn = buttonOf(id);
    // Nur die Leiste verschieben: scrollIntoView nähme die Seite mit.
    if (changed && btn) nav?.scrollTo({ left: btn.offsetLeft - (nav.clientWidth - btn.offsetWidth) / 2 });
  }

  const observer = new IntersectionObserver((entries) => {
    for (const e of entries) ratios.set(e.target, e.intersectionRatio);
    let best = null;
    let max = 0;
    for (const el of targets) {
      const ratio = ratios.get(el) ?? 0;
      if (ratio > max) { max = ratio; best = el; }
    }
    if (best) mark(idOf(best));
  }, { root: board, threshold: [0.25, 0.5, 0.75] });

  /** @param {Element} section */
  function entry(section) {
    const n = Number(section.querySelector('.column-head > .chip')?.firstChild?.textContent ?? 0);
    return h('li', {}, h('button', { type: 'button', 'data-jump': idOf(section) },
      h('span', {}, section.querySelector('.column-head h2')?.textContent ?? ''), ' ',
      h('span', { class: 'chip', 'data-tone': 'neutral' }, String(n),
        h('span', { class: 'visually-hidden' }, ` ${plural('board.count', n).replace(/^\S+\s*/, '')}`))));
  }

  /** Baut die Leiste nach jedem Rendern und Filtern neu aus dem Board. */
  function sync() {
    const focused = buttons().find((b) => b === document.activeElement)?.dataset.jump;
    const sections = [...board.querySelectorAll('section.column[data-column-id]')];
    const add = board.querySelector('.column-add');
    list?.replaceChildren(...sections.map(entry),
      h('li', {}, h('button', { type: 'button', 'data-jump': 'add' }, icon('plus', { size: 16 }), t('column.add'))));
    if (nav) nav.hidden = !sections.length;
    targets = add ? [...sections, add] : sections;
    ratios.clear();
    observer.disconnect();
    for (const el of targets) observer.observe(el);
    mark(targets.some((el) => idOf(el) === active) ? active : (sections[0] ? idOf(sections[0]) : ''));
    if (focused) buttonOf(focused)?.focus({ preventScroll: true });
  }

  nav.addEventListener('click', (e) => {
    const id = /** @type {HTMLElement | null} */ (/** @type {Element} */ (e.target).closest('button[data-jump]'))?.dataset.jump;
    const target = targets.find((el) => idOf(el) === id);
    if (!id || !target) return;
    const pad = parseFloat(getComputedStyle(board).scrollPaddingLeft) || 0;
    board.scrollBy({
      left: target.getBoundingClientRect().left - board.getBoundingClientRect().left - pad,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
    mark(id);
    if (id === 'add') {
      /** @type {HTMLElement | null} */ (board.querySelector('.column-add-slot input') ?? board.querySelector('[data-action="add-column"]'))?.focus({ preventScroll: true });
    }
  });

  return { sync };
}
