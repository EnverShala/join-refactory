---
phase: 01-fundament-designsystem-tiefsee
plan: 08
subsystem: ui
tags: [styleguide, html, i18n, csp, a11y]
requires: [01-05, 01-06, 01-07]
provides:
  - styleguide.html mit allen Basiskomponenten, Theme- und Sprachschalter
  - index.html als Phase-1-Shell mit Logo und Styleguide-Link
  - test/unit/html-rules.test.mjs (statisches HTML-Regel-Gate)
affects: [01-09, 01-10]
tech-stack:
  added: []
  patterns: [HTML ohne Inline-Script/-Style, data-i18n mit deutschem Statik-Text]
key-files:
  created: [styleguide.html, test/unit/html-rules.test.mjs]
  modified: [index.html, src/i18n/de.js, src/i18n/en.js]
key-decisions:
  - "Saubere URLs: Link auf /styleguide statt /styleguide.html (Nutzervorgabe), Gate-Test verbietet .html-Links"
requirements-completed: [FND-01, FND-02, FND-03, FND-05, FND-06, FND-08]
duration: 20min
completed: 2026-12-22
---

# Phase 1 Plan 08: Styleguide und Index Summary

Styleguide-Seite mit allen Basiskomponenten (Button-Zustandsmatrix, Felder, Chips, Avatare, Dialog, Toast, Menü, Karten/Spalte, Logo, 13 Icons, Typografie, Formate), Theme-/Sprachschaltern unter dem Titel, 53 neuen `sg.*`-Schlüsseln in DE/EN und einem HTML-Regel-Gate.

## Tasks

1. Styleguide Teil 1 und 2 (zusammen erzeugt) - Commit mit `feat(01-08): Styleguide-Seite ...`
2. index.html und HTML-Regel-Gate - Commit `feat(01-08): index.html ausgebaut ...`

Die Seiten wurden mit einem Generatorskript (Scratchpad, nicht im Repo) aus dem deutschen Wörterbuch erzeugt, damit statischer Text und Schlüssel nicht auseinanderlaufen.

## Deviations from Plan

- **Saubere URLs:** index.html verlinkt `/styleguide` (Nutzerentscheidung vom 2026-12-22) statt `/styleguide.html`; das Gate prüft entsprechend. `serve.mjs` hatte styleguide bereits in der Allowlist.
- **Primärbutton-Zählung:** Das Gate zählt den einen Ruhe-Primärbutton außerhalb des Dialogs; der Dialog-Primärbutton ist laut Plan zusätzlich vorhanden.
- **Zentrierung:** Das Logo auf index.html ist nicht zusätzlich zentriert, da dafür CSS nötig wäre (gehört zu 01-06, hier nicht angefasst). Beschlossen als offener Punkt für 01-09/01-10.
- Manuell geprüft: Styleguide lädt ohne Konsolenfehler/404, Dialog öffnet und schließt per Esc. 96 Unit-Tests und 2 E2E-Tests grün.

## Known Stubs

Keine.

## Self-Check: PASSED
