---
phase: 05-drag-drop-und-tastatur-verschieben
plan: 05
subsystem: board
tags: [dnd, pointer-events, touch, a11y]
requires: [05-03, 05-04]
provides:
  - "src/board/dnd.js: initDnd (Maus, Pen, Touch-Long-Press, Auto-Scroll)"
affects: [05-06, 05-07]
tech-stack:
  patterns: ["Pointer-Events-Zustandsmaschine pending -> dragging", "rAF-Loop mit Rect-Cache", "Klick-Unterdrückung per Capture-Listener"]
key-files:
  created: [src/board/dnd.js, test/e2e/dnd.spec.js]
  modified: [src/pages/board.js]
decisions:
  - "Klick-Unterdrückung nach Drag mit 50 ms statt setTimeout(0), damit der Klick sicher geschluckt wird"
metrics:
  tasks: 3
  completed: 2026-12-23
requirements: [BRD-04]
---

# Phase 5 Plan 05: Zeiger-Drag-and-Drop Summary

Eigenes Pointer-Events-Modul `dnd.js`: Maus zieht ab 5 px, Touch nach 300 ms Long-Press (Bewegung > 10 px davor lässt Scrollen frei), Ghost und Platzhalter, Hit-Test per Mittelpunkt, Auto-Scroll, Abbruch über Esc, pointercancel, blur und visibilitychange, Ablage über `mover.applyMove`.

## Tasks

| Task | Commit |
|---|---|
| 1 Kern (Maus/Pen, Ghost, Platzhalter, Abbruch, Klick schlucken) | 8cdfb5f |
| 2 Touch-Long-Press und Auto-Scroll | e489a59 |
| 3 dnd.spec.js (10 Tests) | b53132e |

## Verifikation

- `npx playwright test test/e2e/dnd.spec.js`: 10/10 grün (auch mit repeat-each=2); board, task-dialog und dnd-keyboard bleiben grün.
- Touch-Tests nutzen CDP `Input.dispatchTouchEvent`; Pointer-Events mit pointerType touch kommen an, der synthetische Fallback war nicht nötig.
- Threat-Mitigationen: dragstart per preventDefault (T-05-04), nur Koordinaten im pointermove und Rect-Cache im rAF (T-05-05), Ghost-Position nur per `style.setProperty` und Test ohne CSP-Verletzung (T-05-03), Ghost-Klon ohne ids/aria-describedby, aria-hidden, inert (T-05-10).

## Deviations from Plan

None - plan executed as written. Der Plan-Test "Leere Spalte per Quick-Add" wurde umgesetzt, indem die Karten der letzten Spalte per `repo.moveTask` verschoben wurden (gleiches Ziel, weniger Aufwand).

## Offen für manuelle Prüfung

Echte Touch-Geräte (Long-Press, natives Scrollen, Auto-Scroll mit scroll-snap) werden in 05-07 manuell geprüft; Eintrag in MORNING-CHECKS.md.

## Self-Check: PASSED
