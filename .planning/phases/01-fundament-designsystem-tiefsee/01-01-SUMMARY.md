---
phase: 01-fundament-designsystem-tiefsee
plan: 01
subsystem: tooling
tags: [eslint, playwright, quality-gates, node-test]
requires: []
provides:
  - package.json mit Skripten und exakt gepinnten Dev-Deps
  - ESLint-Verbot aller HTML-Sinks (QLT-04)
  - tools/check-deps.mjs (QLT-03)
affects: [alle Folgeplaene]
tech-stack:
  added: ["@playwright/test 1.66.1", "@axe-core/playwright 4.14.1", "eslint 10.17.0", "@eslint/js 10.0.1", "globals 17.15.1"]
  patterns: [Negativ-Fixture fuer Lint-Regeln, injizierbare Dateien in Gates]
key-files:
  created: [package.json, package-lock.json, .gitignore, eslint.config.js, test/fixtures/bad-innerhtml.js, tools/check-deps.mjs, test/unit/lint.test.mjs, test/unit/check-deps.test.mjs]
  modified: [.planning/PROJECT.md]
key-decisions:
  - "Zielbrowser-Matrix in PROJECT.md festgelegt (Chrome/Edge >=123, Firefox >=125, Safari >=18.3)"
  - "Manrope Variable selbst gehostet; DE-Standard ohne navigator.language; Theme default System, dark-first"
requirements-completed: [QLT-03, QLT-04]
duration: 10min
completed: 2026-12-22
---

# Phase 1 Plan 01: Gates und Projektgeruest Summary

Zero-Runtime-Dependency-Geruest mit ESLint-Sink-Verbot (per Fixture bewiesen) und check-deps-Gate.

## Tasks
1. package.json, Dev-Deps, .gitignore, Zielbrowser-Matrix: c98c9b7
2. ESLint-Config, Fixture, Lint-Test: e529a3f
3. check-deps.mjs plus Test: 7fe2f14

## Gegenprobe
`innerHTML` temporaer aus `HTML_SINKS` entfernt: Test 1 schlug fehl ("Zeile 2 nicht gemeldet"). Aenderung zurueckgenommen, 3/3 gruen.

## Deviations from Plan
- [Rule 1] `npm pkg set private=true` setzte den String "true"; per `--json` zu Boolean korrigiert.
- Hinweis: `npm run test:fast` ist erst nach Plan 01-02 lauffaehig (tools/contrast.mjs fehlt).

## Known Stubs
Keine.

## Self-Check: PASSED
