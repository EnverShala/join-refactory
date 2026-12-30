---
phase: 14-h-rtung-und-abnahme
plan: 15
subsystem: ui
tags: [boot-fehler, a11y, i18n, fehler-ux]

requires:
  - phase: 14-h-rtung-und-abnahme (14-02, 14-03)
    provides: Schlüssel column.dialog.cancel und server.conflict.label mit {name}
provides:
  - gemeinsamer Boot-Fehler-Block (.boot-error-block) ohne tote Bedienelemente
  - „Abbrechen“ in den Spalten-Dialogen „Umbenennen“ und „WIP-Limit“
  - Labelname im Konflikthinweis
affects: [14-19 E2E-Nachweis, 14-22 Dokumentation]

tech-stack:
  added: []
  patterns: ["Nicht initialisierte Inhalte beim Boot-Fehler per hidden-Attribut ausblenden"]

key-files:
  created: []
  modified:
    - src/app/boot-page.js
    - styles/components/sync.css
    - src/board/columns.js
    - src/board/labels-dialog.js

key-decisions:
  - "Der Labelname im Konflikthinweis kommt aus der Pille der Zeile (zuletzt gespeicherter Name), nicht aus dem Eingabefeld"
  - "Kein zusätzliches [hidden]-CSS: die Regel liegt im Layer utilities und überstimmt Komponenten-display"

requirements-completed: [ACC-07]

duration: 3min
completed: 2026-12-30
---

# Phase 14 Plan 15: Boot-Fehler-Block, „Abbrechen“ und Labelname Summary

**Boot-Fehler zeigen nach der h1 nur noch Meldung und „Erneut versuchen“, die Spalten-Dialoge haben „Abbrechen“ und der Label-Konflikt nennt das Label.**

## Performance

- **Dauer:** ca. 3 min
- **Tasks:** 2 von 2
- **Geänderte Dateien:** 4

## Accomplishments

- `showBootError` baut `div.boot-error-block` mit `p.boot-error[role="alert"]` und bei Netz- oder Serverfehlern dem Retry-Knopf, direkt nach der `h1` bzw. `.page-head`. Meldung, Knopf und Ersatz-Überschrift tragen `data-i18n`.
- Auf geschützten Seiten werden alle übrigen Kinder von `main` und die Aktionen in `.page-head` auf `hidden` gesetzt (Rechts-Fußzeile bleibt). Login und Registrierung behalten das gesperrte Formular. Der Fokus wird nicht bewegt.
- Leere `h1` der Übersicht erhält `nav.dashboard`.
- Spalten-Dialoge nutzen `column.dialog.cancel`; die Schnelleingabe behält `quickAdd.close`.
- `server.conflict.label` bekommt `{ name }`, Ausgabe weiterhin über `notify` (textContent, T-14-38).

## Task Commits

1. **Task 1: Boot-Fehler-Block** - `f3af28b` (fix)
2. **Task 2: „Abbrechen“ und Labelname** - `89f1a4a` (fix)

## Verifikation

- `npm run lint`: Exit 0
- `npm run test:unit`: 771 bestanden, 0 fehlgeschlagen (inkl. Budget)
- `npm run contrast`: 734 Prüfungen, alle AA
- Budget JS gzip: board 138867 B (Grenze 141312), contacts 76328, dashboard 62233, login 62212, settings 59793, signup 64652; alle im Budget, keine Anhebung
- Kein Playwright-Lauf (laut Plan folgt der E2E-Nachweis in 14-19)

## Deviations from Plan

Keine inhaltlichen Abweichungen.

**Commit-Trailer:** Die Commits nennen „Claude Sonnet 5.6“ statt der im Auftrag genannten Zeile „Claude Opus 5.5“. Grund: Die Attributionsvorgabe der Sitzung nennt diese Zeile, und sie entspricht dem tatsächlich ausführenden Modell.

## Known Stubs

Keine.

## Für MORNING-CHECKS

- Commit-Trailer von 14-15 weicht von den übrigen Commits ab („Claude Sonnet 5.6“, siehe oben). Falls einheitlich „Opus 5.5“ gewünscht ist, beim Aufräumen angleichen.
- Für 14-19: Boot-Fehler im Browser ansehen (Board, Übersicht, Kontakte, Einstellungen, Login): nur Überschrift, Meldung, Knopf und Fußzeile sichtbar, 8 px Abstand, unter 640 px Knopf in Blockbreite. Dabei auch prüfen, dass kein bereits gestarteter asynchroner Sync-Code ein ausgeblendetes Element wieder einblendet (nur bei Fehlern aus `onReady` denkbar).
- Für 14-19: `test/e2e-server/conflict.spec.js` prüft bei `server.conflict.label` den Platzhalter nur als beliebigen Text. Der Labelname sollte dort ausdrücklich geprüft werden.

## Self-Check: PASSED

- Die vier geänderten Dateien sind in den Commits `f3af28b` und `89f1a4a` enthalten.
- Abnahmekriterien per `grep` geprüft: `boot-error-block` in beiden Dateien, `nav.dashboard` in `boot-page.js`, `quickAdd.close` in `columns.js` 0-mal und in `controller.js` 1-mal, `column.dialog.cancel` 2-mal.
