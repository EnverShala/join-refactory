---
phase: 08-server-fundament
plan: 06
subsystem: infra
tags: [docker, postgres, csp, abnahme, playwright]
requires:
  - phase: 08-04
    provides: Server mit CSP und Health-Endpoint
  - phase: 08-05
    provides: DB-Tests und Migrationen
provides:
  - Abnahme der Docker-abhängigen Erfolgskriterien von Phase 8
  - Abschnitt "Phase 08 Abnahme" in MORNING-CHECKS.md
affects: [phase-09]
tech-stack:
  added: []
  patterns: [securitypolicyviolation-Listener per addInitScript für CSP-Prüfung]
key-files:
  created: []
  modified: [.planning/MORNING-CHECKS.md]
key-decisions:
  - "A3 bestätigt: REGISTRATION=code bleibt Default"
requirements-completed: [SRV-01, SRV-02, SRV-05, SRV-06]
duration: n/a
completed: 2026-12-24
---

# Phase 8 Plan 06: Abnahme Server-Fundament Summary

**Docker-Abnahme des Server-Fundaments: Postgres per Compose, Server same-origin, 55/55 DB-Tests ohne Skips, CSP-Konsole per Playwright/Edge ohne Verstöße.**

## Ablauf

Docker war anfangs nicht erreichbar (Task 1 dokumentierte das zunächst als offenen Morning-Check), wurde dann gestartet, und alle Prüfungen liefen nach.

## Ergebnisse

- `REQUIRE_DB=1 npm run test:server`: 55/55 grün, 0 übersprungen. A1 grün (`tx.unsafe` mit mehreren Statements funktioniert). Keine `join_%_test`-Datenbanken zurückgeblieben.
- `/api/health` liefert 200 `{"status":"ok"}`; CSP-Header `default-src 'self' ...`.
- `npm run migrate`, zweiter Lauf: "0 angewendet, 1 unverändert".
- A2 bestätigt: `schema_origin=join-v2` überlebt `db:down`/`db:up`, Volume `join_join-pgdata`, Mount `/var/lib/postgresql`.
- A3 vom Nutzer bestätigt: `REGISTRATION=code` bleibt Default.
- A4: Ports frei.
- Browser (Playwright, Edge-Channel, `npm run server`): `/` (Anmelden · Join), Gast-Login, `/dashboard`, `/board` (24 Karten), `/contacts`. Der `securitypolicyviolation`-Listener erfasste null Verstöße, keine Konsolenfehler oder -warnungen, keine pageerrors.
- Task 2 (Checkpoint): als freigegeben behandelt. MORNING-CHECKS-Punkt abgehakt.

## Task Commits

1. Task 1: ec6be63, 4cc829d (Morning-Checks Phase 08)
2. Task 2: Checkpoint, Abnahme im Abschnitt MORNING-CHECKS (Docs-Commit dieses Plans)

## Deviations from Plan

None - plan executed exactly as written. Keine Bugs gefunden.

## Beobachtung

`npm run db:down` nutzt `--profile test` und entfernt dadurch auch `db-test`. Kein Fehler, nur zu wissen.

## Issues Encountered

Docker anfangs nicht gestartet; nach dem Start behoben.

## Self-Check: PASSED
