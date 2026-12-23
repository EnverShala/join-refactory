---
phase: quick-261223-lxn
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - src/board/render.js
  - styles/components/card.css
  - styles/components/board.css
  - test/e2e/layout.spec.js
autonomous: true
requirements: [QUICK-261223-lxn]

must_haves:
  truths:
    - "Bei 1440x900 ist jeder Spaltentitel vollständig lesbar (z. B. „Warten auf Feedback“), umgebrochen statt mit Ellipsis abgeschnitten"
    - "Die Knöpfe + und ⋯ stehen in jeder Spalte in Kopfzeile 1 rechts oben, auch bei zweizeiligem Titel"
    - "Die Erledigt-Spalte zeigt direkt hinter dem Titel ein kompaktes Haken-Icon mit zugänglicher Beschriftung „Erledigt-Spalte“ / „Done column“; der frühere Chip und die immer reservierte Meta-Zeile sind weg"
    - "Ohne WIP-Limit gibt es keine Lücke zwischen Spaltenkopf und erster Karte; die ersten Karten aller Spalten beginnen auf gleicher Höhe (±1 px), auch wenn ein Titel zweizeilig ist"
    - "WIP-Badge bleibt erhalten; ist in irgendeiner Spalte ein Limit gesetzt, reservieren alle Spalten die Badge-Zeile, sodass die Karten weiter bündig starten"
    - "Kontrast AA (beide Themes), axe, 320-px-Reflow, forced-colors und i18n-Schlüsselgleichheit bleiben grün"
  artifacts:
    - path: "src/board/render.js"
      provides: "column-head: dot, span.column-title (h2 + optional span.done-mark), count-Chip, column-actions, span.column-meta nur mit WIP-Badge"
      contains: "done-mark"
    - path: "styles/components/card.css"
      provides: "Kopf-Grid mit Mindesthöhe var(--target), Titelumbruch ohne Ellipsis, .done-mark, bedingte .column-meta"
      contains: "done-mark"
    - path: "test/e2e/layout.spec.js"
      provides: "Test Spaltentitel nicht abgeschnitten, Test Karten bündig mit WIP-Limit"
      contains: "text-overflow"
  key_links:
    - from: "src/board/render.js renderColumn"
      to: "styles/components/card.css .column-head / .column-title / .done-mark"
      via: "Klassen column-title, done-mark, column-meta"
      pattern: "column-title"
    - from: "styles/components/card.css"
      to: ".board:has(.wip-badge) .column-meta"
      via: "bedingte Reservierung der Meta-Zeile"
      pattern: ":has\\(.wip-badge\\)"
---

<objective>
Nachbesserung nach Quick-Task 261223-gbw (Spaltenköpfe):
1) Spaltentitel vollständig lesbar (Umbruch, kein Ellipsis), + und ⋯ bleiben in Zeile 1 rechts oben.
2) Chip „Erledigt-Spalte“ durch ein kompaktes Haken-Icon hinter dem Titel ersetzen und die immer reservierte `.column-meta`-Zeile entfernen (sie erzeugt ca. 40 px Lücke).
3) Karten starten weiterhin in allen Spalten auf gleicher Höhe.

Purpose: ruhiger, lückenloser Spaltenkopf ohne abgeschnittene Titel und ohne a11y-Regression.
Output: angepasstes Kopf-Markup, CSS, zwei neue Layout-Tests, Sichtprüfung per Screenshot.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@./CLAUDE.md
@.planning/STATE.md
@.planning/quick/261223-gbw-board-feinschliff/261223-gbw-SUMMARY.md

<interfaces>
Ist-Zustand (aus dem Code extrahiert, nicht erneut suchen):

