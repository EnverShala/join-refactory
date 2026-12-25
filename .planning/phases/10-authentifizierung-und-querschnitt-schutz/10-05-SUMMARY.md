---
phase: 10-authentifizierung-und-querschnitt-schutz
plan: 05
subsystem: auth
tags: [frontend, signup, login, settings, i18n, a11y]
requires: [10-04]
provides:
  - Signup je Registrierungsmodus (open, code, closed) mit Shared-Board-Hinweis und Stärke-Hinweis
  - Login-Fehlerzustände inklusive Rate-Limit
  - Einstellungen: Abschnitt Passwort ändern (nur Servermodus, nicht für Gäste)
affects: [10-06]
key-files:
  created:
    - src/pages/settings-password.js
  modified:
    - signup.html
    - settings.html
    - src/pages/signup.js
    - src/pages/login.js
    - src/pages/settings.js
    - src/pages/password-toggle.js
    - src/i18n/de.js
    - src/i18n/en.js
    - styles/90-utilities.css
    - test/unit/budget.test.mjs
key-decisions:
  - "i18n-Schlüssel exakt nach UI-SPEC (auth.error.*, auth.strength.short.one/other, settings.password.*)"
  - "Passwort-Formular lazy per import() geladen, damit settings.html kein höheres JS-Budget braucht"
requirements-completed: [AUTH-07, AUTH-11, AUTH-13, AUTH-15]
duration: 70min
completed: 2026-12-25
---

# Phase 10 Plan 05: Seitenanbindung Auth Summary

Signup reagiert auf Registrierungsmodus (Team-Code-Feld, Geschlossen-Ansicht, Hinweis "Alle Mitglieder sehen dasselbe Board"), Stärke-Hinweis per Live-Region, Login mit Rate-Limit-Meldung, Passwortwechsel in den Einstellungen. Statischer Betrieb bleibt unverändert.

## Tasks

1. i18n, Signup und Login: Commit d1e8f35
2. Einstellungen Passwort ändern: Commit 3aa682d

## Umsetzung

- Servermodus-Elemente (`#code-field`, `#shared-board-hint`, `#closed-card`, `#password-section`) starten mit `hidden`.
- `initStrengthHint`, `rateLimitedText`, `commonAuthError` in `password-toggle.js` gemeinsam genutzt; Stärke-Hinweis entprellt 600 ms, `role="status"`, nie blockierend.
- Login: eine Meldung für INVALID_CREDENTIALS, RATE_LIMITED mit Minuten, BUSY und STORAGE gemappt. Alle Texte per `textContent`, kein innerHTML.
- Passwortwechsel: Wiederholung muss passen, INVALID_CREDENTIALS am Altpasswort-Feld, Erfolg mit Toast und Ansage, Felder geleert.

## Verifikation

`npm run test:unit` 529 grün, `npm run lint` und `npm run deps` grün. Statische E2E (a11y inkl. axe, auth, layout, i18n) grün, ein bekannter Flaky-Test (WR-05, besteht beim Retry).

## Deviations from Plan

**1. [Rule 3 - Blocking] `[hidden]`-Regel:** `.field`/`.auth-hint` setzen `display`, wodurch das `hidden`-Attribut wirkungslos wurde. Regel `[hidden] { display: none }` in `@layer utilities` (styles/90-utilities.css). Ein `!important` in der Reset-Schicht schlug am Stylelint-/Unit-Test fehl.

**2. [Rule 3 - Blocking] JS-Budgets:** login.html 50 auf 52 KB, signup.html 52 auf 55 KB (i18n-Schlüssel plus Stärke-Modul samt Passwortliste im Signup, unvermeidbar). settings.html blieb unverändert durch lazy `import()` in neuer Datei `settings-password.js`.

**3. Stärke-Ansage:** Statt zusätzlichem `announce()` trägt `#password-strength` selbst `role="status"`, um Doppelansagen zu vermeiden (UI-SPEC).

## Known Stubs

Keine.

## Self-Check: PASSED
