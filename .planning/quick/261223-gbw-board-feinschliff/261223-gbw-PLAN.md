---
phase: quick-261223-gbw
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - src/board/render.js
  - styles/components/board.css
  - styles/components/card.css
  - styles/components/avatar.css
  - styles/components/toolbar.css
  - board.html
  - test/e2e/layout.spec.js
autonomous: true
requirements: [QUICK-261223-gbw]

must_haves:
  truths:
    - "Bei 1440x900 beginnen die ersten Karten aller vier Spalten auf derselben Höhe (±1 px), auch wenn eine Spalte Erledigt-Spalte ist oder einen langen Titel hat"
    - "Die Knöpfe + und ⋯ stehen in jeder Spalte in der ersten Kopfzeile, rechtsbündig, nie umgebrochen"
    - "Im Avatar-Stapel auf Karten sind die Initialen jedes Avatars vollständig lesbar, der Ring hat die Kartenfarbe"
    - "Kartendichte-Gruppe und Filter-Chips sind genauso hoch wie die Buttons Archiv/Aufgabe anlegen (40 px, coarse 44 px); die Gruppe bleibt per legend beschriftet"
    - "Kontrast AA, axe, 320-px-Reflow und forced-colors bleiben grün, beide Themes"
  artifacts:
    - path: "src/board/render.js"
      provides: "column-head mit fester Struktur: Titelzeile + immer vorhandene .column-meta-Zeile"
      contains: "column-meta"
    - path: "styles/components/board.css"
      provides: "Grid-Layout für .column-head, kompakte Segmentgruppe in .board-controls"
    - path: "test/e2e/layout.spec.js"
      provides: "Regressionstest gleiche Kartenstart-Höhe und Aktionen in Zeile 1"
  key_links:
    - from: "src/board/render.js renderColumn"
      to: "styles/components/board.css .column-head grid"
      via: "Klassen column-head, column-meta, column-actions"
      pattern: "column-meta"
---

<objective>
Drei visuelle Fehler auf dem Board beheben (Screenshot-Vergleich 1440x900, Gastmodus, beide Themes):
1) uneinheitliche Spaltenköpfe, 2) verdeckte Initialen im Avatar-Stapel, 3) klobige Kartendichte-Gruppe und Filter-Chips neben den Header-Buttons.

Purpose: ruhiges, einheitliches Board-Raster ohne a11y-Regression.
Output: angepasstes Kopf-Markup, CSS-Korrekturen, ein Layout-Regressionstest, Vorher/Nachher-Screenshots.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@./CLAUDE.md
@.planning/STATE.md

<interfaces>
Ist-Zustand (aus dem Code extrahiert, nicht erneut suchen):

src/board/render.js, renderColumn (ca. Z. 108-127): Kinder von div.column-head in dieser Reihenfolge:
span.dot, h2#hid (tabindex -1, Text column.title), count (span.chip data-tone=neutral mit Anzahl), doneBadge (span.done-badge oder null), wipBadge (span.wip-badge oder null), span.column-actions (Button + mit data-quick-open und aria-label, danach menu).