src/board/render.js renderColumn (ca. Z. 108-129):
- wipBadge = span.wip-badge (optional data-over, Icon triangle-alert, Text column.wip.text / column.wip.over) oder null.
- doneBadge = span.done-badge mit icon('check', { size: 16 }) und t('column.doneBadge') oder null. REIN DEKORATIV, nicht interaktiv (kein Button, kein Popover). Die Erledigt-Markierung wird ausschließlich über das Spaltenmenü umgeschaltet (item('done', 'check', column.markDone / column.unmarkDone), Handler in src/board/columns.js Z. 188 repo.setDoneColumn). Daher braucht das neue Icon KEINEN Button.
- div.column-head Kinder: span.dot, h2#hid (tabindex -1, title: column.title, Text column.title), count (span.chip data-tone=neutral, erstes Kind ist der Zahl-Textknoten, danach span.visually-hidden), span.column-actions (Button + mit data-quick-open, Menü-Button data-column-menu, div.menu popover), span.column-meta (doneBadge, wipBadge).
- h(tag, attrs, ...children) aus src/ui/dom.js ignoriert null-Kinder; icon(name, { size }) erzeugt svg.icon aria-hidden focusable=false mit use href /public/icons/icons.svg#name. Symbol `check` existiert bereits in public/icons/icons.svg (kein neues Icon nötig).

Abhängige Selektoren, die stabil bleiben MÜSSEN:
- src/board/controller.js Z. 304: `sec.querySelector('.column-head > .chip')` (Zähler, firstChild = Zahl) -> count-Chip bleibt DIREKTES Kind von .column-head.
- test/e2e/filter.spec.js Z. 92: `.column-head > .chip`.
- src/board/controller.js Z. 100/162/218: `.column-head [data-quick-open]`, `open.closest('.column-head')`.
- test/e2e/board.spec.js Z. 54: `.column h2` allTextContents muss exakt 'To do', 'In Arbeit', …, 'Erledigt' liefern -> Haken-Icon und sr-only-Text dürfen NICHT im h2 stehen.
- test/e2e/columns.spec.js Z. 39/42/139: `h2` toHaveText/innerText = reiner Titel; Z. 135/146: `.wip-badge[data-over]`, `.wip-badge` Anzahl 0.
- Kein Test referenziert `.done-badge` oder `.column-meta` (grep geprüft).

styles/components/card.css Z. 74-101: .column-head { display:grid; grid-template-columns: auto minmax(0,1fr) auto auto; align-items:center; column-gap var(--space-sm); row-gap var(--space-xs); font-size var(--fs-label); font-weight bold; line-height var(--lh-label) } & h2 { min-inline-size:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; &:focus-visible { outline-offset:-2px } } & .column-meta { grid-column 1/-1; display flex; flex-wrap wrap; gap xs; min-block-size: calc(var(--fs-label) * var(--lh-label) + 2 * var(--space-xs) + 4px) }.
styles/components/board.css Z. 50-58: .board .column-head sticky, background var(--surface-solid), padding-block var(--space-xs), h2 font-size --fs-label. Z. 60-76: .column-actions flex nowrap, Buttons min var(--target) (≤640px var(--target-touch)). Z. 244-262: .wip-badge, .done-badge gemeinsame Badge-Regel (min-block-size 24px, padding xs/sm, border 2px, forced-colors border CanvasText).
Tokens: --fs-label 0.875rem, --lh-label 1.4 (eine Zeile 19,6 px, zwei Zeilen 39,2 px), --target 40px (coarse 44px), --muted (AA-Textfarbe), --dot-done. Utility .visually-hidden in styles/90-utilities.css.
i18n: 'column.doneBadge' existiert in de.js ('Erledigt-Spalte') und en.js ('Done column') -> wiederverwenden, KEIN neuer Key nötig (Schlüsselgleichheit bleibt).
test/unit/css-rules.test.mjs: keine Farbliterale außerhalb 10-tokens.css, kein !important, Transitions nur mit --dur, genau ein @layer-Block pro Datei.
test/e2e/layout.spec.js: describe 'Board-Spaltenköpfe 1440x900' mit test.use viewport 1440x900 und Test „Kartenlisten starten auf gleicher Höhe, Aktionen stehen in Zeile 1“ (guestBoard aus helpers.js). Seed-Spalten: To do, In Arbeit, Warten auf Feedback, Erledigt (letzte = Erledigt-Spalte).
WIP-Limit per UI setzen (Muster aus columns.spec.js): Menü-Button `[data-column-menu]` der Spalte klicken, `[data-column-action="wip"]` klicken, in `dialog.column-dialog[open] input` z. B. '5' eintragen, Button „Limit übernehmen“ klicken.
</interfaces>

