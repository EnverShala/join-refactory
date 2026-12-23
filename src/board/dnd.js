// @ts-check
// Zeiger-Drag-and-Drop (BRD-04, D-01/D-02): Pointer Events, Ghost, Platzhalter, Hit-Test per Mittelpunkt.
import { t } from '../app/i18n.js';
import { autoScrollDelta, computeTarget } from './move-logic.js';

const DRAG_SLOP = 5;
const TOUCH_HOLD_MS = 300;
const TOUCH_SLOP = 10;
const IGNORE = 'button, input, textarea, select, .menu, .quick-add';

/**
 * @param {{ board: HTMLElement, controller: any }} ctx
 */
export function initDnd({ board, controller }) {
  const { mover } = controller;
  const doc = board.ownerDocument;
  /** @type {any} */
  let s = null;

  /** @param {Element} el */
  function stripIds(el) {
    for (const n of [el, ...el.querySelectorAll('*')]) {
      n.removeAttribute('id');
      n.removeAttribute('aria-describedby');
    }
  }

  /** Spalten-Rects und Karten-Mittelpunkte messen (nie im pointermove-Handler). */
  function measure() {
    s.cols = [...board.querySelectorAll('section.column')].map((sec) => {
      const r = sec.getBoundingClientRect();
      const mids = [...sec.querySelectorAll('ul.cards > li[data-task-id]:not([hidden])')]
        .filter((li) => li !== s.li && !/** @type {HTMLElement} */ (li).hidden)
        .map((li) => { const b = li.getBoundingClientRect(); return b.top + b.height / 2; });
      return { id: /** @type {string} */ (sec.getAttribute('data-column-id')), left: r.left, right: r.right, mids };
    });
    s.dirty = false;
  }

  function syncEmpties() {
    for (const ul of board.querySelectorAll('ul.cards')) {
      const has = ul.querySelector(':scope > li[data-task-id]:not([hidden])') || ul.querySelector(':scope > li.drop-placeholder');
      const empty = ul.querySelector(':scope > li.empty');
      if (empty) empty.toggleAttribute('hidden', !!has);
    }
  }

  /** @param {{ columnId: string, index: number }} target */
  function placePlaceholder(target) {
    const ul = board.querySelector(`ul.cards[data-column-id="${target.columnId}"]`);
    if (!ul) return;
    const cards = [...ul.querySelectorAll(':scope > li[data-task-id]:not([hidden])')].filter((li) => li !== s.li);
    ul.insertBefore(s.placeholder, cards[target.index] ?? null);
    const hint = s.placeholder.querySelector('.drop-hint');
    if (cards.length === 0 && !hint) {
      const p = doc.createElement('p');
      p.className = 'drop-hint';
      p.textContent = t('move.dropHere');
      s.placeholder.append(p);
    } else if (cards.length > 0 && hint) hint.remove();
    syncEmpties();
    for (const sec of board.querySelectorAll('section.column')) {
      sec.toggleAttribute('data-drop-target', sec.getAttribute('data-column-id') === target.columnId);
    }
    s.dirty = true;
  }

  /** Auto-Scroll an Board- und Spaltenrand (nur im rAF-Loop). */
  function autoScroll() {
    const zone = window.matchMedia('(max-width: 640px)').matches ? 48 : 32;
    let moved = false;
    const br = board.getBoundingClientRect();
    const dx = autoScrollDelta({ pos: s.x, start: br.left, end: br.right, zone });
    if (dx) {
      const before = board.scrollLeft;
      board.scrollLeft += dx;
      moved = board.scrollLeft !== before;
    }
    if (window.innerWidth >= 1200) {
      const sec = /** @type {HTMLElement | null} */ (doc.elementFromPoint(s.x, s.y)?.closest('section.column') ?? null);
      if (sec) {
        const r = sec.getBoundingClientRect();
        const dy = autoScrollDelta({ pos: s.y, start: r.top, end: r.bottom, zone });
        if (dy) {
          const before = sec.scrollTop;
          sec.scrollTop += dy;
          moved = moved || sec.scrollTop !== before;
        }
      }
    } else {
      const dy = autoScrollDelta({ pos: s.y, start: 0, end: window.innerHeight, zone });
      if (dy) {
        const before = window.scrollY;
        window.scrollBy(0, dy);
        moved = moved || window.scrollY !== before;
      }
    }
    if (moved) s.dirty = true;
  }

  function tick() {
    if (!s || s.phase !== 'dragging') return;
    s.raf = 0;
    autoScroll();
    if (s.dirty) measure();
    s.ghost.style.setProperty('--drag-x', `${s.x - s.offX}px`);
    s.ghost.style.setProperty('--drag-y', `${s.y - s.offY}px`);
    const target = computeTarget({ columns: s.cols, x: s.x, y: s.y - s.offY + s.h / 2 });
    if (target && (target.columnId !== s.target.columnId || target.index !== s.target.index)) {
      s.target = target;
      placePlaceholder(target);
    }
    s.raf = requestAnimationFrame(tick);
  }

  function startDrag() {
    // Während der Pending-Phase kann ein Re-Render die Karte ersetzt haben (CR-01): frisch auflösen.
    const id = s.li.getAttribute('data-task-id') ?? '';
    const li = s.li.isConnected ? s.li
      : /** @type {HTMLElement | null} */ ([...board.querySelectorAll('li[data-task-id]')].find((n) => n.getAttribute('data-task-id') === id) ?? null);
    if (!li || mover.isBusy()) {
      teardown();
      return;
    }
    s.li = li;
    s.phase = 'dragging';
    s.origin = mover.captureOrigin(li);
    mover.beginGesture();
    const card = /** @type {HTMLElement} */ (li.querySelector('.card-task'));
    const rect = card.getBoundingClientRect();
    s.h = rect.height;
    s.offX = s.startX - rect.left;
    s.offY = s.startY - rect.top;
    const ghost = doc.createElement('div');
    ghost.className = 'drag-ghost';
    const clone = /** @type {HTMLElement} */ (card.cloneNode(true));
    stripIds(clone);
    ghost.append(clone);
    ghost.setAttribute('aria-hidden', 'true');
    ghost.inert = true;
    ghost.style.setProperty('--drag-w', `${rect.width}px`);
    ghost.style.setProperty('--drag-x', `${s.x - s.offX}px`);
    ghost.style.setProperty('--drag-y', `${s.y - s.offY}px`);
    doc.body.append(ghost);
    s.ghost = ghost;
    const ph = doc.createElement('li');
    ph.className = 'drop-placeholder';
    ph.setAttribute('aria-hidden', 'true');
    ph.style.setProperty('--drop-h', `${rect.height}px`);
    s.placeholder = ph;
    li.parentElement?.insertBefore(ph, li);
    li.hidden = true;
    try { board.setPointerCapture(s.pointerId); } catch { /* Zeiger evtl. schon weg */ }
    board.classList.add('is-dragging');
    doc.documentElement.classList.add('is-dragging');
    s.target = { columnId: s.origin.columnId, index: s.origin.index };
    if (s.type === 'touch') {
      try { navigator.vibrate?.(10); } catch { /* optional */ }
    }
    syncEmpties();
    s.dirty = true;
    s.raf = requestAnimationFrame(tick);
  }

  function teardown() {
    const st = s;
    if (!st) return;
    s = null;
    clearTimeout(st.timer);
    if (st.raf) cancelAnimationFrame(st.raf);
    detach();
    if (st.phase === 'dragging') {
      st.ghost.remove();
      st.placeholder.remove();
      st.li.hidden = false;
      doc.documentElement.classList.remove('is-dragging');
      board.classList.remove('is-dragging');
      for (const sec of board.querySelectorAll('section.column')) sec.removeAttribute('data-drop-target');
      try { board.releasePointerCapture(st.pointerId); } catch { /* bereits frei */ }
    }
    return st;
  }

  /** @param {TouchEvent} ev */
  function blockTouchScroll(ev) {
    if (s && s.phase === 'dragging' && ev.cancelable) ev.preventDefault();
  }

  function swallowClick() {
    /** @param {Event} ev */
    const stop = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
    board.addEventListener('click', stop, { capture: true });
    setTimeout(() => board.removeEventListener('click', stop, { capture: true }), 50);
  }

  function cancel() {
    if (!s) return;
    const wasDragging = s.phase === 'dragging';
    const st = teardown();
    if (!st || !wasDragging) return;
    mover.placeCard(st.li, st.origin.columnId, st.origin.index);
    syncEmpties();
    /** @type {HTMLElement | null} */ (st.li.querySelector('a'))?.focus({ preventScroll: true });
    swallowClick();
    mover.endGesture();
  }

  async function drop() {
    if (!s || s.phase !== 'dragging') return cancel();
    if (s.raf) cancelAnimationFrame(s.raf);
    tick();
    const st = teardown();
    if (!st) return;
    swallowClick();
    try {
      await mover.applyMove(st.origin.taskId, st.target, { origin: st.origin, source: 'pointer', focus: 'link' });
    } finally {
      mover.endGesture();
    }
  }

  /** @param {PointerEvent} e */
  function onMove(e) {
    if (!s || e.pointerId !== s.pointerId) return;
    s.x = e.clientX;
    s.y = e.clientY;
    if (s.phase !== 'pending') return;
    const dist = Math.hypot(s.x - s.startX, s.y - s.startY);
    if (s.type !== 'touch') { if (dist >= DRAG_SLOP) startDrag(); } else if (dist > TOUCH_SLOP) teardown();
  }

  /** @param {PointerEvent} e */
  function onUp(e) {
    if (!s || e.pointerId !== s.pointerId) return;
    if (s.phase === 'dragging') drop().catch((err) => console.error(err)); else teardown();
  }

  /** @param {PointerEvent} e */
  function onCancel(e) {
    if (!s || e.pointerId !== s.pointerId) return;
    cancel();
  }

  /** @param {KeyboardEvent} e */
  function onKey(e) {
    if (e.key !== 'Escape' || !s) return;
    if (s.phase === 'dragging') { e.preventDefault(); e.stopPropagation(); }
    cancel();
  }

  const onAbort = () => cancel();
  // Manuelles Scrollen (Rad, Trackpad) verschiebt die gemessenen Viewport-Koordinaten (WR-04).
  const onScroll = () => { if (s) s.dirty = true; };
  const onHidden = () => { if (doc.visibilityState === 'hidden') cancel(); };

  function attach() {
    doc.addEventListener('pointermove', onMove);
    doc.addEventListener('pointerup', onUp);
    doc.addEventListener('pointercancel', onCancel);
    doc.addEventListener('keydown', onKey, true);
    doc.addEventListener('visibilitychange', onHidden);
    doc.addEventListener('scroll', onScroll, { capture: true, passive: true });
    board.addEventListener('lostpointercapture', onLost);
    window.addEventListener('blur', onAbort);
  }

  function detach() {
    doc.removeEventListener('pointermove', onMove);
    doc.removeEventListener('pointerup', onUp);
    doc.removeEventListener('pointercancel', onCancel);
    doc.removeEventListener('keydown', onKey, true);
    doc.removeEventListener('visibilitychange', onHidden);
    doc.removeEventListener('scroll', onScroll, { capture: true });
    board.removeEventListener('lostpointercapture', onLost);
    window.removeEventListener('blur', onAbort);
  }

  /** @param {PointerEvent} e */
  function onLost(e) {
    if (s && s.phase === 'dragging' && e.pointerId === s.pointerId) cancel();
  }

  board.addEventListener('pointerdown', (e) => {
    if (s || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const target = /** @type {HTMLElement} */ (e.target);
    if (!target.closest) return;
    const li = /** @type {HTMLElement | null} */ (target.closest('li[data-task-id]'));
    if (!li || target.closest(IGNORE) || mover.isBusy()) return;
    s = {
      phase: 'pending', pointerId: e.pointerId, type: e.pointerType, li,
      startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, timer: 0, raf: 0,
    };
    attach();
    if (e.pointerType === 'touch') {
      s.timer = setTimeout(() => { if (s && s.phase === 'pending') startDrag(); }, TOUCH_HOLD_MS);
    }
  });

  board.addEventListener('contextmenu', (e) => {
    if (s && /** @type {HTMLElement} */ (e.target).closest?.('li[data-task-id]')) e.preventDefault();
  });

  board.addEventListener('dragstart', (e) => e.preventDefault());
  // Dauerhaft und non-passive registriert, damit der Browser die Touch-Sequenz schon beim
  // touchstart als blockierbar einstuft; preventDefault nur während eines Drags (WR-02).
  board.addEventListener('touchmove', blockTouchScroll, { passive: false });
}
