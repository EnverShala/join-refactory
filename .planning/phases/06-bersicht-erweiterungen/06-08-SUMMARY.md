---
phase: 06-bersicht-erweiterungen
plan: 08
subsystem: command-palette-shortcuts
tags: [palette, shortcuts, a11y, combobox, e2e]
requires: [06-01, 06-02, 06-03, 06-06]
provides: [command-palette, global-shortcuts, shortcut-help]
key-files:
  created: [src/app/palette.js, styles/components/palette.css, test/e2e/palette.spec.js]
  modified: [src/app/shortcuts.js, src/app/boot-page.js, help.html, styles/index.css, src/i18n/de.js, src/i18n/en.js, test/e2e/settings.spec.js, src/pages/dashboard.js, test/e2e/dashboard.spec.js]
requirements-completed: [CMD-01, CMD-02, CMD-03]
completed: 2026-12-23
---

# Phase 6 Plan 08: Command Palette und Tastenkürzel Summary

Strg/⌘+K-Palette als ARIA-1.2-Combobox (Befehle, Navigation, Theme/Sprache, Task-Suche max. 8) sowie abschaltbare Einzeltasten n, / und ? mit Kürzel-Hilfe-Dialog, auf allen geschützten Seiten per Boot verdrahtet.

## Commits
- 837ca8a feat: Palette (palette.js, palette.css)
- 362883f feat: globale Kürzel, Kürzel-Hilfe, Boot, Hilfe-Seite, i18n
- test: palette.spec.js (14 Tests) plus 2 neue Tests in settings.spec.js
- fix: Kopfzeile bei 320 px, Dashboard-Kacheln (siehe Deviations)

## Deviations
- [Rule 3] Neue i18n-Schlüssel `shortcuts.col.action`, `shortcuts.col.keys`, `shortcuts.key.space` (DE/EN) für die Kürzel-Tabelle ergänzt.
- [Rule 1] Der neue Kopf-Button schob die Kopfzeile bei 320 px über den Rand (layout.spec). Fix in palette.css: ab 480 px Breite Benutzername mit Ellipsis (max. 7ch) und kleinere Lücke.
- [Rule 1] Aus Plan 07: Dashboard-Kacheln mit `aria-label` verletzten axe `label-content-name-mismatch` (a11y.spec). Label entfernt, Hinweis als `visually-hidden`-Zusatz im Link; dashboard.spec angepasst.
- Palette führt Aktionen erst im `close`-Ereignis des Dialogs aus (Fokus-Rückgabe vor Aktion, Pitfall 5).
- Grab-Zustand aus Phase 5 wird über `[data-grabbed]` erkannt.

## Hinweise
- Die Gruppenreihenfolge ist fest (Aktionen, Navigation, Darstellung, Aufgaben); ein Befehl wird innerhalb der Gruppe nach Fuzzy-Score sortiert.
- Home/End springen nur bei leerem Eingabefeld zur ersten/letzten Option.

## Self-Check: PASSED
