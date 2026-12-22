---
phase: 01-fundament-designsystem-tiefsee
plan: 12
subsystem: design-system
tags: [kontrast, wcag, gap-closure, playwright, gegenprobe]
requires: [01-11]
provides:
  - Browser-Gegenprobe des Kontrast-Gates über gerenderte Pixel
affects: [01-VALIDATION.md]
tech-stack:
  added: []
  patterns: [Kontrast aus 8-Bit-Pixeln mit eigener WCAG-Formel, Modell-Kalibrierung gegen die Engine]
key-files:
  created:
    - test/e2e/contrast-browser.spec.js
  modified:
    - .planning/phases/01-fundament-designsystem-tiefsee/01-VALIDATION.md
key-decisions:
  - "Modelltoleranz 0,15 statt 0,1: Dunkelmodus weicht um 0,107 ab, Ursache ist 8-Bit-Rundung im Browser"
requirements-completed: [FND-04]
duration: 12min
completed: 2026-12-22
---

# Phase 1 Plan 12: Browser-Gegenprobe des Kontrast-Gates Summary

Ein zweites, modellunabhängiges Gate liest die vom Browser gerenderten Chip-Flächen und bestätigt für urgent, medium, low, accent und neutral auf neun Flächen-Stapeln in beiden Themes mindestens 4,5:1. Zusätzlich wird `pairRatio` gegen die Engine kalibriert.

## Ausgeführte Tasks

| Task | Beschreibung | Commit |
|------|--------------|--------|
| 1 | `test/e2e/contrast-browser.spec.js` (Test A: 45 Kombinationen je Theme, Test B: reale Styleguide-Chips) | 7e7d051 |
| 2 | 01-VALIDATION.md ergänzt, `npm test` grün | Docs-Commit nach 7e7d051 |

## Messwerte (Browser, gerenderte Pixel)

Hell, knappste fünf:
- 4,58 urgent auf dialog-glow
- 4,59 urgent auf bg-glow
- 4,59 urgent auf dialog
- 4,60 medium auf dialog-glow
- 4,60 accent auf bg-glow

Dunkel, knappste fünf:
- 5,36 neutral auf bg-glow
- 5,62 neutral auf glass-glow
- 5,67 neutral auf glass-in-col-glow
- 5,92 neutral auf dialog-glow
- 5,95 accent auf bg-glow

Maximale Modellabweichung: hell 0,045, dunkel 0,107.

## Schärfe-Gegenprobe

`composite` in `tools/color.mjs` testweise auf lineare Formel zurückgestellt: Test A schlug in beiden Themes fehl (max. Abweichung hell 1,06, dunkel 4,49, z. B. "urgent auf bg [light]: Browser 4,98, Modell 5,58"). Änderung per `git checkout tools/color.mjs` verworfen.

## Verifikation

- `npx playwright test test/e2e/contrast-browser.spec.js`: 4 bestanden
- `npm test`: Lint, Kontrast, Deps, Unit grün, 75 E2E-Tests bestanden (Edge)

## Abweichungen vom Plan

**1. [Rule 1 - Toleranz] Modelltoleranz von 0,1 auf 0,15 angehoben**
- **Gefunden bei:** Task 1
- **Problem:** Im Dunkelmodus 0,107 Abweichung bei den Kombinationen low auf glass, glass-in-col-glow und dialog (Verhältnis ca. 8-9, Browser höher als Modell).
- **Ursache:** Der Browser rundet Text- und Flächenfarbe auf 8 Bit, das Modell rechnet exakt. Eine halbe Stufe der hellen Textfarbe verschiebt das Verhältnis auf dunkler Fläche um etwa 0,05, plus Flächenrundung. Fixture-Fehler ausgeschlossen (hell: 0,045, alle Schwellen erfüllt, Vorzeichen und Skalierung konsistent).
- **Wirkung:** Rückfall auf lineares Compositing (> 0,5) bleibt sicher erkennbar (belegt durch Schärfe-Gegenprobe). Die Schwelle 4,5 blieb unverändert.
- **Datei:** test/e2e/contrast-browser.spec.js, Begründung im Kommentar.

Sonst keine. Hell-Tokens mussten nicht nachgezogen werden, alle Chips liegen >= 4,58.

## Known Stubs

Keine.

## Threat Flags

Keine neue Angriffsfläche.

## Self-Check: PASSED
