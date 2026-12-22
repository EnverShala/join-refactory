---
phase: 01-fundament-designsystem-tiefsee
plan: 06
subsystem: ui
tags: [css, design-system, layers, glass, forced-colors, reduced-motion]
requires:
  - phase: 01-02
    provides: styles/10-tokens.css (Design-Tokens)
provides:
  - Komplettes natives CSS des Designsystems Tiefsee (14 Dateien) in sechs Layern
  - Statisches CSS-Regel-Gate (test/unit/css-rules.test.mjs)
affects: [01-07, 01-08, 01-09, 01-10]
tech-stack:
  added: []
  patterns: [CSS-Layer mit einmaliger Reihenfolge in index.css, natives Nesting, Glas mit Fallbacks, Demo-Zustände per data-demo]
key-files:
  created:
    - styles/index.css
    - styles/00-reset.css
    - styles/20-base.css
    - styles/30-layout.css
    - styles/90-utilities.css
    - styles/components/button.css
    - styles/components/field.css
    - styles/components/chip.css
    - styles/components/avatar.css
    - styles/components/segmented.css
    - styles/components/dialog.css
    - styles/components/toast.css
    - styles/components/menu.css
    - styles/components/card.css
    - test/unit/css-rules.test.mjs
  modified: []
key-decisions:
  - "Imports ohne layer(); jede Datei wickelt sich selbst in @layer, @font-face liegt außerhalb"
  - "Glas-Regel zentral in card.css mit opakem @supports-Fallback und forced-colors Canvas/CanvasText"
patterns-established:
  - "Keine Farb-Literale außerhalb 10-tokens.css, kein !important, Bewegung nur über --dur/--dur-slow"
requirements-completed: [FND-01, FND-04, FND-07, FND-08]
duration: 15min
completed: 2026-12-22
---

# Phase 1 Plan 06: CSS-Designsystem Tiefsee Summary

Natives CSS in den Layern reset, tokens, base, layout, components, utilities mit allen Basiskomponenten, Glas-Fallbacks, forced-colors und token-gesteuerter Bewegung, abgesichert durch ein statisches Regel-Gate.

## Umfang

- Task 1: Layer-Gerüst, Reset, Base (Manrope plus metrischer Fallback, Fokusring, scroll-padding), Layout-Primitives, Utilities, sieben CSS-Regeltests. Commit 9f241dc
- Task 2: Button (4 Varianten, Demo-Zustände, Disabled), Feld mit Fehlerzustand, Chip, Avatar, Segmented Control. Commit f921a51
- Task 3: Glas, Karte, Spalte, Statuspunkt, Leerzustand, Dialog (mobil unten verankert), Toast, Menü. Commit fe716aa

## Verifikation

`node --test test/unit/css-rules.test.mjs` grün, `node tools/contrast.mjs` (282 Prüfungen, alle AA) grün, `npm run test:fast` 75 von 75 grün.

## Deviations from Plan

None - plan executed exactly as written. Hinweis: Der Test ermittelt den styles-Pfad mit `fileURLToPath`, damit er unter Windows funktioniert.

## Known Stubs

Keine. Die Styles werden erst von den Seiten aus Plan 01-08 eingebunden; visuelle und E2E-Prüfung folgen in 01-09/01-10.

## Self-Check: PASSED
