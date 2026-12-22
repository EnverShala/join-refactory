---
phase: 01-fundament-designsystem-tiefsee
plan: 03
subsystem: assets
tags: [svg, icons, logo, fonts, manrope, lucide]
requires: []
provides:
  - Logo-Varianten (Marke, Standalone, Favicon)
  - SVG-Sprite mit 13 Lucide-Icons plus logo
  - Selbst gehostete Manrope Variable (WOFF2, OFL)
affects: [01-04]
tech-stack:
  added: []
  patterns: [SVG-Sprite mit Element-/Attribut-Allowlist, Vetting-Test]
key-files:
  created:
    - assets/logo-mark.svg
    - public/icons/logo.svg
    - public/icons/favicon.svg
    - public/icons/icons.svg
    - public/icons/LICENSE.txt
    - public/fonts/manrope-latin-wght.woff2
    - public/fonts/OFL.txt
    - test/unit/svg-safety.test.mjs
    - test/unit/assets.test.mjs
  modified:
    - .planning/phases/01-fundament-designsystem-tiefsee/01-UI-SPEC.md
decisions:
  - "Sprite wird per Generator-Skript (Allowlist) gebaut, nicht Datei-Kopie"
metrics:
  tasks: 3
  completed: 2026-12-22
---

# Phase 1 Plan 03: Logo, Icon-Sprite, Manrope Summary

Logo (J + Verlaufskachel) als Marke, Standalone und Favicon, ein per Allowlist gebautes Sprite mit 13 Lucide-Icons plus `logo` (J in currentColor) und selbst gehostetes Manrope Variable (24 532 Byte) mit Test-Gates.

## Commits
- 3e0f18d: Logo-Varianten
- a40f39f: Icon-Sprite, svg-safety-Test, UI-SPEC-Vetting
- 7c18fa9: Manrope plus assets-Test

## Deviations from Plan

**1. [Rule 3 - Blocking] Quelle für zwei Icons**
`triangle-alert` und `trash-2` liefern auf raw.githubusercontent.com (main) und jsDelivr 404 (dort Alias-Dateien). Bezogen von `unpkg.com/lucide-static@latest/icons/` (offizielles lucide-static v1.95.0, ISC), ebenfalls in Scratchpad/Temp und nur als Datenquelle für den Generator genutzt, nicht ausgeführt.

## Known Stubs
Keine.

## Self-Check: PASSED
Alle Dateien vorhanden, beide Tests grün (10 Tests), 3 Commits vorhanden.
