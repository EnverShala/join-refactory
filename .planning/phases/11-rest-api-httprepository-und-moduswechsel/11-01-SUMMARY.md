---
phase: 11-rest-api-httprepository-und-moduswechsel
plan: 01
subsystem: api
tags: [fehlermapping, wire-format, hono, tdd]

requires:
  - phase: 09-pgengine-und-contract-suite
    provides: mapPgError und die Repository-Fehlerklassen
  - phase: 10-auth
    provides: Hono-App mit zentraler Fehlerbehandlung und Default-deny
provides:
  - src/data/wire.js (errorToWire, wireToError, networkError, UnauthenticatedError, WIRE_STATUS)
  - Server-onError im Wire-Format
  - magicMatches als Export aus src/data/export.js
affects: [11-06, 11-07, 11-08]

tech-stack:
  added: []
  patterns:
    - "Fehler werden nur über eine Feld-Allowlist serialisiert: code, entity, id, reason, currentVersion, fields"
    - "Vom Client erzeugte Fehler tragen remote = true"

key-files:
  created:
    - src/data/wire.js
    - test/unit/wire.test.mjs
    - server/test/errors-mapping.test.mjs
  modified:
    - server/middleware/errors.mjs
    - src/data/export.js
    - src/data/errors.js

key-decisions:
  - "wireToError: bekannter Code hat Vorrang; sonst entscheidet der Status (401, 404, 409, 413, 422, 502-504), alles Übrige wird StorageUnavailableError('internal')"
  - "UNAUTHENTICATED bleibt eine Konstante in wire.js, ERROR_CODES ist unverändert"

patterns-established:
  - "Routen werfen Repository-Fehler einfach durch; onError übernimmt Status und Body"

requirements-completed: [SYNC-01, SYNC-08]

duration: ca. 10min
completed: 2026-12-29
---

# Phase 11 Plan 01: Fehler-Wire-Format Summary

**Gemeinsames, DOM-freies Fehlerformat in `src/data/wire.js`, das Repository-Fehler als echte Klassen vom Server zum Client bringt und im Server-`onError` aktiv ist.**

## Performance

- **Tasks:** 2 von 2
- **Dateien:** 6 (3 neu, 3 geändert)

## Accomplishments

- `errorToWire` und `wireToError` mit festen Statuscodes; interne und fremde Fehler werden zu `500 INTERNAL` ohne Details.
- Client-Seite bereinigt Fehlerfelder (reason-Allowlist, Integer-Prüfung, höchstens 50 `fields`).
- Server bildet Repository- und Postgres-Fehler über `mapPgError` und `errorToWire` ab; `HTTPException` bleibt unverändert.
- `magicMatches` ist für die Anhangsprüfung exportiert, Logik unverändert.

## Task Commits

1. **Task 1: wire.js mit Rundreise-Tests** - `01c939a` (test, RED), `53ab841` (feat, GREEN)
2. **Task 2: Server-onError und magicMatches** - `f0a18b5` (test, RED), `3dd497a` (feat, GREEN)

Kein Refactoring-Commit nötig.

## Verifikation

- `npm run test:server:full`: 282 von 282 grün.
- `npm run test:unit`: 555 von 556 grün; der eine Fehler bestand schon vorher (siehe unten).
- `npm run lint`: ohne Befund.
- E2E wurde nicht ausgeführt (kein Frontend-Verhalten geändert).

## Deviations from Plan

Keine - der Plan wurde wie beschrieben ausgeführt.

## Hinweise für spätere Pläne

- Ein `413` ohne bekannten Code (z. B. `PAYLOAD_TOO_LARGE` aus `bodyLimit`) wird auf dem Client zu `QuotaError`.
- `400`, `403`, `415` werden zu `StorageUnavailableError('internal')`.
- Ein `503` im Body trägt zusätzlich `reason: 'unavailable'`.

## Issues Encountered / zurückgestellt

- **Vorbestehend, nicht behoben:** `test/unit/budget.test.mjs` "Budget board.html" schlägt in diesem Worktree auch mit den Basisversionen (Commit `5e24b67`) der geänderten Dateien fehl: 108827 B gzip bei einem Budget von 108544 B. Mit diesem Plan sind es 108833 B (+6 B, JSDoc). Vermutliche Ursache ist der CRLF-Checkout (`core.autocrlf=true`); mit LF wurde nicht nachgemessen. Spätere Pläne dieser Phase vergrößern `board.html` voraussichtlich weiter, das Budget sollte dann geprüft werden.
- Keine `deferred-items.md` angelegt, um Merge-Konflikte mit parallel laufenden Executors zu vermeiden; der Punkt steht nur hier.

## Known Stubs

Keine.

## Self-Check: PASSED

- Dateien vorhanden: `src/data/wire.js`, `test/unit/wire.test.mjs`, `server/test/errors-mapping.test.mjs`
- Commits vorhanden: `01c939a`, `53ab841`, `f0a18b5`, `3dd497a`
