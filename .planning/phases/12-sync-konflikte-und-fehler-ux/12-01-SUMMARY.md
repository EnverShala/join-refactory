---
phase: 12-sync-konflikte-und-fehler-ux
plan: 01
subsystem: api
tags: [hono, postgres, polling, change-log, session, konflikte]

requires:
  - phase: 09-11 (Server-Board)
    provides: change_log mit Triggern, Entitäts-Routen, Sitzungs-Middleware
provides:
  - "GET /api/changes?since=N mit { cursor, changes: [{ entity, id, op }], reset? }"
  - "Migration 0008: change_log.parent, Anhangs-Änderungen erscheinen als Task-Änderung"
  - "Poll verlängert keine Sitzung (UNTOUCHED_PATHS)"
  - "Move ohne version und done-column mit ungültiger id liefern 422"
affects: [12 Client-Poller, Konflikt-UX]

tech-stack:
  added: []
  patterns:
    - "Cursor und Zeilen in einer Transaktion 'repeatable read read only' lesen"

key-files:
  created:
    - server/migrations/0008_change_parent.sql
    - server/routes/changes.mjs
    - server/test/changes.db.test.mjs
  modified:
    - server/app.mjs
    - server/middleware/session.mjs
    - server/routes/entities.mjs
    - server/test/entities.db.test.mjs
    - server/test/change-log.db.test.mjs

key-decisions:
  - "Ohne gültigen X-Join-Instance-Header wird gar nicht gefiltert (auch Zeilen mit by null erscheinen)"
  - "Die 422-Pflicht für version gilt überall außer bei contractRoutes (Contract-Suite, lockere E2E-Instanz)"

requirements-completed: [SYNC-04, SYNC-02]

duration: 4min
completed: 2026-12-29
---

# Phase 12 Plan 01: Änderungsfeed und Härtungen der Konfliktsemantik (Server) Summary

**Cursor-Feed `GET /api/changes` mit Echo-Filter und Reset-Pfad; der Poll verlängert keine Sitzung, und Move ohne `version` wird abgelehnt.**

## Performance

- **Duration:** ca. 4 min
- **Started:** 2026-12-29T04:11:31Z
- **Completed:** 2026-12-29T04:15:00Z
- **Tasks:** 2
- **Files modified:** 8

## Task Commits

1. **Task 1: Migration 0008, Route und collapse()**: `7751eb0` (test, RED), `9e53655` (feat, GREEN)
2. **Task 2: Kein Session-Touch, IN-02, IN-03**: `b01a67e` (test, RED), `52313ac` (feat, GREEN)

## Feed-Vertrag (für die Client-Pläne)

- Ohne `since`: `{ cursor, changes: [] }`.
- `reset: true` (mit leerem `changes`), wenn `since > cursor`, `since < min(seq) - 1` oder mehr als 500 Zeilen anstehen.
- `since` muss `^\d{1,9}$` entsprechen, sonst 422 mit Feld `since`. Ohne Sitzung 401.
- Je `(entity, id)` ein Eintrag mit `op` `upsert` oder `delete`; `by` und `parent` werden nie ausgeliefert.

## Verifikation

- `npm run test:server:full`: 406 Tests, 0 Fehler, 0 übersprungen.
- `npm run lint` und `npm run deps`: grün.
- `npm run test:unit` im Worktree: 640 von 641. Der eine Fehler (`Budget login.html`, 58399 B > 58368 B) entsteht nur durch CRLF im Worktree (`core.autocrlf=true`); auf einem LF-Export des Basis-Commits ist der Budget-Test grün (15 von 15). Dieser Plan ändert keine Client-Dateien.
- Playwright wurde auftragsgemäß nicht ausgeführt.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Echo-Filter verschluckte Zeilen ohne Urheber**
- **Found during:** Task 1 (Test mit ungültigem Header)
- **Issue:** Das im Plan vorgegebene `by is distinct from ${me}` verwirft bei `me = null` genau die Zeilen mit `by is null`, entgegen "ungültiger Header filtert nichts".
- **Fix:** `(${me}::text is null or by is distinct from ${me})`
- **Files modified:** server/routes/changes.mjs
- **Commit:** `9e53655`

**2. [Rule 3 - Blocking] Bestehender Spaltentest für change_log angepasst**
- **Found during:** Task 2 (voller Server-Testlauf)
- **Issue:** `change-log.db.test.mjs` prüft die exakte Spaltenliste; durch Migration 0008 kommt `parent` hinzu.
- **Fix:** `parent` in die erwartete Liste und den Testnamen aufgenommen.
- **Files modified:** server/test/change-log.db.test.mjs (nicht in `files_modified` des Plans)
- **Commit:** `52313ac`

**Total deviations:** 2 auto-fixed (1 Bug, 1 Blocking). Kein Umfangszuwachs.

## Hinweise

- `HttpRepository.moveTask/moveColumn` sendet `version` bereits; die Aufrufer in `src/board` und `src/task/archive-logic.js` geben sie mit. Am Client wurde nichts geändert.
- `tools/e2e-server.mjs` läuft mit `contractRoutes: true`; die 422-Pflicht für `version` ist deshalb nur durch die Server-Tests abgedeckt.
- Im Worktree wurde `npm --prefix server ci` ausgeführt.

## Known Stubs

Keine.

## Self-Check: PASSED

Die drei neuen Dateien sind vorhanden, die Commits `7751eb0`, `9e53655`, `b01a67e` und `52313ac` liegen im Branch.
