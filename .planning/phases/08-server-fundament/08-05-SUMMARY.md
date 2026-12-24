---
phase: 08-server-fundament
plan: 05
subsystem: server
tags: [hono, node-http, same-origin, csp, migrations]
requires: [08-02, 08-03]
provides:
  - createStaticHandler und HEADERS aus scripts/serve.mjs
  - createApp (Hono, /api/health)
  - createCombinedServer, start (server/main.mjs)
  - migrate-CLI (npm run migrate)
affects: [08-06]
key-files:
  created:
    - server/app.mjs
    - server/main.mjs
    - server/db/migrate-cli.mjs
    - server/test/app.test.mjs
    - server/test/serve-combined.test.mjs
  modified:
    - scripts/serve.mjs
requirements-completed: [SRV-01, SRV-06]
duration: 20min
completed: 2026-12-24
---

# Phase 8 Plan 05: Same-origin-Server Summary

Ein Prozess liefert Frontend (unveränderter Statik-Handler) und Hono-API unter `/api` mit derselben CSP aus; Start prüft Config und DB und migriert automatisch.

## Tasks

1. `scripts/serve.mjs`: `HEADERS` und `createStaticHandler` exportiert, `createAppServer` delegiert (d9391ff). serve.test.mjs unverändert grün.
2. `server/app.mjs`: `/api/health` (200 ok / 503 db_unavailable), generische 404/500-JSON-Antworten, Header-Middleware aus `HEADERS`, kein `err.message` (142d5b5).
3. `server/main.mjs`, `server/db/migrate-cli.mjs`: Routing per `/^\/api(\/|\?|$)/`, Startablauf (loadConfig, DB-Probe mit 10-s-Timeout, Migrationen, listen), Fehlerausgabe ohne Stacktrace und ohne Passwort, Exit-Code 1 über `process.exitCode`.

## Deviations from Plan

- Worktree-Basis war nicht f96c906; per vorgeschriebenem `git reset --hard f96c906` korrigiert.
- Header werden bei notFound/onError zusätzlich explizit gesetzt (vom Plan als Fallback vorgesehen).
- `reportError` wird aus main.mjs exportiert und von migrate-cli.mjs wiederverwendet.

## Verification

`npm run test:fast` grün (lint, contrast, deps, unit, 36 Server-Tests). Lauf mit echter Postgres folgt in Plan 06. Kein Server-Prozess bleibt offen (Port 0 in Tests).

## Known Stubs

Keine. `config` in `createApp` ist bewusst bis Phase 10 ungenutzt.

## Self-Check: PASSED
