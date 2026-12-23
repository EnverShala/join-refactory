---
phase: 07-rechtliches-datenhoheit-h-rtung
plan: 10
subsystem: testing
tags: [lighthouse, budget, csp, hosting]
requires: [07-08, 07-09]
provides: [npm run lighthouse, budget.test.mjs, docs/hosting-headers.md]
key-files:
  created: [tools/lighthouse-audit.mjs, test/unit/budget.test.mjs, docs/hosting-headers.md]
  modified: [package.json, package-lock.json, tools/check-deps.mjs, test/unit/check-deps.test.mjs, test/unit/csp.test.mjs, test/unit/serve.test.mjs]
requirements-completed: [QLT-01]
duration: ~1h
completed: 2026-12-23
---

# Phase 7 Plan 10: Lighthouse-Audit, Byte-Budget, Header-Doku Summary

`lighthouse` 13.9.1 (exakt gepinnt, nur devDependency, Repo GoogleChrome/lighthouse per `npm view` bestätigt), Audit-Skript über Playwright-Persistent-Context (Edge), gzip-Budget-Test je Seite und Header-Vorlage mit Drift-Test.

## Ergebnisse
- `tools/lighthouse-audit.mjs`: Port 4199, Median aus `--runs`, Exit 1 unter Performance 0.95 / Accessibility 1, Exit 2 bei fehlender Session; Ausgabe `test-results/lighthouse/summary.json` (bereits ignoriert). `/login` und `/signup` werden vor dem Gast-Login gemessen, da eingeloggt auf das Dashboard umgeleitet wird.
- `budget.test.mjs`: statischer Importgraph, Budgets Messwert + 10 % (gemessen am 2026-12-23). Statische Seiten JS 524 B, CSS 4,2 KB gzip. App-Seiten: board 97 KB JS, übrige 45 bis 50 KB JS, CSS ca. 20 KB.
- `docs/hosting-headers.md` mit nginx und Caddy; Drift-Test gegen `tools/csp.mjs`; Header-Test für Rechtsseiten.
- Verifikation: `npm test` vollständig grün.

## Messung (1 Lauf, Orientierung für 07-11)
`/login` Performance 0.91 (TBT 347 ms), `/board` 0.77 (LCP 5,3 s), Accessibility 1. Beides unter dem Ziel 0.95; das ist das Entscheidungsgate für den Release-Build in 07-11.

## Abweichungen
Keine inhaltlichen. Hinweis: Unter Git Bash wandelt MSYS Argumente wie `--views /login` in Windows-Pfade um; `MSYS_NO_PATHCONV=1` setzen (oder Views ohne Argument messen).

## Self-Check: PASSED