Designentscheidung zu Punkt 3 (Kompromiss, Begründung für die SUMMARY):
- Kopfzeile bekommt `grid-template-rows: minmax(var(--target), auto)`. Zwei Titelzeilen in --fs-label/--lh-label sind 39,2 px hoch und passen damit in die ohnehin 40 px (coarse 44 px) hohe Zeile der +/⋯-Buttons. Ein einzeiliger Titel erzeugt also KEINE zusätzliche Lücke, ein zweizeiliger Titel vergrößert den Kopf NICHT -> Karten starten bündig, ohne Platz zu reservieren. Subgrid über die Spalten wurde verworfen: die Spalten sind ab 1200 px eigene Scroll-Container mit max-block-size und sticky Kopf, eine Subgrid-Zeile für .cards würde das kollidieren lassen; zudem hängen .column-add und dynamische Spaltenzahlen im selben Grid.
- Titel mit mehr als zwei Zeilen (Limit 60 Zeichen) brechen weiter um statt abgeschnitten zu werden: vollständige Lesbarkeit hat Vorrang vor bündigem Kartenstart in diesem Randfall. Kein line-clamp (würde Ellipsis erzeugen).
- WIP-Badge ist eine Funktion und bleibt erhalten. `.column-meta` wird nur noch für das WIP-Badge gerendert und ist leer ausgeblendet; per `.board:has(.wip-badge)` reservieren alle Spalten die Badge-Zeile, damit Karten auch mit WIP-Limit bündig starten. Die Lücke entsteht also nur, wenn wirklich ein WIP-Badge sichtbar ist.
</context>

<tasks>

<task type="auto">
  <name>Task 1: Spaltenkopf umbauen (Titelumbruch, Haken-Icon statt Chip, bedingte Meta-Zeile)</name>
  <files>src/board/render.js, styles/components/card.css, styles/components/board.css</files>
  <action>
Vorher-Screenshot (optional, zur Sichtprüfung): `.planning/quick/261223-gbw-board-feinschliff/shots.mjs` in eine Temp-Datei im Repo-Root kopieren (z. B. _shots-tmp.mjs), mit Ausgabeordner im Scratchpad ausführen, Temp-Datei danach löschen, nicht committen.

render.js renderColumn:
- doneBadge ersetzen durch `doneMark`: bei column.isDone ein span.done-mark mit title-Attribut t('column.doneBadge'), Inhalt icon('check', { size: 16 }) plus span.visually-hidden mit Text t('column.doneBadge') (vorhandener i18n-Key, kein neuer Key). Kein Button, kein tabindex: der Chip war nicht interaktiv, das Umschalten bleibt im Spaltenmenü (columns.js unverändert).
- h2 in einen Wrapper span.column-title legen: Kinder h2 und doneMark (null erlaubt). h2 behält id, tabindex -1 und Text column.title; das title-Attribut am h2 entfernen (kein Abschneiden mehr, Tooltip wäre redundant). Icon und sr-only-Text stehen bewusst NEBEN dem h2, damit h2-Texte rein bleiben (board.spec, columns.spec) und das section-aria-labelledby unverändert ist.
- Reihenfolge in .column-head: span.dot, span.column-title, count (bleibt direktes Kind, wegen `.column-head > .chip`), span.column-actions, span.column-meta. column-meta enthält NUR noch wipBadge (leer, wenn kein Limit).

