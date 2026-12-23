// @ts-check
// Reiner Teil des Shortcut-Gates (CMD-03, WCAG 2.1.4). Der globale Listener folgt in Plan 08.

export const EDITABLE_SELECTOR =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="textbox"], [role="combobox"]';

/**
 * Einzeltasten-Kürzel dürfen nur bei freiem Fokus feuern. Shift bleibt bewusst erlaubt,
 * denn "/" und "?" brauchen auf dem DE-Layout Shift.
 * @param {{ key?: string, ctrlKey?: boolean, altKey?: boolean, metaKey?: boolean, defaultPrevented?: boolean,
 *   isComposing?: boolean, repeat?: boolean, target?: { closest?: (s: string) => unknown } | null }} e
 * @param {{ enabled?: boolean, overlayOpen?: boolean }} [opts]
 */
export function shouldHandle(e, { enabled = true, overlayOpen = false } = {}) {
  if (!enabled || overlayOpen) return false;
  if (e.ctrlKey || e.altKey || e.metaKey) return false;
  if (e.defaultPrevented || e.isComposing || e.repeat) return false;
  const target = e.target;
  if (target && typeof target.closest === 'function' && target.closest(EDITABLE_SELECTOR)) return false;
  return true;
}

/**
 * Strg/Cmd+K, nicht AltGr (Strg+Alt).
 * @param {{ key?: string, ctrlKey?: boolean, altKey?: boolean, metaKey?: boolean }} e
 */
export function isPaletteCombo(e) {
  return Boolean((e.ctrlKey || e.metaKey) && !e.altKey && String(e.key ?? '').toLowerCase() === 'k');
}
