---
phase: 07-rechtliches-datenhoheit-h-rtung
plan: 05
subsystem: legal-pages
tags: [help, a11y, static-pages, i18n]
requires: [07-04]
provides: [help.de.html, help.en.html, "/help.<locale> in Palette"]
affects: [test/e2e/a11y.spec.js, test/e2e/layout.spec.js, test/e2e/network.spec.js, styles/legal.css]
key-files:
  created: [help.de.html, help.en.html]
  modified: [styles/legal.css, src/app/palette.js, src/i18n/de.js, src/i18n/en.js, test/unit/legal-pages.test.mjs, test/unit/shell-markup.test.mjs, test/e2e/auth.spec.js, test/e2e/a11y.spec.js, test/e2e/layout.spec.js, test/e2e/network.spec.js]
  removed: [help.html]
decisions:
  - "Hilfe ist rein statisch (nur theme-init.js), neun details-Gruppen mit gleichen IDs in DE/EN"
metrics:
  tasks: 2
  completed: 2026-12-23
requirements: [LEG-03]
---

# Phase 7 Plan 05: Hilfe als statische Seite Summary

Öffentliche Hilfe DE/EN ohne Login und ohne JavaScript mit neun Themen, Kürzel-Tabelle und `<details name="help">`; die alte geschützte Shell-Seite entfällt.

## Commits
- 8dd6e5a Hilfe-Seiten, help.html entfernt, Summary-Stil in legal.css
- 63a555a Tests, Palette (`/help.${getLocale()}`), tote i18n-Schlüssel entfernt

## Deviations
- **[Rule 1 - Bug]** `/privacy.de` lief bei 320 px 6 px über (H1 „Datenschutzerklärung“ unbrechbar), vom erweiterten Layout-Test aufgedeckt. Fix: `overflow-wrap: anywhere` auf `.legal-doc h1` in `styles/legal.css`.
- Zusätzliches CSS (details, Tabelle, kbd) in `styles/legal.css`, vom Plan erlaubt.

## Verification
`npm run test:fast` grün (455); a11y, layout, network, auth, palette E2E grün (246 + layout nach Fix 7).

## Known Stubs
Keine. Menschliche Prüfung siehe MORNING-CHECKS (Kontrastmanifest, Screenreader).

## Self-Check: PASSED
