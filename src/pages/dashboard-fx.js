// @ts-check
// Quick 270101-rt8 Plan 02: Effekte der Übersicht, dynamisch geladen (zählen nicht ins Seitenbudget).
import { blurFade } from '../ui/blur-fade.js';
import { tickNumbers } from '../ui/ticker.js';
import { spotlight } from '../ui/spotlight.js';

/**
 * Erster Aufbau: nur Blattelemente einblenden (Wrapper nie, sonst fällt das Glas der Kacheln weg), Zahlen zählen.
 * @param {HTMLElement} stats
 */
export function firstPaint(stats) {
  blurFade([...stats.querySelectorAll('.next-up, .stat-tile, .dash-progress, .empty-state')]);
  tickNumbers([...stats.querySelectorAll('.stat-value')]);
}

/** Lichtkegel nur mit Maus; der Listener am Container überlebt Neurender. @param {HTMLElement} stats */
export function hover(stats) {
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) spotlight(stats, '.stat-tile');
}
