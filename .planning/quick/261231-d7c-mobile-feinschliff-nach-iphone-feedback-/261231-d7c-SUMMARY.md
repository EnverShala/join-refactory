---
phase: quick-261231-d7c
plan: 01
status: complete
completed: 2026-12-31
subsystem: ui-mobile
tags: [css, a11y, mobile, palette, e2e]
key-files:
  created:
    - test/e2e/mobile-shell.spec.js
  modified:
    - styles/components/nav.css
    - styles/components/shell.css
    - styles/components/toolbar.css
    - styles/components/board.css
    - styles/components/palette.css
    - src/app/palette.js
    - src/i18n/de.js
    - src/i18n/en.js
    - test/e2e/palette.spec.js
    - test/unit/budget.test.mjs
    - .planning/MORNING-CHECKS.md
---

# Quick 261231-d7c: Mobile-Feinschliff nach iPhone-Feedback

Bottom-Nav gleichmäßig, Befehlspalette auf Touch schließbar, Board-Toolbar mobil nicht mehr sticky, Fußzeile in einer Zeile.

## Ursachen und Fixes

| Befund | Ursache | Fix |
|---|---|---|
| Bottom-Nav ungleich | `repeat(4, 1fr)` lässt die Spalte mit „hinzufügen“ wachsen; Link füllt die Zelle nicht | `minmax(0, 1fr)`, `li` als Flex, Link gestreckt, Icons oben auf einer Linie, Text zentriert |
| Palette nicht schließbar | `src/app/palette.js`: modales `<dialog>` ohne Backdrop-Handler und ohne Schließen-Knopf; auf iOS kein Esc | pointerdown/click-Listener am Dialog (`bindLightDismiss`), X-Knopf, `palette.close` DE/EN; Esc unverändert |
| Toolbar nimmt viel Höhe | `.board-toolbar` überall sticky | `position: static` bei max-width 860px oder max-height 600px; Board-`scroll-padding` dort ohne 96 px |
| Fußzeile zweizeilig | Abstand und 14 px zu breit | mobil `gap: 0`, `padding-inline: 6px`, 13 px |

Der Header bleibt sticky; Test B belegt, dass der Fokus nicht darunter liegt.

## Commits

- 12d80a9 test: Mobil-E2E (RED)
- f5e96e1 fix: Bottom-Nav, Fußzeile, Toolbar
- fac8309 test: Schließwege der Palette auf Touch (RED)
- ed22f38 fix: Palette per Backdrop-Tap und X schließbar
- 25eab71 fix: Fokusrahmen im Palettenfeld nicht mehr abgeschnitten
- 7b1b392 test: CSS-Budget contacts/settings angehoben
- 7a16670 docs: MORNING-CHECKS

## Abweichungen vom Plan

1. **[Rule 1] Kein `closedby="any"`.** In WebKit (Playwright) schloss der Dialog damit schon während der Touch-Geste (`cancel` vor `pointerup`), die nachfolgenden Maus- und Klick-Ereignisse trafen die Bottom-Nav darunter (`/board?new=1`). Der neue Test hat das gefunden. Das Plan-Artefakt `contains: "closedby"` ist nur noch durch den begründenden Kommentar erfüllt.
2. **Bottom-Nav bei max. 360 px: 13 px und `gap: 0`.** „hinzufügen“ ist bei 14 px 77,3 px breit, die Zelle 70,5 px (ohne Abstände 73,5 px). `hyphens: auto` hätte das Wort weiter getrennt. Mit 13 px (ca. 71,8 px) passt es; Test A2 blieb ungelockert.
3. **`.bottom-item span { max-inline-size: 100% }`** nach Hinweis des Plan-Checkers gesetzt.
4. **[Rule 1] Fokusrahmen:** Durch die neue Kopfzeile war der Rahmen des Eingabefelds nur teilweise sichtbar; er liegt jetzt innen.
5. Test B prüft zusätzlich `scrollIntoView({ block: 'start' })`, weil `focus()` allein zentriert.
6. `.palette::backdrop { cursor: pointer }` war nicht nötig.

## TDD

Vor den Fixes rot: A, A2, B, D (beide Größen), E; grün: C, F. Palette: Backdrop-Test und X-Test rot in Edge und WebKit; „Tap in die Palette“ und axe waren schon grün.

## Screenshots Bottom-Nav

Bei 320 und 390 px nach dem Fix angesehen: vier gleiche Zellen, Icons auf einer Linie, Labels zentriert, „Aufgabe / hinzufügen“ ohne Trennung im Wort, aktive Fläche füllt die Zelle.

## Testzahlen

- `test:fast`: Lint, Kontrast, Deps grün; Unit 796/796; Server 178 bestanden, 0 Fehler, 28 DB-Suiten übersprungen (kein Test-Postgres; Servercode unverändert). Im Worktree war dafür eine Junction auf `server/node_modules` nötig.
- Betroffene Specs (mobile-shell, shell-glass, filter, layout, reflow-320, legal, shell): 74/74.
- palette, a11y, i18n (Edge): 250/250.
- Volle statische E2E-Suite, Edge, `--workers=2`: **632/632** (15,8 min), ohne Wackler. Dieser Lauf war vor 25eab71 (reine Fokusrahmen-CSS).
- Nach 25eab71: palette, a11y, mobile-shell (Edge) 252/252; Budget und i18n 29/29.
- WebKit `palette.spec.js`: 18/19; „Mobil mit Touch“ 4/4. Rot ist nur „n öffnet auf dem Board den Dialog, im Suchfeld wird nur n getippt“, auf Base c5ffa3f ebenfalls rot (temporärer Worktree, wieder entfernt).
- `playwright.config.js` unverändert, keine Erwartung gelockert.

## CSS-Budget (B gzip, CRLF)

| Seite | CSS | Budget |
|---|---|---|
| board, dashboard, index, login, signup | 26842 | 27 KB (Reserve 806 B) |
| contacts | 26842 | 26 auf 28 KB |
| settings | 27845 | 27 auf 29 KB |

JS-Budgets eingehalten (board 140141 B bei 138 KB).

## Offene Punkte

- Handprüfung auf dem echten iPhone nach dem nächsten Deploy (nicht gepusht).
- Vorbestehender WebKit-Fehler beim Kürzel `n` (siehe MORNING-CHECKS).

## Self-Check: PASSED

Alle genannten Dateien vorhanden, alle 7 Commits im Log, Junctions im Worktree entfernt.
