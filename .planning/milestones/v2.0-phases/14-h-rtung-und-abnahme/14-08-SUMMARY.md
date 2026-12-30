---
phase: 14-h-rtung-und-abnahme
plan: 08
subsystem: database
tags: [postgres, purge, change_log, datensparsamkeit, config]

requires:
  - phase: 14-h-rtung-und-abnahme
    provides: Tabelle change_log_floor (Migration 0010, Plan 14-04)
provides:
  - gemeinsamer Aufräumlauf runPurge (Sitzungen, Undo, Importe, change_log)
  - Konfiguration CHANGE_LOG_RETENTION_DAYS (Default 7, 1 bis 365)
  - Cursor-Boden in Feed und Snapshot
affects: [14-17]

tech-stack:
  added: []
  patterns: [Aufräumjobs mit festem Fehlertext je Job]

key-files:
  created:
    - server/db/purge.mjs
    - server/test/purge.db.test.mjs
  modified:
    - server/main.mjs
    - server/config.mjs
    - .env.example
    - server/routes/changes.mjs
    - server/routes/entities.mjs
    - server/test/config.test.mjs
    - server/test/changes.db.test.mjs

key-decisions:
  - "change_log wird über seq <= maxSeq gelöscht, damit Boden und Löschmenge exakt zusammenpassen"
  - "Ein fehlgeschlagener Aufräumjob liefert null und bricht die anderen nicht ab"

patterns-established:
  - "Cursor = coalesce(max(seq), change_log_floor.seq)"

requirements-completed: [ACC-07]

duration: ca. 20min
completed: 2026-12-30
---

# Phase 14 Plan 08: Aufräumjobs und Cursor-Boden Summary

**`runPurge` räumt Sitzungen, Undo-Einträge, Import-Merker und das Änderungsprotokoll (7 Tage, konfigurierbar) auf; Feed und Snapshot nutzen `change_log_floor`, sodass der Cursor nach dem Leeren nicht auf 0 fällt.**

## Performance

- **Duration:** ca. 20 min
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments

- D-15: Löschfrist für `change_log` samt Boden in einer Transaktion; `CHANGE_LOG_RETENTION_DAYS` validiert und in `.env.example` dokumentiert.
- D-17: `server/test/purge.db.test.mjs` belegt alle vier Jobs, den Fall „alles alt“ und den Fehlerfall mit festem Logtext.
- D-25 (12-IN-05): Kommentar über `readFeed` zur Abhängigkeit vom globalen Schreib-Lock mit Verweis auf den Test „Lock-Invariante“.

## Task Commits

1. **Task 1: purge.mjs, Konfiguration, main.mjs** - `0de5fdf` (feat)
2. **Task 2: Cursor-Boden, Tests, Lock-Kommentar** - `823cad4` (feat)

## Verifikation

| Lauf | Ergebnis |
|------|----------|
| `node --test server/test/config.test.mjs` | 19 bestanden, 0 Fehler |
| `npm run lint` | ohne Befund |
| `node tools/run-server-tests.mjs --full`, erster Lauf (vor dem Commit von Task 2) | 481 von 482, 0 Skips; rot nur der Lastfall (7784 ms) |
| derselbe Lauf, wiederholt nach dem Commit (gleicher Codestand) | **482 von 482, 0 Skips** |

Der Lastfall „2000 Tasks bleiben unter der Lock-Wartezeit“ (`server/test/import.db.test.mjs`, Grenze 5000 ms) schwankt: 7784 ms und 17323 ms rot, einzeln 6798, 5517 (rot) und 3899 ms (grün), im grünen Volllauf 4892 ms. Der Importpfad liest weder `change_log` noch `change_log_floor`, die Änderungen dieses Plans berühren ihn nicht. Die Schwankung ist seit 14-04 bekannt. Ich schließe auf Last durch parallele Läufe.

## Deviations from Plan

Code wie geplant. Ergänzt wurden nur ein zusätzlicher Testfall (scheiternder Job) und eigene Fälle in `config.test.mjs`.

- **Commit-Trailer:** Der Auftrag nannte „Claude Opus 5.5“. Verwendet wurde „Claude Sonnet 5.6“ gemäß der Attributionsvorgabe der Sitzung und dem tatsächlich ausführenden Modell (wie in 14-04).

## Issues Encountered

- `server/node_modules` fehlte im Worktree; mit `npm --prefix server ci` installiert.

## Known Stubs

Keine.

## User Setup Required

Keine. `CHANGE_LOG_RETENTION_DAYS` ist optional (Default 7).

## Next Phase Readiness

14-17 kann `server/routes/entities.mjs` weiter ändern; hier wurde nur die Cursor-Abfrage in `readSnapshot` angepasst.

## Für MORNING-CHECKS

- Der Lastfall „2000 Tasks“ liegt knapp an der Grenze von 5000 ms (im grünen Lauf 4892 ms) und ist unter Last rot. Nach den Sammel-Inserts (D-24) auf ruhiger Maschine erneut prüfen.
- Commit-Trailer mit „Claude Sonnet 5.6“ statt der im Auftrag genannten Zeile.

## Self-Check: PASSED

Geprüft: `server/db/purge.mjs` und `server/test/purge.db.test.mjs` vorhanden, Commits `0de5fdf` und `823cad4` im Log.
