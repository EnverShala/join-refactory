// Klassisches, blockierendes Script: als erstes Script im <head>, ohne defer/async, kein type=module.
// Liest nur gespeicherte Nutzerwahlen (Whitelist) und schreibt nie in den Storage.
(() => {
  const root = document.documentElement;
  try {
    const theme = localStorage.getItem('join.theme');
    if (theme === 'dark' || theme === 'light') root.dataset.theme = theme;
    const density = localStorage.getItem('join.density');
    if (density === 'compact' || density === 'comfortable') root.dataset.density = density;
    // statische Rechts-/Hilfeseiten haben feste Sprache (WCAG 3.1.1)
    const lang = 'langFixed' in root.dataset ? null : localStorage.getItem('join.lang');
    if (lang === 'de' || lang === 'en') {
      root.lang = lang;
      if (lang === 'en') {
        const link = document.createElement('link');
        link.rel = 'modulepreload';
        link.href = '/src/i18n/en.js';
        document.head.appendChild(link);
      }
    }
  } catch {
    // Storage gesperrt: Systemvorgabe, kein Fehler
  }
})();
