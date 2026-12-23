---
phase: quick-261223-lxn
plan: 01
status: complete
completed: 2026-12-23
commit: 0eb4cd5
---

# Quick 261223-lxn: Board-Nachbesserung

Spaltentitel brechen um statt Ellipsis, + und ⋯ bleiben in Zeile 1 rechts oben. Der Chip „Erledigt-Spalte“ ist durch ein Haken-Icon (`.done-mark`, title plus sr-only-Text) hinter dem Titel ersetzt. Die Meta-Zeile wird nur noch reserviert, wenn irgendwo ein WIP-Badge existiert (`.board:has(.wip-badge)`).

## Kompromiss zu Punkt 3 (bündiger Kartenstart)

Kopfzeile mit `grid-template-rows: minmax(var(--target), auto)`: zwei Titelzeilen (39,2 px) passen in die 40-px-Zeile der Buttons, also keine Lücke und keine Höhenabweichung. Mehr als zwei Zeilen brechen weiter um (Lesbarkeit vor Bündigkeit). Subgrid wurde verworfen (Spalten sind Scroll-Container mit sticky Kopf).

## Abweichungen

- Haken-Farbe `var(--muted)` statt `--dot-done` (AA-sichere Textfarbe, kein Risiko für Kontrast).
- Sichtprüfung nur über Playwright-Assertions (drei neue Tests in `test/e2e/layout.spec.js`), keine Screenshots.

## Tests

`npm test`: 540 bestanden, 1 Fehlschlag in `perf-inp` (INP move, bimodale Werte 30 bis 500 ms, JS-Anteil nur 24 bis 29 ms, also lastabhängig). Einzelner Wiederholungslauf `npm run test:perf` grün (1 bestanden). Als Flake dokumentiert.
