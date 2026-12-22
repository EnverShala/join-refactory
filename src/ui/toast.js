// @ts-check
import { h, icon } from './dom.js';
import { t } from '../app/i18n.js';

export const MIN_DURATION = 8000;
export const MAX_TOASTS = 3;

let observed = false;

/** @type {WeakMap<Element, (reason: string) => void>} */
const closers = new WeakMap();

/**
 * Anzahl der aeltesten Toasts, die bei `count` vorhandenen und Maximum `max` verdraengt werden.
 * @param {number} count
 * @param {number} max
 */
export function evictionTargets(count, max) {
  return Math.max(0, count - max);
}

/**
 * Wrapper, der fn hoechstens einmal ausfuehrt.
 * @template {unknown[]} A
 * @param {(...args: A) => void} fn
 */
export function createOnce(fn) {
  let called = false;
  return (/** @type {A} */ ...args) => {
    if (called) return;
    called = true;
    fn(...args);
  };
}

/** @param {HTMLElement} region */
function observeStack(region) {
  if (observed || typeof ResizeObserver === 'undefined') return;
  observed = true;
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--toast-stack-h', `${region.offsetHeight}px`);
  }).observe(region);
}

/**
 * @param {string} message
 * @param {{ actionLabel?: string, onAction?: () => void, onClose?: (reason: 'action' | 'dismiss' | 'timeout' | 'evicted') => void, duration?: number }} [options]
 */
export function toast(message, { actionLabel, onAction, onClose, duration = MIN_DURATION } = {}) {
  const region = document.getElementById('toasts');
  if (!region) return { close() {} };
  observeStack(region);

  let timer = 0;
  let remaining = Math.max(duration, MIN_DURATION);
  let started = 0;
  /** @type {Element | null} */
  let previousFocus = null;

  const fireClose = createOnce((/** @type {'action' | 'dismiss' | 'timeout' | 'evicted'} */ reason) => onClose?.(reason));

  const close = (reason = 'dismiss') => {
    clearTimeout(timer);
    if (!el.isConnected) return;
    const hadFocus = el.contains(document.activeElement);
    el.remove();
    if (hadFocus && previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    fireClose(/** @type {'action' | 'dismiss' | 'timeout' | 'evicted'} */ (reason));
  };

  const buttons = [];
  if (actionLabel) {
    buttons.push(h('button', { class: 'btn', 'data-variant': 'secondary', type: 'button' }, actionLabel));
    buttons[0].addEventListener('click', () => {
      onAction?.();
      close('action');
    });
  }
  const dismiss = h('button', {
    class: 'btn', 'data-variant': 'ghost', 'data-icon-only': true, type: 'button', 'aria-label': t('toast.dismiss'),
  }, icon('x'));
  dismiss.addEventListener('click', () => close('dismiss'));
  buttons.push(dismiss);

  const el = h('div', { class: 'toast' }, h('p', {}, message), h('div', { class: 'toast-actions' }, buttons));

  const start = () => {
    started = Date.now();
    timer = window.setTimeout(() => close('timeout'), remaining);
  };
  const pause = () => {
    if (!timer) return;
    clearTimeout(timer);
    timer = 0;
    remaining = Math.max(remaining - (Date.now() - started), 1000);
  };
  const resume = () => {
    if (!timer) start();
  };

  if (!actionLabel) {
    el.addEventListener('pointerenter', pause);
    el.addEventListener('focusin', (e) => {
      if (!previousFocus && e.relatedTarget instanceof HTMLElement) previousFocus = e.relatedTarget;
      pause();
    });
    el.addEventListener('pointerleave', resume);
    el.addEventListener('focusout', resume);
    start();
  } else {
    el.addEventListener('focusin', (e) => {
      if (e.relatedTarget instanceof HTMLElement && !el.contains(e.relatedTarget)) previousFocus = e.relatedTarget;
    });
  }

  closers.set(el, close);
  region.append(el);
  const all = region.querySelectorAll('.toast');
  for (const old of [...all].slice(0, evictionTargets(all.length, MAX_TOASTS))) closers.get(old)?.('evicted');
  return { close: () => close('dismiss') };
}
