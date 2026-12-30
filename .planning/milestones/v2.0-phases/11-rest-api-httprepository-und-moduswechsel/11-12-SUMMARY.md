---
phase: 11-rest-api-httprepository-und-moduswechsel
plan: 12
subsystem: ui
tags: [auth-14, sitzungsablauf, entwurf, login, task-dialog, kontakte]

requires:
  - phase: 11-rest-api-httprepository-und-moduswechsel
    provides: session-expiry.js (11-10), openPageRepository auf allen Seiten (11-11), server.conflict.* (11-05)
provides:
  - Login-Hinweis bei reason=expired (#login-notice)
  - taskDialog.restoreDraft(draft) und initContacts(...).restoreDraft(draft)
  - Draft-Provider in Task- und Kontakt-Dialog, Löschen des Entwurfs beim Abmelden
affects: [11-14]

tech-stack:
  added: []
  patterns:
    - "Entwurf erst beim Öffnen wiederherstellen; bei Netzfehler zurück in den sessionStorage"

key-files:
  created:
    - test/e2e/draft-restore.spec.js
  modified:
    - login.html
    - src/pages/login.js
    - src/app/shell.js
    - styles/components/auth.css
    - src/task/dialog.js
    - src/task/form.js
    - src/task/attachments.js
    - src/pages/board.js
    - src/app/contacts/controller.js
    - src/pages/contacts.js

key-decisions:
  - "Basis-version ist state.task.version statt eines eigenen state.baseVersion: derselbe Wert, den auch das Speichern nutzt"
  - "state.stored hält den gespeicherten Stand, damit Verwerfen nicht die Entwurfswerte als gespeichert anzeigt"
  - "Gast-Anmeldung löscht den Entwurf sofort, nicht erst beim Seitenvergleich in takeDraft"

requirements-completed: [AUTH-14]

duration: ca. 15min
completed: 2026-12-29
---

# Phase 11 Plan 12: Login-Hinweis und Entwurfs-Wiederherstellung Summary

**Nach Sitzungsablauf zeigt die Anmeldung einen höflichen Hinweis, und ein ungespeicherter Task- oder Kontakt-Dialog kommt mit Eingaben und Konfliktschutz zurück.**

## Accomplishments

- `login.html` / `login.js`: Hinweis in `#login-notice` (role=status) ohne Fokuswechsel, folgt dem Sprachwechsel, weicht der Fehlerzusammenfassung.
- Task-Dialog: Draft-Provider und `restoreDraft` (Bearbeiten, Anlegen, inzwischen gelöscht).
- Kontakt-Dialog: dasselbe, Draft nur bei geänderten Feldern.
- Abmelden und Gast-Anmeldung verwerfen den Entwurf.

## Task Commits

1. **Task 1: Login-Hinweis, Abmelden** - `6dc9cfb` (feat)
2. **Task 2: Task-Dialog** - `0bb2d99` (feat)
3. **Task 3: Kontakt-Dialog** - `dc1f787` (feat)
4. **Tests** - `2157c9a` (test)

## Verifikation

- `npm run test:unit`: 630 von 630 grün; `npm run lint` ohne Befund.
- `draft-restore.spec.js` (neu, lokal): 6 von 6 grün.
- E2E gezielt: Login/Anmeldung 18 von 18; Task-Dialog, Anhänge, Kontakte, server-notices, Board, Labels, Tastatur, Archiv, i18n 98 von 98.
- Wegwerf-Probe im Servermodus (danach gelöscht): Cookie weg, Speichern, Login mit Hinweis, Rückkehr, Entwurf da; Fremdänderung führt zu `server.conflict.task`; Kontakt-Entwurf ebenso und speicherbar.
- Nicht ausgeführt: die vollständige E2E-Suite (Speichervorgabe im Auftrag).
- Nicht getestet: Anhang-Zusatztext (`draft.restored.attachments`), gelöschter Kontakt, Netzfehler beim Wiederherstellen.
- Budgets eingehalten, nichts angehoben (board 120598, contacts 65362, login 58004 B gzip).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Verwerfen hätte die Entwurfswerte als gespeichert angezeigt**
- Die Ansicht rendert `state.stored`; `adoptLabelOnlyVersion` vergleicht ebenfalls damit. Commit `0bb2d99`

**2. [Rule 1 - Bug] Sitzungsablauf beim Bild-Upload nach dem Anlegen hätte eine zweite Aufgabe erzeugt**
- `save()` übernimmt die angelegte Aufgabe sofort in `state.task`, der Entwurf zielt dann auf sie. Kontakt: nach dem Speichern gilt das Formular als unverändert. Commits `0bb2d99`, `dc1f787`

**3. [Rule 1 - Bug] Kontakt-Dialog meldete bei 401 kurz "allgemeiner Fehler"**
- `saveFailed` übergeht `UNAUTHENTICATED` (UI-SPEC: kein Toast). Commit `dc1f787`

**4. [Rule 2] Entwurf bleibt bei Netzfehler erhalten**
- `takeDraft` löscht beim Lesen; scheitert `get` mit anderem Code als `NOT_FOUND`, wird der Entwurf wieder gespeichert.

**5. Dateien außerhalb von `files_modified`**
- `form.js` (Option `edit`, für Anlegen mit Vorbelegung), `attachments.js` (`hasNewImages`), `auth.css` (Abstand und Icon-Ausrichtung des Hinweises; `.inline-notice` selbst war auf login.html schon geladen), neue Spec.

## Offene Punkte

- **Entwurf bei anderer Zielseite:** `takeDraft` läuft nur auf Board und Kontakten. Meldet sich jemand an und landet woanders, bleibt der Eintrag im Tab liegen, bis eine der beiden Seiten geladen oder abgemeldet wird.
- **Nicht gesichert:** Text im Feld "neue Unteraufgabe", der noch nicht hinzugefügt wurde, und nicht hochgeladene Bilder (laut Plan keine Bytes).
- **Kontakt-Dialog:** Er fragte schon bisher beim Schließen nicht "Änderungen verwerfen?" und tut das auch nach der Wiederherstellung nicht. UI-SPEC §5 nennt die Rückfrage; nicht ergänzt.
- **Gelöschte Aufgabe mit `?task=` im Pfad:** Neben `draft.taskGone` im Dialog meldet `openTask` vorher die Löschung (aus dem Code abgeleitet, im Servermodus nicht beobachtet).

## Commit-Trailer

Die Commits tragen laut Auftrag `Co-Authored-By: Claude Opus 5.5`. Ausgeführt wurde der Plan von Claude Sonnet 5.6. Nichts wurde gepusht.

## Known Stubs

Keine.

## Self-Check: PASSED

- `test/e2e/draft-restore.spec.js` vorhanden.
- Commits `6dc9cfb`, `0bb2d99`, `dc1f787`, `2157c9a` im Log.
