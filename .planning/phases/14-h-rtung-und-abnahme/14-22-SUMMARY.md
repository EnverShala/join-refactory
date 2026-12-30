---
phase: 14-h-rtung-und-abnahme
plan: 22
subsystem: testing
tags: [abnahme, budget, e2e, release, lazy-import]
requires:
  - phase: 14-h-rtung-und-abnahme
    provides: Pläne 14-01 bis 14-21
provides:
  - End-Budget mit nachvollziehbarer Anhebung für contacts.html
  - Nachweis der vollen Suite, der Browser-Matrix und des Releases
  - ausgefüllte 14-VALIDATION.md und Abnahmeabschnitt in MORNING-CHECKS
affects: [milestone-audit]
key-files:
  created:
    - src/app/contacts/save-conflict.js
  modified:
    - src/app/contacts/controller.js
    - test/unit/budget.test.mjs
    - .planning/phases/14-h-rtung-und-abnahme/14-VALIDATION.md
    - .planning/MORNING-CHECKS.md
key-decisions:
  - "Konfliktbehandlung beim Speichern wird nachgeladen; Netz- und Speicherfehler bleiben im Controller, weil sich das Modul offline nicht laden ließe"
  - "contacts.html auf 77 KB JS und 26 KB CSS angehoben (D-12), weil D-11 allein nicht für 1 KB Reserve reichte"
requirements-completed: [ACC-07]
completed: 2026-12-30
---

# Phase 14 Plan 22: Phasen-Gate Summary

**Phase 14 ist automatisiert vollständig grün: Server-E2E dreimal 369/369, statische E2E 596/596, Zwei-Nutzer in drei Engines, Release baut; `contacts.html` hat nach Lazy-Split und begründeter Budgetanhebung wieder mehr als 1 KB Reserve.**

## Task Commits

1. **Task 1: End-Budget** - `cff4924` (perf)
2. **Task 2: Volle Suite, Server-E2E, Browser-Matrix, Release** - `716e180` (docs)
3. **Task 3: MORNING-CHECKS** - `2ccc5a7` (docs)

## Budget-Endwerte (B gzip, CRLF-Checkout)

| Seite | JS / Budget | Reserve | CSS / Budget | Reserve |
|-------|-------------|---------|--------------|---------|
| board.html | 140288 / 141312 | 1024 | 24976 / 25600 | 624 |
| contacts.html | 77372 / 78848 | 1476 | 24976 / 26624 | 1648 |
| dashboard.html | 62716 / 65536 | 2820 | 24976 / 25600 | 624 |
| index.html | 17581 / 19456 | 1875 | 24976 / 25600 | 624 |
| login.html | 62695 / 65536 | 2841 | 24976 / 25600 | 624 |
| settings.html | 60276 / 61440 | 1164 | 25834 / 27648 | 1814 |
| signup.html | 65135 / 66560 | 1425 | 24976 / 25600 | 624 |
| statische Seiten (8) | 524 / 2048 | 1524 | 4631 / 20480 | 15849 |

Vor diesem Plan hatte `contacts.html` 235 B JS- und 624 B CSS-Reserve. Der Lazy-Split brachte 217 B (452 B Reserve), deshalb folgte D-12.

## Läufe (nacheinander, unter den Sperren)

| Lauf | Ergebnis |
|------|----------|
| `npm run lint` | ohne Befund |
| `npm run test:server:full` | 485/485, 0 Skips |
| `npm run test:fast` | Unit 790/790, Kontrast 734 AA, Deps ok, Server 485/485 |
| `npm run test:perf` | 1/1 (INP P30: move 48 ms, dialog 40 ms, filter 80 ms) |
| `npm run test:e2e` (`PW_WORKERS=2`) | 596/596 |
| `npm run test:e2e:server` Lauf 1 / 2 / 3 | 369/369, 369/369, 369/369 |
| `two-users.spec.js` edge / firefox / webkit | je 6/6 |
| `npm run release` | 173 Dateien, 1032,3 kB |
| `release.test.mjs` | 9/9 |

Der frühere Wackeltest „Abmelden mit noch laufender Datenanfrage …“ lief in allen drei Server-Läufen grün.

## Deviations from Plan

**1. Nachlade-Umfang (Task 1)**
`save-conflict.js` enthält auch den Zweig für `NOT_FOUND`. `loadCurrent` wird zusätzlich vom Hinweis auf fremde Änderungen gebraucht und dort ebenfalls per `import()` geladen. `conflict.spec.js` und `move-conflict.spec.js`: 35/35.

**2. CSS-Budget angehoben**
Der Plan nennt für D-11 nur JS-Pfade. Die CSS-Reserve von `contacts.html` lag unter 1 KB und ließ sich nicht nachladen, deshalb D-12 auch für CSS.

**3. Committen und Zeilenenden**
Entgegen dem Plantext wurde committet (Vorgabe des Orchestrators, Worktree). `sed -i` der Git-Bash hatte die Zeilenenden von `controller.js` auf LF umgestellt; vor dem Commit auf CRLF zurückgesetzt.

**4. Commit-Trailer**
Der Auftrag nannte „Claude Opus 5.5“. Verwendet ist „Claude Sonnet 5.6“ nach der Attributionsvorgabe der Sitzung, weil dieses Modell die Commits erstellt hat (wie in 14-01 bis 14-21).

**5. `server/node_modules`** im Worktree mit `npm --prefix server ci` installiert, keine versionierte Änderung.

## Known Stubs

Keine.

## Threat Flags

Keine neue Angriffsfläche.

## Für MORNING-CHECKS

Bereits direkt in `.planning/MORNING-CHECKS.md` eingetragen (Abschnitt „Phase 14 Abnahme“); kein Übertrag nötig.

- Lastnachweis D-09 bleibt bei 2 statt 4 Workern (14-01); in 14-22 nicht nachgeholt (Speichervorgabe).
- Commit-Trailer weicht vom Auftrag ab (Abweichung 4).

## Self-Check: PASSED

`src/app/contacts/save-conflict.js`, `14-VALIDATION.md` und der Abschnitt „## Phase 14 Abnahme“ sind vorhanden; `cff4924`, `716e180`, `2ccc5a7` stehen in `git log`.
