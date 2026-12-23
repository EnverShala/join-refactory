# Phase 5: Drag & Drop und Tastatur-Verschieben - Research

**Researched:** 2026-12-23
**Domain:** Vanilla Pointer-Events-DnD, Tastatur-Move, Live-Region, View Transitions, Playwright-Tests
**Confidence:** MEDIUM-HIGH (Codebasis HIGH, gelesen; Browser-Verhalten teils aus Trainingswissen, siehe Assumptions Log; keine neuen Pakete)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- D-01: Eigenes Modul auf Basis von Pointer Events (kein HTML5-DnD-API, keine Bibliothek). Maus zieht ab 5 px Bewegung. Touch per Long-Press (300 ms). Auto-Scroll an Spalten- und Boardrändern.
- D-02: Ghost folgt dem Zeiger, Platzhalter zeigt die Zielposition. `touch-action` bewusst setzen.
- D-03: Leertaste nimmt auf, ↑/↓ innerhalb, ←/→ zwischen Spalten, Leertaste/Enter legt ab, Esc bricht ab. Fokus bleibt auf der Karte.
- D-04: Ansagen über vorhandenen announcer (polite), Texte i18n DE/EN, `aria-describedby`-Bedienhilfe an jeder Karte.
- D-05: „Verschieben nach …“ im ⋯-Menü jeder Karte und im Detail-Dialog, mit Spaltenliste und „nach oben/unten“.
- D-06: Jede Ablage ruft `repository.moveTask(id, {columnId, beforeId, afterId})`. UI sofort, Rollback bei Fehler (Toast).
- D-07: `document.startViewTransition`, wenn unterstützt und `prefers-reduced-motion` nicht aktiv; sonst direktes DOM-Update.

### Claude's Discretion
- Interne Architektur des DnD-Moduls, Hit-Testing (Mittelpunkt-Vergleich), Ghost-Rendering. Spalten-DnD optional (Entscheidung: nicht in Phase 5).

### Deferred Ideas (OUT OF SCOPE)
- Mehrfachauswahl und Verschieben mehrerer Karten (nicht v1).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| BRD-04 | Karten per Maus/Touch per DnD zwischen und innerhalb von Spalten | Abschnitte Pointer-DnD, Auto-Scroll, Click-Unterdrückung, `draggable=false`, Touch-Long-Press |
| BRD-05 | Karten per Tastatur greifen/bewegen/ablegen; Position und Ergebnis angesagt | Tastatur-Modul, Live-Region mit Entprellung, Fokus nach DOM-Move |
| BRD-06 | „Verschieben nach …“-Menü ohne Ziehen (2.5.7) | Gemeinsames Move-Menü (Karte + Detail-Dialog), `applyMove`-Service |
</phase_requirements>

## Summary

Alles baut auf vorhandenem Code: `repo.moveTask` (Fractional Index, Renumber-Fallback, löst `change`-Events `op:'move'` aus), `announce()` (replaceChildren + 50 ms), `toast()` (Aktion = nie Auto-Close, max. 3), `positionMenu()`, Board-DOM `li[data-task-id]` in `ul.cards[data-column-id]`. Es gibt keine neuen Pakete; das Package Legitimacy Audit entfällt (nur 4 Lucide-Icons werden einzeln ins Sprite kopiert, `svg-safety.test.mjs`).

Kritische Integrationspunkte, die im Code zu beachten sind: (1) `repo.addEventListener('change')` im Controller ruft bei jedem Task-Change `load2()` und rendert ALLE Spalten neu. Ohne Gegenmaßnahme zerstört das eigene `moveTask` die View Transition und fremde Änderungen (BroadcastChannel) mitten im Zug den DOM-Zustand. (2) Karten-Links sind `<a href>`: natives HTML5-Link-Drag feuert `dragstart` und löst `pointercancel` aus. (3) Der Klick nach dem Loslassen öffnet über die Controller-Click-Delegation sonst den Dialog.

