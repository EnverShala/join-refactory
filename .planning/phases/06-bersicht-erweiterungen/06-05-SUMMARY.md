---
phase: 06-bersicht-erweiterungen
plan: 05
subsystem: board
tags: [labels, dialog, a11y, e2e]
requires: [06-02, 06-04]
provides: [labels-dialog, label-pills]
affects: [board render, task form, task dialog]
tech-stack:
  added: []
  patterns: [native dialog, in-place save without rerender, radio color group]
key-files:
  created: [src/board/label-logic.js, src/board/labels-dialog.js, styles/components/labels.css, test/unit/label-logic.test.mjs, test/e2e/labels.spec.js]
  modified: [src/board/render.js, src/task/form.js, src/task/dialog.js, src/pages/board.js, board.html, styles/index.css]
key-decisions:
  - "labels.css wird wie alle Komponenten über styles/index.css eingebunden statt per link in board.html."
  - "Umbenennen und Umfärben speichern an Ort und Stelle (kein Neurendern der Liste), damit der Fokus bei Pfeiltasten in der Radiogruppe bleibt."
metrics:
  tasks: 2
  completed: 2026-12-23
requirements: [CUS-04]
---

# Phase 6 Plan 05: Eigene Labels Summary

Dialog "Labels verwalten" (anlegen, umbenennen, umfärben, löschen mit Bestätigung samt Anzahl betroffener Tasks) plus farbige Label-Pillen auf Karten und im Task-Formular.

## Commits
- bcf8f84 label-logic, labels-dialog, labels.css, Kopf-Button
- 47f3ffc Pillen in render/form, Verdrahtung in Task-Dialog und Board, E2E

## Verifikation
labels.spec.js (7 Tests), task-dialog.spec.js und board.spec.js grün; `npm run lint` und `npm test` grün.

## Deviations from Plan
- Stylesheet-Einbindung über index.css statt link (siehe Entscheidung). Sonst wie geplant.
- Für den Namen des Lösch-Bestätigungstexts keine Ansage (Zeile verschwindet, Fokus geht auf das Anlegen-Feld), da kein passender i18n-Schlüssel existiert.

## Known Stubs
Keine.

## Self-Check: PASSED
