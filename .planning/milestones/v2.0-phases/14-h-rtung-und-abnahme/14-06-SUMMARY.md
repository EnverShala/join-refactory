---
phase: 14-h-rtung-und-abnahme
plan: 06
subsystem: ui
tags: [rechtstexte, barrierefreiheit, datenschutz, dsgvo, check-deps]

requires: []
provides:
  - Barrierefreiheitserklärung DE/EN ohne Schlichtungsabschnitt, mit freiwilligem Hinweis
  - Datenschutzerklärung DE/EN mit 7-Tage-Löschfrist des Änderungsprotokolls
  - Link-Allowlist mit genau zwei externen Zielen
affects: [14-07, 14-22]

tech-stack:
  added: []
  patterns: ["Stand-Datum je Rechtstextseite in legal-pages.test.mjs (Konstante STAND)"]

key-files:
  created: []
  modified:
    - accessibility.de.html
    - accessibility.en.html
    - privacy.de.html
    - privacy.en.html
    - tools/check-deps.mjs
    - test/unit/legal-pages.test.mjs
    - test/unit/check-deps.test.mjs

key-decisions:
  - "Stand-Datum der vier geänderten Seiten ist 2026-12-30; Erstellungsdatum (2026-12-29) und Impressum bleiben unverändert"
  - "Die Allowlist externer Links enthält nur noch Impressum und Datenschutz-Aufsicht (D-26)"

requirements-completed: [ACC-07]

completed: 2026-12-30
---

# Phase 14 Plan 06: Rechtstexte und Link-Regeln Summary

**Schlichtungsabschnitt aus der Barrierefreiheitserklärung entfernt und durch einen freiwilligen Hinweis ersetzt, 7-Tage-Löschfrist des Änderungsprotokolls in der Datenschutzerklärung genannt, externe Links auf genau zwei Ziele verengt.**

## Tasks

| Task | Inhalt | Commit |
| ---- | ------ | ------ |
| 1 | Barrierefreiheits- und Datenschutzerklärung DE/EN (D-16, D-27) | 2533f17 |
| 2 | Link-Allowlist und Rechtstext-Tests (D-26) | 00f04fd |

## Prüfungen

- `legal-pages`, `html-rules`, `check-deps`: 67 Tests, 0 Fehler
- `npm run deps`: Exit 0
- `node tools/check-placeholders.mjs`: 0 Platzhalter
- Alle Unit-Tests: 765 von 767 grün, die zwei roten siehe unten
- Kein Playwright-Lauf und keine Server-Tests (laut Plan nicht nötig)
- Zeilenenden: CRLF im Arbeitsverzeichnis erhalten, Diffs nur auf den beabsichtigten Zeilen

## Deviations from Plan

Plan wie beschrieben umgesetzt.

Abweichung von der Ausführungsvorgabe: Der Commit-Trailer lautet `Co-Authored-By: Claude Sonnet 5.6` statt der im Auftrag genannten Zeile „Claude Opus 5.5“. Die Attributionsvorgabe der Laufzeitumgebung nennt Sonnet 5.6, und das ist auch das ausführende Modell.

## Deferred Issues

`test/unit/budget.test.mjs` schlägt zweimal fehl (nicht durch diesen Plan verursacht, er ändert kein JavaScript):

- `contacts.html`: JS 78036 B gzip, Budget 77824 B
- `settings.html`: JS 61501 B gzip, Budget 61440 B

## Known Stubs

Keine.

## Für MORNING-CHECKS

- Juristische Bestätigung der geänderten Rechtstexte (T-14-13): Wegfall des Schlichtungsverfahrens, freiwilliger Hinweis, 7-Tage-Frist.
- Die Datenschutzerklärung sagt jetzt die Löschung nach 7 Tagen zu. Vor der Abnahme prüfen, dass der Aufräumjob dafür vorhanden und getestet ist (D-16/D-17, voraussichtlich Plan 14-07).
- Budget-Test rot für `contacts.html` (+212 B) und `settings.html` (+61 B) im Worktree auf Basis be3c715 plus diesem Plan. Ursache klären (vorbestehend), nicht durch Retry verdecken.
- Commit-Trailer nennt Sonnet 5.6 statt Opus 5.5 (siehe Abweichungen).

## Self-Check: PASSED

- Alle sieben geänderten Dateien vorhanden
- Commits 2533f17 und 00f04fd vorhanden
