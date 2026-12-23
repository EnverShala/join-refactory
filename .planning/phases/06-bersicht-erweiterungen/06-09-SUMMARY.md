---
phase: 06-bersicht-erweiterungen
plan: 09
subsystem: testing
tags: [a11y, axe, playwright, forced-colors, reduced-motion, inp]
requires: [06-03, 06-04, 06-05, 06-06, 06-07, 06-08]
provides:
  - axe-Abdeckung aller Phase-6-Ansichten und Dialoge
  - weiche INP-Probe fürs Filtern
affects: [phase-7]
key-files:
  created: [test/e2e/perf-filter.spec.js]
  modified: [test/e2e/a11y.spec.js, test/e2e/layout.spec.js, test/e2e/forced-colors.spec.js, test/e2e/reduced-motion.spec.js, .planning/MORNING-CHECKS.md]
requirements-completed: [SUM-01, SUM-02, SUM-03, CUS-01, CUS-02, CUS-03, CUS-04, FLT-01, FLT-02, FLT-03, CMD-01, CMD-02, CMD-03]
duration: ~40min
completed: 2026-12-23
---

# Phase 6 Plan 09: Qualitätsabsicherung Summary

axe (WCAG 2.2 AA), 320-px-Layout, forced-colors, reduced-motion und eine weiche INP-Probe (88 ms bei 200 Tasks) sichern alle Phase-6-Ansichten ab; `npm test` ist grün (448 E2E).

## Accomplishments
- a11y: Board mit aktivem Filter, offenem Filter-Popover, Palette mit aktiver Option, Labels-, Spalte-löschen- und Kürzel-Dialog je Theme × Sprache, 0 Verstöße. Dashboard und Settings waren bereits über APP_PAGES (Theme × Sprache × 320/1280) abgedeckt.
- layout: Dashboard, Settings, Board und Toolbar ohne horizontalen Scroll bei 320 px, Palette passt.
- forced-colors: Filter-Chip, Label-Pillen, aktive Palette-Option (Highlight-Hintergrund); reduced-motion: Palette und Kürzel-Dialog ohne Transition.
- perf-filter: max. Event-Dauer 88 ms (weich < 200 ms), harte Prüfung Phase 7.

## Deviations
Keine CSS-Korrekturen nötig, keine Verstöße gefunden. Der erste Entwurf des forced-colors-Tests prüfte `border-top`; die Palette-Option nutzt Inline-Start-Rand plus Highlight, der Test wurde angepasst (Testfehler, kein Produktfehler).

## Checkpoint (Task 3)
Nachtlauf: nicht abgewartet. Abnahmeschritte stehen in `.planning/MORNING-CHECKS.md` ("Phase 06 Abnahme"). Die Flake contrast-browser (Chip-Kontrast) trat im letzten Gesamtlauf nicht auf, bleibt beobachtet.

## Self-Check: PASSED
