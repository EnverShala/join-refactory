// @ts-check
// Quick 270101-rt8 Plan 02: Magic-Card-Spotlight (Effekt 4). Ein passiver Listener, höchstens ein Schreibvorgang pro Frame.

/**
 * Setzt --mx/--my (px relativ zur Kachel) auf der Kachel unter der Maus; das CSS malt den Lichtkegel nur bei :hover.
 * @param {HTMLElement} container
 * @param {string} selector
 */
export function spotlight(container, selector) {
  /** @type {HTMLElement | null} */
  let target = null;
  let x = 0;
  let y = 0;
  let queued = false;
  const write = () => {
    queued = false;
    if (!target?.isConnected) return;
    const r = target.getBoundingClientRect();
    target.style.setProperty('--mx', `${Math.round(x - r.left)}px`);
    target.style.setProperty('--my', `${Math.round(y - r.top)}px`);
  };
  container.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    target = /** @type {Element} */ (e.target).closest?.(selector) ?? null;
    if (!target) return;
    x = e.clientX;
    y = e.clientY;
    if (!queued) {
      queued = true;
      requestAnimationFrame(write);
    }
  }, { passive: true });
}
