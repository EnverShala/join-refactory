---
phase: 08-server-fundament
plan: 01
subsystem: infra
tags: [hono, postgres, check-deps, eslint, npm-scripts]
requires: []
provides:
  - server/-Paket mit drei exakt gepinnten Laufzeit-Deps
  - check-deps mit Server-Allowlist und Import-Scan
  - tools/run-server-tests.mjs und alle Root-Skripte der Phase 8
affects: [08-02, 08-03, 08-04, 08-05, 08-06]
tech-stack:
  added: [hono 5.0.5, "@hono/node-server 2.2.0", postgres 4.3.0]
  patterns: [Allowlist-Prüfung per check-deps, Test-Wrapper mit Skip ohne Installation]
key-files:
  created: [server/package.json, server/package-lock.json, server/.npmrc, .gitattributes, tools/run-server-tests.mjs]
  modified: [.gitignore, eslint.config.js, tools/check-deps.mjs, test/unit/check-deps.test.mjs, package.json]
key-decisions:
  - "server/.npmrc mit save-exact und ignore-scripts (Lieferkettenschutz)"
  - "Root-package.json bleibt ohne Laufzeit-Deps; Server-Deps nur in server/package.json"
requirements-completed: [SRV-03, SRV-05]
duration: 15min
completed: 2026-12-24
---

# Phase 8 Plan 01: Server-Fundament Summary

Eigenes `server/`-Paket mit genau hono, @hono/node-server und postgres (exakt gepinnt), `check-deps` erzwingt Allowlist und Import-Regeln, `npm run test:server` läuft getrennt und ohne Server-Installation.

## Tasks

1. Server-Paket, .gitignore (.env), .gitattributes, ESLint: 84e7164
2. check-deps Server-Regeln plus 8 Tests: 4f2f4cb
3. Test-Wrapper und Root-Skripte: e83c043

## Deviations from Plan

None - plan executed exactly as written.

## Known Stubs

Skripte `server` und `migrate` verweisen auf Dateien, die erst Plan 05 anlegt (laut Plan erwartet).

## Self-Check: PASSED
