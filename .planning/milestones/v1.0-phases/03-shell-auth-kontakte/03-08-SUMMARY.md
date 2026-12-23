---
phase: 03-shell-auth-kontakte
plan: 08
subsystem: contacts-ui
tags: [contacts, a11y, deep-link, e2e]
requires: [03-04, 03-05, 03-07]
provides: [initContacts, contacts.html, contacts.css, contacts.spec.js]
key-files:
  created: [src/app/contacts/controller.js, styles/components/contacts.css, test/e2e/contacts.spec.js]
  modified: [contacts.html, src/pages/contacts.js, styles/index.css, src/i18n/de.js, src/i18n/en.js, tools/contrast-pairs.mjs]
requirements-completed: [CON-01, CON-02, CON-03, CON-04, NAV-04]
metrics:
  completed: 2026-12-22
---

# Phase 3 Plan 08: Kontaktseite Summary

Vollständige Kontaktseite: gruppierte Liste mit Detail (Desktop nebeneinander, Mobile umschaltend), Dialog zum Anlegen/Bearbeiten, Löschen mit Undo, Deep-Link `?contact=<id>` mit popstate und Self-Kontakt-Sync.

## Commits
Task 1 Markup/CSS/i18n/Kontrast, Task 2 Controller, Task 3 E2E (8 Tests), plus Fix für Fokus-Timing nach Dialog-close.

## Deviations from Plan
- [Rule 1 - Bug] Fokus auf die gespeicherte Zeile kollidierte mit dem close-Handler des Dialogs (Fokus zurück zum Trigger); Fokus wird jetzt nach dem close-Event gesetzt.
- Submit-Label hat statischen data-i18n-Standardtext (html-Regel verlangt sichtbaren Text); der Controller überschreibt ihn je Modus.
- Mobil: Anlegen bleibt in der Liste (kein Wechsel in die Detailansicht), damit die Zeile fokussierbar ist.

## Verifikation
`npm test`: 283 Unit-Tests, 161 Playwright-Tests grün.

## Offene manuelle Prüfung
Screenreader-Ansagen (NVDA) und visuelle Prüfung der Kontaktseite stehen in MORNING-CHECKS.md.

## Self-Check: PASSED
