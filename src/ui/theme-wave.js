// @ts-check
// Theme-Welle (Quick 270101-rt8): Das neue Farbschema breitet sich kreisförmig vom gewählten Umschalter aus.
// Nur per View Transition und WAAPI (CSP: keine Inline-Styles); prefs.js lädt das Modul erst bei Bedarf.

/** Zuletzt gewählter Wert und laufende Transition: Eine neue Transition überspringt die alte, deren Callback
 * läuft aber trotzdem, unter Last auch erst nach dem der neuen. Beide setzen daher immer den letzten Wert. */
let latest = '';
/** @type {ViewTransition | undefined} */
let active;

/**
 * @param {string} value Theme-Wert für apply
 * @param {Element} origin Element, von dessen Mitte der Kreis ausgeht
 * @param {(v: string) => void} apply setzt das Theme
 */
export function themeWave(value, origin, apply) {
  const root = document.documentElement;
  const r = origin.getBoundingClientRect();
  const x = Math.round(r.left + r.width / 2);
  const y = Math.round(r.top + r.height / 2);
  const radius = Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)));
  latest = value;
  root.dataset.vt = 'theme';
  let vt;
  try {
    vt = active = document.startViewTransition(() => apply(latest));
  } catch {
    delete root.dataset.vt;
    apply(value);
    return;
  }
  vt.ready.then(() => {
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 500, easing: 'cubic-bezier(0.2, 0, 0, 1)', pseudoElement: '::view-transition-new(root)' },
    );
  }, () => {});
  vt.finished.finally(() => { if (active === vt) delete root.dataset.vt; });
}
