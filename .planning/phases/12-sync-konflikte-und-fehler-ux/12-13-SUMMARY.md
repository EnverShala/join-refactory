---
phase: 12-sync-konflikte-und-fehler-ux
plan: 13
subsystem: testing
tags: [a11y, axe, e2e, budget, abnahme]

requires:
  - phase: 12-sync-konflikte-und-fehler-ux (Pläne 10 bis 12)
    provides: "Sync-Verdrahtung, Banner, Popover, Konflikt-UX und deren E2E"
provides:
  - "test/e2e-server/sync-a11y.spec.js (41 Tests): axe auf allen neuen Zuständen"
  - "MORNING-CHECKS-Abschnitt 'Phase 12 Abnahme' mit den manuellen Prüfungen"
  - "VALIDATION.md mit Task-IDs, nyquist_compliant und wave_0_complete"
affects: []

tech-stack:
  added: []
  patterns: ["Kurzlebige Hervorhebung für den axe-Lauf per MutationObserver festhalten"]

key-files:
  created:
    - test/e2e-server/sync-a11y.spec.js
  modified:
    - test/unit/budget.test.mjs
    - .planning/MORNING-CHECKS.md
    - .planning/phases/12-sync-konflikte-und-fehler-ux/12-VALIDATION.md

key-decisions:
  - "Konflikt-Dialoge per axe nur in DE+hell und EN+dunkel, alle anderen Zustände in allen vier Kombinationen (Planvorgabe, Laufzeit)"
  - "Für die Konflikt-Zustände antwortet der Takt-Abruf leer statt abzubrechen, damit kein Verbindungs-Banner dazwischenkommt"
  - "Keine Budgetanhebung: alle Seiten liegen mit ihren Messwerten im Budget"

requirements-completed: [SYNC-02, SYNC-04, SYNC-05, SYNC-06]

completed: 2026-12-29
---

# Phase 12 Plan 13: Phasenabnahme Summary

**axe findet auf keinem neuen Zustand der Phase einen Verstoß, und alle Testsuiten sind grün; die npm-test-Kette brach einmal am Perf-Test ab, dessen Teile einzeln nachgeholt wurden.**

## Tasks

| Task | Inhalt | Commit |
|------|--------|--------|
| 1 | `sync-a11y.spec.js`: Banner (3), Popover, vier Konflikt-Dialoge, Toast im Dialog, Hervorhebung, `.boot-error`, `#sync-section` | `70d180a` |
| 2 | Budgetvermerk, MORNING-CHECKS, VALIDATION.md, volle Suite | `af67b0f` |

## Verifikation

| Lauf | Ergebnis |
|------|----------|
| `npm run lint` | grün |
| `npm test`, Teil lint, contrast, deps, Unit, Server | grün (Unit 699/699, Server 406/406) |
| `npm test`, Teil Perf | einmal flaky, Exit 1 (siehe unten) |
| `npm run test:perf`, allein wiederholt | 1/1 (INP move P30 56 ms) |
| `npm run test:e2e`, einzeln nachgeholt | 593/593, 18 min |
| `npm run db:test:up && npm run test:server:full` | 406/406 |
| `npm run test:e2e:server` | 174/174 (133 bisherige, 41 neue) |

**Flaky: `perf-inp.spec.js`.** Im ersten Versuch INP move P30 376 ms (Grenze 200 ms), im Retry 64 ms. Vermutete Ursache ist die Last auf der Maschine: Die Umgebungsprobe meldete schon auf der leeren Seite 5 von 12 Tastendrücken mit mindestens 200 ms, der gemessene JS-Anteil lag bei höchstens 55 ms. Dasselbe Verhalten ist aus Phase 11 bekannt. Weil die Kette `npm test` dadurch vor der statischen E2E abbrach, liefen Perf und statische E2E danach einzeln.

## Budgets (B gzip, CRLF-Checkout)

| Seite | JS | CSS |
|-------|----|-----|
| board | 136490 | 23664 |
| contacts | 74722 | 23664 |
| dashboard | 62510 | 23664 |
| index | 15838 | 23664 |
| login | 62460 | 23664 |
| settings | 60172 | 24341 |
| signup | 64900 | 23664 |

Alle im Budget, keine Anhebung.

## Deviations from Plan

**1. [Rule 3 - Blocking] `server/node_modules` fehlte im Worktree**
- `npm --prefix server ci` ausgeführt; keine Dateiänderung im Repo.

Sonst wie geplant. axe fand keine Verstöße, Produktivcode blieb unverändert.

## Offene Punkte

Nur Handprüfungen (Screenreader, Tastatur, Sichtprüfung, zwei Browser), siehe `.planning/MORNING-CHECKS.md`, Abschnitt "Phase 12 Abnahme".

## Known Stubs

Keine.

## Self-Check: PASSED

`test/e2e-server/sync-a11y.spec.js` vorhanden; Commits `70d180a` und `af67b0f` in `git log`; STATE.md und ROADMAP.md unverändert.
