// @ts-check
// Ziel ist die Region des obersten modalen Dialogs, sonst #announcer (inert dahinter; D-06, UI-SPEC §7).
import { h } from './dom.js';
import { topModalDialog } from './modal.js';

/** @type {ReturnType<typeof setTimeout> | undefined} */
let debounceTimer;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let insertTimer;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let queueTimer;
/** @type {{ message: string, delay: number }[]} */
const queue = [];

/**
 * Legt die verborgene Live-Region des Dialogs an, auch nach einem replaceChildren().
 * @param {HTMLDialogElement} dialog
 */
export function ensureDialogAnnouncer(dialog) {
  return dialog.querySelector(':scope > [data-announcer]')
    ?? dialog.appendChild(h('div', { class: 'visually-hidden', role: 'status', 'aria-live': 'polite', 'data-announcer': true }));
}

function region() {
  const dialog = topModalDialog(document);
  return dialog ? ensureDialogAnnouncer(dialog) : document.getElementById('announcer');
}

function scheduleQueued() {
  clearTimeout(queueTimer);
  if (queue.length) queueTimer = setTimeout(() => announce(/** @type {{ message: string }} */ (queue.shift()).message), queue[0].delay);
}

/**
 * Reiht eine Meldung hinter der aktuellen Ansage ein (FIFO, ohne wartende Dopplung).
 * @param {string} message
 * @param {number} [delay]
 */
export function announceQueued(message, delay = 700) {
  region();
  if (!queue.some((q) => q.message === message) && queue.push({ message, delay }) === 1) scheduleQueued();
}

/**
 * Sagt eine Meldung sofort an.
 * Verwirft ausstehende entprellte Meldungen und ältere Einfüge-Timer.
 * @param {string} message
 * @param {{ lang?: string }} [options]
 */
export function announce(message, { lang } = {}) {
  clearTimeout(debounceTimer);
  clearTimeout(insertTimer);
  // Eingereihte Meldungen folgen erst danach.
  scheduleQueued();
  // Region vor dem Text anlegen; Ziel beim Einfügen neu bestimmen.
  region()?.replaceChildren();
  insertTimer = setTimeout(() => region()?.replaceChildren(h('span', { lang }, message)), 50);
}

/**
 * Entprellte Ansage (Trailing): nur die letzte Meldung innerhalb von delay ms wird gesprochen.
 * @param {string} message
 * @param {{ lang?: string }} [options]
 * @param {number} [delay]
 */
export function announceDebounced(message, options = {}, delay = 150) {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => announce(message, options), delay);
}