**Primary recommendation:** Reine Logik (`move-logic.js`: `computeTarget`, `stepPosition`, `neighborIds`, `clampIndex`) DOM-frei und mit node:test; `move.js` als einziger Schreibpfad (`applyMove`: optimistisch, View Transition, `moveTask`, Rollback per `rerender()`, Undo-Toast); `dnd.js` und `keyboard-move.js` rufen nur `applyMove`; Controller bekommt Re-Render-Sperre (`moveLock`) während Zug und eigenem Write.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Zeiger-Zustandsmaschine, Ghost, Auto-Scroll | Browser/Client | — | Reine Interaktion, Pointer Events |
| Zielberechnung (Index, before/afterId) | Browser/Client (reine Logik) | — | DOM-frei, unit-testbar |
| Persistenz, Reihenfolge-Key | Storage (IndexedDB via Repository) | Client | `moveTask` im Tx, Fractional Index |
| Ansagen | Browser (Live-Region) | i18n | `announce()` |
| Animation | Browser (View Transitions) | CSS | Feature-Detect + reduced-motion |

## Standard Stack

Keine neuen Abhängigkeiten. Verwendet: native Pointer Events, `document.startViewTransition`, native `popover`, bestehende Module (`announcer`, `toast`, `menu`, `dom.h`, `i18n.t`), `node:test`, `@playwright/test` 1.66.1 (Projekt `edge`). [VERIFIED: package.json]

## Architecture Patterns

### Datenfluss
```
pointerdown(Karte) -> pending(5px | 300ms) -> dragging(Ghost+Platzhalter, rAF-Loop: Position, Auto-Scroll)
   -> pointerup -> computeTarget(DOM-Platzhalter-Nachbarn) -> applyMove
Tastatur: keydown(Space) -> grabbed -> Pfeile = DOM-Move (nur DOM) -> Space/Enter -> applyMove | Esc -> DOM-Restore
Menü: Auswahl -> applyMove (sofort)
applyMove: DOM sofort (in startViewTransition-Callback) -> await repo.moveTask -> Toast/Ansage
           Fehler: rerender() aus Repository + Toast + Ansage; Undo: applyMove mit Ursprungs-Nachbarn
```

### Struktur
```
src/board/move-logic.js    # rein: computeTarget, stepPosition, neighborIds, clampIndex
src/board/move.js          # applyMove (optimistisch, VT, Rollback, Undo-Toast, Ansagen)
src/board/dnd.js           # Pointer-Zustandsmaschine, Ghost, Auto-Scroll
src/board/keyboard-move.js # Greifen/Bewegen/Ablegen/Abbrechen
src/board/move-menu.js     # gemeinsames Menü (Karte + Dialog)
src/ui/announcer.js        # +announceDebounced (150 ms)
```

