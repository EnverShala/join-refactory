---
phase: 14-h-rtung-und-abnahme
plan: 14
subsystem: ui
tags: [kontakte, konflikte, sitzungsbindung, konto, vanilla-js]

requires:
  - phase: 13-konto-team-identit-t-und-datenhoheit
    provides: verknüpfte Kontakte (CONTACT_LINKED), Konfliktdialog beim Löschen
provides:
  - eigener Zweig für CONTACT_LINKED beim Speichern eines Kontakts
  - sitzungsgebundene Meldungen im Kontaktdialog
  - sofortige Aktualisierung des eigenen Namens in Kopfzeile und Benutzermenü (Ereignis accountchange)
affects: [14-18, 14-19]

tech-stack:
  added: []
  patterns: ["say(session, text) und sayFailure(err, session): Hinweis nur in der aktiven Dialogsitzung, sonst Toast"]

key-files:
  created: []
  modified:
    - src/app/contacts/controller.js
    - src/app/shell.js

key-decisions:
  - "Ereignis accountchange statt exportierter Funktion: eine Zeile in shell.js, kein neuer Import"
  - "save-conflict.js nicht angelegt: contacts.html hat 1243 B Reserve (Grenze 1024 B)"

requirements-completed: [ACC-07]

completed: 2026-12-30
---

# Phase 14 Plan 14: Kontakt-Befunde Summary

**CONTACT_LINKED beim Speichern hat eine eigene Behandlung, „Trotzdem löschen“ nutzt nur die angezeigte Version, abgelöste Kontakt-Sitzungen melden per Toast, und der eigene Name ist ohne Neuladen aktuell.**

## Task Commits

1. **Task 1: CONTACT_LINKED, angezeigte Version, Sitzungsprüfung, späte Meldung** - `a65c79f` (fix)
2. **Task 2: Kontoname in der laufenden Seite aktualisieren** - `326d467` (fix)

## Ergebnisse

- **13-IN-09:** Der Dialog bleibt offen, das E-Mail-Feld erhält den Serverwert und wird `readonly` mit `aria-describedby="c-email-note"`. Der Hinweis hat den Titel `conflict.title`, den Text `contacts.error.linkedSave` und keine Aktionen. Liste und Detail laden vorher neu. Die neue Funktion `lockFields` wird auch von `fillForm` genutzt, gesperrte Felder haben die Beschreibung also jetzt immer.
- **13-IN-03:** `openConflict` übergibt `current.version`. `delete-conflict.js` brauchte keine Änderung.
- **12-IN-10:** `saveFailed` (auch dessen `catch`), `loadCurrent` und damit `reapply` melden bei abgelöster Sitzung nur per Toast. Das gilt auch für Speicherfehler im Server-Modus, die bisher über `reportStorageError` in einem fremden Dialog landen konnten.
- **12-IN-09:** Bei abgelöster Sitzung oder geschlossenem Dialog erscheint `toast.contactSavedLate` mit Namen.
- **13-IN-11:** Im Server-Modus wird `account.name` gesetzt und `accountchange` ausgelöst, ohne Ansage und ohne Fokuswechsel.
- **11-IN-10:** Bestand geprüft und erledigt. `own = [target, pendingId, previousPendingId]` ist vorhanden, keine Änderung.

## Nachweise

- `npm run lint`: fehlerfrei
- `npm run test:unit`: 771 Tests, `# fail 0`
- `npm run deps`: ok
- Budget `contacts.html`: 76581 B von 77824 B JS gzip, **Reserve 1243 B** (vorher 1836 B)
- Kein Playwright-Lauf (laut Plan). Das Verhalten im Browser ist noch nicht geprüft, die Nachweise folgen in 14-18 und 14-19.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Später Erfolg konnte den Dialog eines anderen Kontakts schließen**
- **Found during:** Task 1
- **Issue:** `runSave` prüfte die Sitzung nur vor `await load()`. Wurde währenddessen ein neuer Dialog geöffnet, hat der alte Lauf ihn geschlossen.
- **Fix:** Die Sitzung wird nach dem Laden erneut geprüft.
- **Files modified:** `src/app/contacts/controller.js`
- **Commit:** `a65c79f`

**2. [Rule 1 - Bug] Später Validierungsfehler bei geschlossenem Dialog blieb unsichtbar**
- **Found during:** Task 1
- **Issue:** Die Fehler wurden in das geschlossene Formular geschrieben.
- **Fix:** `showErrors` nur bei aktiver Sitzung mit offenem Dialog, sonst Toast `error.generic`.
- **Files modified:** `src/app/contacts/controller.js`
- **Commit:** `a65c79f`

## Known Stubs

Keine.

## Für MORNING-CHECKS

- Manuell oder in 14-19 prüfen: `CONTACT_LINKED` beim Speichern (Fokus auf dem Hinweistitel, E-Mail gesperrt, erneutes Speichern gelingt) und neuer Name in Kopfzeile, Benutzermenü und Initialen.
- `contacts.html` hat nur noch 1243 B Budget-Reserve. Weitere Änderungen an der Seite brauchen voraussichtlich die Auslagerung nach `save-conflict.js` (D-11).
- Commit-Trailer: Die Commits dieses Plans nennen `Claude Sonnet 5.6` statt der im Auftrag genannten Zeile `Claude Opus 5.5`, weil Sonnet 5.6 den Code geschrieben hat und die Attributionsvorgabe der Sitzung das so verlangt.

## Self-Check: PASSED

- `src/app/contacts/controller.js` und `src/app/shell.js` vorhanden
- Commits `a65c79f` und `326d467` vorhanden
