---
phase: 03-shell-auth-kontakte
plan: 07
subsystem: contacts-logic
tags: [contacts, avatar, undo, a11y]
requires: [repository delete/restoreDeleted]
provides: [groupContacts, initialOf, hueFor, initials, deleteContact, undoDelete, isSelf, avatar data-size=80]
affects: [03-08]
key-files:
  created: [src/app/contacts/group.js, src/app/contacts/avatar.js, src/app/contacts/actions.js, test/unit/contacts-group.test.mjs, test/unit/avatar.test.mjs, test/unit/contacts-undo.test.mjs]
  modified: [styles/components/avatar.css]
decisions:
  - "Randfall ß: toLocaleUpperCase ergibt SS, daher Gruppe #; Ø bleibt eigene Gruppe (dokumentiert im Test)"
metrics:
  completed: 2026-12-22
---

# Phase 3 Plan 07: Kontakt-Logik Summary

DOM-freie Kontaktlogik: Collator-('de')-Gruppierung mit # zuletzt, FNV-1a-Avatarfarbe 1..6 und Initialen, Löschen/Undo mit Self-Schutz (SELF_CONTACT), plus 80px-Avatar-Variante.

## Commits
- 5c6d9cb: group.js, avatar.js, Tests, avatar.css
- 0faa794: actions.js, contacts-undo-Test

## Deviations from Plan
Einzige Abweichung: `repo.contacts.get` wirft NotFoundError statt null zu liefern, der Test prüft entsprechend per `rejects`. Sonst wie geplant.

## Verifikation
`npm run test:fast`: 249 grün. Keine Playwright-Specs betroffen.

## Self-Check: PASSED
