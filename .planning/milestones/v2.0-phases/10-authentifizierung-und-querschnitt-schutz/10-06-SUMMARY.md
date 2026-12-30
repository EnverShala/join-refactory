---
phase: 10-authentifizierung-und-querschnitt-schutz
plan: 06
subsystem: auth
tags: [e2e, playwright, a11y, axe, csrf, sessions]
requires: [10-05]
provides:
  - Server-E2E gegen den echten Node-Server mit Wegwerf-DB (npm run test:e2e:server)
affects: [11]
key-files:
  created:
    - tools/e2e-server.mjs
    - tools/e2e-teardown.mjs
    - playwright.server.config.js
    - test/e2e-server/auth-server.spec.js
  modified:
    - package.json
    - src/pages/settings.js
key-decisions:
  - "Server-E2E in eigener Konfiguration (Port 4174), nicht in test oder test:fast (braucht Docker)"
  - "Wegwerf-DB wird per globalTeardown gelöscht, weil Playwright den webServer unter Windows ohne Signal beendet"
requirements-completed: [AUTH-07, AUTH-08, AUTH-09, AUTH-12, AUTH-13, AUTH-15]
duration: 60min (ungefähr, Session war unterbrochen)
completed: 2026-12-26
---

# Phase 10 Plan 06: Server-E2E Auth Summary

Acht Browser-Tests gegen den echten Server mit Postgres: Registrierung mit Team-Code, Cookie-Flags, Logout (401), Login, Passwortwechsel mit Abmeldung anderer Sitzungen (401), CSRF (403), axe in DE und EN.

## Tasks

1. Infrastruktur: bba2a69
2. E2E-Spec: 407a364
3. Nachträgliche Korrekturen: 6b5e129, 7d25b9f

## Verifikation

- `npm run test:e2e:server`: 8/8. Nach der Korrektur in 6b5e129 dreimal in Folge grün, nach 7d25b9f einmal grün, ohne übrige DB und ohne Server.
- `REQUIRE_DB=1 npm run test:server:full`: 229/229.
- `npm run test:fast`: grün (Unit 529, Server 229). Nach den Korrekturen `lint`, `deps` und Unit erneut grün.
- Statische E2E, voller Lauf vor den Korrekturen: 532 bestanden, 2 flaky. Danach settings/a11y/data: 215 bestanden, 2 flaky. Flaky Tests stehen in `deferred-items.md`; wegen `failOnFlakyTests` ist das Gate `npm run test:e2e` damit nicht sauber grün.
- `playwright.config.js` unverändert.

## Deviations from Plan

**1. [Rule 1 - Bug] Passwort-Abschnitt vor dem Anbinden sichtbar (aus 10-05).** Die Server-E2E schlug einmal beim Stärke-Hinweis fehl. `src/pages/settings.js` blendete den Abschnitt ein, bevor `settings-password.js` geladen war; frühes Absenden hätte ein natives POST ausgelöst. Jetzt erst anbinden, dann einblenden. Commit 6b5e129.

**2. [Rule 1 - Bug] Wegwerf-DB blieb nach jedem Lauf liegen.** Unter Windows kommt SIGTERM nicht an. Neu: `tools/e2e-teardown.mjs` ruft `POST /__e2e/drop-db`, den es nur im Testskript auf 127.0.0.1 gibt. Die übrigen Test-DBs wurden gelöscht. Bei hartem Abbruch eines Laufs kann weiterhin eine DB liegen bleiben (die Test-DB ist getrennt von der Dev-DB). Commit 7d25b9f.

## Known Stubs

Keine.

## Self-Check: PASSED
