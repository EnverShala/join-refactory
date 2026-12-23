---
phase: 05-drag-drop-und-tastatur-verschieben
plan: 02
subsystem: ui
tags: [css, dnd, a11y, forced-colors, contrast]
requires: []
provides:
  - "dnd.css mit Ghost, Platzhalter, Greif- und Zielzustand, View-Transition-Regeln"
  - "Tokens --tint-neutral, --shadow-lift"
  - "Kontrastpaare für Platzhalter"
affects: [05-03, 05-04, 05-05, 05-06]
tech-stack:
  added: []
  patterns: ["Laufzeitwerte nur als Custom Properties (CSP)"]
key-files:
  created: [styles/components/dnd.css]
  modified: [styles/10-tokens.css, styles/index.css, styles/components/card.css, styles/components/board.css, tools/contrast-pairs.mjs]
key-decisions:
  - "--shadow-lift mit light-dark(oklch) statt color-mix, weil das Token-Gate nur oklch/light-dark erlaubt"
requirements-completed: [BRD-04, BRD-05, BRD-06]
duration: 10min
completed: 2026-12-23
---

# Phase 5 Plan 02: Visueller DnD-Vertrag Summary

CSS für Ghost, Platzhalter, Greifzustand, Zielspalte, Karten-Menüknopf, reduced motion und forced-colors; Kontrast-Gate (395 Prüfungen) bleibt AA-grün.

## Deviations from Plan

**[Rule 3 - Blocking] --shadow-lift ohne color-mix:** Das Kontrast-Gate lehnt color-mix in Tokens ab. Ersatz: `light-dark(oklch(... / 0.24), oklch(0 0 0 / 0.5))`. Datei: styles/10-tokens.css.

## Notes

- Menüknopf und Scroll-Margin stehen wie im Plan in card.css; `.card-task` selbst liegt in board.css.
- Visuelle Prüfung (Ghost, forced-colors) steht aus, sie folgt mit den JS-Plänen.

## Commits

Task 1 und 2 als zwei Commits (feat(05-02)).

## Self-Check: PASSED
