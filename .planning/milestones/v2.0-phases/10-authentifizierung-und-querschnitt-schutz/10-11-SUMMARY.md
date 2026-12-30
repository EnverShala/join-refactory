---
phase: 10-authentifizierung-und-querschnitt-schutz
plan: 11
subsystem: auth
tags: [auth, i18n, error-handling, gap-closure]
requires:
  - phase: 10-authentifizierung-und-querschnitt-schutz
    provides: Gateway-Fehlercodes NETWORK, SERVER, UNAUTHENTICATED (Plan 10-10)
provides:
  - commonAuthError für RATE_LIMITED, BUSY, NETWORK, UNAUTHENTICATED, SERVER und STORAGE
  - i18n-Schlüssel auth.error.busy, auth.error.sessionExpired, auth.error.rateLimited.one/.other
affects: [10-12, 10-13, phase-11]
tech-stack:
  added: []
  patterns: [Gemeinsame Fehlercodes werden an genau einer Stelle in Texte übersetzt (commonAuthError)]
key-files:
  created: []
  modified:
    - src/pages/password-toggle.js
    - src/pages/login.js
    - src/pages/signup.js
    - src/i18n/de.js
    - src/i18n/en.js
    - .planning/phases/10-authentifizierung-und-querschnitt-schutz/10-UI-SPEC.md
    - .planning/phases/10-authentifizierung-und-querschnitt-schutz/deferred-items.md
key-decisions:
  - "STORAGE bleibt bei der Registrierung ein Feldfehler am E-Mail-Feld; alle anderen gemeinsamen Codes erscheinen nur in der Fehlerzusammenfassung"
requirements-completed: [AUTH-07, AUTH-11, AUTH-15]
duration: 4min
completed: 2026-12-26
---

# Phase 10 Plan 11: Ursachengerechte Auth-Fehlertexte Summary

**Login, Registrierung und Passwortwechsel nennen jetzt die echte Ursache (Server nicht erreichbar, ausgelastet, Sitzung abgelaufen, allgemeiner Fehler), jeweils in DE und EN.**

## Performance

- **Dauer:** ca. 4 min
- **Abgeschlossen:** 2026-12-26
- **Tasks:** 2 von 2

## Accomplishments

- `commonAuthError` deckt `NETWORK`, `SERVER`, `UNAUTHENTICATED` und `BUSY` ab (WR-03); `BUSY` hat einen eigenen Text (IN-04).
- Rate-Limit-Meldung mit Pluralform (IN-03).
- Stärke-Hinweis rechnet mit `PW_MIN` und `pwLen` statt mit fester 8 (IN-05).
- `login.js` und `signup.js` nutzen `commonAuthError`; der Passwortwechsel tat das bereits.
- `10-UI-SPEC.md` beschreibt dieselben Codes und Texte wie der Code.

## Task Commits

1. **Task 1:** `4e10905` (fix) - i18n-Schlüssel, `password-toggle.js`, UI-SPEC
2. **Task 2:** `f1f402a` (fix) - `login.js`, `signup.js`

## Deviations from Plan

Keine inhaltlichen Abweichungen. `test/unit/budget.test.mjs` stand im Plan unter den zu ändernden Dateien, blieb aber unverändert, weil kein Budget überschritten wird. Zusätzlich wurden zwei Beobachtungen in `deferred-items.md` eingetragen.

## Budget

| Seite | Messwert (gzip, JS) | Budget |
|-------|---------------------|--------|
| login.html | 52469 B | 53248 B |
| signup.html | 55306 B | 56320 B |
| dashboard.html | 51771 B | 52224 B |
| settings.html | 52856 B | 53248 B |

## Verification

- `npm run test:unit`: 536 von 536 grün (inklusive i18n-Parität und Budget).
- `npm run lint`: grün.
- Playwright (Edge), temporäre Spec mit gemockter API (danach entfernt): Login und Registrierung zeigen für Netzwerkfehler, `BUSY`, `INTERNAL`, `UNAUTHENTICATED` und `RATE_LIMITED` den erwarteten deutschen Text, 10 von 10 grün.
- `auth.spec.js` (Edge): grün bis auf den bekannten flaky Test WR-05, der beim Wiederholen besteht.
- Die Server-E2E-Tests (`playwright.server.config.js`, benötigen die Datenbank) wurden nicht ausgeführt.
- Der Passwortwechsel wurde nicht im Browser geprüft; `settings-password.js` ist unverändert und ruft `commonAuthError` auf.

## Issues Encountered

`10-UI-SPEC.md` verlangt für die Anmeldung zwei Verhaltensweisen, die `login.js` nicht umsetzt (vorbestehend, nicht Teil dieses Plans): die zeitgesteuerte Sperre per `aria-disabled` nach 429 und das Leeren des Passwortfelds nach `INVALID_CREDENTIALS`. Eingetragen in `deferred-items.md`.

## Known Stubs

Keine.

## Self-Check: PASSED

- Alle geänderten Dateien vorhanden.
- Commits `4e10905` und `f1f402a` vorhanden.