card.css .column-head:
- grid-template-columns bleibt auto minmax(0, 1fr) auto auto (dot, column-title, count, actions); grid-template-rows: minmax(var(--target), auto) für Zeile 1 (siehe Designentscheidung), align-items center. .column-actions zusätzlich align-self start, damit + und ⋯ auch bei mehr als zwei Titelzeilen rechts oben stehen.
- Neue Regel & .column-title { display flex; align-items center; gap var(--space-xs); min-inline-size 0 }.
- & h2: white-space nowrap, overflow hidden und text-overflow ellipsis ENTFERNEN; stattdessen min-inline-size 0, white-space normal, overflow-wrap anywhere, hyphens auto (html lang ist gesetzt). Fokus-Regel :focus-visible outline-offset kann bleiben bzw. auf positiven Standard zurück, da nichts mehr geclippt wird; prüfen, dass der Fokusring sichtbar ist.
- & .done-mark { display inline-flex; flex none; align-items center; color var(--dot-done) } – nur wenn `npm run contrast` bzw. contrast-browser.spec die Kombination --dot-done auf --surface-solid mit ≥ 3:1 (1.4.11, Grafik) in beiden Themes trägt; sonst color var(--muted). Das svg nutzt currentColor, forced-colors funktioniert damit automatisch.
- & .column-meta: min-block-size-calc entfernen; grid-column 1 / -1, display flex, flex-wrap wrap, gap var(--space-xs); &:empty { display none }. Außerhalb des Nestings (oder als verschachtelte Regel) `.board:has(.wip-badge) .column-head .column-meta:empty { display flex; min-block-size: calc(var(--fs-label) * var(--lh-label) + 2 * var(--space-xs) + 4px) }` (Badge-Höhe wie bisher), damit bei einem WIP-Badge in irgendeiner Spalte alle Karten bündig bleiben. Genau ein @layer-Block pro Datei beibehalten.

board.css: in der gemeinsamen Regel `.wip-badge, .done-badge` den Selektor `.done-badge` entfernen (Klasse existiert nicht mehr), sonst nichts am Sticky-Kopf ändern. Keine Farbliterale, kein !important.

320 px: minmax(0, 1fr) erlaubt das Schrumpfen, overflow-wrap anywhere verhindert horizontales Überlaufen; Aktionen bleiben 44 px (≤640 px) bzw. ≥ 24 px (2.5.8). Das Haken-Icon ist kein Bedienziel, 2.5.8 betrifft es nicht.
  </action>
  <verify>
    <automated>npm run test:fast && npx playwright test --project=edge test/e2e/board.spec.js test/e2e/columns.spec.js test/e2e/filter.spec.js test/e2e/archive.spec.js test/e2e/keyboard.spec.js</automated>
  </verify>
  <done>„Warten auf Feedback“ wird vollständig (zweizeilig) angezeigt; Erledigt-Spalte zeigt Haken hinter dem Titel mit sr-only „Erledigt-Spalte“ und title; keine leere Meta-Zeile mehr ohne WIP-Limit; Zähler, Quick-Add, Spaltenmenü, WIP-Badge und Filter-Zähler funktionieren unverändert; lint/unit/contrast grün.</done>
</task>

<task type="auto">
  <name>Task 2: Layout-Tests ergänzen und Sichtprüfung</name>
  <files>test/e2e/layout.spec.js</files>
  <action>
Im describe 'Board-Spaltenköpfe 1440x900' (viewport 1440x900, guestBoard) den bestehenden Test „Kartenlisten starten auf gleicher Höhe, Aktionen stehen in Zeile 1“ unverändert lassen (muss grün bleiben; er prüft ±1 px und Mittelpunktabstand h2/+ ≤ 2 px, was bei zweizeiligem Titel von 39,2 px in einer 40-px-Zeile erfüllt ist – falls nicht, Ursache im CSS beheben, Test nicht abschwächen).

Neuer Test „Spaltentitel werden nicht abgeschnitten“: für jedes `.board .column h2` per evaluateAll prüfen: scrollWidth ≤ clientWidth, scrollHeight ≤ clientHeight + 1, getComputedStyle(el).textOverflow !== 'ellipsis' und whiteSpace !== 'nowrap'. Zusätzlich sicherstellen, dass ein Titel mit „Warten auf Feedback“ vorhanden ist (Seed) und dass der +-Button ([data-quick-open] in .column-head) jeder Spalte mit seiner Oberkante höchstens 2 px unter der Oberkante von .column-title liegt bzw. darüber (Aktionen in Zeile 1 rechts oben) und rechts von .column-title steht (box.x ≥ titleBox.x + titleBox.width).

Neuer Test „Erledigt-Spalte: Haken statt Chip, keine Meta-Lücke“: in section.column[data-done] existiert `.column-title .done-mark` mit title 'Erledigt-Spalte' und einem .visually-hidden-Kind mit Text 'Erledigt-Spalte'; `.done-badge` hat Anzahl 0; in allen Spalten ist `.column-meta` nicht sichtbar (Anzahl sichtbar 0, z. B. via evaluateAll und checkVisibility()). Abstand zwischen Unterkante .column-head und Oberkante .cards in jeder Spalte ≤ 24 px (vorher ca. 40 px Lücke; erlaubt ist der Spalten-gap var(--space-md)).

