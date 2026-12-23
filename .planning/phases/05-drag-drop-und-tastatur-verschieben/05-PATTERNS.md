# Phase 5 — Pattern Map

| Datei (neu/ändern) | Rolle | Nächstes Vorbild |
|--------------------|-------|------------------|
| `src/board/move-logic.js` (neu) | reine Logik, `// @ts-check`, JSDoc | `src/board/card-logic.js` + `test/unit/board-render-logic.test.mjs` |
| `src/board/move.js` (neu) | applyMove: optimistisch, VT, Rollback, Undo-Toast | `src/task/delete-queue.js` (Undo/Toast), `src/board/controller.js` (rerender, `reportStorageError`) |
| `src/board/dnd.js` (neu) | Pointer-Zustandsmaschine, Ghost, Auto-Scroll | Delegation in `src/board/controller.js` (board-Listener) |
| `src/board/keyboard-move.js` (neu) | Tastatur-Greifen | `test/e2e/keyboard-flow.spec.js` (Fokus-Hit-Test), Controller-Delegation |
| `src/board/move-menu.js` (neu) | gemeinsames Popover-Menü | `src/ui/menu.js` (`positionMenu`), Spaltenmenü in `src/board/render.js` |
| `src/board/render.js` (ändern) | ⋯-Knopf, `aria-describedby` mit `drag-help`, `draggable=false` | vorhandenes Spaltenmenü (Zeile `column.isDone`) |
| `src/board/controller.js` (ändern) | `moveLock`/Dirty-Flag im `change`-Handler, Modul-Init, capture-`toggle` für `#move-menu` ausnehmen | bestehender `load2`/`pending`-Mechanismus |
| `src/ui/announcer.js` (ändern) | `announceDebounced` (150 ms) | vorhandenes `announce` |
| `src/task/dialog.js` (ändern) | Footer-Button „Verschieben nach …“ | Footer-Buttons ca. Zeile 101 |
| `src/i18n/de.js`, `en.js` (ändern) | `move.*`-Keys | `test/unit/i18n.test.mjs` (Parität) |
| `public/icons/icons.svg` (ändern) | 4 Icons: grip-vertical, arrow-up, arrow-down, move-right | `scripts/build-icons.mjs`, `test/unit/svg-safety.test.mjs` |
| `styles/components/dnd.css` (neu), `board.css`, `card.css` (ändern) | Ghost, Platzhalter, `[data-grabbed]`, `.is-dragging`, `--shadow-lift`, `min-block-size: 96px`, `scroll-margin` | `board.css`, `card.css` (`@layer components`, Nesting) |
| `tools/contrast-pairs.mjs` (ändern) | neue Paare Platzhalter/Ghost/Hinweis | bestehende Paare |
| `test/unit/move-logic.test.mjs`, `test/e2e/dnd.spec.js`, `dnd-keyboard.spec.js`, `move-menu.spec.js` (neu) | Tests | `test/e2e/board.spec.js`, `keyboard-flow.spec.js`, `reduced-motion.spec.js`, `a11y.spec.js` |
