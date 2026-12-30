---
phase: 14-h-rtung-und-abnahme
plan: 16
subsystem: ui-accessibility
tags: [import, dialog, i18n, wcag-2.4.11, wcag-3.1.2, playwright]
requires: ["14-03", "14-09", "14-10"]
provides:
  - "Import-Dialog mit sichtbaren Fehlern, Duplikat-Ablauf und Sprachwechsel"
  - "ImportError attachmentSize mit file und title"
  - "exceedsImportLimits als Probelauf der Parse-Prüfungen (jetzt async, nimmt den Dateitext)"
affects: [settings, export, import-server]
key-files:
  created: []
  modified:
    - src/app/data-settings-server.js
    - src/app/data-settings.js
    - src/app/export-download.js
    - src/data/export.js
    - server/routes/import.mjs
    - styles/components/settings.css
    - test/unit/export.test.mjs
    - test/unit/import-id.test.mjs
    - server/test/import.db.test.mjs
    - test/e2e-server/dialog-errors.spec.js
    - test/e2e-server/data-server.spec.js
key-decisions:
  - "Der Server bildet ImportError attachmentSize auf attachments/too_large ab, damit die Wire-Form aus 14-09 für alle zu großen Anhänge gilt"
  - "exceedsImportLimits ruft parseExport auf dem serialisierten Text auf; jeder Wurf zählt als nicht wieder einlesbar"
  - "Die Status- und Fehlerregion bleiben nach dem Sprachwechsel zwei Bilder lang auf aria-live=off"
requirements-completed: [ACC-07]
metrics:
  tasks: 2
  completed: 2026-12-30
---

# Phase 14 Plan 16: Import-Dialog härten Summary

Fehler im Import-Dialog stehen jetzt vollständig über dem klebenden Fuß, ein doppelter Import führt mit Fokus auf das Dateifeld zurück, und Vorschau, Status und Fehlerbox folgen dem Sprachwechsel ohne neue Anfrage (Blocker 13-2, 13-IN-01/05/06/07/10).

## Umgesetzt

| Task | Inhalt | Commit |
| ---- | ------ | ------ |
| 1 | `revealInDialog`, Duplikat-Ablauf, neue Labels, Generationsprüfungen, Sprachwechsel, Meldung für zu große Anhänge, Probelauf, Dialogbreite ab 641 px | b058980 |
| 2 | Import-Fälle in `dialog-errors.spec.js`, Duplikat, Breite, Labels und Sprachwechsel in `data-server.spec.js` | bfe6693 |

## Nachweis

- `npm run lint` ohne Befund, `npm run test:unit` 790 von 790, `budget.test.mjs` 15 von 15.
- `server/test/import.db.test.mjs`: 22 von 22.
- Server-E2E `dialog-errors`, `data-server`, `data-a11y` (1 Worker): 36 von 36.
- Lokale Regression `test/e2e/data.spec.js` (2 Worker): 7 von 7.
- `waitForTimeout` in beiden Server-Specs: je 0.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Server hätte Anhänge über 5 MB als „ungültige Datei“ gemeldet**
- **Gefunden bei:** Task 1.
- **Ursache:** Der Server nutzt `parseExport`. Der neue Grund `attachmentSize` wäre vor `checkAttachments` gefallen und als `attachments[i].data` mit Code `attachmentSize` beim Client angekommen.
- **Fix:** `server/routes/import.mjs` bildet ihn auf `attachments`/`too_large` ab, mit Testfall in `import.db.test.mjs`.
- **Commit:** b058980

**2. [Rule 3 - Blockierend] Aufrufer und Test außerhalb von `files_modified`**
- `exceedsImportLimits` ist durch den Probelauf asynchron und nimmt den Dateitext. Angepasst wurden `src/app/export-download.js` und die bestehenden Unit-Fälle.
- `test/unit/import-id.test.mjs` erhielt einen Fall für `submitErrorKey` mit `too_large`.
- **Commit:** b058980

### Sonstiges

- Die Route heißt im Test `**/api/import*` (mit `importId` in der Query), und der 422-Rumpf nutzt `error.fields` statt `details` (Wire-Form aus `src/data/wire.js`).
- Die Vorschau braucht nur `plan`; `parsed.counts` wird nicht mehr aufgehoben.
- Die bestehende Erwartung `['2','1','2','1']` in `data-server.spec.js` ist jetzt `['2','1','1','1']` (nur neue Labels).
- Co-Autor-Zeile: Der Auftrag verlangte „Claude Opus 5.5“, die Harness-Vorgabe „Claude Sonnet 5.6“. Ausgeführt hat Sonnet 5.6, deshalb steht diese Zeile in den Commits (wie bei 14-10).

## Known Stubs

Keine.

## Für MORNING-CHECKS

- Manuell prüfen (NVDA bzw. VoiceOver): Sprachwechsel bei offener Import-Vorschau darf nur die Sprachansage auslösen. Belegt ist nur, dass die Regionen währenddessen auf `aria-live="off"` stehen.
- Der Probelauf kennt die konfigurierbaren Serverlimits nicht (`UPLOAD_MAX_BYTES`, `UPLOAD_MAX_PER_TASK`). Liegen sie unter den Exportgrenzen, warnt der Export nicht, obwohl der Import am Server scheitert.
- Beim Export wird die Datei für den Probelauf ein zweites Mal geparst; bei Sicherungen nahe 50 MB auf schwachen Geräten einmal ansehen.
- Co-Autor-Zeile der Commits von 14-16 nennt Sonnet 5.6 (siehe oben).

## Self-Check: PASSED

- FOUND: test/e2e-server/dialog-errors.spec.js, src/app/data-settings-server.js
- FOUND: b058980, bfe6693
