---
phase: quick-261223-n7y
plan: 01
status: complete
completed: 2026-12-23
commits:
  - b89f59e feat(design): Glas-Tokens und Hintergrund-Farbflächen für die Shell
  - d4dede4 feat(ui): schwebende Glas-Shell mit Sidebar, Top-Bar und Bottom-Nav
  - dc212f2 fix(ui): Glas-Shell Feinschliff nach Gesamtlauf
---

# Quick 261223-n7y: Glas-Design Shell

Sidebar (Desktop), Top-Bar und Bottom-Nav (mobil) schweben jetzt als abgerundetes Glas (12 px / mobil 8 px Abstand, Radius 20 / 16 px, Blur 16 px, Innenrand, weicher Schatten). Hell-Modus mit hellem, Dunkel-Modus mit dunklem Glas. Im Hintergrund liegen zwei dezente Farbflächen (Markenfarben) neben dem bestehenden `--bg-glow`. Alle Tokens sind im Kontrast-Gate in beiden Themes geprüft.

## Umgesetzt

- **Tokens** (`styles/10-tokens.css`): `--side`, `--side-text`, `--side-active` als `light-dark`, neu `--side-edge`, `--shadow-float`, `--blob-a`, `--blob-b`, Geometrie `--shell-gap/-radius/-head-h/-bottom-h`, `--side-w`; `--focus-side` entfällt. Media-Query 860 px setzt Abstand 8 px, Radius 16 px, Kopfhöhe 56 px.
- **Hintergrund** (`20-base.css`): zwei zusätzliche `radial-gradient`-Schichten vor dem bg-glow, kein `filter: blur`.
- **Kontrast-Manifest**: neue Stapel `side`, `side-glow`, `side-blob-a/b`, `bg-blob-a/b`, `glass-blob-a/b`; Paare für side-text, text, muted, accent, focus auf allen Shell-Stapeln inklusive deckendem Fallback (`solid`), ohne Theme-Einschränkung. Gate: 670 Prüfungen, alle AA. Neuer Unit-Test "Shell-Glas in beiden Themes geprüft".
- **Shell** (`shell.css`, `nav.css`, `toolbar.css`, `board.css`): schwebendes Grid, gemeinsame Glas-Regel für `.sidebar, .app-header, .bottom-nav`, Fallbacks für `@supports not (backdrop-filter)`, `prefers-reduced-transparency` und `forced-colors`. `scroll-padding`, Toolbar-Offset, Toast-Position und Seiten-Padding unten sind an die Shell-Tokens gekoppelt (2.4.11).
- **E2E** `test/e2e/shell-glass.spec.js` (7 Tests): Abstände/Radius/Blur, Sticky-Top-Bar, scroll-padding, Bottom-Nav inkl. Footer nicht verdeckt, reduced-transparency (CDP-Emulation, mit CSS-Regel-Rückfall), forced-colors, Pixel-Kontrast Nav-Texte hell und dunkel (Sidebar an drei Höhen, Bottom-Items mobil). Zuerst rot, dann grün.

## Entscheidungen und Abweichungen

