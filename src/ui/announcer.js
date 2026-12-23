// @ts-check
import { h } from './dom.js';

/** @type {ReturnType<typeof setTimeout> | undefined} */
let debounceTimer;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let insertTimer;

/**
 * Sagt eine Meldung sofort über die dauerhafte Live-Region an.
 * Verwirft ausstehende entprellte Meldungen und ältere Einfüge-Timer.
 * @param {string} message
 * @param {{ lang?: string }} [options]
 */
export function announce(message, { lang } = {}) {
  clearTimeout(debounceTimer);
  clearTimeout(insertTimer);
  const region = document.getElementById('announcer');
  if (!region) return;
  region.replaceChildren();
  insertTimer = setTimeout(() => {
    region.append(h('span', { lang }, message));
  }, 50);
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
