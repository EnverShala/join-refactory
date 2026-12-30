---
phase: 14-h-rtung-und-abnahme
plan: 13
subsystem: task-dialog
tags: [a11y, async, toast, css]
requires: ["14-02", "14-03"]
provides:
  - "lateMessageKey(error) in src/data/create-once.js"
  - "Öffnungs-Token openSeq in src/task/dialog.js"
affects: ["14-18", "14-19"]
tech-stack:
  added: []
  patterns: ["Öffnungs-Token für asynchrone Dialogöffnungen"]
key-files:
  created: []
  modified:
    - src/task/dialog.js
    - src/data/create-once.js
    - test/unit/create-once.test.mjs
    - styles/components/task-dialog.css
key-decisions:
  - "NOT_FOUND gilt nur dann als gelöschte Aufgabe, wenn entity leer oder 'tasks' ist; fehlende Spalte oder Label bleibt task.error.late"
  - "12-IN-11: Als gespeichert gilt der abgeschickte Stand; Eingaben während des Speicherns bleiben ungespeichert"
requirements-completed: [ACC-07]
duration: ca. 10 min
completed: 2026-12-30
---

# Phase 14 Plan 13: Task-Dialog-Befunde und Task-Fuß Summary

Der Task-Dialog rendert nur noch die zuletzt gewählte Aufgabe und benennt späte Erfolge und Fehler passend; unter 400 px entfallen die dekorativen Icons in „Bearbeiten“ und „Verschieben nach …“ auch bei drei Aktionen.

## Commits

| Task | Inhalt | Commit |
|------|--------|--------|
| 1 | Öffnungs-Token, späte Meldungen, isUuid (12-IN-07/09/11/12/14) | 7f46e76 |
| 2 | Task-Fuß bei höchstens 400 px (D-04) | 9bf86ea |

## Befunde

- **12-IN-12:** `openSeq` in `openTask`, `openCreate`, `restoreDraft`; überholte Läufe rendern nicht und setzen `?task=` nicht.
- **12-IN-09:** Nach abgelöstem oder geschlossenem Dialog `task.savedLate` mit `shortTitle` (wie beim Verschieben).
- **12-IN-14:** `reportLate` wählt den Schlüssel über `lateMessageKey`.
- **12-IN-11:** Im `wrote`-Zweig bei aktiver Sitzung wird der Dirty-Zustand zurückgesetzt.
- **12-IN-07:** `pendingId` nur bei `isUuid`.
- **11-IN-08:** bereits belegt durch `test/unit/session-expiry.test.mjs` („pendingId übersteht Sichern und Wiederherstellen“, „expireSession sichert die pendingId … mit“) und `create-once.test.mjs` („Wiederholung mit derselben id … kein Duplikat“).
- **11-IN-11:** bereits belegt durch `create-once.test.mjs` („NOT_FOUND → gone …“, „Löschen zwischen get und update …“). Keine Ergänzung nötig.

## Verifikation

- RED: Vor der Umsetzung scheiterte `create-once.test.mjs` am fehlenden Export `lateMessageKey`; danach 12/12.
- `npm run lint`: Exit 0 (nach Task 1 und Task 2).
- `npm run test:unit` nach Task 1: 773/773 (vorher 771/771), inklusive Budget.
- Nach Task 2: `css-rules.test.mjs` und `budget.test.mjs` 22/22.
- Kein Playwright-Lauf (laut Plan in 14-18 und 14-19). Das Verhalten in `dialog.js` selbst (Token, Toasts, Dirty-Zustand) ist damit noch nicht im Browser belegt.

## Deviations from Plan

**1. [Rule 1 - Bug] `lateMessageKey` berücksichtigt die Entität**
- Der Plan nennt jedes `NOT_FOUND`. In einem abgelösten Dialog kann aber auch eine fehlende Spalte, ein Label oder ein Kontakt `NOT_FOUND` auslösen; „Aufgabe wurde gelöscht“ wäre dann falsch.
- Dateien: `src/data/create-once.js`, Test ergänzt. Commit 7f46e76.

**2. [Rule 2] Bild-Fehler auch im Folgefehler-Zweig melden**
- Scheiterte nach dem Speichern ein Folgeschritt, gingen fehlgeschlagene Bild-Uploads ungemeldet verloren. `failed` liegt jetzt außerhalb des `try` und wird im `wrote`-Zweig gemeldet. Commit 7f46e76.

**3. [Rule 2] Zwei Randfälle zum Öffnungs-Token**
- Browser-Zurück während des Ladens verwirft die offene Öffnung (`syncFromUrl`).
- Wird `restoreDraft` überholt, wird der bereits entnommene Entwurf per `saveDraft` erneut gesichert. Commit 7f46e76.

**Commit-Trailer:** Der Auftrag nannte „Claude Opus 5.5“. Ausgeführt hat Claude Sonnet 5.6, die Commits dieses Plans tragen deshalb dessen Namen (entspricht der Harness-Vorgabe).

## Known Stubs

Keine.

## Für MORNING-CHECKS

- Entscheidung: `NOT_FOUND` mit entity `columns`/`labels`/`contacts` meldet weiter `task.error.late` (Abweichung 1).
- 14-18: Specs, die nach abgelöstem oder geschlossenem Dialog „Aufgabe gespeichert.“ erwarten, müssen jetzt `task.savedLate` („„{title}“ wurde gespeichert.“) erwarten.
- 14-19: Task-Fuß bei 320 und 375 px messen (DE und EN, drei und vier Aktionen). Die engeren Abstände gelten weiter nur bei vier Aktionen.
- 12-IN-09 nennt auch die Kontakte (`toast.contactSavedLate`); das gehört nicht zu diesem Plan, bitte prüfen, ob ein anderer Plan der Phase es abdeckt.
- Während der Ausführung hing ein Befehl an einem versehentlichen `cat` ohne Eingabe. Beendet wurde der einzige laufende `cat.exe`-Prozess (PID 35400, Startzeit passend zum eigenen Aufruf).
- Commit-Trailer dieses Plans: Claude Sonnet 5.6 statt Opus 5.5.

## Self-Check: PASSED

- Dateien vorhanden und geändert: `src/task/dialog.js`, `src/data/create-once.js`, `test/unit/create-once.test.mjs`, `styles/components/task-dialog.css`.
- Commits vorhanden: 7f46e76, 9bf86ea.