### Pattern: Pointer-DnD (D-01/D-02)
- `pointerdown` an `board` (Delegation), nur `button===0` bzw. `pointerType!=='mouse'`; ignoriere `closest('button, .menu, input, .quick-add')`.
- Maus/Pen: `pending` bis Distanz >= 5 px, dann Drag. Touch: Timer 300 ms; bewegt sich der Finger vorher > ~10 px, Timer abbrechen (Nutzer scrollt). [ASSUMED: Slop-Wert]
- Touch-Scroll-Sperre: `touch-action` wird beim touchstart ausgewertet, späteres Setzen auf `none` wirkt nicht auf die laufende Geste. Deshalb Karten `touch-action: pan-x pan-y` und nach Long-Press einen nicht-passiven `touchmove`-Listener (`{passive:false}`) am Board/Document, der `preventDefault()` ruft, solange `dragging`. Zusätzlich `contextmenu` auf Karten unterdrücken, `-webkit-touch-callout:none; user-select:none` auf `.is-dragging`/Karten. [ASSUMED: gängiges Muster, manuell auf iOS/Android verifizieren]
- Pointer Capture: `board.setPointerCapture(e.pointerId)` ab Drag-Start; `pointerup`/`pointercancel`/`lostpointercapture` beenden.
- `draggable="false"` auf Karten-Links (oder `dragstart` preventDefault), sonst `pointercancel` bei Maus-Drag auf `<a>`.
- Click-Unterdrückung: nach realem Drag einmaliger Capture-`click`-Listener mit `stopPropagation`/`preventDefault`, per `setTimeout(0)` entfernen. Klick ohne Drag bleibt unverändert (Dialog öffnet).
- Ghost: `card.cloneNode(true)`, `id`-Attribute entfernen (Duplikat-IDs `foot-…`), `aria-describedby` entfernen, `aria-hidden=true`, `inert`, `pointer-events:none`, in `body`. Position nur `style.setProperty('--drag-x'|'--drag-y'|'--drag-w')` (CSSOM ist unter CSP `style-src 'self'` erlaubt; `setAttribute('style')` nicht). [VERIFIED: board.html CSP, menu.js nutzt setProperty]
- Original: aus dem Fluss nehmen (`hidden`) und Platzhalter-`li` (`aria-hidden`) an dessen Stelle. Beim Abbruch Platzhalter entfernen, Original zurück.
- Hit-Testing (Mittelpunkt): Spalten- und Karten-Rects beim Start und bei `scroll` cachen (nicht in `pointermove` lesen). Spalte = Rect, das Pointer-X enthält, sonst nächste per X-Abstand; Index = Anzahl Karten, deren Mittelpunkt-Y < Pointer-Y (bzw. Ghost-Mitte). Leere Spalte -> Index 0. `computeTarget({columns:[{id,rect,cardMids:[]}], x, y}) -> {columnId, index}` rein und getestet.
- `pointermove` nur Koordinaten merken, Verarbeitung in einem `requestAnimationFrame`-Loop (Ghost-Transform, Auto-Scroll, Platzhalter-Umsetzen nur bei geändertem Ziel). Rank-/Key-Berechnung erst bei Ablage.
- Auto-Scroll: Zone 32 px (Desktop) / 48 px (<= 640 px), Geschwindigkeit linear bis 16 px/Frame. Horizontal `board.scrollLeft`; vertikal `.column` (>= 1200 px, `overflow-y:auto`) sonst `window.scrollBy`. Nach Scroll Rect-Cache invalidieren. Mobil `.is-dragging { scroll-snap-type:none }`.
- Abbruch: `Escape` (document keydown), `pointercancel`, `visibilitychange`/`blur`.

### Pattern: Tastatur (D-03)
- `keydown`-Delegation am Board; Fokus liegt auf dem Titel-Link. Space im Nicht-Greifmodus: `preventDefault()` (sonst Seiten-Scroll) und aufnehmen. Enter im Greifmodus: `preventDefault()`, ablegen (öffnet nicht).
- Pfeile bewegen nur das `li` per `insertBefore`/`append` (kein Repository). Ursprung (Spalte, Nachbar-IDs, Index) für Esc merken. Nach jedem Move: Fokus wieder auf den Link setzen, falls verloren (Move eines fokussierten Knotens blurt in Chromium; `moveBefore()` ist nicht Baseline, nicht verwenden) [ASSUMED], dann `scrollIntoView({block:'nearest',inline:'nearest'})`; `scroll-margin` 24 px an Karten.
- Greifzustand: `data-grabbed` am `li` (+ Grip-Icon). Fokusverlust (`focusout` zu außerhalb) = Ablage; Entfernen der Karte (externer Re-Render) = Abbruch (Controller-Sperre verhindert das während des Greifens, siehe Pitfalls).
- Pure Funktion `stepPosition({columns:[{id,count}], from:{col,index}, key})` -> `{col,index,edge|null}` deckt ↑↓←→, Home/End, Clamp `min(index,len)`, Randfälle ab.

### Pattern: Ansagen
- `announce()` ersetzt Inhalt und fügt nach 50 ms ein. Ergänzen: `announceDebounced(msg)` mit 150 ms Trailing-Timer (nur letzte Meldung gewinnt). Aufnehmen/Ablegen/Abbrechen/Fehler sofort (`announce` direkt, ausstehende Debounce-Meldung verwerfen), damit „abgelegt“ nie von einer Bewegung überschrieben wird.
- Titel auf 60 Zeichen kürzen (`…`), Texte nur über `t()` mit Platzhaltern; `announce` nutzt `h('span')` mit Text-Child (kein HTML).

