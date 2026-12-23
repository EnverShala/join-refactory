---
phase: 01-fundament-designsystem-tiefsee
plan: 09
subsystem: testing
tags: [playwright, e2e, csp, a11y, forced-colors, reduced-motion, contrast]
requires: [01-08]
provides:
  - 7 E2E-Specs (Netzwerk/CSP, Icons, Styleguide, Layout, reduced motion, forced-colors, Kontrast-Drift)
  - readPixels-Helfer in test/e2e/helpers.js
affects: [01-10]
tech-stack:
  added: []
  patterns: [Fremd-Origin-Detektor mit Selbsttest, Token-Gegenprobe per Screenshot-Pixel]
key-files:
  created:
    - test/e2e/network.spec.js
    - test/e2e/icons.spec.js
    - test/e2e/styleguide.spec.js
    - test/e2e/layout.spec.js
    - test/e2e/reduced-motion.spec.js
    - test/e2e/forced-colors.spec.js
    - test/e2e/contrast-probe.spec.js
  modified:
    - test/e2e/helpers.js
    - styleguide.html
    - styles/30-layout.css
key-decisions:
  - "E2E navigiert auf saubere Pfade (/ und /styleguide), nicht auf .html"
  - "Abschnitts-Überschriften im Styleguide nutzen sg-h-* als id, damit Dialog (sg-dialog) und Menü (sg-menu) eindeutige IDs behalten"
requirements-completed: [FND-01, FND-02, FND-04, FND-05, FND-07, FND-08]
duration: 25min
completed: 2026-12-22
---

# Phase 1 Plan 09: E2E-Abnahme Teil A Summary

Sieben Playwright-Specs belegen im echten Browser (Edge) Fremd-Origin-Freiheit und CSP, Icons und Manifest, Komponenten-Vollständigkeit, 320-px-Reflow und Zielgrößen, reduced motion, forced-colors und die Übereinstimmung gerenderter Token-Farben mit dem Kontrast-Skript. `npm test` ist grün (34 E2E-Tests plus Lint, Kontrast, Deps, Unit).

## Tasks

1. network.spec.js und icons.spec.js, readPixels-Helfer - 827bda3
2. styleguide-, layout- und reduced-motion-Spec, Logo-Zentrierung - 913aea3
3. forced-colors- und contrast-probe-Spec - 082d9de

## Deviations from Plan

**1. [Rule 1 - Bug] Doppelte IDs im Styleguide**
- **Gefunden bei:** Task 1 (Dialog ließ sich nicht öffnen)
- **Problem:** Die h2 der Abschnitte "Dialog" und "Menü" trugen `id="sg-dialog"` bzw. `id="sg-menu"`, identisch mit Dialog und Menü. `getElementById` lieferte die Überschrift, der Dialog öffnete nie; zusätzlich ungültiges HTML.
- **Fix:** Überschriften-IDs zu `sg-h-dialog` und `sg-h-menu`, `aria-labelledby` angepasst.
- **Dateien:** styleguide.html
- **Commit:** 827bda3

**2. [Offener Punkt aus 01-08] Logo auf index.html zentriert**
- Regel `.page.stack:has(> .brand)` in styles/30-layout.css (align-items und text-align center), betrifft nur die Startseite.
- **Commit:** 913aea3

**Testanpassungen (keine Produktmängel):** Der Theme-Test liest den Hintergrund von `html` statt `body` (body ist transparent). Die Kontrast-Probe nutzt die von `parseTokens` bereits geparsten Farbobjekte direkt.

Alle übrigen Prüfungen (320 px, Zielgrößen, reduced motion, forced-colors, Token-Drift) bestanden ohne Produktkorrektur.

## Known Stubs

Keine.

## Self-Check: PASSED

Specs und Commits 827bda3, 913aea3, 082d9de vorhanden; `npm test` Exit 0.
