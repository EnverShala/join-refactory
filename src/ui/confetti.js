// @ts-check
// Konfetti bei der letzten erledigten Aufgabe (Effekt 8, Paket Glanz): DOM-Partikel mit WAAPI, lazy aus move.js.
import { h } from './dom.js';

const COLORS = ['--grad-a', '--grad-b', '--dot-done', '--dot-progress', '--dot-feedback'];

/**
 * Rein dekorativ (aria-hidden, pointer-events none). Nur transform und opacity werden animiert.
 * Der Container verschwindet nach allen Animationen, spätestens nach duration + 600 ms.
 * @param {{ count?: number, duration?: number }} [opts]
 * @returns {Promise<void>}
 */
export function confetti({ count = 36, duration = 1400 } = {}) {
  const box = h('div', { 'data-confetti': true, 'aria-hidden': 'true' });
  Object.assign(box.style, { position: 'fixed', inset: '0', pointerEvents: 'none', overflow: 'hidden', zIndex: '2147483000', contain: 'strict' });
  document.body.append(box);
  const vw = innerWidth;
  const vh = innerHeight;
  const runs = [];
  for (let i = 0; i < count; i++) {
    const p = h('span');
    Object.assign(p.style, {
      position: 'absolute', left: `${vw / 2 + (Math.random() - 0.5) * vw * 0.3}px`, top: `${vh * (0.1 + Math.random() * 0.2)}px`,
      width: '8px', height: '12px', borderRadius: '2px', background: `var(${COLORS[i % COLORS.length]})`,
    });
    box.append(p);
    const dx = (Math.random() - 0.5) * vw * 0.6;
    const dy = vh * (0.6 + Math.random() * 0.3);
    const turn = (Math.random() - 0.5) * 1440;
    runs.push(p.animate([
      { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) rotate(${turn}deg)`, opacity: 0 },
    ], { duration: duration * (0.8 + Math.random() * 0.4), easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'forwards' }).finished);
  }
  return new Promise((resolve) => {
    const end = () => { box.remove(); resolve(); };
    Promise.all(runs).then(end, end);
    setTimeout(end, duration + 600);
  });
}
