---
phase: 06-bersicht-erweiterungen
plan: 03
subsystem: settings
tags: [prefs, settings, density, shortcuts, a11y]
requires: [06-02]
provides: [settings-page, prefs-density, prefs-shortcuts]
key-files:
  created: [src/pages/settings.js, styles/components/settings.css, test/e2e/settings.spec.js]
  modified: [src/app/prefs.js, src/boot/theme-init.js, src/board/controller.js, styles/components/board.css, settings.html, src/i18n/de.js, src/i18n/en.js, test/unit/theme-init.test.mjs, test/unit/shell-markup.test.mjs]
decisions:
  - "Dichte als data-density am html vor dem ersten Paint, Board delegiert an prefs.setDensity"
  - "join.shortcuts wird nur nach aktiver Wahl geschrieben, Default an"
metrics:
  completed: 2026-12-23
---

# Phase 6 Plan 03: Einstellungsseite Summary

`/settings` mit Theme, Dichte, Sprache und Einzeltasten-Schalter (role=switch); Prefs zentral in `prefs.js`, Dichte per Whitelist vor dem ersten Paint.

## Tasks
1. prefs.js (readDensity/setDensity/readShortcutsEnabled/setShortcutsEnabled, alle data-pref-Gruppen gebunden und synchron), theme-init Dichte, Board delegiert: 0b5c4f2
2. settings.html/js/css, E2E (4 Tests), i18n-Keys `settings.state.on/off`: Commit "Einstellungsseite..." plus Fix Farb-Literal

## Deviations
- [Rule 3] i18n-Keys `settings.state.on/off` (An/Aus) ergänzt, fehlten in Plan 02.
- [Rule 1] Unit-Test shell-markup erwartete genau einen theme-Satz pro Seite; für settings jetzt zwei (Menü plus Seite).
- [Rule 1] css-rules verbietet Farb-Literale; Schalter-Daumen nutzt `var(--bg)`.

## Offen
- Button "Alle Kürzel anzeigen" (`data-action="show-shortcuts"`) hat noch keinen Handler (Plan 08).
- Screenreader-Prüfung des Schalters manuell (MORNING-CHECKS).

## Verifikation
`npm test`: 375 Unit grün, 364 E2E grün.

## Self-Check: PASSED
