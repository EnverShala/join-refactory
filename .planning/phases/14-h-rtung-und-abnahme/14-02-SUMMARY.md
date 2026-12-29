---
phase: 14-h-rtung-und-abnahme
plan: 02
subsystem: performance
tags: [js-budget, es-module, memory-engine, startgraph]

requires: []
provides:
  - "src/data/memory-repository.js mit createMemoryRepository (außerhalb des Startgraphen)"
  - "src/app/auth/memory-registry.js mit createMemoryRegistry (außerhalb des Startgraphen)"
  - "rund 2 KB gzip weniger Start-JS auf board, contacts, dashboard, login, settings und signup"
affects: [14-11, 14-12, 14-13, 14-14, 14-15, 14-22]

tech-stack:
  added: []
  patterns:
    - "Nur von Tests genutzte Fabriken liegen in eigenen Modulen, ohne Re-Export aus dem Einstiegsmodul"

key-files:
  created:
    - src/data/memory-repository.js
    - src/app/auth/memory-registry.js
  modified:
    - src/data/index.js
    - src/app/auth/registry.js
    - test/unit/data-dom-free.test.mjs
    - test/unit/archive.test.mjs
    - test/unit/auth-gateway.test.mjs
    - test/unit/contacts-undo.test.mjs
    - test/unit/data-actions.test.mjs
    - test/unit/data-index.test.mjs
    - test/unit/default-labels.test.mjs
    - test/unit/delete-queue.test.mjs
    - test/unit/demo-seed.test.mjs
    - test/unit/repository-memory.test.mjs
    - test/unit/self-contact.test.mjs
    - test/unit/storage.test.mjs

key-decisions:
  - "Kein Re-Export aus data/index.js oder registry.js, weil der Budget-Test export-from als statischen Import zählt"
  - "Kein Budget angehoben (D-12 nicht nötig)"

requirements-completed: [ACC-07]

duration: 4min
completed: 2026-12-30
---

# Phase 14 Plan 02: Memory-Fabriken aus dem Startgraphen Summary

**`memory-engine.js` wird von keiner HTML-Seite mehr beim Start geladen; contacts.html und settings.html haben wieder 1836 B bzw. 1987 B Reserve, ohne Budget-Anhebung.**

## Performance

- **Dauer:** ca. 4 min
- **Abgeschlossen:** 2026-12-29T23:53Z
- **Tasks:** 2 von 2
- **Dateien:** 16 (2 neu, 14 geändert)

## Task Commits

1. **Task 1: Memory-Fabriken in eigene Module verschieben** - `f0669ac` (refactor)
2. **Task 2: Testimporte anpassen und Budget messen** - `203a6ca` (test)

## Budget-Messung

`BUDGET_DUMP=1 node --test test/unit/budget.test.mjs`, B gzip im CRLF-Checkout. 1 KB = 1024 B.

| Seite | JS vorher | JS nachher | JS-Budget | Reserve nachher | CSS | CSS-Budget | CSS-Reserve |
|-------|-----------|------------|-----------|-----------------|-----|------------|-------------|
| board.html | 140575 | 138527 | 141312 | 2785 | 24549 | 25600 | 1051 |
| contacts.html | 78036 | 75988 | 77824 | **1836** | 24549 | 25600 | 1051 |
| dashboard.html | 63941 | 61893 | 65536 | 3643 | 24549 | 25600 | 1051 |
| index.html | 17158 | 17158 | 17408 | 250 | 24549 | 25600 | 1051 |
| login.html | 63920 | 61872 | 65536 | 3664 | 24549 | 25600 | 1051 |
| settings.html | 61501 | 59453 | 61440 | **1987** | 25340 | 25600 | 260 |
| signup.html | 66360 | 64312 | 66560 | 2248 | 24549 | 25600 | 1051 |

Rechtstext- und Hilfeseiten: JS 524 von 2048 B, CSS 4555 von 20480 B (unverändert).

## Verifikation

- `npm run lint`: Exit 0
- `npm run test:unit`: 765 Tests, 765 bestanden, 0 fehlgeschlagen
- `grep -rn "memory-engine" src`: nur noch `memory-repository.js` und `memory-registry.js` als Importeure
- `test/unit/budget.test.mjs` unverändert
- Kein Playwright-Lauf und keine Server-DB-Tests (laut Plan nicht nötig), keine Sperren belegt, keine Prozesse gestartet

## Abweichungen vom Plan

**1. [Regel 3 - Blockierend] `data-dom-free.test.mjs` schon in Task 1 umgestellt**
- **Gefunden bei:** Task 1
- **Problem:** Die Prüfung von Task 1 führt diesen Test aus, sein Smoke-Teil bezog `createMemoryRepository` aus `index.js`.
- **Behebung:** Import auf `memory-repository.js` umgestellt und das Modul in die Pflichtliste aufgenommen.
- **Commit:** `f0669ac`. Die übrigen elf Tests folgen in `203a6ca`; der Zwischenstand `f0669ac` allein hat daher rote Unit-Tests.

**2. Commit-Trailer**
- Der Auftrag nannte „Claude Opus 5.5“. Verwendet ist „Claude Sonnet 5.6“, weil dieses Modell die Commits erstellt hat und die Attributionsvorgabe der Sitzung es so festlegt.

## Known Stubs

Keine.

## Für MORNING-CHECKS

- Der Budget-Test war auf dem Ausgangsstand `be3c715` im frischen Worktree (CRLF) bereits rot: contacts.html 78036 > 77824 B, settings.html 61501 > 61440 B. Die Recherche hatte 77777 bzw. 61288 B gemessen. Vermutete, nicht geprüfte Ursache: andere Zeilenenden im Hauptcheckout. Mit diesem Plan ist der Test wieder grün.
- index.html hat nur 250 B JS-Reserve und ist von dieser Entlastung nicht betroffen. Bei Zuwachs durch spätere Pläne prüfen (Endmessung in 14-22).
- settings.html hat nur 260 B CSS-Reserve.
- Commit-Trailer weicht vom Auftrag ab (siehe Abweichung 2).

## Self-Check: PASSED

- `src/data/memory-repository.js` und `src/app/auth/memory-registry.js` vorhanden
- Commits `f0669ac` und `203a6ca` vorhanden