- **Blob-Alpha gesenkt (erlaubte Richtung):** Die neuen SURFACES-Stapel ließen bei Alpha 0.16/0.12 (hell) die Chip-Paare (urgent, medium, low, accent auf Tönung) knapp unter 4,5 fallen. Endwerte hell 0.12 (blob-a) und 0.09 (blob-b), dunkel unverändert 0.14/0.12. Glas-Deckkraft und Textfarben blieben wie im Plan.
- **`--side-edge` als DECORATIVE** eingetragen; `blob-a/b` sind über die Stapel abgedeckt.
- **[Rule 1] `.sidebar` ohne `inline-size: 100%`:** Mit Grid-Margin hätte 100 % die Sidebar um 24 px in die Top-Bar laufen lassen. Die Breite ergibt sich jetzt aus der Spalte (264 px minus 2 x 12 px Margin = 240 px).
- **[Rule 1] Pixeltest-Farbauflösung:** `getComputedStyle().color` liefert in Edge `oklch(...)`. Der erste Entwurf las die Zahlen als RGB und bestand im Hell-Modus nur zufällig. Die Spec rastert die Farbe jetzt über ein Canvas in 8-Bit-RGB.
- **[Rule 1] Kopfzeile schmal:** Bei 320/390 px überlappte der Gastmodus-Chip den Menü-Button, der Nutzer-Button ragte über den Rand. Fix: bei <= 640 px kleineres Padding und Gap, `.guest-chip { flex-shrink: 0 }` (nur als Regel im Header, der mk7-Block selbst blieb unverändert), bei <= 360 px Wortmarke "join" visuell ausgeblendet (Logo bleibt, Text bleibt vorlesbar).
- **Blur bleibt 16 px.** Zwischenzeitlich auf 12 px gesenkt und wieder zurückgesetzt, siehe Performance.
- **Logo:** Verlaufsquadrat bleibt feste Logotypfarbe (dekorativ, Logo-Ausnahme 1.4.11), kein Token. Der J-Strich ist `currentColor` mit `--text` und wird im hellen Glas automatisch dunkel (AA).
- **Commit-Trailer:** wie vorgegeben "Claude Opus 5.5" (Auftrag), Session-Zeile identisch zur Umgebung.

## Tests

- `npm run test:fast`: 502 Unit-/Lint-/Kontrast-/Deps-Tests bestanden, 0 Fehlschläge.
- Gezielte Specs (shell-glass, layout, shell, cls, forced-colors, theme, a11y): 271 bestanden.
- `npm test` (e2e edge): 560 bestanden, 1 Flaky (a11y "Board dark / de / 1280px / Task-Dialog (anlegen)", Timeout 30 s unter Last, Retry grün). Da `failOnFlakyTests` aktiv ist, endete der Lauf formal mit Exit 1; der Test wurde einzeln mit 3 Workern wiederholt (8 bestanden).
- `npm run test:perf`: `perf-inp` ist in dieser Sitzung stark lastabhängig (bimodal: einzelne Moves 32 ms, andere 400 bis 550 ms, P30 springt zwischen 40 und 440 ms). **Gegenprobe auf dem Stand eeca00f (vor der Änderung, eigener Worktree, 3 Läufe):** 32 ms, 424 ms (Fehlschlag), 40 ms, also dasselbe Muster. Auch mit `backdrop-filter: none` auf der Shell trat es auf (408 ms, 40 ms). Die Glas-Shell ist damit nicht die Ursache. Mit dem finalen Stand (Blur 16 px) zwei Läufe grün (P30 40 ms und 40 ms); dialog 32 bis 48 ms, filter 48 ms. Ein einzelner Lauf kann je nach Systemlast trotzdem rot sein.

## Sichtprüfung

Screenshots (kein fullPage) in `C:/Users/Enver Shala/AppData/Local/Temp/claude/s/980273379016/scratchpad/glas/`: `board-1440-light.png`, `board-1440-dark.png`, `dashboard-1440-light.png`, `dashboard-1440-dark.png`, `dashboard-390-light.png`, `dashboard-390-dark.png`, `dashboard-320-light.png`, `dashboard-320-dark.png`, `board-1440-light-fc.png` (forced-colors), `hdr-320.png`, `hdr-390.png`. Befund: Kanten, Blobs und Texte unauffällig; die zwei Header-Probleme bei 320/390 px (oben) wurden nachgebessert.

## Known Stubs

Keine.

## Self-Check: PASSED

Commits b89f59e, d4dede4, dc212f2 vorhanden; `test/e2e/shell-glass.spec.js` und diese SUMMARY existieren; `git status` zeigt nur das untracked `.planning/quick/261223-n7y-glas-design-shell/`.
