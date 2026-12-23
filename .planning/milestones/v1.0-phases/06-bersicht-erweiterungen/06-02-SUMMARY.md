---
phase: 06-bersicht-erweiterungen
plan: 02
subsystem: foundation
tags: [repository, label-palette, contrast, icons, i18n]
requires: []
provides:
  - "repository.setDoneColumn(id|null) atomar"
  - "Tokens --label-<farbe>-bg/-fg (10 Farben, hell/dunkel), .label-pill[data-color]"
  - "7 Lucide-Symbole: search, command, tag, gauge, arrow-left, arrow-right, keyboard (Sprite: 46)"
  - "134 i18n-Schlüssel DE/EN für die gesamte Phase"
affects: [06-03, 06-04, 06-05, 06-06, 06-07, 06-08, 06-09]
key-files:
  modified:
    - src/data/repository.js
    - test/unit/repository-memory.test.mjs
    - styles/10-tokens.css
    - styles/components/chip.css
    - tools/contrast-pairs.mjs
    - public/icons/icons.svg
    - test/unit/svg-safety.test.mjs
    - src/i18n/de.js
    - src/i18n/en.js
key-decisions:
  - "Pillenrand ist die Textfarbe (fg-Token), dadurch sichert ein Paar fg gegen Kartenfläche (3:1) den Rand"
  - "Plural-Texte (Untertitel, Gesamt, Spalte-/Label-Löschen, Treffer) als .one/.other-Paare, Rest einzeln"
requirements-completed: [CUS-02, CUS-04]
duration: 20min
completed: 2026-12-23
---

# Phase 6 Plan 02: Fundament Summary

Atomares `setDoneColumn`, kontrastgeprüfte Label-Palette (10 Farben, 455 Prüfungen AA), `.label-pill`, 7 neue Icons und 134 DE/EN-Schlüssel für alle Phase-6-Oberflächen.

## Tasks

1. setDoneColumn mit 4 Tests: 16d2185
2. Label-Tokens, Pille, Kontrast-Manifest, Icons (Lucide per curl, Sprite 46): siehe Commit `feat(06-02): Label-Farbpalette ...`
3. i18n-Schlüssel: Commit `feat(06-02): i18n-Schluessel ...`

## Deviations from Plan

- Zusätzliche Schlüssel gegenüber der Tabelle (für Folgepläne nötig): `column.announce.renamed`, `column.error.save`, `label.error.name`, `palette.results.*`, `settings.density`, `settings.theme`. Namen für `column.nameLabel`, `label.nameLabel`, `label.colorLegend`, `board.empty.generic.*` und `shortcuts.cardGrab/cardMove` sind eigener Wortlaut, da im UI-SPEC nicht vorgegeben.
- `dashboard.*`-Platzhalter für Datum heißt `{date}`, Spalte `{column}`, Ziel `{target}`.

## Threat-Mitigationen

T-06-04 (Farbe nur als `data-color`, feste CSS-Selektoren), T-06-05 (svg-safety, exakte ID-Liste), T-06-06 (eine Transaktion), T-06-07 (kein HTML im Wörterbuch) umgesetzt.

## Known Stubs

Keine.

## Self-Check: PASSED
