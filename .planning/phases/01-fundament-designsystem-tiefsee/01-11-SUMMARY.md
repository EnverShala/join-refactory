---
phase: 01-fundament-designsystem-tiefsee
plan: 11
subsystem: design-system
tags: [kontrast, wcag, gap-closure, oklch, alpha-compositing]
requires: []
provides:
  - gamma-korrektes composite() im Kontrast-Gate
  - Paar-Manifest mit Tönungs-, neutralen und urgent-Paaren auf allen SURFACES
  - exportierte pairRatio() für die Browser-Gegenprobe (Plan 01-12)
  - nachjustierte Hell-Tokens für Priorität und Akzent
affects: [01-12, styles/10-tokens.css]
tech-stack:
  added: []
  patterns: [Alpha-Verrechnung im gamma-kodierten sRGB, Gate und Gegenprobe teilen eine Rechenfunktion]
key-files:
  created: []
  modified:
    - tools/color.mjs
    - tools/contrast.mjs
    - tools/contrast-pairs.mjs
    - styles/10-tokens.css
    - test/unit/color.test.mjs
    - test/unit/contrast.test.mjs
    - .planning/phases/01-fundament-designsystem-tiefsee/01-UI-SPEC.md
key-decisions:
  - "Nur Hell-L gesenkt (urgent 0.484, medium 0.476, low 0.455, accent 0.466), Chroma, Farbton, Alpha und Dunkel-Werte unverändert"
  - "--danger-fill bleibt bei oklch(0.500 0.182 30)"
requirements-completed: [FND-04, FND-01]
duration: 15min
completed: 2026-12-22
---

# Phase 1 Plan 11: Kontrast-Gate browsergenau Summary

Das Kontrast-Gate verrechnet Alpha jetzt wie der Browser im gamma-kodierten sRGB und prüft alle realen Chip-Flächen. Die 13 zuvor verdeckten Verstöße im hellen Theme sind durch minimal dunklere Hell-Tokens behoben (`contrast: 342 Prüfungen, alle AA`).

## Ausgeführte Tasks

| Task | Beschreibung | Commits |
|------|--------------|---------|
| 1 | composite() gamma-korrekt (CR-02), Browser-Referenzwerte 128, 102, Farbkanal | 65bbf63 (RED), fix-Commit "composite im gamma-kodierten sRGB" |
| 2 | Manifest auf SURFACES, neutraler Chip, urgent ohne Tönung, pairRatio() (CR-03) | Test-Commit, fix-Commit "Tönungs- und Hover-Paare" |
| 3 | Hell-Tokens nachjustiert, UI-SPEC aktualisiert | fix-Commit "Hell-Tokens für AA" |

Zwischenstände wie geplant: nach Task 1 meldete das Gate 8 Verstöße, nach Task 2 genau 13 (alle `[light]`, keiner `[dark]`), nach Task 3 keinen.

## Gesetzte Hell-Werte

- `--urgent`, `--tint-urgent`: L 0.500 -> 0.484
- `--medium`, `--tint-medium`, `--dot-feedback`: L 0.494 -> 0.476
- `--low`, `--tint-low`, `--dot-done`: L 0.490 -> 0.455
- `--accent`, `--tint-accent`, `--focus`, `--dot-progress`: L 0.480 -> 0.466

Größte Absenkung 0.035, im Rahmen der Vorgabe. Kein Nachjustieren in 0,004-Schritten nötig.

## Knappste Paare (VERBOSE, min 4.5)

Hell:
- 4.58 urgent auf bg-glow+tint-urgent
- 4.58 urgent auf dialog-glow+tint-urgent
- 4.59 accent auf dialog-glow+tint-accent
- 4.59 medium auf dialog-glow+tint-medium
- 4.60 medium auf bg-glow+tint-medium

Dunkel:
- 5.02 on-avatar auf avatar-1
- 5.36 muted auf bg-glow+hover
- 5.47 on-avatar auf avatar-3
- 5.57 on-danger auf danger
- 5.60 muted auf glass-glow+hover

Knappste Nicht-Text-Paare (min 3): border-control hell 3.80 auf dialog-glow, dunkel 4.36 auf bg-glow.

## Verifikation

- `npm run test:fast`: 104 Unit-Tests grün, Lint, Kontrast, Deps grün
- `npx playwright test test/e2e/contrast-probe.spec.js`: 3 bestanden
- `grep -c "oklch(0.500 0.182 30)" styles/10-tokens.css` liefert 1 (nur --danger-fill)

## Abweichungen vom Plan

Keine. Der Plan wurde wie geschrieben ausgeführt.

## Known Stubs

Keine.

## Threat Flags

Keine neue Angriffsfläche.

## Self-Check: PASSED
