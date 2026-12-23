---
phase: 04-board-tasks-detail
plan: 05
subsystem: task-dialog
tags: [dialog, form, history, undo, subtasks]
requires: [04-04]
provides: [initTaskDialog, renderTaskForm, readTaskForm, validateTaskForm]
affects: [04-06, 04-07]
key-files:
  created: [src/task/form.js, src/task/dialog.js, styles/components/task-dialog.css, test/e2e/task-dialog.spec.js]
  modified: [board.html, contacts.html, dashboard.html, help.html, settings.html, src/pages/board.js, styles/index.css, src/i18n/de.js, src/i18n/en.js]
requirements-completed: [TSK-01, TSK-03, TSK-04, TSK-05, TSK-07]
completed: 2026-12-23
---

# Phase 4 Plan 05: Task-Dialog Summary

Ein nativer `<dialog>` für Anlegen, Detail und Bearbeiten mit History-Deep-Links (`?task=`, `?new=1&column=`), Dirty-Hinweis, Subtask-Sofortspeichern und Löschen mit Undo-Toast (D-01, D-02, D-03, D-11).

## Ergebnis
- Formular mit Titel (Pflicht), Beschreibung, Fälligkeit, Priorität, Zuweisung, Labels, Unteraufgaben; leerer Einhängepunkt `section[data-attachments]` für 04-06; Archivieren-Button (`data-action="archive-task"`) nur in Erledigt-Spalte, Handler folgt in 04-07.
- Löschen blendet sofort aus; Festschreiben nur, wenn die Pending-ID noch dem Toast gehört (Schutz gegen verfrühtes Commit durch älteren Toast).
- Sidebar-Eintrag "Aufgabe hinzufügen" auf allen Seiten mit Sidebar (board, contacts, dashboard, help, settings).
- `npm test` grün (312 Unit, 258 E2E).

## Deviations from Plan
- Dialog-Verdrahtung in `src/pages/board.js` statt im Board-Controller (Controller unverändert, nutzt weiter `board:open-task`).
- Dialog-Klasse `dialog` wird per JS ergänzt, Markup hat `class="task-dialog"` (Akzeptanzkriterium).
- Neue i18n-Keys (task.delete, task.column, task.you, task.noDue, task.error.conflict u. a.).
- Fokusfallen-Test prüft statt langem Tab-Zyklus, dass Fokus im Dialog bleibt und der Hintergrund keinen Fokus nimmt.

## Known Stubs
`archive-task` ohne Handler bis 04-07; `section[data-attachments]` leer bis 04-06.

## Self-Check: PASSED