### Pattern: Move-Menü (D-05, BRD-06)
- Ein gemeinsames `<div popover class="menu" role="menu" id="move-menu">` pro Seite, Inhalt bei Öffnen per `h()` neu aufgebaut (Spalten, aktuelle `aria-disabled`+„(aktuell)“, Nach oben/unten mit `aria-disabled` an den Rändern). Nicht `popovertarget` + `board.querySelector([popovertarget=id])` (mehrere Trigger auf eine ID liefern den falschen Trigger): Klickhandler am ⋯-Knopf merkt den Trigger, ruft `showPopover()` und `positionMenu(menu, btn)`; Fokus auf ersten Eintrag. Das vorhandene capture-`toggle`-Handling im Controller sucht Trigger per `popovertarget`; für `#move-menu` dort ausnehmen.
- Nach Auswahl: `hidePopover()`, `applyMove`, Fokus auf ⋯-Knopf der Karte an neuer Position (nach Re-Render per `data-task-id` suchen).
- Detail-Dialog (`src/task/dialog.js` Footer, ca. Zeile 101): sekundärer Button „Verschieben nach …“; Popover im Top Layer liegt über dem modalen Dialog (später geöffnet = oben). Dialog bleibt offen und zeigt nach dem Move die neue Spalte (Entscheidung, siehe Open Questions).
- `aria-disabled` statt `disabled`, Eintrag bleibt fokussierbar; Aktivierung ignorieren.

### Pattern: applyMove (D-06/D-07)
```js
// Skizze, Quelle: Projekt-API repo.moveTask + MDN startViewTransition
async function applyMove(id, target, origin, { undoable }) {
  const dom = () => placeCard(id, target);               // synchron
  const vt = canAnimate() ? document.startViewTransition(dom) : (dom(), null);
  moveLock++;                                            // eigene change-Events nicht re-rendern
  try { await repo.moveTask(id, { columnId: target.columnId, beforeId, afterId }); }
  catch (e) { await rerender(); toast(t('move.error')); announce(t('move.error.announce')); return; }
  finally { moveLock--; }
  if (undoable && target.columnId !== origin.columnId) toastWithUndo(...);
}
const canAnimate = () => typeof document.startViewTransition === 'function'
  && matchMedia('(prefers-reduced-motion: no-preference)').matches;
```
- `view-transition-name` nur am bewegten `li` per `style.setProperty('view-transition-name', 'vt-' + id)`, nach `transition.finished` entfernen. Keine VT während des Zeigerziehens; die Callback-Funktion muss synchron das DOM ändern.
- `beforeId`/`afterId` aus den DOM-Nachbarn des platzierten `li` (ohne Platzhalter/leere-Zustand-`li`). Gleiche Position -> kein Repository-Aufruf, kein Toast.
- Rollback: `rerender()` aus dem Repository (robuster als manuelles DOM-Restore). Undo: `applyMove` zurück mit gemerkten Ursprungsnachbarn; existiert ein Nachbar nicht mehr, auf `afterId` bzw. Ende ausweichen; kein `version` übergeben (kein Konflikt-Fehler für Undo). Vor neuem Move-Toast den vorherigen schließen (Toast-Handle `close()`), da „ein Toast zur Zeit“.
- Controller: `change`-Handler überspringt Re-Render, wenn `moveLock>0` oder Drag/Grab aktiv; stattdessen `dirty=true` und einmal `rerender()` nach Ende. Controller exportiert `rerender`, `focusCardOrFallback` schon (return-Objekt).

### Anti-Patterns
- HTML5-DnD-API, `draggable=true`.
- `getBoundingClientRect()` in jedem `pointermove` (Layout-Thrash, INP).
- Repository-Schreiben pro Tastendruck (nur bei Ablage).
- View Transition während des Ziehens oder bei reduced motion.
- Duplikat-IDs im Ghost, Inline-`style`-Attribute (CSP).

## Don't Hand-Roll

| Problem | Nicht bauen | Stattdessen | Warum |
|---------|-------------|-------------|-------|
| Reihenfolge-Key | eigene Ränge | `repo.moveTask` (Fractional Index, Renumber) | existiert, getestet |
| Menü-Positionierung | eigene Geometrie | `positionMenu`/`computeMenuPosition` | existiert |
| Ansage | zweite Live-Region | `announce()` + Debounce-Wrapper | genau eine Region |
| Toast mit Undo | eigene Snackbar | `toast({actionLabel,onAction})` | Fokus-/Close-Logik fertig |
| Animation | JS-Tweens/FLIP | `startViewTransition` | Progressive Enhancement |

