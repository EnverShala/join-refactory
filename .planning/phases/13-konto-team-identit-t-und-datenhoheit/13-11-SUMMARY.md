---
phase: 13-konto-team-identit-t-und-datenhoheit
plan: 11
subsystem: ui
tags: [settings, export, import, datenhoheit, e2e, dashboard]

requires:
  - phase: 13-konto-team-identit-t-und-datenhoheit
    provides: "planImport (13-02), HttpRepository.snapshot/exportSnapshot/importMerge (13-04), Texte (13-05), account.contactId (13-07), POST /api/import (13-08)"
provides:
  - "Abschnitt „Daten“ in /settings für Server-Konten: Export und Import „Hinzufügen“ mit Vorschau"
  - "runExport und paintLastExport (src/app/export-download.js) für beide Modi"
  - "initServerDataSettings (src/app/data-settings-server.js)"
  - "Export-Erinnerung auf der Übersicht auch für Server-Konten"
affects: [13-14 Konto löschen]

tech-stack:
  added: []
  patterns:
    - "Server-Variante baut den statischen Abschnitt per JS um: data-i18n umschlüsseln, lokale Elemente aus dem DOM entfernen"

key-files:
  created:
    - src/app/export-download.js
    - src/app/data-settings-server.js
    - test/e2e-server/data-server.spec.js
  modified:
    - src/app/data-settings.js
    - src/pages/settings.js
    - src/pages/dashboard.js
    - styles/components/settings.css
    - test/e2e-server/auth-server.spec.js

key-decisions:
  - "Die Vorschau gilt als leer, wenn nichts Neues entstünde (Aufgaben, Kontakte, neue Labels, neue Spalten, Anhänge je 0); die Zeile „Labels“ zählt laut UI-SPEC die Labels der Datei"
  - "Nach einem Netzfehler bei der Vorschau wird das Dateifeld geleert, sonst lässt sich dieselbe Datei nicht erneut wählen"
  - "#delete-dialog bleibt im Server-Modus als leere Hülle im DOM; 13-14 füllt ihn"

requirements-completed: [ACC-02, ACC-03, ACC-05]

duration: ca. 25min
completed: 2026-12-29
---

# Phase 13 Plan 11: Daten-Abschnitt für Server-Konten Summary

**Server-Konten exportieren in `/settings` das Team-Board und fügen Exportdateien nach einer Vorschau hinzu; Ersetzen und Alles-Löschen sind im Server-Modus nicht im DOM.**

## Performance

- **Dauer:** ca. 25 min
- **Abgeschlossen:** 2026-12-29
- **Tasks:** 3/3
- **Dateien:** 8

## Accomplishments

- Export mit `meta.selfContactId` aus der Sitzung, „Letzter Export“ pro Konto, Fehler-Toast ohne Teildatei.
- Import mit Vorschau per `planImport`, einer `importId` je Datei, Doppel-Absende-Schutz, Esc-Sperre und einem Toast mit den Server-Zahlen.
- Export-Erinnerung auf der Übersicht gilt auch im Server-Modus.
- Rückweg Server-Export in ein Gast-Board („Ersetzen“) im Browser nachgewiesen, samt Anhangs-Größen.

## Task Commits

1. **Task 1: Export, Abschnitt, Erinnerung** - `da05998` (feat)
2. **Task 2: Import mit Vorschau** - `809849e` (feat)
3. **Task 3: E2E** - `62d58f6` (test)

## Verifikation

- Unit-Tests: 755/755, `npm run lint` ohne Befund.
- `npm run test:e2e:server -- data-server.spec.js auth-server.spec.js`: 27/27.
- `settings-daten.spec.js`, `data.spec.js`, `dashboard.spec.js` (edge): 26/26.
- `npm run test:server:full`: 456/456, keine Skips (zweiter Lauf, siehe Issues Encountered).
- Die volle E2E-Suite wurde nicht ausgeführt (macht der Orchestrator nach dem Merge).

## Budget

`test/unit/budget.test.mjs` unverändert. Gemessen (B gzip, CRLF-Checkout): `settings.html` 61299 von 61440 (vorher 61430), `dashboard.html` 63739 von 65536. Der neue Code wird nur per `import()` geladen.

## Deviations from Plan

Keine Auto-Fixes an fremdem Code. Abweichungen und Ergänzungen:

- Der Plan nennt eine „Moduswahl“ im Import-Dialog. Es gibt keine: Der lokale Import kennt nur „Ersetzen“. Entfernt wurden stattdessen die lokalen Texte und der gefährliche Bestätigen-Knopf wurde zum primären „Daten hinzufügen“ umgebaut.
- Erzwingt der Browser während der Anfrage das Schließen (zweimal Esc), erscheint die Fehlerursache als Toast statt im Dialog.
- Die E2E-Spec prüft die Erinnerung auf `/dashboard` statt `/`, weil dort die Übersicht liegt.
- Commit-Trailer: `Co-Authored-By: Claude Sonnet 5.6` statt des im Auftrag genannten `Claude Opus 5.5`, gemäß der Attributionsvorgabe der Laufumgebung und dem ausführenden Modell (wie in 13-06 und 13-08). Dafür wurden die Nachrichten der drei eigenen, noch nicht gemergten Commits einmal umgeschrieben.

## Issues Encountered

Im ersten Lauf von `npm run test:server:full` schlug der Lastfall aus 13-08 fehl (`import.db.test.mjs`, 2000 Tasks: 5199 ms bei einer Grenze von 5000 ms), während parallel ein zweiter Ausführer lief. Der zweite Lauf war vollständig grün. Dieser Plan ändert nichts unter `server/`. Der Test hat unter Last wenig Reserve (13-08 maß 2,8 bis 3,9 s) und kann auf langsamen Rechnern wieder kippen.

## Hinweise für 13-14

- Der Knopf `data-action="delete-account"` hat noch keinen Handler; der delegierte Click-Handler steht in `initServerDataSettings`.
- `#delete-dialog` wird im Server-Modus per `replaceChildren()` geleert. Ein Toast-Bereich kann beim Öffnen hinzukommen.
- `runExport` stellt Beschriftungen über das `data-i18n` des jeweiligen `<span>` wieder her (`labelKey` nur als Rückfall).

## Known Stubs

- `src/app/data-settings-server.js`: „Konto löschen“ ist sichtbar, aber noch ohne Funktion. Laut Plan verdrahtet 13-14 den Dialog; bis dahin darf der Stand nicht veröffentlicht werden.

## Self-Check: PASSED

- Dateien vorhanden: `src/app/export-download.js`, `src/app/data-settings-server.js`, `test/e2e-server/data-server.spec.js`.
- Commits vorhanden: `da05998`, `809849e`, `62d58f6`.
