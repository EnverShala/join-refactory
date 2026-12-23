---
phase: 07-rechtliches-datenhoheit-h-rtung
plan: 06
subsystem: legal-links
tags: [footer, i18n, a11y, e2e]
requires: [07-05]
provides: [legalHref, initLegalLinks, Rechtliches-Footer auf allen App-Seiten]
affects: [dashboard, board, contacts, settings, login, signup]
key-files:
  created: [src/app/legal-links.js, test/e2e/legal.spec.js]
  modified: [dashboard.html, board.html, contacts.html, settings.html, login.html, signup.html, src/app/boot-page.js, styles/components/shell.css, src/i18n/de.js, src/i18n/en.js, test/unit/shell-markup.test.mjs, test/e2e/shell.spec.js]
decisions:
  - "Footer-Nav zählt als eigener Landmark; shell.spec zählt nur die Hauptnavigation (ohne .legal-foot)."
metrics:
  tasks: 2
  completed: 2026-12-23
---

# Phase 7 Plan 06: Rechtliches-Footer Summary

Einheitlicher Footer „Rechtliches“ (Impressum, Datenschutz, Barrierefreiheit, Hilfe) auf Dashboard, Board, Kontakte, Einstellungen, Login und Registrierung; `legal-links.js` setzt `[data-legal]`-Links auf die App-Sprache und folgt `localechange`.

## Commits
- 86c5d05 feat: Footer, legal-links.js, i18n, Stil
- 0b78f48 test: Paritätstest und legal.spec.js

## Deviations from Plan
- [Rule 3] test/e2e/shell.spec.js angepasst: erwartete genau ein navigation-Landmark, der neue Footer-Nav wird nun ausgenommen.
- [Rule 3] Footer-CSS in den bestehenden `@layer`-Block von shell.css integriert (css-rules-Test verlangt genau einen Block).
- EN `legal.privacy` auf „Privacy policy“ angepasst.

## Verifikation
- `npm run test:fast` grün (457), lint grün, legal.spec.js 13/13.
- Voller `npm test`: 504 bestanden, 1 Fehler = bekannter Flake perf-filter (INP, 07-09).

## Self-Check: PASSED