## Runtime State Inventory
Nicht zutreffend (kein Rename/Migration). Keine neuen Speicherschlüssel; IndexedDB-Schema unverändert.

## Common Pitfalls

1. **Eigener Re-Render zerstört den Zug/die VT.** `change` -> `load2()` rendert alles. Gegenmittel: `moveLock` plus Dirty-Flag (siehe oben). Warnzeichen: Karte „blinkt“ nach Ablage, Fokus weg.
2. **Link-Drag.** `<a>` startet natives Drag -> `pointercancel`. `draggable=false`/`dragstart` preventDefault.
3. **Klick nach Drag öffnet Dialog.** Einmaligen Capture-Click schlucken.
4. **Touch: Scroll startet vor Long-Press-Ende** -> `pointercancel`; Timer bei Bewegung > Slop abbrechen, kein Drag. Nach Aktivierung nicht-passiven `touchmove` mit `preventDefault`. `contextmenu` unterdrücken.
5. **Fokus geht beim `insertBefore` verloren.** Nach jedem Move Fokus neu setzen und Test auf `document.activeElement`.
6. **Space scrollt die Seite / Enter öffnet Dialog.** `preventDefault` im Greifmodus; Space am Link ist sonst unbelegt.
7. **Live-Region flutet.** 150-ms-Debounce; Endmeldungen sofort.
8. **Leere Spalte nicht treffbar.** `ul.cards { min-block-size: 96px }`; Leerzustand-`li.empty` beim Ziehen ausblenden und Platzhalter mit Hinweis „Aufgabe hier ablegen“.
9. **Moves ohne Änderung:** Gleiche Position nicht schreiben (vermeidet Version-Bump, Events).
10. **Fixed Header/Toast verdeckt Fokus (2.4.11).** `scroll-margin`, `scroll-padding-block-end: var(--toast-stack-h)` besteht am Board; Assertion per Hit-Test wie `keyboard-flow.spec.js`.
11. **`aria-describedby` überschreiben:** Link hat bereits `foot-{id}`; beide IDs setzen (`foot-… drag-help`).
12. **Ghost-Kontrast/forced-colors:** `CanvasText`-Rand; neue Paare in `tools/contrast-pairs.mjs`.

## Code Examples

### computeTarget (rein)
```js
/** @param {{columns:{id:string,left:number,right:number,mids:number[]}[],x:number,y:number}} p */
export function computeTarget({ columns, x, y }) {
  if (!columns.length) return null;
  const hit = columns.find((c) => x >= c.left && x <= c.right)
    ?? columns.reduce((a, b) => dist(x, a) <= dist(x, b) ? a : b);
  return { columnId: hit.id, index: hit.mids.filter((m) => m < y).length };
}
const dist = (x, c) => Math.min(Math.abs(x - c.left), Math.abs(x - c.right));
```

### Tastatur-Handler (Skizze)
```js
board.addEventListener('keydown', (e) => {
  const li = e.target.closest?.('li[data-task-id]'); if (!li) return;
  if (!grab) { if (e.key === ' ') { e.preventDefault(); pickUp(li); } return; }
  const k = e.key;
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(k)) { e.preventDefault(); step(k); }
  else if (k === ' ' || k === 'Enter') { e.preventDefault(); drop(); }
  else if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); cancel(); }
});
```

### Playwright
```js
// Maus: steps erzeugt Zwischen-pointermoves (>5px)
const a = page.locator('li[data-task-id]').first().locator('a');
const bb = await a.boundingBox(); const col = await page.locator('section.column').nth(1).boundingBox();
await page.mouse.move(bb.x + 20, bb.y + 20); await page.mouse.down();
await page.mouse.move(col.x + 40, col.y + 120, { steps: 12 }); await page.mouse.up();
// Touch-Long-Press: Chromium CDP (Context hasTouch)
const cdp = await page.context().newCDPSession(page);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
await page.waitForTimeout(350);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x2, y: y2 }] });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
// Rollback: repo-Fehler per page.evaluate/addInitScript simulieren (moveTask überschreiben)
// reduced motion: page.emulateMedia({ reducedMotion: 'reduce' }) + Spy auf document.startViewTransition
```
Nur Projekt `edge` (Chromium) läuft standardmäßig; `ALL_BROWSERS=1` optional. [VERIFIED: playwright.config.js] CDP-Touch ist nur Chromium; Firefox/WebKit-Touch manuell.

