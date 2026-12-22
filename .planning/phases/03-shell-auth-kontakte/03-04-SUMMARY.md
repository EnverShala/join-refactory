---
phase: 03-shell-auth-kontakte
plan: 04
subsystem: shell
tags: [shell, guard, auth, navigation, e2e]
requires: [03-02, 03-03]
provides: [bootPage, renderShell, initNavFocus]
affects: [03-05, 03-06]
key-files:
  created: [src/app/boot-page.js, src/app/shell.js, src/pages/protected.js, src/pages/public.js, test/e2e/shell.spec.js]
  modified: [test/e2e/helpers.js, src/i18n/de.js, src/i18n/en.js, styles/components/shell.css]
requirements-completed: [NAV-01, NAV-02, AUTH-04]
completed: 2026-12-22
---

# Phase 3 Plan 04: Shell und Seiten-Boot Summary

bootPage (guard protected/public-only/public) mit currentAccount()-Check vor Entfernen von data-guard, renderShell (Name, Avatar, Gast-Chip, Logout, Multi-Tab) und Nav-Fokus auf h1 nur nach Klick.

## Commits
- 914d628 feat: bootPage, renderShell, Entry-Module
- Test-Commit: shell.spec.js (9 E2E-Fälle), Helfer asGuestSession/clearAll

## Deviations
- [Rule 3] i18n-Schlüssel shell.guest, menu.userNamed, auth.loggedOut in de/en ergänzt (fehlten).
- [Rule 3] Avatar/Gast-Chip-CSS in shell.css ergänzt (Token --on-avatar statt Farb-Literal).
- E2E-Fall 6: Die Ansage "Du wurdest abgemeldet." wird bis login.js (Plan 03-05) existiert nur über den Flash-Marker geprüft; "Zurück" prüft, dass keine geschützte Seite erscheint.

## Offen
- Siehe MORNING-CHECKS.md (Ansage auf /login prüfen).

## Self-Check: PASSED (npm test: lint, contrast, deps, 275 Unit, 142 E2E grün)
