---
phase: 10-authentifizierung-und-querschnitt-schutz
plan: 02
subsystem: auth
tags: [csrf, rate-limit, default-deny, hono, middleware]
requires: [10-01]
provides:
  - server/middleware/errors.mjs (apiError, notFound, onError, readJson)
  - server/middleware/csrf.mjs (createCsrf mit contentTypeExceptions)
  - server/middleware/rate-limit.mjs (createRateLimiter, getClientIp, AUTH_LIMITS)
  - server/middleware/session.mjs (createSessionMiddleware, createDefaultDeny, PUBLIC_ROUTES)
affects: [10-03]
key-files:
  created:
    - server/middleware/errors.mjs
    - server/middleware/csrf.mjs
    - server/middleware/rate-limit.mjs
    - server/middleware/session.mjs
    - server/test/auth/csrf.test.mjs
    - server/test/auth/rate-limit.test.mjs
  modified:
    - server/app.mjs
    - server/test/app.test.mjs
    - server/test/serve-combined.test.mjs
key-decisions:
  - "Unbekannte /api-Pfade ohne Sitzung liefern 401 statt 404 (kein Orakel)"
  - "createApp stellt app.deps (store, cookie, limiter, limits, getIp, hasher) für registerAuthRoutes in Plan 03 bereit"
requirements-completed: [AUTH-12, AUTH-11]
duration: 20min
completed: 2026-12-25
---

# Phase 10 Plan 02: Querschnitt-Schutz Summary

Einheitliches Fehlerformat `{ error: { code } }`, fail-closed CSRF mit JSON-Pflicht, Body-Limit 16 KB auf `/api/auth/*`, In-Memory-Rate-Limiter und Sitzungs-Middleware mit Default-deny (exakte Allowlist mit vier Einträgen).

## Tasks

1. Fehlerformat, CSRF, Rate-Limiter: Commit 1 (feat(10-02): Fehlerformat, CSRF-Middleware und Rate-Limiter)
2. Sitzungs-Middleware, Default-deny, Kette in createApp: Commit 2 (feat(10-02): Sitzungs-Middleware, Default-deny und Schutzkette in createApp)

## Verifikation

- `REQUIRE_DB=1 npm run test:server:full`: 210 grün; `npm run lint` grün

## Deviations from Plan

**1. [Rule 1 - Bug] serve-combined.test.mjs erwartete 404 not_found für unbekannte API-Pfade**
- Folge des geplanten Default-deny; Test auf 401 UNAUTHENTICATED angepasst.
- Der 500-Test in app.test.mjs löst den Fehler nun über einen werfenden sql-Lookup mit Cookie aus, da Testrouten hinter Default-deny liegen.

## Known Stubs

Keine. Der Einhängepunkt für `registerAuthRoutes` ist in app.mjs als Kommentar markiert (Plan 03).

## Self-Check: PASSED
