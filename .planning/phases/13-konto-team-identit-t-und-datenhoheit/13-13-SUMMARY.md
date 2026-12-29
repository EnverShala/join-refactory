---
phase: 13-konto-team-identit-t-und-datenhoheit
plan: 13
subsystem: contacts
tags: [contacts, optimistic-locking, conflict-dialog, lazy-import, a11y]

requires:
  - phase: 13-konto-team-identit-t-und-datenhoheit
    provides: "13-03 (notify mit tone), 13-05 (i18n-Texte), 13-07 (reason 'linked'), 13-12 (deleteContact mit Optionsobjekt)"
provides:
  - "Kontakt-Löschen sendet die beim Anzeigen bekannte version"
  - "openDeleteConflict in src/app/contacts/delete-conflict.js (#contact-delete-dialog)"
affects: [13-14, 13-15]

tech-stack:
  added: []
  patterns:
    - "Selten gebrauchte Dialoge werden per import() geladen und zählen nicht ins Seitenbudget"

key-files:
  created:
    - src/app/contacts/delete-conflict.js
  modified:
    - src/app/contacts/actions.js
    - src/app/contacts/controller.js
    - styles/components/contacts.css
    - test/unit/contacts-undo.test.mjs

key-decisions:
  - "openDeleteConflict erhält zusätzlich onDismiss und gibt close() zurück; close() löst onDismiss nicht aus"
  - "Sonstiger Fehler bei „Trotzdem löschen“: Dialog schließen, Fehler melden, Fokus auf den Kontakt"
  - "Keine Budgetanhebung, budget.test.mjs bleibt unverändert"

requirements-completed: [SYNC-02, ACC-01]

completed: 2026-12-29
---

# Phase 13 Plan 13: Versionsgeschütztes Kontakt-Löschen Summary

**Ein Kontakt, den jemand anderes inzwischen geändert hat, wird nicht mehr blind gelöscht: Ein nachgeladener Dialog zeigt den Serverstand und bietet „Aktuellen Stand laden“ oder „Trotzdem löschen“.**

## Accomplishments

- `deleteContact(repo, id, { version, account })` reicht die angezeigte `version` durch. Ohne Konflikt bleibt das Löschen ohne Rückfrage, mit Undo-Toast (D-23).
- Bei Versionskonflikt öffnet `#contact-delete-dialog` mit Name, E-Mail und Konflikthinweis. Ein erneuter 409 erneuert Stand und Hinweis im offenen Dialog. Schließen und Esc löschen nichts.
- Fremd gelöschte Kontakte führen zu `server.gone.contact`, der Fokus geht auf die Nachbarzeile.
- `CONTACT_LINKED` zeigt den Toast `contacts.error.linked` und lädt neu, ohne Dialog (D-05).

## Task Commits

1. **Task 1: version und Fehlerzweige** - `07f254d` (test, RED), `b2372ac` (feat)
2. **Task 2: Konfliktdialog** - `52aec9d` (feat)

## Verification

- `node --test test/unit/*.test.mjs`: 759 Tests, 0 Fehler. `npm run lint`: ohne Befund.
- `contacts.spec.js` (Projekt edge, 2 Worker): bestanden, nach Task 2 im selben Lauf wie der erste Entwurf der Dialogprüfung.
- Temporäre Browser-Spec bei 1280 px und 320 px (Gast-Modus, fremde Änderung direkt in IndexedDB): Stand laden, Esc, Schließen-Button, doppelter Konflikt, Löschen, fremde Löschung. 2/2 bestanden, keine Konsolenfehler oder CSP-Verstöße. Die Spec wurde nicht committet, die bleibende Abnahme liegt in 13-15.
- Nicht geprüft: Server-Modus (inklusive Zweig `linked`), Screenreader, axe auf dem Dialog.

## Budget

B gzip, Worktree mit CRLF-Checkout. Keine Grenze geändert.

| Seite | gemessen | Grenze | Reserve |
|---|---|---|---|
| contacts.html JS | 77525 | 77824 | 299 |
| contacts.html CSS | 24549 | 25600 | 1051 |

**Achtung für Folgepläne:** `contacts.html` hat nur noch 299 B JS-Reserve.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Barrierefreiheit] Umbruch langer Namen und E-Mail-Adressen**
- **Found during:** Task 2
- **Issue:** Ohne Regel könnte eine lange E-Mail-Adresse den Dialog bei 320 px waagerecht scrollen lassen.
- **Fix:** `overflow-wrap: anywhere` für den Absatz im Dialog.
- **Files modified:** styles/components/contacts.css (nicht in `files_modified`)
- **Commit:** `52aec9d`

### Entscheidungen und Abweichungen

- **Zwischenstand in Task 1:** `openConflict` lud im ersten Commit nur neu und meldete den Konflikt; Task 2 ersetzte das durch den Dialog.
- **Signatur:** `openDeleteConflict` hat zusätzlich `onDismiss`. `currentVersion` wird an `onDeleteAnyway(version)` übergeben.
- **Worktree-Basis:** Der Zweig stand zu Beginn auf `e7e4a85` und wurde wie im Startschritt vorgegeben auf `5c1c4a9` gesetzt (Arbeitsbaum war sauber).
- **Commit-Trailer:** `Co-Authored-By: Claude Sonnet 5.6` statt des im Auftrag genannten `Claude Opus 5.5`, gemäß der Attributionsvorgabe der Laufumgebung und dem tatsächlich ausführenden Modell.

## Known Stubs

Keine.

## Next Phase Readiness

13-15 kann den Dialog per E2E abnehmen: `#contact-delete-dialog`, Aktionen „Aktuellen Stand laden“ und „Trotzdem löschen“.

## Self-Check: PASSED

- Neue Datei vorhanden: `src/app/contacts/delete-conflict.js`.
- Commits vorhanden: `07f254d`, `b2372ac`, `52aec9d`.
