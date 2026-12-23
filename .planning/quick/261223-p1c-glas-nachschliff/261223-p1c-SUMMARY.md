---
phase: quick-261223-p1c
plan: 01
status: complete
completed: 2026-12-23
commits:
  - 4437c24 feat(ui): Board-Toolbar als abgerundete Glasfläche
  - 17a1ac7 fix(ui): Nutzername im Header mobil ausblenden statt abschneiden
---

# Quick 261223-p1c: Glas-Nachschliff

## Umgesetzt

- **Board-Toolbar** (`styles/components/toolbar.css`): dauerhaft abgerundete Glasfläche (kein Scroll-Listener): `--side`, 1 px `--line`, Innenrand `--side-edge`, `--shadow-float`, `--shell-radius`, Blur 16 px, Innenabstand `--space-sm`/`--space-md`. Fallbacks wie die Shell: `@supports not (backdrop-filter)` und `prefers-reduced-transparency` auf `--surface-solid`, `forced-colors` auf Canvas/CanvasText ohne Blur. Keine neuen Hardcodes.
- **Kontrast** (`tools/contrast-pairs.mjs`): zwei neue Paare auf den Shell-Stapeln (`text` auf `tint-neutral` für aktive Filter-Chips, `border-control` auf Shell-Glas, min 3). `npm run contrast`: 690 Prüfungen, alle AA.
- **Nutzername mobil** (`shell.css`, `palette.css`): bis 480 px wird `.user-name` im sr-only-Muster ausgeblendet, der Avatar-Button ist mindestens 44 x 44 px. Der zugängliche Name bleibt (Hinweis-Span "Benutzermenü" plus vorlesbarer Name). Die alte Ellipsis-Regel (`max-inline-size: 7ch`) in `palette.css` wurde entfernt. Kein Markup-Eingriff in `shell.js` nötig.
- **E2E** (`test/e2e/shell-glass.spec.js`, 3 neue Tests): Toolbar bei 1440 px mit Radius > 0, Blur und Alpha < 1; Nutzername bei 390 und 320 px nicht abgeschnitten, Button benannt, >= 44 px, im Header. Der Namens-Test war vor dem CSS-Fix rot (390 px), danach grün.

## Abweichungen und Entscheidungen

- **[Rule 1] Sticky-Offset der Toolbar:** Die Mediaregel `inset-block-start: 0` unter 1024 px entfernt. Sie ließ die klebende Toolbar unter die (sticky, höhere z-Ebene) Top-Bar rutschen, jetzt gilt überall der Offset unter der Top-Bar.
- Der Toolbar-Test war nicht rot-zuerst, weil das Toolbar-CSS vor dem Test geschrieben wurde. Beide Tests liegen im Commit 2 (eine Spec-Datei, kein Teil-Staging).
- Commit-Trailer wie vorgegeben (Claude Opus 5.5).

## Tests

- `npm test` (fast, e2e edge, perf): e2e 563 bestanden, 1 Flaky (`a11y` "Board verschieben dark / de / 1280px / Board mit aufgenommener Karte", Timeout 30 s in `waitForURL` unter Last). Einzeln wiederholt: 2 bestanden. Gezielt vorher: board, layout, filter 68 bestanden.
- `perf-inp`: im Gesamtlauf Flaky (lastbedingt, bimodal wie in n7y dokumentiert), Retry grün. Einzelwiederholung grün (move P30 56 ms, dialog 32 ms, filter 64 ms; Einzelwerte schwanken 32 bis 536 ms je nach Systemlast).

## Sichtprüfung

Screenshots ohne fullPage in `C:/Users/Enver Shala/AppData/Local/Temp/claude/s/980273379016/scratchpad/glas2/`: `board-1440-light.png`, `board-1440-dark.png`, `board-390-light.png`, `board-390-dark.png`. Befund: Toolbar fügt sich als Glasfläche ein, kein weißer Kasten mehr; mobil zeigt der Header nur Avatar ohne "G...".

## Known Stubs

Keine.

## Self-Check: PASSED

Commits 4437c24 und 17a1ac7 vorhanden, Spec und SUMMARY existieren.
