---
phase: 11-rest-api-httprepository-und-moduswechsel
plan: 09
subsystem: data
tags: [moduswechsel, auth-gateway, 401, indexeddb, labels, tdd]

requires:
  - phase: 11-rest-api-httprepository-und-moduswechsel
    provides: createHttpRepository mit onUnauthenticated (11-08)
provides:
  - openRepositoryFor (src/data/open-for-account.js)
  - Konten mit mode 'server' und ServerAuthGateway.onUnauthenticated
  - LocalAuthGateway mit bei Bedarf geöffneter Registry
  - DEFAULT_LABEL_IDS
affects: [11-10]

tech-stack:
  added: []
  patterns:
    - "Die Datenquelle wird nur am Konto-Objekt gewählt, ohne Rückfall"
    - "Feste IDs plus ignorierter CONFLICT machen Erststart-Daten doppelsicher"

key-files:
  created:
    - src/data/open-for-account.js
    - test/unit/open-for-account.test.mjs
  modified:
    - src/app/auth/http-gateway.js
    - src/app/auth/local-gateway.js
    - src/app/default-labels.js
    - test/unit/http-gateway.test.mjs
    - test/unit/auth-gateway.test.mjs
    - test/unit/default-labels.test.mjs

key-decisions:
  - "Der 401-Handler im Gateway greift nur beim Code UNAUTHENTICATED, damit ein falsches altes Passwort nicht als Sitzungsablauf gilt"
  - "Mit Handler löscht das Gateway den Marker nicht selbst: expireSession (11-10) liest daraus erst die accountId"
  - "Ein gescheitertes Öffnen der Konto-Registry wird nicht memoisiert und darf wiederholt werden"

requirements-completed: []
completed: 2026-12-29
---

# Phase 11 Plan 09: Weiche, Gateways und Standard-Labels Summary

**`openRepositoryFor` wählt allein am Konto-Objekt zwischen IndexedDB und `HttpRepository`; der Server-Login legt keine lokale Datenbank mehr an, und die vier Standard-Labels haben feste UUIDs.**

## Accomplishments

- `openRepositoryFor(account, { titles, onUnauthenticated })`: Im Servermodus wird `http-repository.js` dynamisch geladen und die Standardspalten werden gesät, wenn `meta.seeded` fehlt. Kein Rückfall.
- `ServerAuthGateway`: Konten tragen `mode: 'server'`, `seedLocalAccount` ist entfernt, `onUnauthenticated` ist Option und setzbares Feld.
- `createAuthGateway()` öffnet `join-accounts` erst, wenn eine Registry-Methode gebraucht wird.
- `ensureDefaultLabels` legt mit `DEFAULT_LABEL_IDS` an; zwei parallele Starts ergeben vier Labels.

## Task Commits

1. **Task 1: openRepositoryFor** - `1b1edd2` (test, RED), `6249b69` (feat, GREEN)
2. **Task 2: Gateways** - `9824b87` (test, RED), `ba9e544` (feat, GREEN)
3. **Task 3: Standard-Labels** - `3fd890e` (test, RED), `0789b45` (feat, GREEN)

## Verifikation

- `npm run test:unit`: 614 von 614 grün.
- `npm run lint`: ohne Befund.
- E2E lokal gezielt: 37 Tests zu Login, Signup, Registrierung und Konto grün; 69 Tests aus `labels`, `board`, `network`, `storage`, `smoke` (Namensfilter) grün.
- Server-E2E (`playwright.server.config.js`): 19 von 19 grün.
- Nicht ausgeführt: die vollständige E2E-Suite (Speichervorgabe im Auftrag, abweichend vom Abschnitt `verification` des Plans) und `npm run test:server:full` (kein Server-Code geändert).

## Deviations from Plan

**1. [Rule 1 - Bug] 401-Handler nur bei `UNAUTHENTICATED`**
- **Gefunden bei:** Task 2
- **Problem:** Laut Plan sollte jede 401 außerhalb von `GET /api/auth/me` den Handler auslösen. Ein falsches altes Passwort liefert aber ebenfalls 401 (`INVALID_CREDENTIALS`) und hätte zur Anmeldung umgeleitet, mit dauerhaft offenem Aufruf.
- **Lösung:** Der Handler greift nur beim Fehlercode `UNAUTHENTICATED`; Logout ist wie geplant ausgenommen. Mit Test.
- **Dateien:** `src/app/auth/http-gateway.js`, `test/unit/http-gateway.test.mjs`
- **Commit:** `ba9e544`

## Zwischenstand bis Plan 11-10

Die Seiten (`board`, `contacts`, `dashboard`, `settings`, `palette`) rufen noch `openRepository(account.id)` auf. Weil der Server-Login nicht mehr sät, sieht ein Server-Konto bis zur Umstellung in 11-10 ein leeres lokales Board ohne Spalten. Dieser Stand darf nicht einzeln ausgeliefert werden.

## Hinweise für 11-10

- `expireSession` muss den Marker selbst löschen; mit gesetztem Handler tut das Gateway es nicht.
- Gateway und `HttpRepository` rufen ihren Handler je einmal auf. Die Sperre gegen doppelte Weiterleitung gehört in `expireSession`.
- Ist IndexedDB gesperrt, erscheint der Fehler eines lokalen Kontos jetzt beim ersten Registry-Zugriff; auf `/login` ohne Marker also erst beim Absenden.

## TDD Gate Compliance

Alle drei Tasks haben getrennte RED- und GREEN-Commits.

## Commit-Trailer

Die Commits tragen laut Auftrag `Co-Authored-By: Claude Opus 5.5`. Ausgeführt wurde der Plan von Claude Sonnet 5.6. Nichts wurde gepusht.

## Known Stubs

Keine.

## Self-Check: PASSED

- Dateien vorhanden: `src/data/open-for-account.js`, `test/unit/open-for-account.test.mjs`
- Commits vorhanden: `1b1edd2`, `6249b69`, `9824b87`, `ba9e544`, `3fd890e`, `0789b45`
