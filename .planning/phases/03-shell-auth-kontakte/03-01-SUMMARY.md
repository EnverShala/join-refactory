---
phase: 03-shell-auth-kontakte
plan: 01
subsystem: routing-session
tags: [guard, session, serve]
requires: []
provides: [Server-Allowlist fuer 11 Root-Seiten, session.js, guard.js]
affects: [03-02, 03-03, 03-04]
key-files:
  created: [src/app/auth/session.js, src/boot/guard.js, test/unit/auth-session.test.mjs, test/unit/guard.test.mjs]
  modified: [scripts/serve.mjs, test/unit/serve.test.mjs, styles/20-base.css]
requirements-completed: [NAV-04, AUTH-04]
completed: 2026-12-22
---

# Phase 3 Plan 01: Routing- und Session-Fundament Summary

Server-Allowlist fuer alle Seiten, DOM-freies Session-Modul mit safeNext (Allowlist, Origin, Backslash/`//`-Abweisung) und klassisches Guard-Skript mit pageshow-Pruefung und `html[data-guard]`-CSS.

## Commits
- f92aab7 serve.mjs-Allowlist + Tests
- 29ec94f session.js + Tests
- (Guard-Commit) guard.js, guard.test.mjs, 20-base.css

## Deviations
Keine. Hinweis: Der 301-Redirect greift laut Server fuer jede allowlistete .html unabhaengig von der Dateiexistenz; Tests pruefen deshalb direkt.

## Tests
`npm run test:fast` gruen (243 Tests).

## Self-Check: PASSED
