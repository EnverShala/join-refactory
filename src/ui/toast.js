// @ts-check
import { h, icon } from './dom.js';
import { t } from '../app/i18n.js';

export const MIN_DURATION = 8000;
export const MAX_TOASTS = 3;

let observed = false;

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
 * @param {{ actionLabel?: string, onAction?: () => void, duration?: number }} [options]
 */
export function toast(message, { actionLabel, onAction, duration = MIN_DURATION } = {}) {
  const region = document.getElementById('toasts');
  if (!region) return { close() {} };
  observeStack(region);

  let timer = 0;
  let remaining = Math.max(duration, MIN_DURATION);
  let started = 0;
  /** @type {Element | null} */
  let previousFocus = null;

  const close = () => {
    clearTimeout(timer);
    if (!el.isConnected) return;
    const hadFocus = el.contains(document.activeElement);
    el.remove();
    if (hadFocus && previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
  };

  const buttons = [];
  if (actionLabel) {
    buttons.push(h('button', { class: 'btn', 'data-variant': 'secondary', type: 'button' }, actionLabel));
    buttons[0].addEventListener('click', () => {
      onAction?.();
      close();
    });
  }
  const dismiss = h('button', {
    class: 'btn', 'data-variant': 'ghost', 'data-icon-only': true, type: 'button', 'aria-label': t('toast.dismiss'),
  }, icon('x'));
  dismiss.addEventListener('click', close);
  buttons.push(dismiss);

  const el = h('div', { class: 'toast' }, h('p', {}, message), h('div', { class: 'toast-actions' }, buttons));

  const start = () => {
    started = Date.now();
    timer = window.setTimeout(close, remaining);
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

  region.append(el);
  const all = region.querySelectorAll('.toast');
  if (all.length > MAX_TOASTS) for (const old of [...all].slice(0, all.length - MAX_TOASTS)) old.remove();
  return { close };
}