Neuer Test „Karten bündig mit WIP-Limit“: in Spalte 0 per Menü ein WIP-Limit setzen (Muster aus columns.spec.js: `[data-column-menu]` -> `[data-column-action="wip"]` -> `dialog.column-dialog[open] input` fill '5' -> Button „Limit übernehmen“), warten bis `.wip-badge` sichtbar, dann wie im bestehenden Test prüfen, dass die y-Werte aller `.board .cards` um höchstens 1 px abweichen. Vorher clearAll aus helpers.js nutzen, falls der Zustand sonst zwischen Tests leckt (analog columns.spec beforeEach).

Sichtprüfung: shots.mjs per Temp-Kopie im Repo-Root mit Ausgabeordner im Scratchpad ausführen, Temp-Datei löschen; die Board-Shots (hell und dunkel, 1440x900) per Read sichten: Titel vollständig, Haken hinter „Erledigt“, keine Lücke über der ersten Karte, Karten bündig. Screenshots nicht committen.
  </action>
  <verify>
    <automated>npx playwright test --project=edge test/e2e/layout.spec.js test/e2e/a11y.spec.js test/e2e/contrast-browser.spec.js test/e2e/forced-colors.spec.js test/e2e/i18n.spec.js test/e2e/theme.spec.js</automated>
  </verify>
  <done>Drei neue Tests und der bestehende Bündig-Test grün; 320-px-Reflow-Tests, axe, Kontrast, forced-colors, i18n, Theme grün; Screenshots bestätigen die drei Punkte.</done>
</task>

<task type="auto">
  <name>Task 3: Gesamtlauf und Commit</name>
  <files>(keine neuen; Prüfung und Commit der Dateien aus Task 1-2)</files>
  <action>Port 4173 prüfen (frei, sonst blockierenden Prozess beenden), dann vollständige Suite `npm test` ausführen. Bei Fehlern Ursache in den Änderungen aus Task 1-2 beheben (keine Tests abschwächen; bekannter Flaky auth WR-05 darf im Retry bestehen). Danach lokal auf main committen, NICHT pushen. Commit-Nachricht deutsch, z. B. „fix(board): Spaltentitel umbrechen, Haken-Icon statt Erledigt-Chip, keine Kopf-Lücke“. Temporäre Shot-Skripte und Screenshots dürfen nicht im Commit sein.</action>
  <verify>
    <automated>npm test</automated>
  </verify>
  <done>npm test vollständig grün, Commit auf main vorhanden, kein Push, git status sauber.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Keine neue | Reine Markup-/CSS-Änderung, keine neuen Eingaben, Netzwerk- oder Speicherpfade |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-lxn-01 | Tampering | Spaltentitel (Nutzereingabe) im h2 | mitigate | Weiterhin als Textkind über den h()-Helper (textContent, kein innerHTML); title-Attribut am done-mark kommt nur aus i18n |
| T-lxn-02 | Information Disclosure | Screenshots zur Sichtprüfung | accept | Gastmodus mit Seed-Daten, nur im Scratchpad, nicht committet |
</threat_model>

<verification>
- npm test grün (lint, contrast, deps, unit inkl. css-rules und i18n-Schlüsselgleichheit, e2e edge, perf)
- layout.spec.js: Bündig-Test (bestehend), Titel nicht abgeschnitten, Haken statt Chip ohne Lücke, Bündig mit WIP-Limit
- Sichtprüfung der Board-Screenshots 1440x900 in beiden Themes
</verification>

<success_criteria>
Spaltentitel vollständig lesbar, + und ⋯ in Zeile 1 rechts oben, Erledigt-Status als zugängliches Haken-Icon, keine Lücke zwischen Kopf und erster Karte, Karten bündig in allen Spalten (auch mit WIP-Limit); keine a11y-, Kontrast-, Reflow- oder i18n-Regression; Commit auf main ohne Push.
</success_criteria>

<output>
Create `.planning/quick/261223-lxn-board-nachbesserung/261223-lxn-SUMMARY.md` when done (inklusive Begründung des Kompromisses zu Punkt 3)
</output>
