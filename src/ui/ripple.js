// @ts-check
// Welle beim Tippen (Effekt 7, Paket Glanz): nur Touch und Stift, rein dekorativ, lazy aus boot-page.js.
import { fxOk, h } from './dom.js';

const TARGETS = '.btn, .nav-item, .bottom-item, .menu-item';

/**
 * Ein passiver pointerdown-Listener für die ganze Seite. Die DOM-Arbeit läuft erst nach dem nächsten Paint,
 * nicht im Frame der Antwort auf den Tap (INP). Kein preventDefault, kein Fokus.
 * fxOk() wird je Tap geprüft, so greift ein Wechsel von reduzierter Bewegung oder Kontrast sofort.
 * @param {Document} root
 */
export function installRipple(root) {
  root.addEventListener('pointerdown', (e) => {
    if ((e.pointerType !== 'touch' && e.pointerType !== 'pen') || !fxOk()) return;
    const el = /** @type {HTMLElement | null} */ (/** @type {Element} */ (e.target).closest?.(TARGETS) ?? null);
    if (!el || el.matches(':disabled, [aria-disabled="true"]')) return;
    const { clientX: x, clientY: y } = e;
    requestAnimationFrame(() => setTimeout(wave, 0, el, x, y));
  }, { passive: true });
}

/** @param {HTMLElement} el @param {number} x @param {number} y */
function wave(el, x, y) {
  if (!el.isConnected) return;
  const r = el.getBoundingClientRect();
  const px = x - r.left;
  const py = y - r.top;
  const size = 2 * Math.hypot(Math.max(px, r.width - px), Math.max(py, r.height - py));
  const moved = getComputedStyle(el).position === 'static';
  if (moved) el.style.position = 'relative';
  const dot = h('span');
  const box = h('span', { 'data-ripple': true, 'aria-hidden': 'true' }, dot);
  Object.assign(box.style, { position: 'absolute', inset: '0', borderRadius: 'inherit', overflow: 'hidden', pointerEvents: 'none' });
  Object.assign(dot.style, {
    position: 'absolute', left: `${px - size / 2}px`, top: `${py - size / 2}px`, width: `${size}px`, height: `${size}px`,
    borderRadius: '50%', background: 'currentColor', opacity: '0',
  });
  el.append(box);
  let done = false;
  const end = () => {
    if (done) return;
    done = true;
    box.remove();
    if (moved) el.style.removeProperty('position');
  };
  dot.animate([{ scale: 0, opacity: 0.24 }, { scale: 1, opacity: 0 }], { duration: 450, easing: 'cubic-bezier(0.2, 0, 0, 1)' })
    .finished.then(end, end);
  setTimeout(end, 700);
}
