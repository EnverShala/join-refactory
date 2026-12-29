---
phase: 12-sync-konflikte-und-fehler-ux
plan: 07
subsystem: ui
tags: [conflict, task-dialog, remotechange, busy-guard, a11y]
requires:
  - phase: 12-sync-konflikte-und-fehler-ux (Pläne 03, 04, 05)
    provides: "notify mit Aktionen, guard/isBusy, reattachToastRegion, Textschlüssel, createOnce 'gone', Draft.pendingId"
provides:
  - "Konflikt-UX im Task-Dialog mit 'erneut anwenden' und 'aktuellen Stand laden'"
  - "Hinweis bei fremder Änderung oder Löschung der offenen Aufgabe (Ereignis remotechange)"
  - "Anhang-Editor: loadedIds()"
affects: [12-10, 12-12]
tech-stack:
  added: []
  patterns: ["Basisversion state.base getrennt vom angezeigten Datensatz"]
key-files:
  created: []
  modified:
    - src/task/dialog.js
    - src/task/attachments.js
key-decisions:
  - "reapply setzt die neue Basis erst, wenn das Formular gültig ist und kein Speichern läuft"
  - "Anlage schon angekommen und dann fremd gelöscht: vor createOnce per get geprüft, sonst entstünde sie unter derselben id neu"
  - "Verwerfen kehrt im Server-Board zum frisch geladenen Stand zurück"
  - "Liegt ein anderer Dialog über dem Task-Dialog, kommt der Fremdänderungs-Hinweis erst nach dessen Schließen"
requirements-completed: []
completed: 2026-12-29
---

# Phase 12 Plan 07: Konflikt-UX im Task-Dialog Summary

**Der Task-Dialog überschreibt fremde Änderungen nur noch auf ausdrückliche Wahl und meldet Änderungen und Löschungen an der offenen Aufgabe, ohne Inhalt oder Fokus anzutasten.**

SYNC-02 und SYNC-05 sind nur für den Task-Dialog umgesetzt und im Browser noch nicht geprüft. Deshalb sind sie nicht als erfüllt markiert.

## Tasks

| Task | Inhalt | Commit |
|------|--------|--------|
| 1 | Konflikt mit zwei Aktionen, Busy-Guard, eine Ausgabe, IN-11 und IN-08 | `e34c501` |
| 2 | Hinweis über `remotechange` | `5e84692` |

Doppelte Ausgaben bereinigt: `announce(t('task.saved'))` entfällt beim Anlegen (nur Toast) und wird beim Bearbeiten durch `toast(t('task.saved'))` ersetzt. Weitere Paare gab es in `dialog.js` nicht.

## Verifikation

- `npm run lint`, `npm run deps`, `node --check src/task/dialog.js`: grün
- `create-once`, `session-expiry`, `notify`: 35 von 35 grün
- `npm run test:unit`: 694 grün, 5 rot (nur Budget, siehe unten)
- Keine Playwright- und Server-Tests (Vorgabe). Das Dialogverhalten selbst hat keinen automatischen Test und ist bis Plan 12-12 (`conflict.spec.js`) ungeprüft.
- `remotechange` löst noch niemand aus; das kommt mit Plan 12-10.

## JS-Budget

- `board.html`: 128921 B gzip, Test grün (nach Plan 03: 126326 B, darin auch Zuwachs aus anderen Plänen der Welle 1).
- Rot: `contacts`, `index`, `login`, `signup` (bekannt bis Plan 12-10).
- **Zusätzlich rot: `settings.html`** mit 59466 B bei 59392 B Budget (74 B darüber). Diese Seite importiert weder `dialog.js` noch `attachments.js`, die Überschreitung liegt also schon im Stand nach Welle 1. In Plan 12-10 mitbehandeln. Budget nicht angehoben.

## Deviations from Plan

**1. [Rule 3] `src/task/attachments.js` ergänzt**
- Für den Vergleich der Anhangs-ids braucht der Dialog den Stand beim Laden. `loadedIds()` vermeidet einen zweiten Abruf aller Bilder beim Öffnen. Die Datei stand nicht in `files_modified`. Commit `5e84692`.

**2. [Rule 1] Angekommene Anlage nicht wiederbeleben**
- `createOnce` ruft zuerst `create` auf und hätte eine inzwischen gelöschte Aufgabe neu angelegt. Commit `e34c501`.

**3. [Rule 1] "Verwerfen" nach Konflikt**
- Da `state.task` nicht mehr ersetzt wird, hätte die Ansicht den alten Stand gezeigt. `backToView` lädt im Server-Board neu. Commit `e34c501`.

**4. [Rule 1] Lokaler Konflikt beim Anlegen**
- Der bestehende lokale Zweig setzte `state.task.id` voraus. Er nutzt jetzt die id der Anlage und zieht `state.base` nach. Commit `e34c501`.

**5. Zusätze in `onRemote`**
- Während des eigenen Speicherns wird nicht gemeldet (eigene Anhänge). Zum Ergänzen des Verlust-Hinweises zählt neben `input` auch ein Klick, der den Dialog ändert.

**Commit-Trailer:** wie im Auftrag vorgegeben `Claude Opus 5.5`. Ausgeführt hat Sonnet 5.6; die Pläne 03 und 05 haben deshalb abweichend Sonnet 5.6 eingetragen.

## Offene Punkte

- Vorbestehend, nicht geändert: Wird der Dialog während eines laufenden Speicherns geschlossen und eine andere Aufgabe geöffnet, schreibt das späte Ergebnis noch in den gemeinsamen Dialogzustand. Wegen der Sperre je Button statt eines globalen Flags kann dort jetzt auch parallel gespeichert werden (D-13 erlaubt Schließen während der Anfrage).

## Known Stubs

Keine.

## Self-Check: PASSED

- `src/task/dialog.js` und `src/task/attachments.js` vorhanden
- Commits `e34c501` und `5e84692` in der Historie
