---
phase: 01-fundament-designsystem-tiefsee
plan: 04
subsystem: theme-i18n
tags: [theme, i18n, localStorage, intl, node-test]
requires: []
provides: [theme-init, i18n-core, prefs, dict-de, dict-en]
affects: [01-08, 01-10]
tech-stack:
  added: []
  patterns: [whitelist-vor-import, persistenz-nur-nach-nutzerwahl, intl-statt-bibliothek]
key-files:
  created:
    - src/boot/theme-init.js
    - src/app/i18n.js
    - src/app/prefs.js
    - src/i18n/de.js
    - src/i18n/en.js
    - test/unit/i18n.test.mjs
    - test/unit/theme-init.test.mjs
  modified: []
decisions:
  - "Dynamischer import() nur ueber feste LOADERS-Map (Whitelist), nie mit Nutzerwert"
  - "Schreiben in localStorage ausschliesslich in setTheme und setLocale mit persist"
metrics:
  duration: ca. 15 min
  completed: 2026-12-22
requirements: [FND-03, FND-06]
---

# Phase 1 Plan 04: Theme- und Sprach-Kern Summary

Blockierendes, rein lesendes theme-init.js, prefs.js mit Speichern nur nach aktiver Wahl und bibliotheksfreies i18n mit Intl plus DE/EN-Woerterbuecher mit Schluesselparitaet.

## Tasks

| Task | Commit | Ergebnis |
|------|--------|----------|
| 1 theme-init.js + vm-Test | 2968174 | 6 Tests, Whitelist, kein Schreiben |
| 2 i18n.js + de/en + Tests | 37706fb | 29 Pflicht-Schluessel, Paritaet, Intl-Formate |
| 3 prefs.js | 38efa18 | genau ein setItem; Import-Test in i18n.test.mjs |

## Verifikation

`node --test` (beide Dateien): 18/18 gruen. ESLint ueber src und die neuen Tests ohne Befunde.

## Deviations from Plan

Keine Regelabweichungen. Kleinigkeit: Der Import-Test fuer prefs.js wurde bereits in Task 2 in i18n.test.mjs angelegt (prefs.js entstand erst in Task 3, der Test lief danach gruen). Im EN-Text `error.generic` steht ein typografischer Apostroph (U+2019).

## Known Stubs

Keine.

## Self-Check: PASSED

Alle 7 Dateien vorhanden, Commits 2968174, 37706fb, 38efa18 existieren.
