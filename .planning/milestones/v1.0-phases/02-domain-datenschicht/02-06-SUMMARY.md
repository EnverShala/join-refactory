---
phase: 02-domain-datenschicht
plan: 06
subsystem: datenschicht
tags: [contract-tests, indexeddb, playwright, migration, multi-tab]
requires: [02-03, 02-04, 02-05]
provides:
  - "test/contract/assert.mjs: Mini-Assert für den Browser"
  - "test/contract/browser-runner.mjs: runCase(name) gegen openRepository"
  - "test/e2e/repository-idb.spec.js: IDB-Contract, Reload, Migration, Isolation, Zwei-Tab, versionchange"
affects: []
key-files:
  created:
    - test/contract/assert.mjs
    - test/contract/browser-runner.mjs
    - test/e2e/repository-idb.spec.js
  modified:
    - eslint.config.js
    - .planning/phases/02-domain-datenschicht/02-VALIDATION.md
    - .planning/MORNING-CHECKS.md
decisions:
  - "Contract-Module werden nur per page.route mit Whitelist (cases/assert/browser-runner) ausgeliefert; serve.mjs unverändert"
  - "Blob-abhängige Fälle werden in Playwright-WebKit (Windows) übersprungen, weil dort keine Blobs in IndexedDB speicherbar sind"
metrics:
  tasks: 3
  completed: 2026-12-22
---

# Phase 2 Plan 06: Browser-Beweis der Datenschicht Summary

Dieselbe Contract-Suite läuft nun unverändert im Browser gegen IndexedDB; dazu kommen Reload-Persistenz, Migration v1 zu v2 (inklusive Abbruchfall), Konto-Isolation, Zwei-Tab-Events und versionchange.

## Ergebnis

- Task 1: `assert.mjs`, `browser-runner.mjs`, ESLint-Block für `test/contract/**` (Commit c0bf83e).
- Task 2: `repository-idb.spec.js` mit 33 Contract-Fällen und 6 gezielten Tests, auf Edge grün (Commit 6f9ca67).
- Task 3: Firefox und WebKit installiert (`npx playwright install firefox webkit`, Erfolg). Gate: `npm run test:fast` (202 Unit-Tests grün), `npm test` (122 E2E auf Edge grün), `ALL_BROWSERS=1 ... repository-idb.spec.js storage.spec.js` (133 grün, 5 übersprungen auf Edge, Firefox und WebKit). VALIDATION.md auf `complete` und `nyquist_compliant: true` gesetzt.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Blob-Fälle in Playwright-WebKit**
- **Found during:** Task 3
- **Issue:** WebKit (Windows-Build, kein echtes Safari) wirft beim Speichern von Blobs in IndexedDB `blob-unsupported`. Der Produktionscode bildet das bereits korrekt auf `STORAGE_UNAVAILABLE` ab, es ist ein Engine-Limit.
- **Fix:** Contract-Fälle mit `attachments.` werden unter WebKit übersprungen (3 Fälle); Reload- und Migrationstests laufen dort ohne Anhangsteil. Das ist die im Plan erlaubte Ausnahme für nachweislich nicht unterstützte Fälle.
- **Files modified:** test/e2e/repository-idb.spec.js
- **Commit:** siehe Folgecommit "Blob-Faelle in Playwright-WebKit ueberspringen"

## Übersprungene Tests

- WebKit: `attachments: Blob-Roundtrip`, `attachments: svg abgelehnt ...`, `delete task: Anhänge werden mitgelöscht` (keine Blobs in IDB)
- Firefox und WebKit: `quota: echter Quota-Fehler (Chromium, CDP)` (CDP nur Chromium)

## Offen für Menschen

In `.planning/MORNING-CHECKS.md` ergänzt: Anhang-Roundtrip in echtem Safari (Mac/iOS) prüfen.

## Known Stubs

Keine.

## Self-Check: PASSED

Dateien vorhanden, Commits c0bf83e und 6f9ca67 existieren; `package.json`, `playwright.config.js`, `scripts/serve.mjs` und `tools/check-deps.mjs` unverändert.
