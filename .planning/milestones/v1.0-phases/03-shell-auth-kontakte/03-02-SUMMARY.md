---
phase: 03-shell-auth-kontakte
plan: 02
subsystem: auth
tags: [pbkdf2, webcrypto, indexeddb, registry]
requires: [03-01]
provides: [AuthGateway-Interface, LocalAuthGateway, Registry join-accounts]
key-files:
  created: [src/app/auth/password.js, src/app/auth/gateway.js, src/app/auth/registry.js, src/app/auth/local-gateway.js, test/unit/auth-password.test.mjs, test/unit/auth-gateway.test.mjs]
requirements-completed: [AUTH-01, AUTH-02, AUTH-06]
completed: 2026-12-22
---

# Phase 3 Plan 02: Auth-Kern Summary

PBKDF2-SHA256 (600 000 Iterationen, 16-Byte-Salt) mit Registry-DB `join-accounts` und `LocalAuthGateway` hinter dem Interface signUp/logIn/logInGuest/logOut/currentAccount/renameCurrent, vollständig DOM-frei unit-getestet.

## Commits
- feat(03-02): PBKDF2-Hashing und AuthError
- feat(03-02): Registry und LocalAuthGateway mit Tests

## Umsetzung
- signUp seedet 4 Standardspalten, legt Self-Kontakt an und speichert `meta.selfContactId`.
- E-Mail-Eindeutigkeit im selben readwrite-Tx plus unique-Index `byEmail` (ConstraintError wird zu EMAIL_TAKEN).
- logIn: unbekannte E-Mail und falsches Passwort liefern INVALID_CREDENTIALS, bei unbekannter E-Mail läuft eine Dummy-Ableitung.
- Passwortlänge 8 bis 128 wird in logIn geprüft.

## Deviations from Plan
None - plan executed as written. (Test-Detail: Repo-Close im Test per Proxy neutralisiert, damit nach signUp gelesen werden kann.)

## Hinweise
- Browser-Variante `createAuthGateway` (IndexedDB, unique-Index v1) ist nur per Node-Tests mit Memory-Engine abgedeckt, ein echter Browserlauf steht noch aus (Konsumenten in späteren Plänen).
- logInGuest schreibt nur den Marker; Seed folgt in 03-06.

## Self-Check: PASSED
