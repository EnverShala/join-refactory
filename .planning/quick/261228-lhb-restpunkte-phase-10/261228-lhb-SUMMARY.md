---
phase: quick-261228-lhb
plan: 01
subsystem: tests, board
tags: [playwright, e2e, settled]
requires: []
provides: [stabile-gesamtsuite, settled-deckt-neurendern-ab]
key-files:
  created:
    - test/e2e/board-settled.spec.js
  modified:
    - playwright.config.js
    - src/board/controller.js
    - test/e2e/filter.spec.js
    - .planning/phases/10-authentifizierung-und-querschnitt-schutz/deferred-items.md
decisions:
  - Worker-Default der statischen E2E-Suite ist 2 (per PW_WORKERS überschreibbar)
  - controller.settled() wartet auf Laden und load2-Neurendern
requirements: [W-06]
metrics:
  completed: 2026-12-28
---

# Quick-Task 261228-lhb: Restpunkte Phase 10

`npm test` läuft mit 2 Workern zweimal hintereinander grün, und `controller.settled()` wartet jetzt auch auf das Neurendern nach Task-Änderungen.

## Commits

- `fa8ddbf` Worker-Zahl der E2E-Suite begrenzen (Default 3)
- `49d6b54` RED: neue Spec `board-settled.spec.js`
- `0e909ce` Fix: `settled()` deckt das Neurendern ab
- `4dfd58d` Umgehung in `filter.spec.js` entfernt
- `9fa877f` deferred-items nachgeführt
- `05f403c` Worker-Default auf 2 gesenkt

## Abnahme

Die beiden gewerteten Läufe: Lauf A mit `PW_WORKERS=2` (vor dem Senken des Defaults), Lauf B ohne Umgebungsvariable (Default 2). Wirksam ist beides dieselbe Konfiguration. Beide Exit 0.

| Suite | Bestanden | Flaky | Fehlgeschlagen | Übersprungen |
|---|---|---|---|---|
| lint | ok (beide Läufe) | 0 | 0 | 0 |
| contrast | 690 (B) | 0 | 0 | 0 |
| deps | ok | 0 | 0 | 0 |
| unit | 544 / 544 | 0 | 0 | 0 |
| server (`test:server`, mit Test-DB) | 275 / 275 | 0 | 0 | 0 |
| statisches E2E, Lauf A | 569 | 0 | 0 | 0 |
| statisches E2E, Lauf B | 569 | 0 | 0 | 0 |
| perf (A und B) | 1 / 1 | 0 | 0 | 0 |
| Server-E2E (`test:e2e:server`) | 19 | 0 | 0 | 0 |

Weitere Läufe:

- Lauf 1 (3 Worker): Exit 0, statisch 569 bestanden, perf 1. `test:server` hatte alle Server-Tests übersprungen, weil `server/node_modules` im Worktree fehlte; danach installiert.
- Lauf 2 (3 Worker): Unit 544 und Server 275 grün, dann mitten im statischen E2E (nach etwa 300 Tests) von Claude Code beendet, weil dem System der Speicher ausging. Kein Testfehler.

## Worker-Entscheidung

Geplant war Default 3. Wegen des Speicherabbruchs in Lauf 2 wurde wie im Plan vorgesehen mit `PW_WORKERS=2` gegengeprüft und der Default auf 2 gesenkt. Das statische E2E dauert damit 14,3 bis 14,6 Minuten (3 Worker: 12,4 Minuten). `retries`, `failOnFlakyTests` und Timeouts sind unverändert.

`playwright.server.config.js` ist unverändert: Sie läuft bereits seriell mit `workers: 1`.

## settled()

- `load2()` hält das Neurendern jetzt in `renderP`; `settled()` wartet in einer Schleife auf `loadP` und `renderP`. Ein noch laufendes früheres Neurendern bleibt mit erfasst. Das Coalescing ist unverändert.
- E2E statt Unit-Test, weil `initBoard` ein DOM braucht und das Projekt kein jsdom hat.
- RED-Nachweis: Vor dem Fix schlugen alle 3 neuen Tests fehl (auch im Retry), danach bestanden sie. Zusammen mit filter, palette, dashboard und board bei `--repeat-each=3`: 153 bestanden.

## Prüfung der Specs

- `filter.spec.js`: Umgehung (Kommentar und `waitFor`) entfernt.
- `palette.spec.js`, `dashboard.spec.js`: keine Umgehung, unverändert.
- `perf-inp.spec.js`: unverändert; `toHaveCount(200)` ist eine fachliche Prüfung.
- `src/board/columns.js` (6 Aufrufer): unverändert, board-Specs grün.

## Deviations from Plan

1. Worker-Default 2 statt 3 (vom Plan vorgesehener Ausweichpfad, siehe oben).
2. [Rule 3] `npm --prefix server ci` im Worktree ausgeführt, damit `test:server` nicht überspringt.

## Auffälligkeit (offen)

In den Läufen A und B lagen die perf-Runden 1 und 2 beim Verschieben bei P30 376 bis 408 ms (Grenze 200 ms); erst Runde 3 bestand mit 56 ms. Die Werte sind zweigipflig (etwa 50 oder 500 ms) bei einem JS-Anteil von höchstens 66 ms. Das passt zum in `perf-inp.spec.js` beschriebenen langsamen Präsentationsmodus; belegt ist die Ursache nicht. In Lauf 1 (mit demselben Fix) trat es nicht auf. Der Test hat nur 3 Runden Reserve und könnte auf diesem Rechner gelegentlich rot werden.

Nichts gepusht. SUMMARY, STATE.md und ROADMAP.md sind nicht committet bzw. nicht geändert.

## Self-Check: PASSED

Dateien vorhanden und alle 6 Commits im Branch.
