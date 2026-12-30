---
phase: 10-authentifizierung-und-querschnitt-schutz
plan: 03
subsystem: auth
tags: [auth-routes, signup, login, session, default-deny]
requires: [10-02]
provides:
  - server/routes/auth.mjs (registerAuthRoutes: config, signup, login, logout, me GET/PATCH, password)
  - server/test/helpers/auth.mjs (makeAuthApp, createCountingHasher, cookieFrom)
affects: [10-04]
key-files:
  created:
    - server/routes/auth.mjs
    - server/test/helpers/auth.mjs
    - server/test/auth/signup.db.test.mjs
    - server/test/auth/login.db.test.mjs
    - server/test/auth/password-change.db.test.mjs
    - server/test/auth/default-deny.test.mjs
  modified:
    - server/app.mjs
    - server/main.mjs
key-decisions:
  - "Signup-Code-Feld im Body heißt `code`; Vergleich über sha256 plus timingSafeEqual, Fehlversuche zählen in signupCodeIp"
  - "Signup-Limits per check vor hit, damit erst der 4. Versuch (E-Mail) bzw. 6. (IP) 429 liefert"
  - "createApp akzeptiert `store` und nutzt standardmäßig createPasswordHasher()"
requirements-completed: [AUTH-07, AUTH-08, AUTH-09, AUTH-11, AUTH-12, AUTH-13]
duration: 25min
completed: 2026-12-25
---

# Phase 10 Plan 03: Auth-Routen Summary

Auth-Endpunkte unter /api/auth (config, signup, login, logout, me, password) mit Rate-Limits, Sitzungsrotation gegen Fixation, gleichförmigem Login-Fehler samt einer Hash-Ableitung, stündlichem Sitzungs-Purge und einem Routen-Iterationstest für Default-deny und CSRF.

## Tasks

1. Routen config, signup, login, logout, me, password: Commit 1 (feat(10-03): Auth-Routen ...)
2. Purge in main.mjs, Passwortwechsel-Test, default-deny-Iterationstest: Commit 2 (feat(10-03): stündliches Sitzungs-Purge ...)

## Verifikation

- `REQUIRE_DB=1 npm run test:server:full`: 229 grün; `npm run lint` grün

## Deviations from Plan

Der Passwortwechsel-Handler wurde bereits in Task 1 in auth.mjs angelegt (gleiche Datei); getestet und committet mit Task 2. Rotation der aktuellen Sitzung läuft nach der Transaktion (Passwort plus Löschen fremder Sitzungen atomar, danach `store.rotate`).

## Known Stubs

Keine.

## Self-Check: PASSED
