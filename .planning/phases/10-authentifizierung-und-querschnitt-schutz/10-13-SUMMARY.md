---
phase: 10-authentifizierung-und-querschnitt-schutz
plan: 13
subsystem: auth
tags: [auth, settings, account-deletion, e2e, gap-closure]
requires:
  - phase: 10-authentifizierung-und-querschnitt-schutz
    provides: Gateway-Fehlercodes und Logout (10-10), Sitzungsmarker mit mode (10-12)
provides:
  - "Konto löschen" im Servermodus ausgeblendet (bis Phase 13)
  - Server-E2E für CR-02, CR-03 und WR-04
  - Zuordnung der Gap-Testdateien in 10-VALIDATION.md
affects: [phase-13]
tech-stack:
  added: []
  patterns: [nicht verfügbare Aktionen per hidden-Attribut aus Tab-Reihenfolge und Accessibility-Tree nehmen]
key-files:
  created: []
  modified:
    - settings.html
    - src/pages/settings.js
    - test/e2e-server/auth-server.spec.js
    - .planning/phases/10-authentifizierung-und-querschnitt-schutz/10-VALIDATION.md
key-decisions:
  - "Server-Konten sehen 'Konto löschen' nicht, bis DELETE /api/auth/me in Phase 13 existiert"
requirements-completed: [AUTH-09, AUTH-11, AUTH-08]
duration: ca. 25min
completed: 2026-12-27
---

# Phase 10 Plan 13: Kontolöschung im Servermodus ausblenden und Gap-E2E Summary

**Server-Nutzer sehen "Konto löschen" nicht mehr, und CR-02, CR-03 und WR-04 sind mit 11 von 11 grünen Server-E2E-Tests gegen die echte Test-DB belegt.**

## Performance

- **Dauer:** ca. 25 min, überwiegend Testläufe
- **Abgeschlossen:** 2026-12-27
- **Tasks:** 2 von 2
- **Geänderte Dateien:** 4

## Accomplishments

- Die Zeile `#account-delete-row` wird für Server-Konten per `hidden` ausgeblendet; lokal und für Gäste bleibt sie unverändert. Keine Serverlöschung implementiert (Phase 13).
- Drei neue Server-E2E-Tests, je mit eigenem Nutzer: Abmelden bei bereits ungültiger Sitzung (401, erster Klick führt zu `/login`), ausgeblendete Löschaktion samt Tastaturprüfung, Probe-Ausfall ohne Abmeldung.
- `10-VALIDATION.md` um sechs Zeilen für die Gap-Closure ergänzt. `nyquist_compliant` und Sign-Off blieben unangetastet.

## Task Commits

1. **Task 1:** `10b75e6` (fix)
2. **Task 2:** `9072d08` (test)

## Verification

| Lauf | Ergebnis |
|------|----------|
| `npm run db:test:up` | erfolgreich (laufender Container wiederverwendet) |
| `npm run test:server:full` | 263 von 263 grün, 0 übersprungen |
| `npm run test:e2e:server` | 11 von 11 grün, inklusive axe DE und EN |
| `npm run test:fast` (mit `REQUIRE_DB=1`) | grün (540 Unit-Tests, 263 Server-Tests) |
| `npm run test:e2e` (statisch, in Teilen) | **nicht grün:** 4 bekannte Fehlschläge, 1 flaky |

**Statische E2E-Suite:** Der erste Gesamtlauf (6 Worker) wurde vom System wegen knappen Arbeitsspeichers abgebrochen; bis dahin waren zwei `axe /settings`-Tests fehlgeschlagen. Alle 8 `axe /settings`-Tests sind mit 1 Worker grün. Danach lief die Suite in Teilen (`--shard`, 2 bis 3 Worker), sodass jeder der 564 Tests mindestens einmal ausgeführt wurde:

- Fehlgeschlagen: `layout.spec.js:176` (1280 px und 390 px), `network.spec.js:71` und `:90`. Alle vier stehen seit Plan 10-12 in `deferred-items.md`.
- Flaky: `auth.spec.js:171` (WR-05), ebenfalls dort vermerkt.
- `data.spec.js` (Kontolöschung lokal) ist grün.

Damit ist das Abnahmekriterium aus Task 1 und die Planprüfung "`npm run test:e2e` grün" nur mit diesen Ausnahmen erfüllt.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Server-Abhängigkeiten fehlten im Worktree**

- **Gefunden bei:** Task 2, vor dem Server-Lauf
- **Problem:** `hono` und `postgres` waren aus dem Worktree nicht auflösbar.
- **Fix:** `npm ci --prefix server --ignore-scripts` (nur die im Lockfile gepinnten Pakete). `server/node_modules` ist ignoriert, nichts davon ist committet.

**2. [Rule 1 - Bug] Lint-Fehler in der neuen Spec**

- **Gefunden bei:** Task 2, `npm run test:fast`
- **Problem:** `document` in `page.evaluate` verletzt `no-undef`.
- **Fix:** Tastaturprüfung auf `expect(del).not.toBeFocused()` umgestellt, Server-E2E danach erneut grün.
- **Commit:** `9072d08`

## Issues Encountered

- `test:server:full` lief vor der Lint-Korrektur; die Korrektur betrifft nur die Playwright-Spec.
- Die vier statischen Fehlschläge wurden nicht behoben (außerhalb des Umfangs); die Entscheidungen dazu sind in `deferred-items.md` weiterhin offen.

## Known Stubs

Keine.

## Offen

- Serverseitige Kontolöschung (`DELETE /api/auth/me`, ACC-04) in Phase 13; dann die Zeile wieder einblenden und den CR-03-Test anpassen.

## Self-Check: PASSED

- Alle vier geänderten Dateien vorhanden.
- Commits `10b75e6` und `9072d08` vorhanden.
