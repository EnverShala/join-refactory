# Phase 6: Pattern Map

Dateien, die entstehen oder sich ändern, mit dem nächstliegenden bestehenden Vorbild.

## Neu

| Datei | Zweck | Nächstes Analogon |
|-------|-------|-------------------|
| `src/board/filter.js` | `matches`, `parseQuery`, `serializeQuery` (DOM-frei) | `src/board/due.js`, `card-logic.js` (DOM-freie Logik, `node:test`) |
| `src/app/fuzzy.js` | Teilsequenz-Scoring | `src/board/move-logic.js` (reine Funktionen) |
| `src/app/dashboard-stats.js` | `computeStats`, `greetingKey` | `src/board/archive-logic.js` / `src/task/archive-logic.js` |
| `src/app/shortcuts.js` | `shouldHandle` + globaler keydown | `src/board/keyboard-move.js` (Tastatur-Gate, Esc/Fokus) |
| `src/app/palette.js` | `<dialog>`-Combobox | `src/task/dialog.js` (Dialog-Aufbau) + `src/board/move-menu.js` (Pfeiltasten-Liste) |
| `src/board/wip-logic.js` | `wipState` | `src/board/move-logic.js` |
| `src/board/columns.js` | Spaltenmenü, Hinzufügen, Umbenennen/WIP/Löschen-Dialoge | `src/board/move-menu.js`, `src/task/archive.js` (Menü + Dialog + Repo) |
| `src/board/labels-dialog.js` | Labels verwalten | `src/app/contacts/controller.js` (CRUD-Dialog, Form-Fehler) |
| `src/board/toolbar.js` | Suche, Filter-Chips, URL-Sync | `src/task/dialog.js` (`syncFromUrl`, `popstate`, `setUrl`) |
| `src/pages/dashboard.js`, `src/pages/settings.js` | Seiten-Boot | `src/pages/contacts.js` (`bootPage` + Modul) |
| `styles/components/{stats,toolbar,palette,labels,settings}.css` | Komponenten-CSS | `styles/components/{chip,menu,dialog,segmented}.css` |
| `test/unit/{filter,fuzzy,dashboard-stats,shortcuts,wip-logic}.test.mjs` | Unit | `test/unit/due.test.mjs`, `move-logic.test.mjs` |
| `test/e2e/{dashboard,columns,labels,filter,palette,settings}.spec.js` | E2E | `test/e2e/move-menu.spec.js`, `contacts.spec.js` (`guestBoard`) |

## Geändert

| Datei | Änderung | Vorbild/Hinweis |
|-------|----------|-----------------|
| `src/data/repository.js` | `setDoneColumn(id\|null)` atomar | `moveColumn` (Tx, `extra`-Events) |
| `src/board/render.js` | Spaltenmenü für alle Spalten, WIP-Badge, Label-Pillen, generischer Leere-Text, Treffer-Platzhalter | bestehendes `renderColumn`; `archive-done` und `menu-${id}` unverändert lassen |
| `src/board/controller.js` | `load()` coalescen, Filter nach Render anwenden, WIP-Flanke, `column`-Highlight, Task-Map | `load2` (Coalescing-Muster) |
| `src/board/dnd.js`, `keyboard-move.js` | nur sichtbare Karten für Geometrie/Schritte, Nachbar-ID aus sichtbarer Karte | bestehende `li[data-task-id]`-Abfragen |
| `src/app/boot-page.js` | Palette und Kürzel global initialisieren, Kopf-Button „Befehle“ | `initMenus`/`initDialogs`-Aufrufe |
| `src/app/prefs.js` | `setDensity`, `shortcuts`-Pref | `setTheme` (try/catch-Storage) |
| `src/boot/theme-init.js` | Dichte vor erstem Paint (Whitelist) | vorhandener Theme-Block |
| `src/task/form.js`, `dialog.js` | Label-Pillen, Button „Labels verwalten“, Neuladen nach Schließen | `renderTaskForm` Labels-Fieldset |
| `src/pages/board.js` | Toolbar, Spalten, Labels-Dialog initialisieren | bestehende `init*`-Reihe |
| `board.html`, `dashboard.html`, `settings.html` | Toolbar-Markup, Dashboard-Container, Settings-Gruppen; Dialoge (`palette`, `labels`, `shortcuts`); Kopf-Button | `contacts.html` (Seitenstruktur) |
| `src/i18n/de.js`, `en.js` | neue Schlüssel (Greeting, Spalten, WIP, Labels, Filter, Palette, Settings, Farben) | Paritätstest `i18n.test.mjs` |
| `public/icons/icons.svg` | `search`, `command`, `tag`, `gauge`, `arrow-left`, `arrow-right`, `keyboard` | bestehende `<symbol>`-Einträge |
| `styles/10-tokens.css`, `tools/contrast-pairs.mjs` | `--label-<farbe>-bg/-fg` hell/dunkel, Kontrastpaare | vorhandene `tones`-Paare im Manifest |
| `styles/components/board.css` | Dichte-Selektor auch über `:root[data-density]`, Toolbar sticky, `scroll-padding` | Zeile 219 |
| `scripts/serve.mjs` | keine Änderung (`settings`, `dashboard` bereits in ALLOW) | — |
| `test/e2e/a11y.spec.js`, `layout.spec.js`, `board.spec.js` (Dichte), `theme-init.test.mjs` | erweitern | bestehende Muster |
