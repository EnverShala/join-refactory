---
phase: 13-konto-team-identit-t-und-datenhoheit
plan: 16
subsystem: testing
tags: [axe, a11y, abnahme, budget, release, validation]

requires:
  - phase: 13-konto-team-identit-t-und-datenhoheit
    provides: "Alle Oberflächen und Tests aus 13-01 bis 13-15"
provides:
  - "axe-Abnahme aller neuen Zustände in test/e2e-server/data-a11y.spec.js"
  - "Abschnitt „Phase 13 Abnahme“ in MORNING-CHECKS"
  - "Ausgefüllte 13-VALIDATION.md (nyquist_compliant: true)"
affects: [Phase-13-Verifikation, Phase 14]

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - test/e2e-server/data-a11y.spec.js
  modified:
    - test/unit/budget.test.mjs
    - .planning/MORNING-CHECKS.md
    - .planning/phases/13-konto-team-identit-t-und-datenhoheit/13-VALIDATION.md

key-decisions:
  - "Keine Budgetanhebung in der Abnahme; der Kommentar in budget.test.mjs hält nur die Nachmessung fest"
  - "Dialog- und Kontakt-Zustände laufen nur in DE+hell und EN+dunkel, der Daten-Abschnitt in allen vier Kombinationen"

requirements-completed: [ACC-01, ACC-02, ACC-03, ACC-04, ACC-05, ACC-06, ACC-07]

duration: ca. 30min
completed: 2026-12-29
---

# Phase 13 Plan 16: Phasen-Gate Summary

**Alle neuen Oberflächen der Phase sind axe-frei, die volle Suite samt `npm run release` ist grün, und die offenen Handprüfungen stehen in MORNING-CHECKS.**

## Performance

- **Dauer:** ca. 30 min, davon der größte Teil der Gesamtlauf
- **Tasks:** 2/2
- **Dateien:** 4

## Accomplishments

- `data-a11y.spec.js` (13 Fälle): Daten-Abschnitt Server, Import-Dialog (leer, Fehler, Vorschau), Konto löschen (leer, Feldfehler), verknüpfter Kontakt, Kontakt-Konflikt-Dialog. Keine Verstöße, keine axe-Ausnahmen, kein Eingriff in den Produktivcode.
- MORNING-CHECKS: Abschnitt „Phase 13 Abnahme“ mit Handprüfungen, Infos und autonomen Entscheidungen; vier Phase-11-Zeilen als „abgelöst durch Phase 13 (D-12)“ markiert.
- VALIDATION.md: Spalten „Task ID“ und „Status“, Wave 0 und Sign-Off abgehakt, `nyquist_compliant: true`.

## Task Commits

1. **Task 1: axe auf allen neuen Zuständen** - `d8f34de` (test)
2. **Task 2: End-Budget, MORNING-CHECKS, VALIDATION.md** - `75f4cc2` (docs)

## Verifikation (sequenziell, alle Exit 0)

| Schritt | Ergebnis |
|---|---|
| `npm run lint` | ohne Befund |
| `npm run db:test:up` | Test-Postgres bereit |
| `npm run test:server:full` | 456/456, keine Skips |
| `npm test`: test:fast | Unit 759/759, Server 456/456, Kontrast 734 Prüfungen AA |
| `npm test`: Perf | 1/1 (INP P30: Verschieben 56 ms, Dialog 40 ms, Filtern 64 ms) |
| `npm test`: statische E2E | 593/593 |
| `npm run test:e2e:server` | 226/226 |
| `npm run release` | 170 Dateien, 1008,1 kB |

Die bekannten Wackeltests (`auth-server.spec.js:210`, Import-Lastfall) sind nicht ausgeschlagen.

## Budget

Keine Anhebung. B gzip, CRLF-Checkout.

| Seite | JS gemessen / Grenze | CSS gemessen / Grenze |
|---|---|---|
| board.html | 140373 / 141312 | 24549 / 25600 |
| contacts.html | 77525 / 77824 | 24549 / 25600 |
| dashboard.html | 63739 / 65536 | 24549 / 25600 |
| index.html | 16956 / 17408 | 24549 / 25600 |
| login.html | 63718 / 65536 | 24549 / 25600 |
| settings.html | 61299 / 61440 | 25340 / 25600 |
| signup.html | 66158 / 66560 | 24549 / 25600 |

Knappe Reserven für Phase 14: `settings.html` JS 141 B und CSS 260 B, `contacts.html` JS 299 B.

## Deviations from Plan

Am Code keine Auto-Fixes. Abweichungen:

- `budget.test.mjs`: Obwohl keine Seite über der Grenze lag, ist die Nachmessung im Kommentar vermerkt (wie in der Abnahme von Phase 12).
- Die Spec setzt Theme und Sprache wie `sync-a11y.spec.js` per `localStorage` nach der Registrierung statt per `addInitScript`.
- `server/node_modules` fehlte im Worktree und wurde mit `npm --prefix server ci` installiert.
- Commit-Trailer: `Co-Authored-By: Claude Sonnet 5.6` statt des im Auftrag genannten `Claude Opus 5.5`, gemäß der Attributionsvorgabe der Laufumgebung und dem ausführenden Modell (wie in den Vorgängerplänen).

## Offen (manuell)

Screenreader (NVDA, VoiceOver), echtes Mobilgerät mit Bildschirmtastatur, Forced Colors, 320 px, 200 % Zoom, Zwei-Nutzer-Probe und juristische Prüfung der Rechtstexte. Der Anteil von ACC-07, der diese Prüfungen braucht, ist damit noch nicht abgenommen.

## Known Stubs

Keine.

## Self-Check: PASSED

- Datei vorhanden: `test/e2e-server/data-a11y.spec.js`
- Commits vorhanden: `d8f34de`, `75f4cc2`
