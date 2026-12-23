---
phase: 07-rechtliches-datenhoheit-h-rtung
plan: 08
subsystem: dashboard, a11y-gate
tags: [export-reminder, axe, contrast, wcag]
requires: [07-02, 07-07]
provides: [export-reminder, phase7-a11y-gate]
affects: [dashboard.html, src/pages/dashboard.js, styles/components/stats.css, src/i18n, test/e2e/a11y.spec.js, tools/contrast-pairs.mjs]
key-files:
  modified:
    - dashboard.html
    - src/pages/dashboard.js
    - styles/components/stats.css
    - src/i18n/de.js
    - src/i18n/en.js
    - test/e2e/dashboard.spec.js
    - test/e2e/a11y.spec.js
    - tools/contrast-pairs.mjs
decisions:
  - "Erinnerung ohne Live-Region; nach Ausblenden Fokus auf h1 (#greeting)"
  - "Kontrastpaare nutzen vorhandene Tokens (urgent fuer Fehlerbox-Rand), keine neuen Farben"
metrics:
  completed: 2026-12-23
requirements: [LEG-04, DAT-02]
---

# Phase 7 Plan 08: Export-Erinnerung und a11y-Gate Summary

Dezente, wegklickbare Export-Erinnerung auf dem Dashboard (30 Tage, ohne Fokusraub und Ansage) plus erweitertes axe- und Kontrast-Gate fuer alle Phase-7-Oberflaechen.

## Umgesetzt

- Task 1 (6e36eed): `p.note.export-reminder` in dashboard.html, Logik per `shouldRemind` in dashboard.js (Text per textContent, Neusetzen bei `localechange`), Ausblenden per `snoozeReminder` mit Fokus auf `h1`. i18n DE/EN (`reminder.*`, inkl. Variante "noch keinen Export"). Styles in den bestehenden `@layer components`-Block von stats.css. 4 neue E2E-Faelle (kein Export, 10 Tage, 40 Tage, Ausblenden plus Reload).
- Task 2: a11y.spec.js um Hilfe mit offenen details (320 px, Themes x Sprachen), Dashboard mit Erinnerung, Settings-Gruppe Daten, Import-Dialog (leer, Fehlerbox, Zusammenfassung), Alle-loeschen- und Konto-loeschen-Dialog sowie alle drei Dialoge bei 320 px erweitert. Kontrast-Manifest: Stapel `note`/`note-glow`, neue Paare (text auf Platzhalter und Hinweisbox, Rahmen auf Hinweisbox, urgent auf Dialog fuer die Fehlerbox, muted auf Hinweisbox). `npm run contrast`: 475 Pruefungen, alle AA. Die acht statischen Seiten waren bereits in der Phase-3-Schleife (je Theme, Sprache, 320/1280).

## Deviations

[Rule 3] Zunaechst eigener zweiter `@layer`-Block in stats.css, vom Test `css-rules` abgelehnt; in den vorhandenen Block zusammengefuehrt. Sonst keine. Keine CSS-Korrekturen wegen Kontrast noetig.

## Verifikation

dashboard.spec.js 16/16, a11y.spec.js 225/225 (4,3 min), test:fast 457 gruen, contrast gruen. Voller `npm test`: siehe Abschlussmeldung.

## Known Stubs

Keine.
