---
phase: 07-rechtliches-datenhoheit-h-rtung
plan: 04
subsystem: legal-static-pages
tags: [legal, privacy, accessibility, placeholders]
requires: [07-03]
provides:
  - "privacy.de/en.html: Datenschutzerklärung mit realer lokaler Verarbeitung"
  - "accessibility.de/en.html: Erklärung zur Barrierefreiheit (Feedback, Schlichtung, Audit)"
affects: [07-05, 07-12]
key-files:
  created: [privacy.de.html, privacy.en.html, accessibility.de.html, accessibility.en.html]
  modified: [test/unit/legal-pages.test.mjs, test/unit/shell-markup.test.mjs]
  removed: [privacy.html]
metrics:
  tasks: 2
  completed: 2026-12-23
---

# Phase 7 Plan 04: Datenschutz und Barrierefreiheit Summary

Datenschutzerklärung und Barrierefreiheitserklärung liegen als statische, sprachfeste Seiten in DE und EN vor; alle Betreiberangaben sind sichtbare Platzhalter.

## Ergebnis
- Datenschutz: zwölf Abschnitte mit identischen IDs in beiden Sprachen, Speicherorte als Definitionsliste (IndexedDB, localStorage, sessionStorage mit allen Keys), keine Cookies, keine Drittanbieter, Link `/settings#daten`, Rechtsgrundlagen mit `[JURISTISCH PRÜFEN]`.
- Barrierefreiheit: Status „teilweise vereinbar“, Einschränkungen, Prüfabschnitt (axe 4.14.1, Lighthouse 13.9.1, Ergebnis als Platzhalter), Feedback mit `mailto:`-Platzhalter, Schlichtung ohne externen Link.
- `privacy.html` entfernt (per Git), `legal-pages.test.mjs` und `shell-markup.test.mjs` angepasst. 453 Unit-Tests grün, Lint grün, `check-placeholders` listet 44 Platzhalter.
- Commit: d595d0c (beide Tasks zusammen, da aus einem Generator erzeugt).

## Deviations from Plan
Keine inhaltlichen. Die Inhaltsübersicht ist ein immer geöffnetes `<details>` (ohne JS lässt sich der Zustand nicht per Viewport umschalten).

## E2E
Voller `npm test`: 450 grün, 2 rot (perf-filter INP, bekannt; settings „Sprache EN“). Die Settings-Tests schlagen bei Wiederholung jeweils in einem anderen Test fehl (Dichte, Kürzel), also Race beim Klicken vor der Hydration unter Last; `settings.html` und App-Code wurden nicht geändert. In MORNING-CHECKS vermerkt.

## Known Stubs
Platzhalter in eckigen Klammern sind beabsichtigt; Gate ist `node tools/check-placeholders.mjs --release`.

## Self-Check: PASSED
