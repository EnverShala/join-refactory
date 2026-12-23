---
phase: 01-fundament-designsystem-tiefsee
plan: 02
subsystem: design-tokens
tags: [oklch, light-dark, contrast, wcag-aa, glass]
requires: []
provides:
  - styles/10-tokens.css (komplettes Tiefsee-Token-Set in @layer tokens)
  - tools/contrast.mjs (alleiniges AA-Gate inkl. Alpha-Stapel auf Glas)
  - tools/color.mjs (OKLCH-Mathematik ohne Dependencies)
affects: [alle CSS-Folgeplaene]
tech-stack:
  added: []
  patterns: [Einzeiler-OKLCH-Tokens, Paar-Manifest mit Flaechen-Stapeln, DECORATIVE-Liste]
key-files:
  created: [tools/color.mjs, tools/contrast.mjs, tools/contrast-pairs.mjs, styles/10-tokens.css, test/unit/color.test.mjs, test/unit/contrast.test.mjs]
  modified: []
key-decisions:
  - "Gate lehnt Hex, rgb(), hsl(), color-mix() und ungelistete Farb-Tokens ab"
  - "hexToOklch gibt L/C mit 4 und h mit 2 Nachkommastellen aus"
requirements-completed: [FND-01, FND-04, FND-07]
duration: 15min
completed: 2026-12-22
---

# Phase 1 Plan 02: Tokens und Kontrast-Gate Summary

OKLCH-Token-Satz "Tiefsee" mit `light-dark()` und ein Gate, das 282 Paar-Pruefungen in Hell und Dunkel (inkl. Glas auf `--bg`/`--bg-glow`, Dialog, Fallback) auf AA prueft.

## Tasks
1. color.mjs plus Tests: 43748c2
2. contrast.mjs, contrast-pairs.mjs plus Tests: c69704b
3. 10-tokens.css, Gate gruen, Realdatei-Test: f8eaaa4

## Token-Aenderungen gegenueber Research-Satz
| Token | alt | neu | Grund |
|---|---|---|---|
| --low (hell, auch --dot-done, --tint-low) | oklch(0.511 0.110 158) | oklch(0.490 0.105 158) | 4,35:1 auf Dialog+tint-low, Ziel 4,5 |
| --side-active | Alpha 0.14 | Alpha 0.10 | side-text auf side-active 4,33:1 |

## Deviations from Plan
- [Rule 1 - Bug] `hexToOklch` mit 3/1 Nachkommastellen verfehlte die Rundreise-Toleranz (#b45309 Blau 7 statt 9); auf 4/2 Stellen erhoeht.
- Verifikation: `node --test test/unit/*.test.mjs` 21/21 gruen; `node tools/contrast.mjs` Exit 0.

## Known Stubs
Keine.

## Self-Check: PASSED
