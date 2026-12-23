---
phase: 03-shell-auth-kontakte
plan: 05
subsystem: auth-ui
tags: [auth, forms, a11y, e2e]
requires: [03-04, 03-06]
provides: [form-errors, login-page, signup-page]
affects: [03-07, 03-08]
key-files:
  created: [src/ui/form-errors.js, src/pages/login.js, src/pages/signup.js, src/pages/password-toggle.js, styles/components/auth.css, styles/components/error-summary.css, test/unit/form-errors.test.mjs, test/e2e/auth.spec.js]
  modified: [login.html, signup.html, src/i18n/de.js, src/i18n/en.js, src/data/schema.js, tools/contrast-pairs.mjs, styles/index.css]
requirements-completed: [AUTH-01, AUTH-02, AUTH-03, AUTH-05]
duration: ca. 40 min
completed: 2026-12-22
---

# Phase 3 Plan 05: Login und Signup Summary

Zugängliche Login-/Signup-Formulare mit wiederverwendbarer Fehlerführung (Zusammenfassung plus Feldfehler), Passwortschalter mit wechselndem Label, Gast-Einstieg und 11 E2E-Fällen.

## Commits
Letzte Task-Commits: f3a6cb8 2f023b9 0eae779 

## Abweichungen
- **[Rule 2 - Sicherheit]** Formulare tragen `method="post"`: Ein Submit vor dem Laden des Moduls hatte Passwort und E-Mail per GET in die URL geschrieben (im E2E beobachtet, T-03-20). Zusätzlich Marker `data-ready`, auf den die Tests warten.
- `EMAIL_RE` in schema.js exportiert (Plan erlaubte das).
- Der Test für `?next=/contacts` löscht die Session direkt, weil contacts.js erst in 03-08 kommt (kein Shell-Menü dort).

## Nachtlauf
- Abmelde-Ansage "Du wurdest abgemeldet." auf /login ist per E2E belegt (MORNING-CHECKS-Eintrag von 03-04 erledigt).
- Menschliche Prüfung offen: Screenreader-Ansage der Fehlerzusammenfassung (NVDA) und visuelle Abnahme der Auth-Karte (MORNING-CHECKS).

## Known Stubs
Keine.

## Self-Check: PASSED
`npm test` grün (283 Unit, 153 E2E).
