---
phase: 13-konto-team-identit-t-und-datenhoheit
plan: 05
subsystem: texte
tags: [i18n, datenschutz, hilfe, rechtstexte, dsgvo]

requires: []
provides:
  - "65 i18n-Schlüssel der Phase 13 in DE und EN (data.server.*, contacts.*, conflict.*, server.delete.contactConflict)"
  - "Datenschutzabschnitt #team-server in DE und EN"
  - "Hilfe-Themen team-konto, daten-uebernehmen, exportieren, konto-loeschen"
affects: [13 UI-Pläne (Daten-Abschnitt, Import, Konto löschen, Kontakte), 14]

tech-stack:
  added: []
  patterns: ["Lokale Abschnitte in Rechtstexten beginnen mit „Gilt für die lokale Version.“"]

key-files:
  created: []
  modified:
    - src/i18n/de.js
    - src/i18n/en.js
    - privacy.de.html
    - privacy.en.html
    - help.de.html
    - help.en.html
    - test/unit/legal-pages.test.mjs
    - .planning/MORNING-CHECKS.md

key-decisions:
  - "Die beiden Überblicks-Sätze über der ersetzten Server-Aussage sind ebenfalls auf die lokale Version eingegrenzt, sonst widersprächen sie dem Team-Abschnitt."
  - "Der Datenschutztext nennt auch Änderungsprotokoll, Import-Kennungen und Browser-Speicher im Team-Modus."
  - "Das Stand-Datum bleibt 2026-12-29 (Ausführungsdatum), daher keine Datumsänderung im Test."

requirements-completed: [ACC-06]

completed: 2026-12-29
---

# Phase 13 Plan 05: Texte der Phase Summary

**Alle Oberflächentexte der Phase zweisprachig, Datenschutzerklärung mit Abschnitt „Team-Version mit Server“ und Hilfe mit vier neuen Themen, weiterhin ohne Platzhalter und neue externe Links.**

## Accomplishments

- 65 Schlüssel wortgleich aus den Copy-Tabellen der UI-SPEC; alle wiederverwendeten Schlüssel waren bereits vorhanden.
- `#team-server` mit sieben Unterabschnitten in DE und EN samt Eintrag im Inhaltsverzeichnis.
- Vier Hilfe-Themen mit Link auf `/settings#daten`; `#datensicherung` und `#datenschutz` auf die lokale Version eingegrenzt.
- MORNING-CHECKS: Abschnitt „Juristisch prüfen (Phase 13)“ angehängt.

## Task Commits

1. **i18n-Schlüssel (DE/EN)**: `e6abc23`
2. **Datenschutzerklärung**: `57764d8`
3. **Hilfe, Test, MORNING-CHECKS**: `128c972`

## Verification

- `i18n.test.mjs`: 13/13.
- legal-pages, html-rules, placeholders, csp, check-deps: 89/89.
- legal-pages, html-rules, placeholders, release: 55/55.
- `npm run deps`, `npm run check:placeholders -- --release`, `npm run lint`: ohne Fehler.
- Playwright wurde nicht ausgeführt (nicht Teil des Plans); `legal.spec.js` und die axe-Prüfung laufen in der vollen Suite nach dem Merge.

## Deviations from Plan

**1. [Rule 1 - Bug] Überblick und Sicherheit widersprachen der Team-Version**
- **Issue:** `#ueberblick` behauptete „Deine Inhalte bleiben in deinem Browser. Join setzt keine Cookies“ und „ausschließlich als lokale Version“, `#sicherheit` „Die Daten liegen unverschlüsselt im Browser“.
- **Fix:** Sätze auf die lokale Version eingegrenzt. In `#rechte` zusätzlich klargestellt, dass die DSGVO-Rechte in jeder Version gelten.
- **Commit:** `57764d8`

**2. [Rule 2 - Fehlende Angaben] Weitere gespeicherte Daten im Team-Modus**
- **Fix:** Änderungsprotokoll (ohne Löschfrist), Import-Kennungen (Tabelle `imports` aus 13-01) und Browser-Speicher ergänzt.
- **Commit:** `57764d8`

**3. Fakten genauer formuliert**
- Die Research-Angabe „IP bis 1 h im Arbeitsspeicher“ gilt für das Zählfenster; alte Einträge werden nicht aktiv geleert. Der Text sagt „Versuche zählen höchstens eine Stunde“, der Punkt steht in MORNING-CHECKS.

## Hinweise

- `#aenderungen` beginnt laut Plan mit „Gilt für die lokale Version.“, obwohl die Änderungsklausel inhaltlich beide Varianten betrifft. Bei der juristischen Prüfung kann der Satz dort entfallen.
- Die Texte beschreiben Funktionen (Import, Export, Kontolöschung, Kontaktverknüpfung, Import-Kennungen), die erst andere Pläne der Phase bauen. Die Phasen-Verifikation sollte Text und Verhalten abgleichen.
- ACC-07 ist mit diesem Plan nur im Text-Anteil abgedeckt.

## Known Stubs

Keine.

## Self-Check: PASSED

- Commits `e6abc23`, `57764d8`, `128c972` im Branch vorhanden.
- Alle acht geänderten Dateien in diesen Commits enthalten.
