---
phase: 02-domain-datenschicht
plan: 05
subsystem: datenschicht
tags: [storage-persist, quota, toast, i18n, seed]
requires: [02-04]
provides:
  - "storageStatus, requestPersistence, attachPersistence (src/data/storage.js)"
  - "seedDefaultColumns (src/data/defaults.js), idempotent über meta.seeded"
  - "reportStorageError, installStorageNotice (src/app/storage-notice.js)"
  - "openRepository(..., { requestPersistence = true })"
affects: [02-06]
key-files:
  created:
    - src/data/storage.js
    - src/data/defaults.js
    - src/app/storage-notice.js
    - test/unit/storage.test.mjs
    - test/e2e/storage.spec.js
  modified:
    - src/data/index.js
    - src/main.js
    - src/i18n/de.js
    - src/i18n/en.js
    - test/unit/i18n.test.mjs
decisions:
  - "persist() wird nie awaited; der Merker meta.persist wird vorab geschrieben (Firefox-Dialog nur einmal)"
  - "Der Quota-Text verweist noch nicht auf Export; Phase 7 ergänzt ihn"
  - "Seed-Titel kommen vom Aufrufer (Phase 3 mit t('column.default.*')), nicht aus der Migration"
metrics:
  duration: "ca. 15 Min"
  completed: 2026-12-22
requirements-completed: [DAT-05]
---

# Phase 2 Plan 05: Persistenter Speicher und Quota-Behandlung Summary

persist()-Anfrage beim ersten lokalen Schreiben (Fire-and-forget mit Merker vorab), nie werfendes storageStatus(), übersetzte Quota-/Unavailable-Toasts samt globalem unhandledrejection-Handler und idempotenter Seed der vier Standardspalten.

## Aufgaben

| Task | Commit | Inhalt |
|---|---|---|
| 1 | c7da5e8 | storage.js, defaults.js, Hook in openRepository, 9 Unit-Tests |
| 2 | 13498d7 | storage-notice.js, i18n-Schlüssel DE/EN, Handler in main.js |
| 3 | 735bb63 | test/e2e/storage.spec.js (7 Tests) |

## Verifikation

- `npm run test:fast`: 202 Unit-Tests grün, Lint, Kontrast und Deps ok.
- `npx playwright test` (Edge): alle 83 Tests grün. Der echte Quota-Test über CDP `Storage.overrideQuotaForOrigin` lief durch und wurde nicht übersprungen (Assumption A1 bestätigt für Edge/Chromium).

## Abweichungen vom Plan

Keine inhaltlichen. Hinweis zur Umgebung: `playwright.config.js` hat `reuseExistingServer: false`. Der laufende Dev-Server auf Port 4173 musste dafür beendet werden. Die Konfiguration wurde nicht geändert.

## Bekannte Stubs

Keine.

## Self-Check: PASSED

Dateien und die drei Commits sind vorhanden.
