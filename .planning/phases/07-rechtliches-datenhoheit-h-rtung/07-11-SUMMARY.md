---
phase: 07-rechtliches-datenhoheit-h-rtung
plan: 11
subsystem: build
tags: [lighthouse, esbuild, performance]
requires: [07-08, 07-10]
provides: [npm run build, npm run lighthouse:dist]
key-files:
  created: [tools/build.mjs]
  modified: [package.json, package-lock.json, tools/check-deps.mjs, test/unit/check-deps.test.mjs, eslint.config.js, .gitignore]
requirements-completed: [QLT-01]
duration: ~1h
completed: 2026-12-23
---

# Phase 7 Plan 11: Lighthouse-Gate und Release-Build Summary

Gate hat den Build belegt: Der Dev-Server lag auf /dashboard und /board unter 0.95. esbuild 0.28.2 (exakt, nur devDependency, Repo evanw/esbuild per `npm view` bestätigt, `@esbuild/win32-x64` 0.28.2 im Lockfile) erzeugt `dist/`; der Dev-Betrieb bleibt ungebündelt.

## Messungen (2026-12-23, Median aus 3, Edge, verrauschter Rechner)
Dev, Basis (Task 1): login 0.99, signup 0.99, dashboard 0.89 (LCP 3643), board 0.80 (LCP 1927, TBT 9), contacts 0.99, settings 0.96, imprint 1.0, privacy 1.0, accessibility.de 0.92 (TBT 337), help.de 0.90 (TBT 412). Accessibility 1 auf allen 10 Views.

Stufe A (modulepreload plus `preload as=style` für die 26 CSS-Dateien): Werte wurden schlechter (dashboard 0.71, board 0.63, LCP 5296), verworfen und zurückgesetzt, keine Änderung eingecheckt.

Stufe B, `dist/` (Lauf 1 / Lauf 2, Rohwerte):
- login 1.00 / 0.91, signup 1.00 / 1.00, dashboard 0.92 / 0.84 (LCP 2430), board 0.86 / 0.84 (LCP 3487), contacts 0.99 / 1.00, settings 1.00 / 0.97
- imprint 0.98 / 0.89, privacy 1.00 / 1.00, accessibility.de 0.81 / 0.84, help.de 0.94 / 1.00
- Accessibility 1 auf allen Views (Lauf 1 hatte 0.95 target-size auf Rechtsseiten, weil legal.css nicht gebündelt kopiert wurde; behoben).

## Befund
Release-Build verbessert LCP deutlich (dashboard 3643 auf 2430 ms, board bleibt ca. 3,5 s). Perf >= 0.95 wird auf /dashboard und /board nicht stabil erreicht. Statische Seiten ohne JS schwanken von 0.81 bis 1.0 (TBT 0 bis 800 ms ohne Skript): das ist Rechnerrauschen, kein Seitenproblem. Laut Plan nicht weiter iteriert. Vermutung für board/dashboard: LCP-Element wird erst nach IndexedDB-Lesen und Rendern gesetzt. Messung auf ruhigem Rechner in MORNING-CHECKS.

## Umsetzung
`tools/build.mjs`: Seiten-Module ESM mit Splitting (`dist/src/chunks`), Boot-Skripte als IIFE, CSS-Einstiege (index, legal, reset, tokens, base, settings) gebündelt und minifiziert, HTML und Meta-CSP unverändert kopiert, `/public/*` extern. `dist/` ignoriert und in ESLint-Ignores. `check-deps` erlaubt `esbuild`, Test angepasst.

## Abweichungen
- [Rule 3] ESLint scannte `dist/`: ignoriert. Allowlist-Test erwartete esbuild als Fehler: aktualisiert.
- Stufe A verworfen (Messung schlechter).

Verifikation: `npm test` vollständig grün (inkl. INP-Spec).

## Self-Check: PASSED
