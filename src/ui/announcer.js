// @ts-check
import { h } from './dom.js';

/** @type {ReturnType<typeof setTimeout> | undefined} */
let debounceTimer;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let insertTimer;

/** @type {{ message: string, delay: number, timer?: ReturnType<typeof setTimeout> } | null} */
let queued = null;

function scheduleQueued() {
  const q = /** @type {NonNullable<typeof queued>} */ (queued);
  q.timer = setTimeout(() => { queued = null; announce(q.message); }, q.delay);
}

/**
 * Reiht eine Meldung hinter der aktuellen Ansage ein (eigener Eintrag, kein Anhängen an alte Meldungen).
 * Ein zwischenzeitliches announce() verschiebt sie, sodass sie nicht überschrieben wird.
 * @param {string} message
 * @param {number} [delay]
 */
export function announceQueued(message, delay = 700) {
  if (queued) clearTimeout(queued.timer);
  queued = { message, delay };
  scheduleQueued();
}

/**
 * Sagt eine Meldung sofort über die dauerhafte Live-Region an.
 * Verwirft ausstehende entprellte Meldungen und ältere Einfüge-Timer.
 * @param {string} message
 * @param {{ lang?: string }} [options]
 */
export function announce(message, { lang } = {}) {
  clearTimeout(debounceTimer);
  clearTimeout(insertTimer);
  // Eine nachgereihte Meldung folgt erst nach dieser Ansage statt sie zu verdrängen.
  if (queued) { clearTimeout(queued.timer); scheduleQueued(); }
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
