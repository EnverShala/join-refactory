---
phase: 11-rest-api-httprepository-und-moduswechsel
plan: 02
subsystem: database
tags: [postgres, pg-engine, undo, migration, ttl]

requires:
  - phase: 09-pgengine-und-server-repository
    provides: PgEngine hinter dem unveränderten Repository
  - phase: 10-authentifizierung-und-querschnitt-schutz
    provides: Tabelle users und stündlicher Purge in main.mjs
provides:
  - inTx-Hook in PgEngine (atomar mit der Repository-Transaktion)
  - Migration 0006 mit undo_log und undo_blobs
  - Undo-Speicher writeUndo, loadUndo, purgeUndo, UNDO_TTL_HOURS
affects: [REST-Routen für Löschen und Undo, Datenschutztext Phase 13]

tech-stack:
  added: []
  patterns:
    - "inTx-Hook: Zusatzarbeit läuft in der Engine-Tx, das Repository bleibt unverändert"

key-files:
  created:
    - server/migrations/0006_undo.sql
    - server/db/undo-store.mjs
    - server/test/undo-store.db.test.mjs
  modified:
    - server/db/pg-engine.mjs
    - server/main.mjs
    - server/test/pg-engine.db.test.mjs
    - server/test/helpers/pg-repo.mjs
    - server/test/migrate.db.test.mjs

key-decisions:
  - "loadUndo liefert auch bei syntaktisch ungültigen IDs und bei fehlender Blob-Zeile null"
  - "loadUndo verbraucht den Eintrag nicht; er bleibt bis zum Ablauf der TTL bestehen"

patterns-established:
  - "Undo-Eintrag entsteht im inTx-Hook der Lösch-Tx; scheitert er, wird auch die Löschung zurückgerollt"

requirements-completed: []

duration: ca. 8min
completed: 2026-12-29
---

# Phase 11 Plan 02: Engine-Hook und Undo-Speicher Summary

**Atomarer inTx-Hook in PgEngine, Migration 0006 (undo_log, undo_blobs) und ein an den Nutzer gebundener Undo-Speicher mit 24 h TTL und stündlichem Purge.**

## Performance

- **Dauer:** ca. 8 min
- **Abgeschlossen:** 2026-12-29
- **Tasks:** 3 von 3
- **Dateien:** 8

## Accomplishments

- `PgEngine` ruft `inTx(tx, result, mode)` nach `fn` und vor dem Commit auf, in `readwrite` und `readonly`. Ein Fehler im Hook rollt die Schreib-Tx vollständig zurück.
- Ein Lösch-Snapshot samt Anhang-Bytes wird gespeichert, byte-identisch geladen und von `restoreDeleted` angenommen.
- Abgelaufene Einträge werden beim Serverstart und stündlich gelöscht, `undo_blobs` folgen per Kaskade.

## Task Commits

1. **Task 1: inTx-Hook** - `bb8de3d` (test), `fd349e2` (feat)
2. **Task 2: Migration 0006 und Test-Reset** - `a079f20` (feat)
3. **Task 3: Undo-Speicher** - `6558b40` (test), `82221a2` (feat)

## Hinweise für die Folgepläne (Routen)

- `inTx` läuft bei jeder Engine-Transaktion, auch bei Lese- und sonstigen Schreibzugriffen. Der Aufrufer muss selbst filtern, zum Beispiel `mode === 'readwrite' && result?.entity`, und zusätzlich sicherstellen, dass es sich um eine Löschung handelt.
- `writeUndo(tx, { userId, entity, snapshot })` erwartet die Transaktion aus dem Hook und liefert die `undoId`.
- `loadUndo(sql, { undoId, userId, entity, recordId })` erwartet den Pool und liefert `null` oder den Snapshot, der direkt an `restoreDeleted` geht.
- Ein zweites Wiederherstellen desselben Eintrags scheitert im Repository mit `CONFLICT` (`exists`), solange der Datensatz noch existiert. Wird er erneut gelöscht, bleibt die alte `undoId` bis zum Ablauf nutzbar. Soll ein Eintrag nur einmal gelten, muss die Route ihn löschen.

## Verification

- `npm run test:server:full`: 286 bestanden, 0 fehlgeschlagen, 0 übersprungen
- `npm run lint`: ohne Befund
- Migrationen 0001 bis 0005 unverändert
- Zusätzlicher Startlauf von `start()` gegen eine Wegwerf-DB: ein 25 h alter Undo-Eintrag war danach gelöscht
- Keine Playwright-Läufe (der Plan berührt kein Frontend)

## Decisions Made

Siehe `key-decisions`. `requirements-completed` ist bewusst leer: SYNC-07 ist erst mit den Routen und dem Frontend-Undo erfüllt.

## Deviations from Plan

Keine inhaltlichen Abweichungen.

- Zwei Fehler im eigenen Code wurden vor dem jeweiligen Commit behoben: Der Test übergab `type` und `size` an `attachments.create`, und ESLint meldete eine ungenutzte Variable beim Entfernen des Blob-Felds.
- Der Commit-Trailer nennt `Claude Sonnet 5.6` (tatsächlich ausführendes Modell und Vorgabe der Umgebung) statt `Claude Opus 5.5` aus dem Auftrag. Die eigenen, noch nicht gepushten Commits wurden dafür per Rebase bei unverändertem Dateibaum angepasst.

## Issues Encountered

Der erste Startlauf zur Gegenprobe brach ab, weil `REGISTRATION_CODE` fehlte, und ließ eine Wegwerf-Datenbank zurück. Sie wurde anhand der eigenen Testzeile identifiziert und entfernt.

## Known Stubs

Keine.

## User Setup Required

Keine. Die Migration 0006 läuft beim nächsten Serverstart automatisch.

## Self-Check: PASSED

Die neuen Dateien und alle fünf Task-Commits sind vorhanden.
