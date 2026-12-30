---
phase: 10-authentifizierung-und-querschnitt-schutz
plan: 01
subsystem: auth
tags: [argon2id, scrypt, sessions, cookie, postgres, hono]
requires: []
provides:
  - Migration 0005 (users, sessions)
  - server/auth/password.mjs (hashPassword, verifyPassword, needsRehash, verifyDummy, createPasswordHasher)
  - server/auth/email.mjs (normEmail)
  - server/auth/sessions.mjs (createSessionStore)
  - server/auth/cookie.mjs (createSessionCookie)
affects: [10-02, 10-03]
tech-stack:
  added: []
  patterns: [PHC-artiger Hash-String, Semaphore mit Queue-Grenze, Token nur als sha256, einzige Cookie-Konfiguration]
key-files:
  created:
    - server/migrations/0005_auth.sql
    - server/auth/password.mjs
    - server/auth/email.mjs
    - server/auth/sessions.mjs
    - server/auth/cookie.mjs
    - server/test/auth/password.test.mjs
    - server/test/auth/cookie.test.mjs
    - server/test/auth/sessions.db.test.mjs
key-decisions:
  - "verifyDummy leitet mit festem Salt und aktuellen Parametern genau einmal ab, ohne Dummy-Hash-Erzeugung"
  - "Argon2-Parameter aus gespeicherten Strings werden nach oben begrenzt (Schutz vor manipulierten Zeilen)"
  - "Sitzungs-TTL und Remember-Dauer als Parameter von createSessionStore (Config-Werte sessionTtlHours, sessionRememberDays)"
requirements-completed: [AUTH-10, AUTH-08]
duration: 25min
completed: 2026-12-25
---

# Phase 10 Plan 01: Auth-Fundament Summary

Argon2id-Hashing (scrypt-Fallback) mit Semaphore, Sitzungsspeicher mit sha256-Tokenhash und eine zentrale `__Host-join_session`-Cookie-Konfiguration, dazu Migration 0005.

## Tasks

1. Migration 0005 und Passwort-Hashing: a5a8879
2. Sitzungsspeicher und Cookie-Konfiguration: 360286c

## Verifikation

- `REQUIRE_DB=1 REQUIRE_SERVER=1 npm run test:server:full`: 192 grün, 0 übersprungen
- `npm run lint`, `npm run deps` grün; keine neuen Abhängigkeiten
- Dev-DB migriert (`npm run migrate`: 1 angewendet)

## Deviations from Plan

None - plan executed exactly as written. Zwei Testfehler (falsches Testdatum, Restdaten zwischen Tests) wurden in den Tests selbst behoben, nicht im Produktionscode.

## Known Stubs

Keine. `users.contact_id` ist absichtlich ohne Fremdschlüssel (Verknüpfung Phase 13).

## Self-Check: PASSED
