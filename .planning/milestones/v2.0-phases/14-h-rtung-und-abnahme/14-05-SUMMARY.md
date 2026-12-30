---
phase: 14-h-rtung-und-abnahme
plan: 05
subsystem: api
tags: [logging, dsgvo, hono, node-test, postgres]

requires:
  - phase: 11-rest-api-httprepository-und-moduswechsel
    provides: onError mit Wire-Format (Review-Befund IN-04)
  - phase: 13-konto-team-identit-t-und-datenhoheit
    provides: Konto löschen, Import, PATCH me (Review-Befund IN-02)
provides:
  - Eine 500er-Logzeile aus Methode, Routenmuster, err.name und err.code
  - PATCH /api/auth/me liefert ohne Nutzerzeile 401 UNAUTHENTICATED
  - Log-Audit als Test gegen einen echten Server, dazu statischer Logger-Check
affects: [14-07 Hosting-Dokumentation, künftige Server-Routen mit console-Ausgaben]

tech-stack:
  added: []
  patterns:
    - "Unerwartete Fehler nur über routePath(c, -1), name und code protokollieren"
    - "Ausgabe-Mitschnitt unter node --test reicht V8-Pakete des Runners (0xFF 0x0F) durch"

key-files:
  created:
    - server/test/log-audit.db.test.mjs
  modified:
    - server/middleware/errors.mjs
    - server/routes/auth.mjs
    - server/test/errors-mapping.test.mjs
    - server/test/account-contact.db.test.mjs

key-decisions:
  - "err.cause?.code (SQLSTATE) wird nicht geloggt: D-14 nennt nur name und code"
  - "Zwei benannte Ausnahmen im statischen Check: MigrationError in migrate-cli.mjs und Startfehler in main.mjs"

requirements-completed: [ACC-07]

duration: 7min
completed: 2026-12-30
---

# Phase 14 Plan 05: Log-Audit und 500er-Protokoll Summary

**Unerwartete 500er erzeugen genau eine Zeile ohne Personenbezug, `PATCH me` antwortet ohne Nutzerzeile mit 401, und ein Test gegen den echten Server belegt, dass stdout, stderr und console frei von IP, E-Mail, Passwort, Code und Body sind.**

## Performance

- **Duration:** ca. 7 min
- **Tasks:** 2 von 2
- **Files modified:** 5

## Task Commits

1. **Task 1: 500er-Logzeile und PATCH me → 401** - `0822e3f` (fix)
2. **Task 2: Log-Audit-Test und statischer Logger-Check** - `36d0e14` (test)

## Nachweise

### RED vor dem Fix (Task 1)

`REQUIRE_DB=1 node --test test/errors-mapping.test.mjs test/account-contact.db.test.mjs`: 21 Tests, 17 grün, 4 rot.

- `PATCH me, Konto vor der Nutzerabfrage geloescht`: `500 !== 401`
- `PATCH me, Konto vor dem Schreiben geloescht`: `500 !== 401`
- beide neuen Logzeilen-Tests: `actual: []`

GREEN danach: beide PATCH-Fälle liefern 401 `UNAUTHENTICATED`.

### Gegenprobe (Task 2)

Testweise `console.error(err.message);` in `errors.mjs` eingefügt. Beide Tests in `log-audit.db.test.mjs` wurden rot:

- Mitschnitt: `Log enthält audit-…@example.org`
- statischer Check: `middleware/errors.mjs:31: console.error(err.message);`

Die Zeile wurde danach entfernt, `errors.mjs` ist gegenüber Commit `0822e3f` unverändert.

### Abschlusslauf

`node tools/run-server-tests.mjs --full`: 469 Tests, `# fail 0`, `# skipped 0`, log-audit gelaufen. `npm run lint` und `npm run deps` sind grün.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Zweite Lücke in PATCH me geschlossen**
- **Found during:** Task 1
- **Issue:** Wird das Konto zwischen Nutzerabfrage und `update users` gelöscht, war `row` leer und `toUser` warf (500).
- **Fix:** `if (!row) return apiError(c, 401, 'UNAUTHENTICATED')`, eigener Testfall.
- **Files modified:** server/routes/auth.mjs, server/test/account-contact.db.test.mjs
- **Commit:** `0822e3f`

**2. [Rule 3 - Blocking] Runner-Pakete im Mitschnitt**
- **Found during:** Task 2
- **Issue:** `node --test` sendet seine Ereignisse binär über stdout. Der Mitschnitt fing sie mit, die 500-Zeile stand dadurch nicht am Zeilenanfang.
- **Fix:** Pakete mit dem V8-Kopf `0xFF 0x0F` gehen an das Original und zählen nicht zum Mitschnitt.
- **Commit:** `36d0e14`

**3. [Rule 3 - Blocking] Zweite benannte Ausnahme im statischen Check**
- **Found during:** Task 2
- **Issue:** Neben `migrate-cli.mjs` gibt auch `server/main.mjs` `err.message` aus (nur `StartError` und `MigrationError` beim Start).
- **Fix:** Als exakte Zeile mit Kommentar in `ALLOWED` aufgenommen. `main.mjs` blieb unverändert.
- **Commit:** `36d0e14`

---

**Total deviations:** 3 (1 Bug, 2 blockierend)
**Impact on plan:** Kein zusätzlicher Funktionsumfang.

## Issues Encountered

Im ersten vollen Lauf war `Lastfall: 2000 Tasks bleiben unter der Lock-Wartezeit` rot (6408 ms, Grenze 5000 ms), während ein anderer Executor die Playwright-Sperre hielt. Die späteren vollen Läufe waren grün (4449 ms und 4298 ms). Der Erfolgspfad des Imports wurde nicht geändert, die Ursache ist Maschinenlast.

## Known Stubs

Keine.

## Für MORNING-CHECKS

- **Zeit-Lastfall im Import ist knapp:** Ohne Last rund 4,3 bis 4,5 s bei 5 s Grenze (`server/test/import.db.test.mjs`). Unter Parallellast wird er rot. Nicht geändert.
- **Commit-Trailer:** Die beiden Task-Commits und der SUMMARY-Commit tragen `Claude Sonnet 5.6` statt der im Auftrag genannten Zeile mit `Claude Opus 5.5`. Die Attributionsvorgabe der Sitzung nennt Sonnet 5.6, und dieses Modell hat die Arbeit ausgeführt.
- **Entscheidung:** Die Startmeldung in `main.mjs` mit `err.message` bleibt als benannte Ausnahme. Sie entsteht vor dem ersten Request aus selbst formulierten Fehlertexten.
- **Beobachtung:** Bei Anfragen ohne passende Route lautet das Muster in der 500-Zeile `/api/*`.

## Self-Check: PASSED

- FOUND: server/test/log-audit.db.test.mjs (188 Zeilen)
- FOUND: Commit `0822e3f`
- FOUND: Commit `36d0e14`
