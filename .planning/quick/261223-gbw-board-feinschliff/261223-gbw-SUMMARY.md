---
phase: quick-261223-gbw
plan: 01
status: complete
completed: 2026-12-23
commit: 3e65b64
---

# Quick 261223-gbw: Board-Feinschliff

Spaltenköpfe als Grid mit fester `.column-meta`-Zeile (Karten starten überall gleich hoch, + und ⋯ immer in Zeile 1, Titel mit Ellipsis), Avatar-Stapel mit Ring in Kartenfarbe (28 px, Überlappung -2 px), Kartendichte-Gruppe (legend visuell versteckt) und Filter-Chips auf Button-Höhe (`--target`).

## Abweichungen

- Meta-Zeile reserviert die Badge-Höhe per calc (Zeilenhöhe + Padding + Rahmen) statt 24 px, da die Erledigt-Badge 31,6 px hoch ist (sonst 7,6 px Versatz).
- Vorher-Screenshots wurden nicht erzeugt (nicht angefordert); Nachher-Shots liegen im Scratchpad, nicht committet.

## Tests

`npm test` grün (536 passed, ein bekannter Flaky-Test auth WR-05 bestand im Retry). Neuer Test in `test/e2e/layout.spec.js`.
