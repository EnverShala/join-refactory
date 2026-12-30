// @ts-check
// Schutz vor doppeltem Absenden: aria statt disabled, damit der Fokus bleibt (D-13).

/** @type {WeakSet<Element>} */
const running = new WeakSet();
const ATTRS = ['aria-busy', 'aria-disabled'];

/**
 * Eingabefelder dienen nur als Sperrobjekt: Tippen bleibt möglich und gewollt, deshalb kein
 * aria-busy/aria-disabled, sonst sagt der Screenreader "nicht verfügbar" an (WCAG 4.1.2, WR-03).
 * @param {Element} el
 */
const isTypingField = (el) => el.localName === 'textarea'
  || (el.localName === 'input' && !['button', 'submit', 'reset', 'checkbox', 'radio'].includes(/** @type {HTMLInputElement} */ (el).type));

/** @param {Element} el */
const isToggle = (el) => el.localName === 'input' && ['checkbox', 'radio'].includes(/** @type {HTMLInputElement} */ (el).type);

/**
 * aria-disabled sperrt nicht selbst: Klick und Leertaste an Checkbox und Radio verwerfen.
 * @param {Event} event
 */
function block(event) {
  if (event.type === 'keydown' && /** @type {KeyboardEvent} */ (event).key !== ' ') return;
  event.preventDefault();
}

/** @param {Element} button */
export function isBusy(button) {
  return running.has(button);
}

/**
 * Führt fn aus und ignoriert weitere Aktivierungen, bis fn fertig ist.
 * @template T
 * @param {Element | Element[]} target ein Button oder mehrere, die gemeinsam gesperrt werden
 * @param {() => T | Promise<T>} fn
 * @returns {Promise<T> | undefined} undefined, wenn schon eine Aktion läuft
 */
export function guard(target, fn) {
  const buttons = Array.isArray(target) ? target : [target];
  if (buttons.some(isBusy)) return undefined;
  for (const button of buttons) {
    running.add(button);
    if (!isTypingField(button)) for (const name of ATTRS) button.setAttribute(name, 'true');
    if (isToggle(button)) for (const type of ['click', 'keydown']) button.addEventListener(type, block);
  }
  return (async () => {
    try {
      return await fn();
    } finally {
      for (const button of buttons) {
        running.delete(button);
        for (const name of ATTRS) button.removeAttribute(name);
        if (isToggle(button)) for (const type of ['click', 'keydown']) button.removeEventListener(type, block);
      }
    }
  })();
}
