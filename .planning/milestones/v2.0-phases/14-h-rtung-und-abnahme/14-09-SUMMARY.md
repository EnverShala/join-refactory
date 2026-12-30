---
phase: 14-h-rtung-und-abnahme
plan: 09
subsystem: api
tags: [postgres, postgres.js, import, performance, node-test]

requires:
  - phase: 13-konto-team-identit-t-und-datenhoheit
    provides: Merge-Import in einer Transaktion (POST /api/import)
  - phase: 14-h-rtung-und-abnahme
    provides: Plan 14-04 (Abhängigkeit laut Plan)
provides:
  - "insertMany je Store in der PgEngine (nur neue IDs, Prüfungen wie beim Upsert)"
  - "Import schreibt je Tabelle per Sammel-Insert"
  - "Zu großer Einzelanhang: 422 VALIDATION mit attachments/too_large"
affects: [14-16]

tech-stack:
  added: []
  patterns:
    - "Mehrzeilen-Insert über tx(rows, ...cols) in 1000er-Blöcken, Anhang-Bytes in 10er-Blöcken"
    - "Tests warten auf beobachtbaren Zustand (untilInflight) statt auf feste Pausen"

key-files:
  created: []
  modified:
    - server/db/pg-engine.mjs
    - server/routes/import.mjs
    - server/test/import.db.test.mjs

key-decisions:
  - "insertMany gibt es nur in der PgEngine; MemoryEngine und IdbEngine bleiben unverändert (der Vertrag wird nur erweitert)"
  - "untilInflight bricht über das Test-Signal ab, sonst hielte die Schleife den Prozess nach dem Zeitlimit offen"

patterns-established:
  - "Gemeinsame Prüf- und Zeilenfunktionen (assertWellFormed, writableRow) für Upsert und Sammel-Insert"

requirements-completed: [ACC-07]

completed: 2026-12-30
---

# Phase 14 Plan 09: Import-Server härten Summary

**Der Import schreibt je Tabelle per Sammel-Insert (2000 Tasks: 4728 ms auf 237 bis 515 ms), und ein zu großer Einzelanhang ist als `attachments`/`too_large` von der zu großen Gesamtdatei unterscheidbar.**

## Aufgaben

| Task | Inhalt | Commit |
|------|--------|--------|
| 1 | `insertMany` in der PgEngine, Sammel-Insert im Import (D-24) | 83441cb |
| 2 | Fehler `too_large`, feste 50-ms-Pausen entfernt (13-IN-06, 13-IN-13, D-10) | 7118b22 |

## Messwerte Lastfall (2000 Tasks, Grenze 5000 ms unverändert)

| Stand | Dauer |
|-------|-------|
| vor der Änderung | 4728 ms |
| nach Task 1, volle Server-Suite | 365 ms und 515 ms |
| nach Task 2, volle Server-Suite | 371 ms |
| `import.db.test.mjs` fünfmal einzeln | 237 bis 341 ms, je 22/22 grün |

## Verifikation

- `node tools/run-server-tests.mjs --full`: 474 Tests, 474 grün, 0 fehlgeschlagen, 0 übersprungen.
- Wegwerf-Probe (nicht im Repo) gegen die Test-DB: 23 Anhänge über drei Blöcke mit richtigen Bytes, `insertMany` für `meta`, leere Liste, doppelte ID, reservierter Schlüssel und fehlender Schlüssel.
- ESLint für die geänderten Dateien ohne Befund. Kein Playwright-Lauf (laut Plan).
- Akzeptanzkriterien per grep geprüft.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] `untilInflight` bekommt das Test-Signal**
- **Gefunden bei:** Task 2
- **Problem:** Nach Ablauf des Test-Zeitlimits wäre die `setImmediate`-Schleife weitergelaufen und hätte den Testlauf blockiert.
- **Lösung:** `signal.throwIfAborted()` im Schleifenrumpf; die Bedingung `inflightSize === 0` bleibt, ohne Zählgrenze.
- **Commit:** 7118b22

Die volle Server-Suite lief wie im Plan verlangt. Der ausdrückliche 413-Fall für die Gesamtdatei steht im bestehenden Serverlimits-Test.

## Known Stubs

Keine.

## Threat Flags

Keine neue Angriffsfläche. T-14-22 bis T-14-24 sind wie geplant umgesetzt.

## Für MORNING-CHECKS

- **Client bis Plan 14-16:** `submitErrorKey` in `src/app/data-settings-server.js` bildet `VALIDATION` auf `data.server.import.error.invalid` ab. Ein zu großer Einzelanhang zeigt also vorerst „ungültige Datei“, bis der Client `attachments`/`too_large` auswertet.
- **Commit-Trailer:** Der Auftrag nannte „Claude Opus 5.5“. Die Commits dieses Plans tragen „Claude Sonnet 5.6“, weil dieses Modell sie erstellt hat und die Attributionsvorgabe der Umgebung das so festlegt.

## Self-Check: PASSED

- Dateien vorhanden: `server/db/pg-engine.mjs`, `server/routes/import.mjs`, `server/test/import.db.test.mjs`
- Commits vorhanden: 83441cb, 7118b22