## State of the Art

| Alt | Neu | Wirkung |
|-----|-----|---------|
| HTML5 DnD | Pointer Events + Capture | Touch zuverlässig |
| `aria-grabbed` (deprecated) | Live-Region + sichtbarer Zustand | Entscheidung in UI-SPEC |
| JS-FLIP | `startViewTransition` (same-document Baseline Okt 2025 laut CLAUDE.md) | Feature-Detect bleibt Pflicht |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `touch-action` wirkt nur beim touchstart; nicht-passiver `touchmove`+`preventDefault` sperrt Scroll nach Long-Press | Pointer-DnD | Touch-Drag scrollt statt zu ziehen; manueller Gerätetest nötig |
| A2 | Touch-Slop ~10 px vor Long-Press-Ende | Pointer-DnD | Zu empfindlich/träge; Konstante anpassbar |
| A3 | `insertBefore` eines fokussierten Knotens blurt in Chromium | Tastatur | Refokus ist dann harmlos |
| A4 | CDP `Input.dispatchTouchEvent` löst Pointer-Events (touch) aus und deckt Long-Press ab | Playwright | Fallback: synthetische `PointerEvent`s per `page.evaluate` |
| A5 | iOS-Safari-Eigenheiten (Callout, Selektion) werden durch CSS-Resets abgedeckt | Pitfalls | Nur manuell prüfbar |

## Open Questions (RESOLVED)

1. **Bleibt der Detail-Dialog nach „Verschieben nach …“ offen?** RESOLVED: Ja, Dialog bleibt offen, Ansicht zeigt neue Spalte, Fokus zurück auf den Verschieben-Button; Ansage „abgelegt“-Text.
2. **Eigene Re-Renders während Zug?** RESOLVED: `moveLock` + Dirty-Flag im Controller, ein Nachlauf-`rerender()`.
3. **Menü-Architektur (ein Menü je Karte vs. gemeinsam)?** RESOLVED: ein gemeinsames dynamisches Popover-Menü, Trigger per Klickhandler.
4. **Undo-Ziel bei veränderten Nachbarn?** RESOLVED: Fallback auf vorhandenen Nachbarn bzw. Spaltenende, ohne `version`.
5. **Spalten-DnD?** RESOLVED: nein (Phase 6 per Menü).
6. **Ansage-Entprellung vs. Endmeldungen?** RESOLVED: Bewegungen debounced, Endmeldungen sofort und verwerfen ausstehende Debounce.
7. **Cross-Tab-Änderung während Zug?** RESOLVED: Dirty-Flag; Nachlauf-Render nach Ende; Greifmodus-Karte weg = Abbruch mit Ansage.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | Tests | ✓ | >=24 (engines) | — |
| Playwright + msedge | E2E | ✓ (vorhandene Specs) | 1.66.1 | — |
| Firefox/WebKit | Cross-Browser | optional (`ALL_BROWSERS=1`) | — | manuell |
| NVDA/VoiceOver, Touchgerät | Screenreader/Touch | ✗ | — | Morgen-Checkliste (manuell) |

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | node:test (Unit), @playwright/test 1.66.1 (E2E, Projekt edge) |
| Config file | `playwright.config.js`; Unit ohne Config |
| Quick run command | `npm run test:unit` |
| Full suite command | `npm test` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| BRD-04 | computeTarget, Index-Clamp, neighborIds | unit | `node --test test/unit/move-logic.test.mjs` | ❌ Wave 0 |
| BRD-04 | Maus-Drag >=5px, Klick öffnet Dialog, Esc/Abbruch, Persistenz nach Reload | e2e | `npx playwright test test/e2e/dnd.spec.js` | ❌ Wave 0 |
| BRD-04 | Touch-Long-Press 300 ms (CDP), Auto-Scroll | e2e | `npx playwright test test/e2e/dnd.spec.js -g touch` | ❌ Wave 0 |
| BRD-05 | Leertaste/Pfeile/Enter/Esc, Fokus sichtbar, Ansagetexte DE/EN, Entprellung | e2e | `npx playwright test test/e2e/dnd-keyboard.spec.js` | ❌ Wave 0 |
| BRD-05 | stepPosition (Ränder, Home/End, Spaltenwechsel) | unit | `node --test test/unit/move-logic.test.mjs` | ❌ Wave 0 |
| BRD-06 | Menü Karte + Dialog, aria-disabled, Fokus zurück, Toast Undo | e2e | `npx playwright test test/e2e/move-menu.spec.js` | ❌ Wave 0 |
| BRD-04/06 | Rollback bei Repo-Fehler, reduced motion (kein startViewTransition) | e2e | `npx playwright test test/e2e/dnd.spec.js -g "rollback|reduced"` | ❌ Wave 0 |
| alle | i18n-Parität, svg-safety (4 Icons), Kontrastpaare, axe (Menü offen, Karte aufgenommen, 320/1280, DE/EN) | unit/e2e | `npm run test:fast`, `npx playwright test test/e2e/a11y.spec.js` | ✅ erweitern |

