---
phase: 10-authentifizierung-und-querschnitt-schutz
plan: 09
subsystem: auth
tags: [cookie, session, health-check, hono, gap-closure]

requires:
  - phase: 10-authentifizierung-und-querschnitt-schutz
    provides: createSessionCookie, createSessionMiddleware, Health-Route mit Zeitlimit
provides:
  - Remember-Cookie-Max-Age folgt SESSION_REMEMBER_DAYS (WR-01)
  - GET/HEAD /api/health läuft ohne Sitzungs-Lookup (WR-06)
affects: [auth, hosting, monitoring]

tech-stack:
  added: []
  patterns:
    - "SESSIONLESS_PATHS: exakte Pfade, die die Sitzungs-Middleware ohne Cookie-Auswertung durchreicht (nur GET/HEAD)"

key-files:
  created:
    - server/test/auth/health-session.test.mjs
  modified:
    - server/auth/cookie.mjs
    - server/middleware/session.mjs
    - server/test/auth/cookie.test.mjs

key-decisions:
  - "Cookie-Lebensdauer kommt aus config.sessionRememberDays, Standard 30 Tage, falls der Wert fehlt"
  - "Health-Ausnahme in der Sitzungs-Middleware statt Umstellung der Reihenfolge in app.mjs; Default-deny bleibt unverändert"

requirements-completed: [AUTH-08, AUTH-12]

duration: 3min
completed: 2026-12-26
---

# Phase 10 Plan 09: Remember-Dauer und Health-Check Summary

**Das Remember-Cookie lebt jetzt genau SESSION_REMEMBER_DAYS Tage, und GET /api/health antwortet auch mit Sitzungscookie und hängender Datenbank nach dem Zeitlimit mit 503.**

## Performance

- **Duration:** ca. 3 min
- **Completed:** 2026-12-26T22:51:53Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments

- WR-01: `Max-Age = sessionRememberDays * 86400`, belegt für 90 Tage (7776000), 1 Tag (86400) und den Standard (2592000)
- WR-06: Die Sitzungs-Middleware überspringt `/api/health` (GET/HEAD); `withTimeout` kann nicht mehr durch `store.lookup()` umgangen werden
- `npm run test:server`: 236 Tests grün, keine Skips; `npm run lint` grün

## Task Commits

1. **Task 1: Remember-Cookie-Max-Age** - `76377ef` (test), `f17bfe7` (feat)
2. **Task 2: Health-Check ohne Sitzungs-Lookup** - `0939d79` (test), `d8814af` (feat)

## TDD Gate Compliance

Beide Tasks: RED vor der Umsetzung beobachtet (fehlschlagende Tests), danach GREEN. Kein Refactor-Commit nötig.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Server-Abhängigkeiten im Worktree installiert**
- **Found during:** Task 1
- **Issue:** `server/node_modules` fehlte im Worktree, `hono` war nicht auflösbar
- **Fix:** `npm ci --ignore-scripts` in `server/` aus der eingecheckten Lockdatei; keine neuen Pakete, Lockdatei unverändert
- **Files modified:** keine versionierten

**Total deviations:** 1 (Rule 3). Kein Scope-Zuwachs.

## Issues Encountered

`HEAD /api/health` liefert 401, weil nur `GET /api/health` in `PUBLIC_ROUTES` steht. Ohne Cookie war das schon vorher so. Neu ist: Auch mit gültigem Sitzungscookie kommt jetzt 401 (vorher 200), da die Sitzung für diesen Pfad nicht mehr geladen wird. Der Plan verlangt die Ausnahme für GET und HEAD bei unverändertem Default-deny, deshalb wurde nichts an der Allowlist geändert. Falls ein Monitoring HEAD nutzen soll, `'HEAD /api/health'` in `PUBLIC_ROUTES` ergänzen.

## Known Stubs

Keine.

## User Setup Required

Keine.

## Self-Check: PASSED

- Dateien vorhanden: `server/auth/cookie.mjs`, `server/middleware/session.mjs`, `server/test/auth/cookie.test.mjs`, `server/test/auth/health-session.test.mjs`
- Commits vorhanden: `76377ef`, `f17bfe7`, `0939d79`, `d8814af`