styles/components/card.css Z. 74: .column-head { display:flex; align-items:center; gap:var(--space-sm); ... }
styles/components/board.css Z. 47-80: .board .column-head sticky (inset-block-start: calc(-1 * var(--space-md)), background var(--surface-solid)), h2 font-size var(--fs-label); .column-actions { margin-inline-start:auto; display:flex; gap:var(--space-xs) }, .column-actions .btn min var(--target).
styles/components/board.css Z. 241: .board .column-head { flex-wrap: wrap; }   <- Ursache des Umbruchs
styles/components/board.css Z. 172-179: .card-task .card-foot ... & .avatar-stack { margin-inline-start:auto } & .avatar { 24px; font-size:14px }
styles/components/avatar.css: .avatar-stack .avatar { box-shadow: 0 0 0 2px var(--bg) } .avatar + .avatar { margin-inline-start: -4px }
styles/components/segmented.css: .segmented padding var(--space-xs), border 1px; legend sichtbar; .segmented-option min-block-size var(--target). Wird auch auf settings.html und im Header-Menü (theme/lang) genutzt, dort NICHT ändern.
styles/components/toolbar.css: .board-toolbar .filter-chip { min-block-size:40px; padding-inline:var(--space-md); border:2px solid transparent; font:inherit; font-weight bold } plus Basisklasse .chip (padding xs/sm, radius-sm, font-size --fs-label).
styles/components/button.css .btn: min-block-size var(--target); padding-inline var(--space-md); border-radius var(--radius-md); font-weight var(--fw-bold).
board.html Z. 57-64: div.board-controls > fieldset.segmented[data-density-group] > legend[data-i18n="density.label"] "Kartendichte" + 2 label.segmented-option; danach Button Archiv (.btn secondary) und Aufgabe anlegen.
Tokens: --target 40px (coarse 44px), --target-min 24px, --surface-solid = Kartenhintergrund. Utility .visually-hidden existiert in styles/90-utilities.css.
test/unit/css-rules.test.mjs: keine Farbliterale (#hex, rgb, hsl, oklch, color-mix) außerhalb 10-tokens.css, kein !important, Transitions nur mit --dur, genau ein @layer-Block pro Datei.
</interfaces>
</context>

<tasks>

<task type="auto">
  <name>Task 1: Einheitliche Spaltenköpfe (Grid, Meta-Zeile, Titel-Ellipsis) plus Regressionstest</name>
  <files>src/board/render.js, styles/components/card.css, styles/components/board.css, test/e2e/layout.spec.js</files>
  <action>
Vorher-Screenshots: shots.mjs aus .planning/quick/261223-gbw-board-feinschliff/ in eine temporäre Datei im Repo-Root kopieren (z. B. _shots-tmp.mjs), `node _shots-tmp.mjs .planning/quick/261223-gbw-board-feinschliff/before` ausführen, Temp-Datei danach löschen (nicht committen). Nur die Shots des neuen Boards sind relevant.

render.js renderColumn: doneBadge und wipBadge nicht mehr direkt in .column-head hängen, sondern IMMER ein span.column-meta als letztes Kind von .column-head rendern, das doneBadge/wipBadge enthält (null-Kinder wie bisher erlaubt; leer, wenn keins zutrifft). Reihenfolge in .column-head: dot, h2, count, column-actions, column-meta. Das h2 erhält zusätzlich ein title-Attribut mit column.title (sichtbarer Volltext bei Ellipsis; Screenreader lesen ohnehin den vollen Text). Bestehende Selektoren (.done-badge, .wip-badge, data-quick-open, h2 id/tabindex) unverändert lassen, damit columns/archive/keyboard-Tests weiterlaufen.

CSS: .column-head in card.css auf Grid umstellen: grid-template-columns auto minmax(0, 1fr) auto auto (dot, h2, count, actions), align-items center, column-gap var(--space-sm), row-gap var(--space-xs). .column-meta: grid-column 1 / -1, display flex, flex-wrap wrap, gap var(--space-xs), min-block-size 24px (reserviert die Zeile in JEDER Spalte, so beginnen die Karten überall auf gleicher Höhe; Badges sind bereits min 24px hoch). h2: min-inline-size 0, white-space nowrap, overflow hidden, text-overflow ellipsis. .column-actions: margin-inline-start auto entfernen bzw. nicht mehr nötig, flex-wrap nowrap. In board.css Zeile 241 die Regel `.board .column-head { flex-wrap: wrap; }` löschen. Sticky-Verhalten und Hintergrund in board.css unverändert lassen. Fokusring auf h2 (tabindex -1, programmatischer Fokus) darf nicht abgeschnitten werden: falls overflow hidden den Outline clippt, outline-offset negativ setzen (z. B. -2px) statt overflow zu entfernen. Bei 320 px bleibt das Grid funktionsfähig (minmax(0,1fr) schrumpft, Aktionen bleiben 44px).

Regressionstest in test/e2e/layout.spec.js nach den vorhandenen Mustern der Datei (Seed/Gastmodus-Helfer aus helpers.js wiederverwenden): Viewport 1440x900, mindestens eine Erledigt-Spalte (bzw. Standard-Seed) und ein Spaltentitel mit langem Namen (z. B. per Umbenennen oder Seed „Warten auf Feedback“); prüfen, dass die boundingBox().y von `.cards` in allen vier Spalten um höchstens 1 px abweicht und dass in jeder Spalte die Oberkante des [data-quick-open]-Buttons höchstens 2 px von der des h2 bzw. der Kopfzeile 1 abweicht (kein Umbruch).
  </action>
  <verify>
    <automated>npm run test:fast && npx playwright test --project=edge test/e2e/layout.spec.js test/e2e/columns.spec.js test/e2e/archive.spec.js test/e2e/keyboard.spec.js test/e2e/board.spec.js</automated>
  </verify>
  <done>Neuer Layout-Test grün; + und ⋯ stehen in allen Spalten in Zeile 1; Kartenlisten starten auf gleicher Höhe; bestehende Spalten-/Archiv-/Tastaturtests grün.</done>
</task>

<task type="auto">
  <name>Task 2: Avatar-Stapel lesbar, Kartendichte-Gruppe und Filter-Chips auf Button-Höhe</name>
  <files>styles/components/avatar.css, styles/components/board.css, styles/components/toolbar.css, board.html</files>
  <action>
Avatar (Fehler 2): in avatar.css den Ring über eine Custom Property steuern: .avatar-stack .avatar { box-shadow: 0 0 0 2px var(--avatar-ring, var(--bg)) }. Überlappung im Stapel auf -2px reduzieren (statt -4px), damit der Ring als Trenner reicht und keine Initialen verdeckt werden. In board.css im Block .card-task .card-foot: --avatar-ring: var(--surface-solid) auf .avatar-stack setzen (Ring in Kartenfarbe), die Karten-Avatare auf 28px Kantenlänge mit font-size 12px und letter-spacing -0.02em stellen (zwei Großbuchstaben passen mit Rand in den Kreis). Keine Farbliterale (css-rules-Test). Kontrast --on-avatar auf --avatar-1..6 ist bereits im Contrast-Check, Farben nicht ändern.

Kartendichte (Fehler 3): in board.html der legend der Kartendichte-Gruppe (fieldset[data-density-group]) die Klasse visually-hidden geben; legend und data-i18n bleiben, die Gruppe bleibt also per legend beschriftet. Nur im Board, settings.html und Header-Menü-Segmentgruppen nicht anfassen. In board.css unter .board-controls: .segmented { padding: 2px; } und .segmented-option { min-block-size: calc(var(--target) - 6px); } (2px Padding + 1px Border je Seite, Gesamthöhe = --target, also 40px bzw. 44px coarse; Optionen bleiben ≥ 24px gemäß 2.5.8). align-self center sicherstellen.

Filter-Chips (Fehler 3): in toolbar.css .board-toolbar .filter-chip an .btn angleichen: min-block-size var(--target) statt fest 40px (die coarse-Regel 44px kann dann entfallen, da --target dort bereits 44px ist), border-radius var(--radius-md), font-size und line-height wie .btn (font: inherit beibehalten, dadurch nicht mehr --fs-label aus .chip; explizit font-size: inherit falls .chip es überschreibt), padding-inline var(--space-md), display inline-flex align-items center. Aktiv-Zustand, forced-colors-Rahmen und Popover-Verhalten unverändert.

Nachher-Screenshots: shots.mjs wie in Task 1 per Temp-Kopie im Repo-Root mit Ausgabeordner .planning/quick/261223-gbw-board-feinschliff/after ausführen, Temp-Datei löschen; neue Board-Shots (beide Themes) per Read sichten und die drei Fehler als behoben bestätigen.
  </action>
  <verify>
    <automated>npm run test:fast && npx playwright test --project=edge test/e2e/a11y.spec.js test/e2e/filter.spec.js test/e2e/theme.spec.js test/e2e/forced-colors.spec.js test/e2e/i18n.spec.js test/e2e/layout.spec.js test/e2e/contrast-browser.spec.js</automated>
  </verify>
  <done>Initialen im Stapel vollständig sichtbar; Segmentgruppe und Filter-Chips haben die Höhe der Header-Buttons; legend nur visuell versteckt; axe, Kontrast, forced-colors, i18n und Reflow grün; after-Screenshots liegen vor.</done>
</task>

<task type="auto">
  <name>Task 3: Gesamtlauf und Commit</name>
  <files>(keine neuen; nur Prüfung und Commit der Dateien aus Task 1-2 sowie before/after-Shots)</files>
  <action>Vollständige Suite ausführen. Bei Fehlern Ursache in den Änderungen aus Task 1-2 beheben (keine Tests abschwächen). Danach auf main committen (nicht pushen), Commit-Nachricht deutsch, z. B. „fix(board): einheitliche Spaltenköpfe, lesbarer Avatar-Stapel, kompakte Board-Steuerung“. Temporäre Shot-Skripte im Repo-Root dürfen nicht im Commit sein.</action>
  <verify>
    <automated>npm test</automated>
  </verify>
  <done>npm test vollständig grün, Commit auf main vorhanden, kein Push, git status sauber bis auf bewusst nicht versionierte Dateien.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Keine neue | Reine CSS-/Markup-Änderung, keine neuen Eingaben, Netzwerk- oder Speicherpfade |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-gbw-01 | Tampering | h2 title-Attribut aus column.title | mitigate | Setzen über den bestehenden h()-Helper als Attribut (kein innerHTML), wie die übrigen Attribute in render.js |
| T-gbw-02 | Information Disclosure | Screenshots in .planning | accept | Gastmodus mit Seed-Daten, keine echten Personendaten |
</threat_model>

<verification>
- npm test grün (lint, contrast, deps, unit inkl. css-rules, e2e edge, perf)
- Neuer Layout-Test belegt gleiche Kartenstart-Höhe und Aktionen in Zeile 1
- before/after-Screenshots in .planning/quick/261223-gbw-board-feinschliff/
</verification>

<success_criteria>
Alle drei Screenshot-Fehler behoben in hellem und dunklem Theme bei 1440x900; keine a11y-, Kontrast- oder Reflow-Regression; Commit auf main ohne Push.
</success_criteria>

<output>
Create `.planning/quick/261223-gbw-board-feinschliff/261223-gbw-SUMMARY.md` when done
</output>