### Sampling Rate
- Pro Task-Commit: `npm run test:unit` (+ betroffene Spec)
- Pro Wave: `npm test`
- Phase-Gate: `npm test` grün vor `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `test/unit/move-logic.test.mjs`
- [ ] `test/e2e/dnd.spec.js`, `dnd-keyboard.spec.js`, `move-menu.spec.js`
- [ ] Helper `dragCard`/`seedBoard` in `test/e2e/helpers.js`

## Security Domain (ASVS L1)

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2/V3 Auth/Session | nein (unverändert) | — |
| V4 Access Control | nein (lokale Daten, Gast/Konto-Gateway unverändert) | — |
| V5 Input Validation | ja | Repository validiert IDs (`isUuid`), `moveTask` wirft `ValidationError`/`NotFoundError`; DOM-IDs vor Selektor-Bau per `/^[\w-]+$/` prüfen |
| V6 Kryptographie | nein | — |
| V14 Config/CSP | ja | CSP `style-src 'self'`: nur `style.setProperty`, keine Inline-Styles/Handler |

| Pattern | STRIDE | Mitigation |
|---------|--------|------------|
| XSS über Task-Titel in Ansage/Toast/Ghost | Tampering | nur `textContent`/`h()`-Text, nie `innerHTML`; Ghost per `cloneNode` |
| Manipulierte `data-task-id` (DevTools) | Tampering | `moveTask` prüft UUID/Existenz; Fehler -> Rollback + Toast |
| Datei-Drop/OS-Drag als Eingabe | Tampering | keine Dropzone, `draggable=false` |
| Selektor-Injection über IDs | Tampering | ID-Regex vor `querySelector` |
| Duplikat-IDs im Ghost (A11y/Integrität) | — | `id` im Klon entfernen |

## Project Constraints (from CLAUDE.md)
Vanilla HTML/CSS/ES-Module, keine Laufzeit-Abhängigkeiten, kein Framework; WCAG 2.2 AA (2.5.7, 2.5.8 >= 24 px, 2.4.11); INP < 200 ms; DSGVO (keine Drittanbieter-Requests); i18n DE/EN eigene Lösung mit Key-Parität-Test; JSDoc + `// @ts-check`; Ausgaben auf Deutsch; Änderungen nur über GSD-Workflow.

## Sources
### Primary (HIGH)
- Codebasis: `src/board/{controller,render}.js`, `src/data/repository.js` (moveTask), `src/ui/{announcer,menu,toast}.js`, `board.html` (CSP), `playwright.config.js`, `styles/components/board.css`
- `05-CONTEXT.md`, `05-UI-SPEC.md`, `CLAUDE.md`
### Tertiary (LOW, nicht in dieser Sitzung per Web verifiziert)
- Browserverhalten Touch/Pointer-Capture/Fokus nach DOM-Move (siehe A1-A5)

## Metadata
**Confidence:** Stack HIGH (keine neuen Pakete), Architektur HIGH (an Code verifiziert), Browser-Touch-Details MEDIUM-LOW (manuelle Geräteprüfung).
**Research date:** 2026-12-23 · **Valid until:** 30 Tage
