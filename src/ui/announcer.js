// @ts-check
import { h } from './dom.js';

/**
 * Sagt eine Meldung über die dauerhafte Live-Region an.
 * @param {string} message
 * @param {{ lang?: string }} [options]
 */
export function announce(message, { lang } = {}) {
  const region = document.getElementById('announcer');
  if (!region) return;
  region.replaceChildren();
  setTimeout(() => {
    region.append(h('span', { lang }, message));
  }, 50);
}
