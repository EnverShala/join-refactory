---
phase: 11-rest-api-httprepository-und-moduswechsel
plan: 13
subsystem: testing
tags: [playwright, e2e-server, contract-suite, zwei-nutzer, httprepository]

requires:
  - phase: 11-rest-api-httprepository-und-moduswechsel
    provides: HttpRepository (Plan 08), Moduswahl auf allen Seiten (Plan 11), REST- und Anhang-Routen (Pläne 04 bis 07)
provides:
  - Lockere Contract-Instanz auf Port 4175 mit Reset-Endpunkt und eigener Wegwerf-DB
  - Contract-Suite im Browser gegen den echten Server
  - Zwei-Nutzer-E2E auf dem gemeinsamen Board
  - Gemeinsame Server-E2E-Helfer (test/e2e-server/helpers.js)
affects: [11-14]

tech-stack:
  added: []
  patterns:
    - "Testlockerungen nur über createApp-Parameter in tools/e2e-server.mjs; /__e2e/-Endpunkte nie in server/"
    - "Zwei-Nutzer-Tests: je Nutzer ein eigener Kontext samt Seite, weil der Marker im sessionStorage des Tabs liegt"

key-files:
  created:
    - test/contract/http-browser-runner.mjs
    - test/e2e-server/contract.spec.js
    - test/e2e-server/helpers.js
    - test/e2e-server/shared-board.spec.js
  modified:
    - tools/e2e-server.mjs
    - tools/e2e-teardown.mjs

key-decisions:
  - "Port 4175 wird vor 4174 geöffnet, weil Playwright nur auf den Health-Check von 4174 wartet"
  - "Contract-Tests nutzen eine per Route eingespeiste leere Seite statt einer App-Seite"
  - "Verzögertes Löschen wird im E2E durch Schließen des Hinweises festgeschrieben"

requirements-completed: [SYNC-01, SYNC-07, SYNC-08]

duration: ca. 25min
completed: 2026-12-29
---

# Phase 11 Plan 13: Browser-Nachweis für das gemeinsame Board Summary

**Die unveränderte Contract-Suite (42 Fälle) und acht Zwei-Nutzer-Szenarien laufen im Edge gegen den echten Server mit Cookie, CSRF-Prüfung und Blob-Übertragung grün.**

## Accomplishments

- Port 4174 bleibt streng; Port 4175 hat gelockerte Bildprüfung, den Meta-Schlüssel `x`, offene Registrierung und `/__e2e/reset`. Beide Wegwerf-DBs löscht das globalTeardown.
- Zwei Nutzer sehen dieselben vier Spalten und Standard-Labels ohne Doppel, auch bei gleichzeitigem Erststart.
- Belegt sind Sichtbarkeit nach Neuladen, 200/409 bei parallelen Updates, `server.gone.task` und `server.gone.contact` bei Fremdlöschung, Anhänge (401 ohne Sitzung, 404 nach Löschen) und Undo.
- Produktcode wurde nicht geändert.

## Task Commits

1. **Task 1: Contract-Server auf Port 4175 und Teardown** - `c23a89e`
2. **Task 2: Contract-Suite im Browser über HTTP** - `17a52d7`
3. **Task 3: Zwei-Nutzer-E2E** - `ce4e521`

## Verifikation

- `npm run test:e2e:server`: 69 Tests. Vier vollständige Läufe, davon drei mit 69 von 69 grün und einer (der erste) mit einem Fehlschlag, siehe unten.
- `npm run test:unit`: 630 von 630 grün. `npm run lint` ohne Befund.
- `grep -rn "__e2e" server` ohne Treffer (T-11-45); `test/contract/cases.mjs` unverändert.
- Die lokale E2E-Suite (`test/e2e`) wurde nicht ausgeführt; der Plan ändert keine Datei, die sie nutzt.

## Offener Punkt: sporadischer Fehlschlag beim Abmelden

- **Test:** `auth-server.spec.js`, "Logout macht den alten Cookie ungültig (401)", einmal in vier Gesamtläufen und einem Einzellauf der Datei.
- **Beobachtung:** Nach dem Klick auf "Abmelden" landete die Seite auf `/login?next=%2Fdashboard&reason=expired` statt auf `/login`. Die 16 folgenden Tests der seriellen Datei liefen dadurch nicht.
- **Vermutete Ursache (nicht nachgestellt):** Der Test klickt kurz nach dem Laden der Übersicht. Eine noch laufende Datenanfrage erhält nach dem Löschen der Sitzung 401, und `expireSession()` leitet vor dem Abmelde-Ablauf um. Nutzer sähen dann fälschlich "Sitzung abgelaufen".
- **Nicht behoben:** Ursache liegt außerhalb dieses Plans; `src/app/shell.js` gehört in dieser Welle zu 11-12. Vorschlag: Beim Start des Abmeldens `expireSession` unterdrücken. In 11-14 prüfen.

## Deviations from Plan

- Kein Eintrag in `deferred-items.md`; der offene Punkt steht nur hier, um einen Merge-Konflikt mit dem parallelen Worktree zu vermeiden.
- Der Plan nennt keine Fallzahl; `cases.mjs` enthält 42 Fälle, alle laufen ohne Überspringen.
- Die Server-E2E lief während der Ausführung parallel zu 11-12; bei belegtem Port wurde gewartet, die Ports blieben unverändert.

## Known Stubs

Keine.

## Self-Check: PASSED

- Dateien vorhanden: `test/contract/http-browser-runner.mjs`, `test/e2e-server/contract.spec.js`, `test/e2e-server/helpers.js`, `test/e2e-server/shared-board.spec.js`
- Commits vorhanden: `c23a89e`, `17a52d7`, `ce4e521`
