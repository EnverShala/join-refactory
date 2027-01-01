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

## ci-53205544515-welle-menue — Theme-Welle startet außerhalb des Labels, Zielhöhe 43.99997, Touch-INP Menü über 200 ms (nur CI)
- **Date:** 2027-01-01
- **Error patterns:** theme-wave, Welle, start.x, boundingBox, popover, toggle, beforetoggle, overlay, allow-discrete, backdrop-filter, Containing Block, menu-left, 43.99997, Blur Fade, translate, ripple, perf-inp-touch, Segmented Control, import() Reihenfolge, View Transition übersprungen
- **Root cause:** Menüs wurden erst im asynchronen toggle positioniert (bis dahin left 0); die overlay-Einblend-Transition hielt das offene Menü in Chromium Frames lang im Header (Containing Block per backdrop-filter). Test maß Zielgröße mitten in einer translate-Animation. Ripple arbeitete im Frame der Tap-Antwort. Getrennte import() der Theme-Welle lösten nicht in Klickreihenfolge auf.
- **Fix:** positionBeforeOpen in beforetoggle mit Messklasse (.menu-measure, max-content), overlay/display nur beim Schließen transitionieren, Ripple nach dem Paint, gemeinsames import()-Promise, Callback setzt den letzten Wert; Test beendet Animationen vor dem Messen.
- **Files changed:** src/ui/menu.js, src/board/controller.js, src/board/toolbar.js, src/ui/ripple.js, src/app/prefs.js, src/ui/theme-wave.js, styles/components/menu.css, test/e2e/empty-states.spec.js, test/unit/budget.test.mjs
---
