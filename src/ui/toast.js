// @ts-check
import { h, icon } from './dom.js';
import { t } from '../app/i18n.js';
import { modalDialogs, topModalDialog } from './modal.js';
import { ensureDialogAnnouncer } from './announcer.js';

export const MIN_DURATION = 8000;
export const MAX_TOASTS = 3;

let observed = false;

/** @type {WeakMap<Element, (reason: string) => void>} */
const closers = new WeakMap();
/** @type {WeakMap<Element, () => void>} Timer eines Toasts ohne Aktion fortsetzen */
const resumers = new WeakMap();
/** @type {WeakSet<Element>} Toasts, die mit ihrem Dialog enden */
const bound = new WeakSet();
/** @type {WeakMap<HTMLDialogElement, HTMLElement>} */
const regions = new WeakMap();
/** @type {WeakSet<Element>} */
const muted = new WeakSet();
/** @type {WeakSet<Document>} */
const observedDocs = new WeakSet();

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

/** @param {Element} region */
function evict(region) {
  const all = region.querySelectorAll('.toast');
  for (const old of [...all].slice(0, evictionTargets(all.length, MAX_TOASTS))) closers.get(old)?.('evicted');
}

/** Im Dialogfuß steht die Region als erste Zeile, sonst am Ende des Dialogs. */
function placeRegion(/** @type {HTMLDialogElement} */ dialog, /** @type {HTMLElement} */ region) {
  const footer = dialog.querySelector('.dialog-footer');
  if (!footer) {
    if (region.parentNode !== dialog) dialog.append(region);
  } else if (footer.firstChild !== region) footer.prepend(region);
}

/** Verschiebt Toasts nach #toasts, ohne dass sie dort erneut angesagt werden. */
function moveToPage(/** @type {Element[]} */ toasts) {
  const page = document.getElementById('toasts');
  if (!page || !toasts.length) return;
  observeStack(page);
  if (!muted.has(page)) {
    muted.add(page);
    const previous = page.getAttribute('aria-live');
    page.setAttribute('aria-live', 'off');
    setTimeout(() => {
      if (previous === null) page.removeAttribute('aria-live');
      else page.setAttribute('aria-live', previous);
      muted.delete(page);
    }, 0);
  }
  page.append(...toasts);
  // Beim Umhängen kann pointerleave bzw. focusout ausbleiben.
  for (const el of toasts) resumers.get(el)?.();
  evict(page);
}

/** @param {HTMLDialogElement} dialog */
function releaseRegion(dialog) {
  // Das close-Ereignis kommt verzögert: inzwischen kann der Dialog wieder offen sein.
  const region = regions.get(dialog);
  if (dialog.open || !region) return;
  // Die Referenz bleibt gültig, auch wenn der Dialog seinen Inhalt schon geleert hat.
  const toasts = [...region.querySelectorAll('.toast')];
  for (const el of toasts.filter((x) => bound.has(x))) closers.get(el)?.('dismiss');
  moveToPage(toasts.filter((x) => !bound.has(x)));
  region.remove();
}

/** @param {HTMLDialogElement} dialog */
function ensureRegion(dialog) {
  let region = regions.get(dialog);
  if (!region) {
    region = /** @type {HTMLElement | null} */ (dialog.querySelector('.toast-region'))
      ?? h('div', { class: 'toast-region', role: 'status' });
    regions.set(dialog, region);
    dialog.addEventListener('close', () => releaseRegion(dialog));
  }
  // Verschiebt nur, wenn nötig: der Dialogfuß kann erst nach dem Öffnen gerendert worden sein.
  placeRegion(dialog, region);
  ensureDialogAnnouncer(dialog);
  return region;
}

/**
 * Nach einem replaceChildren() im Dialog aufrufen: hängt dieselbe Region samt Toasts wieder an.
 * @param {HTMLDialogElement} dialog
 */
export function reattachToastRegion(dialog) {
  const region = regions.get(dialog);
  if (region) placeRegion(dialog, region);
  ensureDialogAnnouncer(dialog);
}

/**
 * Legt die Region schon beim Öffnen eines modalen Dialogs leer an, damit der erste Toast angesagt wird.
 * @param {Document} [doc]
 */
export function installDialogToastRegions(doc = document) {
  if (observedDocs.has(doc) || typeof MutationObserver === 'undefined') return;
  observedDocs.add(doc);
  new MutationObserver((records) => {
    for (const { target } of records) {
      const dialog = /** @type {HTMLDialogElement} */ (target);
      if (dialog.localName === 'dialog' && dialog.open && modalDialogs(doc).includes(dialog)) ensureRegion(dialog);
    }
  }).observe(doc.documentElement, { subtree: true, attributes: true, attributeFilter: ['open'] });
}

/**
 * Texte der sichtbaren Toasts: auf der Seite und in offenen Dialogen.
 * @param {Document} [doc]
 * @returns {string[]}
 */
export function visibleToastTexts(doc = globalThis.document) {
  if (!doc) return [];
  const nodes = [...(doc.getElementById('toasts')?.querySelectorAll('.toast p') ?? [])];
  for (const dialog of modalDialogs(doc)) nodes.push(...dialog.querySelectorAll('.toast-region .toast p'));
  return nodes.map((p) => p.textContent ?? '');
}

/**
 * Nur Texte aus t() übergeben, nie Servertexte.
 * @param {string} message
 * @param {{ actionLabel?: string, onAction?: () => void, onClose?: (reason: 'action' | 'dismiss' | 'timeout' | 'evicted') => void, duration?: number, closeWithDialog?: boolean }} [options]
 *   closeWithDialog: der Toast endet mit dem Dialog, statt nach #toasts zu wandern
 */
export function toast(message, { actionLabel, onAction, onClose, duration = MIN_DURATION, closeWithDialog = false } = {}) {
  // Bei offenem modalem Dialog ist #toasts inert: dann in den obersten Dialog rendern (D-14).
  const dialog = topModalDialog(document);
  const region = dialog ? ensureRegion(dialog) : document.getElementById('toasts');
  if (!region) return { close() {} };
  if (!dialog) observeStack(region);

  let timer = 0;
  let closed = false;
  let remaining = Math.max(duration, MIN_DURATION);
  let started = 0;
  /** @type {Element | null} */
  let previousFocus = null;

  const fireClose = createOnce((/** @type {'action' | 'dismiss' | 'timeout' | 'evicted'} */ reason) => onClose?.(reason));

  const close = (reason = 'dismiss') => {
    clearTimeout(timer);
    // Kein isConnected-Test: ein neu gerenderter Dialog kann den Toast ausgehängt haben.
    if (closed) return;
    closed = true;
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
    resumers.set(el, resume);
    start();
  } else {
    el.addEventListener('focusin', (e) => {
      if (e.relatedTarget instanceof HTMLElement && !el.contains(e.relatedTarget)) previousFocus = e.relatedTarget;
    });
  }

  closers.set(el, close);
  if (closeWithDialog && dialog) bound.add(el);
  region.append(el);
  evict(region);
  return { close: () => close('dismiss') };
}
