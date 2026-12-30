---
phase: 11-rest-api-httprepository-und-moduswechsel
plan: 05
subsystem: ui
tags: [servermodus, fehlerbehandlung, optimistic-locking, kontakte, archiv, anhaenge, a11y]

requires:
  - phase: 11-rest-api-httprepository-und-moduswechsel
    provides: notify(), clearDialogNotice() und server.*-Texte (11-03); Board-Fehlerzweige (11-04)
provides:
  - "Lösch-Queue meldet NOT_FOUND im Servermodus (repo.remote)"
  - "board.handleCommitError als gemeinsame Behandlung für Lösch-Commits"
  - "Anhang-commit() liefert { name, code }"
  - "Kontakt-Dialog mit Basis-version, Konfliktbehandlung und busy-Sperre"
affects: [11-08, 11-10, 11-13]

tech-stack:
  added: []
  patterns:
    - "Erst neu laden oder rendern, dann notify(), sonst verwirft das Rendern den Dialog-Hinweis"
    - "Busy per aria-busy und aria-disabled, Doppelklick über ein Flag abgefangen"

key-files:
  created:
    - test/e2e/server-notices.spec.js
  modified:
    - src/task/delete-queue.js
    - src/task/archive.js
    - src/task/archive-logic.js
    - src/task/dialog.js
    - src/task/attachments.js
    - src/app/contacts/controller.js
    - src/board/controller.js
    - test/unit/delete-queue.test.mjs
    - test/unit/budget.test.mjs

key-decisions:
  - "Nach Löschen der Zielspalte legt erneutes Speichern im Anlegen-Dialog in der ersten Spalte an, sonst wäre der Dialog eine Sackgasse"
  - "Unteraufgaben-Haken: stiller Wiederholversuch bei 409 bleibt; scheitert auch er, erscheint server.conflict.generic statt server.conflict.task (es gibt keine Eingaben)"
  - "Anhangs-Codes werden nur bei Serverfehlern (err.remote) aufgeschlüsselt; lokal heißt QUOTA 'Speicher voll' und bleibt attach.error.save"
  - "Mehrere Anhangsfehler stehen in einer Meldung, weil der Dialog nur einen Hinweis hält"

requirements-completed: [SYNC-07, SYNC-08]

duration: ca. 15min
completed: 2026-12-29
---

# Phase 11 Plan 05: Fehlerpfade in Task-Dialog, Archiv, Anhängen und Kontakten Summary

**Speichern, Löschen und Undo melden Fremdlöschung und Konflikt jetzt sichtbar; Dialoge bleiben mit allen Eingaben offen, und der Kontakt-Dialog überschreibt nicht mehr still.**

`requirements-completed` stammt aus dem Plan-Frontmatter. Dieser Plan liefert die UI-Seite; wirksam wird der Servermodus erst mit dem HttpRepository (Plan 08), geprüft mit zwei Nutzern in Plan 13.

## Performance

- **Dauer:** ca. 15 min
- **Tasks:** 3 von 3
- **Dateien:** 10

## Task Commits

1. **Task 1: Lösch-Queue und Archiv** - `8517a23` (test, RED), `534d578` (feat, GREEN)
2. **Task 2: Task-Dialog und Anhänge** - `d4b5b6d` (feat)
3. **Task 3: Kontakte** - `0db62f4` (feat)
4. **Zusätzlich:** `9173c27` (test, Archiv), `5f116e5` (chore, Budget)

## Verifikation

- `npm run test:unit`: 570 von 570 grün.
- `npm run lint`: ohne Befund.
- E2E (Edge, 2 Worker), nur gezielte Läufe, alle grün: Archiv, Löschen und Undo; Task-Dialog, Anhänge, Board, Tastatur, move-conflict; Kontakte; columns, labels, filter, i18n; die neue `server-notices.spec.js`.
- Die volle E2E-Suite und die Server-Tests liefen nicht.
- **Nicht gegen einen echten Server geprüft.** `server-notices.spec.js` setzt lokal `repo.remote` und ändert IndexedDB an der Repository-Schicht vorbei. Die Kontakt-Fälle laufen ohne `remote`. Netzfehler, 503 und Sitzungsablauf sind nicht getestet.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Server-Hinweis blockierte die Verwerfen-Rückfrage (Auftrag aus 11-03/11-04)**
- `askDiscard` und `keep-editing` in `src/task/dialog.js` suchen jetzt `.inline-notice:not([data-notice])`. Abgesichert durch den ersten Test in `server-notices.spec.js`.
- Commit `d4b5b6d`

**2. [Rule 1 - Bug] Archivieren-Rückgängig verschluckte gelöschte Aufgaben**
- `unarchive` in `archive-logic.js` (nicht in `files_modified`) liefert jetzt die Zahl der fehlenden Aufgaben. Commit `534d578`

**3. [Rule 1 - Bug] Abgelehnter Commit der vorigen Löschung brach "Endgültig löschen" ab**
- Der Fehler aus `queue.schedule` wird separat behandelt, Liste und Undo-Toast erscheinen weiterhin. "Rückgängig" nutzt zudem `undo(id)`. Commit `534d578`

**4. [Rule 1 - Bug] Retry beim Speichern hob die busy-Sperre zu früh auf**
- `return await save(form, false)`. Commit `d4b5b6d`

**5. [Rule 1 - Bug] Fokus fiel nach Neuladen hinter offenem Dialog auf body**
- Task- und Kontakt-Dialog setzen den Fokus beim Schließen neu, wenn der Auslöser nicht mehr existiert.

**6. [Rule 2] Kleinere Ergänzungen**
- Nach erfolgreichem Update übernimmt der Dialog sofort die neue `version`, damit ein späterer Fehler keinen Schein-Konflikt auslöst.
- Ein bereits fremd gelöschter Anhang gilt im Servermodus beim Entfernen als erledigt.
- Kontakt-Konflikte mit anderem Grund als `version` melden `server.conflict.generic`.

**7. [Rule 3 - Blocking] JS-Budget für board.html**
- 111 auf 115 KB. Messwert 115958 B gzip (CRLF-Checkout). contacts.html liegt bei 61330 B und damit noch im Budget (62464 B).

## Offene Punkte

- **Plan 08:** Die Anhangs-Codes `too_long`/`enum` entsprechen `src/data/schema.js`. Für `attach.error.limit` erwartet die UI den Code `too_many`; im Server habe ich keine Stelle gefunden, die ihn sendet.
- Ein Rückgängig-Toast, der bei offenem Archiv-Dialog erscheint, liegt außerhalb des modalen Dialogs und ist damit nicht bedienbar (bestehendes Verhalten, nicht geändert).

## Known Stubs

Keine.

## Self-Check: PASSED

- `test/e2e/server-notices.spec.js` ist vorhanden.
- Commits `8517a23`, `534d578`, `d4b5b6d`, `0db62f4`, `9173c27`, `5f116e5` sind in `git log` vorhanden.
