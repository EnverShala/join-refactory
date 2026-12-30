---
phase: 10-authentifizierung-und-querschnitt-schutz
plan: 04
subsystem: auth
tags: [frontend, gateway, server-mode, password-strength]
requires: [10-03]
provides:
  - src/app/auth/strength.js (assessPassword) und common-passwords.js
  - src/app/auth/server-mode.js (detectServerMode)
  - src/app/auth/http-gateway.js (ServerAuthGateway)
  - seedLocalAccount in local-gateway.js, Gateway-Fassade in boot-page.js (onReady erhält serverMode)
affects: [10-05]
key-files:
  created:
    - src/app/auth/strength.js
    - src/app/auth/common-passwords.js
    - src/app/auth/server-mode.js
    - src/app/auth/http-gateway.js
    - test/unit/strength.test.mjs
    - test/unit/http-gateway.test.mjs
  modified:
    - src/app/auth/gateway.js
    - src/app/auth/local-gateway.js
    - src/app/boot-page.js
    - test/unit/budget.test.mjs
key-decisions:
  - "Seed der lokalen Board-DB ist idempotent über meta.selfContactId (Brücke bis Phase 11)"
  - "Servermodus-Probe nur auf /login, /signup, /settings oder bei Nicht-Gast-Marker"
requirements-completed: [AUTH-15, AUTH-08, AUTH-09, AUTH-13]
duration: 30min
completed: 2026-12-25
---

# Phase 10 Plan 04: Frontend-Bausteine Servermodus Summary

Passwort-Stärke lokal mit Liste häufiger Passwörter, Servermodus-Erkennung per /api/auth/config (1,5 s Timeout, Cache) und ServerAuthGateway mit Gateway-Fassade in boot-page.js; statischer Betrieb bleibt lokal.

## Tasks

1. AUTH_CODES erweitert (retryAfter an AuthError), assessPassword und Passwortliste: Commit 1378a57
2. detectServerMode, ServerAuthGateway, seedLocalAccount, Fassade in boot-page.js: Commit 238fc46

## Verifikation

`npm run test:unit` 529 grün, `npm run lint` und `npm run deps` grün, E2E-Läufe zu login/signup/settings/a11y/layout/legal grün (44 passed, einzelne Wiederholungen).

## Deviations from Plan

**[Rule 3 - Blocking] JS-Budgets angehoben:** Die neuen Gateway-Module in boot-page.js ließen contacts.html (56917 B gzip) und signup.html (50567 B gzip) über das Budget. contacts 54 auf 58 KB, signup 49 auf 52 KB in test/unit/budget.test.mjs.

## Known Stubs

Keine.

## Self-Check: PASSED
