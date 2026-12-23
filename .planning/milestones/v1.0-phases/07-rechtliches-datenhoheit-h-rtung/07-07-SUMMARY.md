---
phase: 07-rechtliches-datenhoheit-h-rtung
plan: 07
subsystem: data-settings
tags: [export, import, delete, settings, a11y, e2e]
requires: [07-01, 07-02, 07-06]
provides: [initDataSettings, Gruppe Daten in /settings, Flash auth.accountDeleted]
affects: [settings, login, storage-notice]
requirements: [DAT-02, DAT-03, DAT-04]
key-files:
  created: [src/app/data-settings.js, test/e2e/data.spec.js]
  modified: [settings.html, styles/components/settings.css, public/icons/icons.svg, src/i18n/de.js, src/i18n/en.js, src/pages/settings.js, src/app/boot-page.js, src/app/storage-notice.js, test/unit/svg-safety.test.mjs]
decisions:
  - "Erfolgsmeldungen nach Reload (Import, Alle löschen) und Kontolöschung als Toast; die Toast-Region ist live, daher keine Doppelansage."
  - "Danger-Text nutzt --urgent, da es kein Token --danger-text gibt (Kontrastpaar urgent auf Flächen ist im Manifest)."
metrics:
  tasks: 3
  completed: 2026-12-23
---

# Phase 7 Plan 07: Datenhoheit-UI Summary

Gruppe „Daten“ in `/settings`: Export als einziger Primärbutton (Blob-Download), Import-Dialog mit Prüfung vor Änderung und Fehlerbox, „Alle Daten löschen“ per Checkbox, „Konto löschen“ per E-Mail bzw. LÖSCHEN/DELETE; Export/Import-Modul wird nur per `import()` beim Klick geladen.

## Commits
- 5f3a63d feat: Markup, Stil, Icon `upload`, Texte DE/EN
- 9595e98 feat: data-settings.js, Flash auf /login, Quota-Hinweis
- ade88df test: data.spec.js (7 Tests)

## Deviations from Plan
- [Rule 3] `test/unit/svg-safety.test.mjs` auf 47 Symbole angepasst (neues Icon `upload`).
- [Rule 3] Quota-Zusatztext ohne `>`-Zeichen („Einstellungen, Bereich Daten“), weil der Test „kein HTML in Wörterbüchern“ es ablehnt.
- Fehler beim Import-Ersetzen zeigt die Lese-Fehlermeldung; Dialog bleibt, Daten bleiben dank Transaktion unverändert.
- Neue Farbpaare nicht ergänzt: `.note` (text auf tint-neutral) und `.import-error` (text, urgent-Rahmen) nutzen bereits geprüfte Paare; `npm run contrast` grün.

## Verifikation
- `npm test` vollständig grün (inkl. test:perf), data.spec.js zweimal hintereinander 7/7.

## Known Stubs
Keine.

## Self-Check: PASSED
