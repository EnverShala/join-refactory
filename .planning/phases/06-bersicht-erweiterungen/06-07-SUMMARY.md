---
phase: 06-bersicht-erweiterungen
plan: 07
subsystem: dashboard
tags: [dashboard, stats, e2e]
requires: [06-01, 06-02, 06-06]
provides: [dashboard-page]
key-files:
  created: [src/pages/dashboard.js, styles/components/stats.css, test/e2e/dashboard.spec.js]
  modified: [dashboard.html, styles/index.css]
requirements-completed: [SUM-01, SUM-02, SUM-03]
completed: 2026-12-23
---

# Phase 6 Plan 07: Dashboard Summary

Dashboard mit tageszeitabhängiger Begrüßung, Kennzahlen-Kacheln als Links ins gefilterte Board, Leerzustand und Live-Update bei Repository-Änderungen (auch aus anderem Tab).

## Commits
- 8d82a66 feat: Dashboard-Seite
- 7f4e946 test: E2E (12 Tests grün)
- fix: stats.css ohne color-mix (css-rules-Test verbietet Farbfunktionen)

## Deviations
- [Rule 3] `stats.css` wird über `styles/index.css` (@layer) eingebunden statt per eigenem `<link>`, sonst doppelt und unlayered.
- [Rule 1] Warnfarbe der Überfällig-Zahl nur am Icon (`--danger-fill`), Zahl bleibt `--text`; es gibt kein `--danger-text`-Token und `color-mix` ist per Test verboten. Kontrast des Icons manuell prüfen.
- Kein Flag-Icon im Sprite: Dringend-Kachel ohne Icon.
- Zusätzliche Frist-Kachel „Nächste Frist“ (eigener Link) laut Plan.

## Self-Check: PASSED
