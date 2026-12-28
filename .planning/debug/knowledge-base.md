# GSD Debug Knowledge Base

Resolved debug sessions. Used by `gsd-debugger` to surface known-pattern hypotheses at the start of new investigations.

---

## perf-inp-erste-runden — INP "Karte verschieben" 400-550 ms in den ersten Perf-Runden nach der E2E-Suite
- **Date:** 2026-12-28
- **Error patterns:** INP, Präsentationsverzögerung, presentation delay, zweigipflig, Karte verschieben, move, perf-inp, Runde, test:perf, gesperrte Sitzung, Bildschirm aus, rAF-Lücke, archive.spec, Endgültig löschen, WIP-Limit, element is not visible
- **Root cause:** Umgebung: test:e2e dauert länger als der 10-min-Bildschirm-Timeout; bei gesperrter Sitzung staut die Hardware-GPU-Präsentation (Edge, Intel UHD) etwa jede Sekunde für 300-600 ms, auch auf einer leeren Seite. App: applyMove renderte nach repo.moveTask ohne Yield neu und verlängerte den Frame des Drops. Archiv-Test: page.goto direkt nach "Alle archivieren", bevor die sequenziellen Schreibvorgänge fertig waren.
- **Fix:** afterPaint() vor dem Abgleich-Rerender, laufende Verschiebungen in settled(); npm test führt test:perf vor test:e2e aus; Umgebungsprobe im Perf-Test; archiveAll und WIP-Test warten auf den fertigen Zustand.
- **Files changed:** src/board/move.js, src/board/controller.js, package.json, test/e2e/perf-inp.spec.js, test/e2e/archive.spec.js, test/e2e/columns.spec.js
---

