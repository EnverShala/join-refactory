// @ts-check
// Tastatur-Verschieben (BRD-05, WCAG 2.5.7, D-03/D-04): Greifen, Bewegen (nur DOM), Ablegen über applyMove.
import { t } from '../app/i18n.js';
import { announce, announceDebounced } from '../ui/announcer.js';
import { shortTitle, stepPosition } from './move-logic.js';

const LINK = '.card-task .card-title a';
const MOVE_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);

/**
 * @param {{ board: HTMLElement, controller: any }} ctx
 */
export function initKeyboardMove({ board, controller }) {
  const { mover } = controller;
  /** @type {{ li: HTMLElement, link: HTMLElement, origin: any } | null} */
  let grab = null;
  let moving = false;

  /** @returns {Array<{ id: string, title: string }>} */
  const columns = () => controller.getColumns();

  /** @param {HTMLElement} li */
  function whereIs(li) {
    const colId = li.closest('ul.cards')?.getAttribute('data-column-id') ?? '';
    const taskId = /** @type {string} */ (li.getAttribute('data-task-id'));
    const cols = columns();
    const col = Math.max(0, cols.findIndex((c) => c.id === colId));
    return { col, taskId, index: Math.max(0, mover.cardIds(colId).indexOf(taskId)), cols };
  }

  /**
   * Hängt ein Re-Render den gegriffenen Knoten ab, auf die frische Karte umhängen (CR-01).
   * @returns {boolean} false, wenn die Karte nicht mehr im Board steht (Grab beendet).
   */
  function ensureLive() {
    if (!grab) return false;
    if (grab.li.isConnected) return true;
    const id = grab.li.getAttribute('data-task-id') ?? '';
    const li = /** @type {HTMLElement | null} */ ([...board.querySelectorAll('li[data-task-id]:not([hidden])')].find((n) => n.getAttribute('data-task-id') === id) ?? null);
    const link = /** @type {HTMLElement | null} */ (li?.querySelector(LINK) ?? null);
    if (!li || !link) {
      grab = null;
      mover.endGesture();
      return false;
    }
    grab.li = li;
    grab.link = link;
    li.dataset.grabbed = '';
    return true;
  }

  /** @param {HTMLElement} li @param {HTMLElement} link */
  function pickUp(li, link) {
    // Während eines laufenden applyMove nicht greifen, sonst arbeitet der Grab mit einem abgehängten <li> (CR-01).
    if (mover.isBusy() || !li.isConnected) return;
    const origin = mover.captureOrigin(li);
    grab = { li, link, origin };
    li.dataset.grabbed = '';
    mover.beginGesture();
    const { col, index, cols, taskId } = whereIs(li);
    const m = mover.cardIds(cols[col].id, taskId).length + 1;
    announce(t('move.pickedUp', { title: shortTitle(link.textContent ?? ''), n: index + 1, m, column: cols[col].title }));
  }

  /** @param {string} key */
  function step(key) {
    if (!ensureLive() || !grab) return;
    const { li, link } = grab;
    const { col, index, cols, taskId } = whereIs(li);
    const model = cols.map((c) => ({ id: c.id, count: mover.cardIds(c.id, taskId).length }));
    const res = stepPosition({ columns: model, from: { col, index }, key });
    if (res.edge) {
      announceDebounced(t(`move.edge.${res.edge}`));
      return;
    }
    const target = cols[res.col];
    const wasEmpty = model[res.col].count === 0;
    moving = true;
    try {
      mover.placeCard(li, target.id, res.index);
      if (root().activeElement !== link) link.focus({ preventScroll: true });
    } finally {
      moving = false;
    }
    li.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const args = { n: res.index + 1, m: model[res.col].count + 1, column: target.title };
    if (res.col === col) announceDebounced(t('move.position', args));
    else announceDebounced(t(wasEmpty ? 'move.columnEmpty' : 'move.column', args));
  }

  const root = () => board.ownerDocument;

  /** @param {'link' | 'keep'} focus */
  async function drop(focus) {
    if (!ensureLive() || !grab) return;
    const { li, origin } = grab;
    grab = null;
    delete li.dataset.grabbed;
    const { col, index, cols, taskId } = whereIs(li);
    try {
      await mover.applyMove(taskId, { columnId: cols[col].id, index }, { origin, source: 'keyboard', focus });
    } finally {
      mover.endGesture();
    }
  }

  function cancel() {
    if (!ensureLive() || !grab) return;
    const { li, link, origin } = grab;
    grab = null;
    delete li.dataset.grabbed;
    moving = true;
    try {
      mover.placeCard(li, origin.columnId, origin.index);
      link.focus({ preventScroll: true });
    } finally {
      moving = false;
    }
    const column = columns().find((c) => c.id === origin.columnId)?.title ?? '';
    announce(t('move.cancelled', { title: shortTitle(link.textContent ?? ''), column, n: origin.index + 1 }));
    mover.endGesture();
  }

  board.addEventListener('keydown', (e) => {
    const target = /** @type {HTMLElement} */ (e.target);
    if (!target.matches?.(LINK) || e.ctrlKey || e.metaKey || e.altKey) return;
    const li = /** @type {HTMLElement | null} */ (target.closest('li[data-task-id]'));
    if (!li) return;
    // Auto-Repeat einer gehaltenen Leer-/Eingabetaste darf nicht abwechselnd greifen und ablegen (WR-03).
    if (e.repeat && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault();
      return;
    }
    if (!grab) {
      if (e.key === ' ') {
        e.preventDefault();
        pickUp(li, target);
      }
      return;
    }
    if (MOVE_KEYS.has(e.key)) {
      e.preventDefault();
      step(e.key);
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      drop('link').catch((err) => console.error(err));
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cancel();
    } else if (e.key === 'Tab') {
      drop('keep').catch((err) => console.error(err));
    }
  });

  board.addEventListener('focusout', (e) => {
    if (!grab || moving) return;
    const next = /** @type {Node | null} */ (e.relatedTarget);
    if (next && grab.li.contains(next)) return;
    drop('keep').catch((err) => console.error(err));
  });
}
