---
phase: 05-drag-drop-und-tastatur-verschieben
verified: 2026-12-23T03:00:00Z
status: human_needed
score: 4/4 must-haves verified
overrides_applied: 0
gaps: []
human_verification:
  - test: "Tastatur-Verschieben mit NVDA + Firefox und VoiceOver + Safari (Leertaste greifen, Pfeile, Ablegen, Esc)"
    expected: "Aufnehmen, jede Bewegung, Ablegen und Abbrechen werden über die Live-Region verständlich angesagt; Fokus bleibt auf der Karte"
    why_human: "Echte Screenreader-Ausgabe ist nicht automatisiert prüfbar (MORNING-CHECKS Phase 5)"
  - test: "Zeiger-DnD auf echtem Touch-Gerät (Android und iOS)"
    expected: "300 ms Long-Press startet den Drag, natives Scrollen davor bleibt frei, Auto-Scroll funktioniert auch mit scroll-snap mobil, touchmove-Blocker (WR-02) greift"
    why_human: "Touch-Hardwareverhalten, nicht per Playwright-Emulation belegbar"
  - test: "Annahmen A1 bis A5 aus 05-RESEARCH.md und Nebenläufigkeit (CR-01, WR-07 Doppelansage) manuell bestätigen"
    expected: "Keine doppelten Ansagen, kein hängender Grab nach Re-Render"
    why_human: "Reale Screenreader- und Gerätekombination"
---

# Phase 5: Drag & Drop und Tastatur-Verschieben, Verifikationsbericht

**Ziel:** Nutzer können Karten auf jedem Eingabeweg verschieben, auch ohne Ziehen und mit Screenreader
**Verifiziert:** 2026-12-23
**Status:** human_needed (automatisch alles grün, nur manuelle Geräte- und Screenreader-Prüfungen offen)
**Re-Verifikation:** Nein, erste Verifikation

## Zielerreichung

| # | Wahrheit (ROADMAP) | Status | Beleg |
|---|---|---|---|
| 1 | Maus und Touch ziehen zwischen und innerhalb von Spalten, Drop-Indikator, Auto-Scroll | VERIFIZIERT (Touch-Gerät manuell offen) | `src/board/dnd.js` (307 Zeilen, Pointer Events, `setPointerCapture`, `autoScroll()` mit `autoScrollDelta` aus `move-logic.js`, Long-Press); E2E `test/e2e/dnd.spec.js` grün |
| 2 | Tastatur greifen, bewegen, ablegen, Esc; Ansage per Live-Region | VERIFIZIERT (Screenreader manuell offen) | `src/board/keyboard-move.js` (162 Zeilen), `aria-describedby="... drag-help"` in `render.js:57`, Announcer über `move.js`; E2E `dnd-keyboard.spec.js` grün |
| 3 | „Verschieben nach …“ ohne Ziehgeste | VERIFIZIERT | `src/board/move-menu.js` (128 Zeilen), in `controller.js` verdrahtet; E2E `move-menu.spec.js` grün |
| 4 | Fokus bleibt auf der Karte, Speicherfehler rollt sichtbar zurück | VERIFIZIERT | `move.js` `applyMove`: bei `repo.moveTask`-Fehler `rerender()` (Rollback), Toast `move.error`, Fokus auf Karte; Erfolgspfad setzt Fokus (`focus: link/menu`); E2E `move-service.spec.js` grün |

**Punktzahl:** 4/4

## Artefakte und Verdrahtung

| Artefakt | Status | Details |
|---|---|---|
| `src/board/dnd.js`, `keyboard-move.js`, `move.js`, `move-logic.js`, `move-menu.js` | VERIFIZIERT | Substanziell, im `controller.js` über `createMover` eingebunden (`reload` übergeben) |
| `repo.moveTask(id, {columnId, beforeId/afterId})` | VERDRAHTET | `move.js:139`, entspricht D-06 |
| View Transition mit Feature-Detect und Reduced-Motion | VERDRAHTET | `move.js` `canAnimate()`/`startViewTransition`, entspricht D-07 |
| Undo-Toast nach Spaltenwechsel | VERDRAHTET | `move.js`, gegen Parallelität abgesichert (`isBusy`) |

## CONTEXT-Entscheidungen

D-01 (Pointer Events, 5 px, 300 ms Long-Press, Auto-Scroll), D-02 (Ghost und Platzhalter), D-03 (Leertaste/Pfeile/Enter/Esc), D-04 (Announcer polite, `aria-describedby`-Hilfe), D-05 (Menü), D-06 (`moveTask` mit Rollback), D-07 (View Transition): alle im Code wiedergefunden.

## Review-Fixes (05-REVIEW-FIX.md)

9 von 9 Befunden (CR-01, WR-01 bis WR-08) behoben. Commits 27f86ba, fd8fc91, ff2d800, 04b8934 existieren; WR-05 bis WR-08 im Git-Log vorhanden. Im Code bestätigt: `isBusy()`-Guard im Undo, `.catch` auf Move-Pfaden, Single-Channel-Fehlermeldung (Toast), `reload` an `createMover`.

## Anforderungen

| ID | Status | Beleg |
|---|---|---|
| BRD-04 | ERFÜLLT | Zeiger-DnD, `dnd.js` plus E2E |
| BRD-05 | ERFÜLLT | Tastatur-Move plus Ansagen, E2E |
| BRD-06 | ERFÜLLT | Verschieben-Menü (WCAG 2.5.7), E2E |

REQUIREMENTS.md markiert alle drei als Complete; keine verwaisten Anforderungen für Phase 5.

## Tests

`npm test` selbst ausgeführt: Lint, Kontrast, Deps, Unit-Tests und 360 E2E-Tests bestanden (Exit-Code 0, 360 passed in 6,0 min).

## Anti-Muster

Keine TODO/FIXME/TBD/XXX in `src/board/*.js`. Keine Stubs gefunden.

## Menschliche Prüfung nötig

Siehe Frontmatter `human_verification` (bereits in `.planning/MORNING-CHECKS.md`). Das sind keine Lücken.

## Lücken

Keine.

---

_Verifiziert: 2026-12-23_
_Verifizierer: Claude (gsd-verifier)_
