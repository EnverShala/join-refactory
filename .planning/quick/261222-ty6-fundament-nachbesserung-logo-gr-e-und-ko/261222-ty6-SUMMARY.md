---
status: complete
phase: quick-261222-ty6
plan: 01
requirements: [QUICK-261222-ty6, WR-03, WR-04]
commits: [6020146, 99cedd3, dafea93]
---

# Quick 261222-ty6: Logo-Größe und Kontrast-Manifest Summary

Logo rendert wieder mit 36 px (Layer-Fix), das Kontrast-Gate versteht Overlay-Stapel, deckt Spaltenfläche und urgent+Hover ab und kennt einen optionalen Sicherheitsabstand (`margin`).

## Aufgaben

1. **Logo 36 px** (6020146): `.icon[data-size="36"]` in `styles/90-utilities.css` ergänzt, weil Layer `utilities` den Layer `layout` überstimmte. Toten Größenblock unter `.brand` in `30-layout.css` entfernt. E2E-Test in `icons.spec.js` war vorher rot (20 px), jetzt grün; layout, cls, styleguide grün.
2. **Overlay-Stapel** (99cedd3): `overlay` in `tools/contrast.mjs` akzeptiert String oder Array, Komposition von unten nach oben, Label `auf stack+a+b`, alle Overlay-Tokens gelten als abgedeckt. 4 neue Unit-Tests; bestehende unverändert, Prüfanzahl blieb bei 342.
3. **Manifest, Tokens, WR-04** (dafea93): Neue Paare `urgent` auf GLASS plus `hover`, `text` und `muted` auf `col`/`col-glow`. Redundantes Paar `accent` auf GLASS+tint-accent (min 3, IN-01) entfernt. Prüfanzahl 350, alle AA.

## Audit-Ergebnisse

- **Segmented ausgewählt plus Hover:** Im Browser gemessen ist `background-image` `none` (nur `background-color` tint-accent). Es gibt also kein Doppel-Overlay. Der Review-Wert 4,10 beschreibt einen nicht vorkommenden Zustand. Es wurde kein Stapel-Paar angelegt, CSS unverändert.
- **border-control auf Spaltenfläche:** Kommt nur als Karten-Hover-Rand vor (Karte auf Spalte, durch `glass-in-col` in SURFACES abgedeckt), daher kein eigenes `col`-Paar.
- **Tokens:** Keine Änderung nötig, alle neuen Paare liegen über dem Minimum (urgent+hover besteht). `styles/10-tokens.css` unberührt, UI-SPEC-Farbwerte bleiben gültig; nur der Kontrast-Absatz wurde um Overlay-Stapel, Spaltenfläche und `margin` ergänzt.

## WR-04

Umgesetzt: optionales Feld `margin` (Verstoß bei `ratio < min + margin`), `margin: 0.05` für Nicht-Chip-Textpaare (text, muted, accent, placeholder, urgent, urgent+hover, text/muted auf Spalte). Unit-Test ergänzt. Knappste Chip-Paare (ohne margin): urgent auf bg-glow+tint-urgent 4,58, urgent auf dialog-glow+tint-urgent 4,58, accent auf dialog-glow+tint-accent 4,59.

## Verifikation

`npm run test:fast` (110 Tests) grün; `contrast-browser.spec.js` (Toleranz 0,15, Schwelle 4,5 unverändert, Datei nicht angefasst), `icons.spec.js`, `a11y.spec.js` grün (26 Tests).

## Abweichungen

- **[Rule 3 - Blocker]** `playwright.config.js` hat `reuseExistingServer: false`, der laufende Dev-Server auf 4173 blockierte den Start. Ich nutzte eine temporäre Wrapper-Config (`pw.reuse.config.mjs`) mit `reuseExistingServer: true` und löschte sie danach. Die Repo-Config blieb unverändert.
- Ein temporärer Audit-Spec für den Segmented-Hover wurde ausgeführt und nicht committet.
- `01-UI-SPEC.md` ist geändert, aber nicht committet (Docs-Artefakt, Commit durch den Orchestrator).

## Known Stubs

Keine.

## Self-Check: PASSED

Commits 6020146, 99cedd3, dafea93 vorhanden; geänderte Dateien existieren.
