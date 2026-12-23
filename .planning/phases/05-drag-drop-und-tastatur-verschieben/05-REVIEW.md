---
phase: 05-drag-drop-und-tastatur-verschieben
reviewed: 2026-12-23T00:00:00Z
depth: standard
files_reviewed: 19
files_reviewed_list:
  - board.html
  - src/board/controller.js
  - src/board/dnd.js
  - src/board/keyboard-move.js
  - src/board/move-logic.js
  - src/board/move-menu.js
  - src/board/move.js
  - src/board/render.js
  - src/i18n/de.js
  - src/i18n/en.js
  - src/pages/board.js
  - src/task/dialog.js
  - src/ui/announcer.js
  - styles/components/dnd.css
  - styles/components/card.css
  - styles/components/board.css
  - styles/10-tokens.css
  - test/e2e/dnd.spec.js
  - test/unit/move-logic.test.mjs
findings:
  critical: 1
  warning: 8
  info: 4
  total: 13
status: issues_found
---

# Phase 5: Code-Review-Bericht

**Geprüft:** 2026-12-23
**Tiefe:** standard
**Dateien:** 19
**Status:** issues_found

## Zusammenfassung

Geprüft wurden der Verschiebe-Service (`move.js`), Zeiger-DnD (`dnd.js`), Tastatur-Verschieben, das Verschieben-Menü, die Controller-Anbindung und das zugehörige CSS. XSS ist sauber gelöst: kein `innerHTML`, Texte nur über `h()`/`textContent`, und IDs werden vor Selektoren geprüft. Die Listener-Hygiene in `dnd.js` (attach/detach, teardown) ist in Ordnung. Das Hauptproblem ist die Nebenläufigkeit. Gegen fremde Re-Renders ist nur der Zeitraum `startDrag`…`endGesture` geschützt. Die Pending-Phase beim Zeiger, das Aufnehmen per Tastatur während eines laufenden `applyMove` und Undo-Klicks sind es nicht. Dann arbeiten die Module mit einem abgehängten (stale) `<li>`. Die Folgen sind doppelte Karten im DOM und Ablagen an der falschen Position. Dazu gehen aufgeschobene Spalten-, Label- und Kontaktänderungen verloren.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: Stale `<li>` nach Re-Render während Grab oder Pending: doppelte Karte und falsche Ablageposition

**Datei:** `src/board/keyboard-move.js:32-40, 106-110`, `src/board/dnd.js:116-121, 273-287`, `src/board/move.js:160-165`
**Problem:** `pickUp()` prüft nicht, ob noch ein `applyMove` läuft (`ownWrites > 0`). Szenario: Leertaste (Ablegen), dann sofort wieder Leertaste. Das Repo-Await bzw. `finishVt()` dauert so lange wie die View Transition, und während dieser Zeit wird die *alte* Karte aufgenommen. `applyMove` ruft danach `rerender([...])` auf, ersetzt die Spalten und fokussiert den *frischen* Link. `grab.li` und `grab.link` zeigen jetzt auf abgehängte Knoten. Beim nächsten Pfeil führt `step()` → `placeCard(grab.li, …)` den alten `li` zurück in die Live-Liste ein. Damit stehen zwei `li[data-task-id=X]` im DOM. `whereIs()` nutzt `cardIds(colId).indexOf(taskId)` und liefert die *erste* Fundstelle, also oft die frische Karte statt der bewegten. Gespeichert wird dann ein falscher Index (Datenintegrität).
Dasselbe Muster gibt es beim Zeiger. `beginGesture()` läuft erst in `startDrag()`. Während der Pending-Phase (300 ms Long-Press bzw. < 5 px Maus) wird ein Re-Render aus einem anderen Tab oder durch Undo nicht aufgeschoben. `startDrag` arbeitet dann mit einem abgehängten `s.li`, `measure()` zählt die Live-Kopie der gezogenen Karte als fremde Karte (Off-by-one), und `cancel()` → `placeCard(st.li, …)` fügt das Duplikat ein. Auch der Undo-Callback (`move.js:160`) startet `applyMove` ohne `isBusy()`-Prüfung parallel zu einem laufenden Drop.
**Fix:**
```js
// keyboard-move.js – pickUp
if (mover.isBusy()) return;            // auch ownWrites blockieren
// dnd.js – Geste schon bei pointerdown reservieren ODER in startDrag neu auflösen:
const li = s.li.isConnected ? s.li : board.querySelector(`li[data-task-id="${s.li.dataset.taskId}"]`);
if (!li) return teardown();
// move.js – Undo
onAction: () => { if (isBusy()) return; … applyMove(...).catch(console.error); }
// zusätzlich in step()/drop(): if (!grab.li.isConnected) { cancel(); return; }
```

## Warnings

### WR-01: Aufgeschobene Spalten-, Label- und Kontaktänderungen lösen nur `rerender()` aus, nicht `load()`

**Datei:** `src/board/move.js:76-91`, `src/board/controller.js:193`
**Problem:** `shouldDefer()` merkt sich nur `dirty = true`, und zwar ohne Entity. `flushDirty()` ruft danach `rerender()` auf. Der Controller würde bei `columns`/`labels`/`contacts` aber `load()` aufrufen, also `columns` und die Lookups neu laden. Wird während einer Geste in einem anderen Tab eine Spalte gelöscht, umbenannt oder angelegt, bleibt `columns` veraltet. Die Folgen sind ein Geister-Rendering der gelöschten Spalte, eine fehlende neue Spalte und alte Label-Namen. Ein späterer Move in die gelöschte Spalte endet mit NotFound und Fehler-Toast.
**Fix:** In `shouldDefer` die Art merken (`needsLoad ||= entity !== 'tasks'`) und in `flushDirty` dann `reload()` (`load`) statt `rerender()` aufrufen. Dafür `load` als Callback an `createMover` übergeben.

### WR-02: Long-Press-Drag hängt auf echten Touch-Geräten von einem spät registrierten non-passive `touchmove` ab

**Datei:** `src/board/dnd.js:149-152`, `styles/components/card.css:118`, `styles/components/dnd.css:43-46`
**Problem:** `.card-task { touch-action: pan-x pan-y }` erlaubt dem Browser zu scrollen. `touch-action` wird bei `pointerdown` festgelegt, deshalb hat `.board.is-dragging { touch-action: none }` mitten in der Geste keine Wirkung. Der `touchmove`-Listener (`passive: false`) wird erst *nach* `touchstart` am Dokument registriert. Chromium entscheidet anhand der Handler-Regionen beim Touchstart, ob die Sequenz blockierend ist. Danach sind `touchmove`-Events oft `cancelable === false`, der Browser scrollt los und feuert `pointercancel` → `cancel()`. Der CDP-Test (`dnd.spec.js:168`) läuft an der Compositor-Entscheidung vorbei und belegt das reale Verhalten nicht.
**Fix:** Einen non-passive `touchstart`/`touchmove`-Listener dauerhaft auf `board` registrieren. Er ruft nur in `phase === 'dragging'` `preventDefault()` auf. Zusätzlich auf einem echten Android- und iOS-Gerät prüfen (MORNING-CHECK).

### WR-03: Gehaltene Leertaste nimmt auf und legt sofort wieder ab (Auto-Repeat)

**Datei:** `src/board/keyboard-move.js:106-118`
**Problem:** `e.repeat` wird nicht geprüft. Hält man die Leertaste etwas länger, löst der erste Keydown `pickUp` aus und der Repeat `drop('link')`. Danach folgen weitere Repeats: wieder aufnehmen, wieder ablegen. Das erzeugt Ansagen-Spam und Repo-Writes. Bei Enter gilt dasselbe.
**Fix:** `if (e.repeat && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); return; }` vor der Verzweigung einfügen.

### WR-04: Manuelles Scrollen während des Drags lässt die Trefferberechnung veralten

**Datei:** `src/board/dnd.js:98, 105`
**Problem:** `s.dirty` wird nur durch `autoScroll()` und `placePlaceholder()` gesetzt. Scrollt die Nutzerin per Mausrad, Trackpad oder horizontalem Shift-Rad, gelten die Viewport-Koordinaten in `s.cols`/`mids` nicht mehr. Der Platzhalter landet dann an der falschen Position, und abgelegt wird an der falschen Stelle.
**Fix:** Während `dragging` einen `scroll`-Listener (capture, passive) auf `doc` anlegen, der `s.dirty = true` setzt, und ihn in `detach()` wieder entfernen.

### WR-05: Unbehandelte Promise-Rejections auf den Move-Pfaden

**Datei:** `src/board/move.js:138, 164`, `src/board/keyboard-move.js:118, 124, 132`
**Problem:** `await rerender()` im catch-Zweig kann selbst werfen (z. B. Storage geschlossen). Dann verlässt der Fehler `applyMove`, ohne dass Toast, Ansage oder Fokus ausgeführt werden. Die Aufrufer `drop('link')`/`drop('keep')` und der Undo-`applyMove(...)` werden nicht awaited bzw. ohne `.catch` gestartet. Das ergibt eine unhandled rejection und keinen Hinweis für die Nutzerin.
**Fix:** Im catch `await rerender().catch(console.error)` verwenden. Die Aufrufe `drop(...)` und Undo mit `.catch((e) => console.error(e))` absichern.

### WR-06: Verschieben aus dem Detail-Dialog tut stillschweigend nichts, wenn die Karte nicht im Board-DOM steht

**Datei:** `src/board/move-menu.js:163-164`, `src/task/dialog.js:287-292`
**Problem:** `open()` sucht die Karte über `board.querySelector`. Fehlt sie dort (archivierte Aufgabe, Karte in der Delete-Queue versteckt, Board noch nicht fertig gerendert), kehrt `open()` ohne Rückmeldung zurück. Der Button „Verschieben nach …“ ist dann wirkungslos, und es gibt keine Ansage.
**Fix:** Die Spalte aus `state.columnId` bzw. dem Repo bestimmen, statt sie aus dem DOM zu lesen. Alternativ den Button ausblenden, wenn keine Karte gerendert ist, oder per `announce` einen Hinweis geben.

### WR-07: Fehler- und Erfolgsmeldungen werden doppelt angesagt

**Datei:** `src/board/move.js:139-140, 153-158`, `board.html:83-84`
**Problem:** `#toasts` ist bereits `role="status" aria-live="polite"`. Bei einem Fehler wird `move.error` per Toast *und* per `announce` ausgegeben, Screenreader lesen den langen Satz also zweimal. Beim spaltenübergreifenden Drop folgen `move.dropped` und `move.toast` direkt aufeinander, was redundant ist und die Ansage kappen kann.
**Fix:** Beim Fehler nur einen Kanal nutzen (Toast). Beim Drop die Toast-Ansage unterdrücken oder den Toast-Text so kürzen, dass er nicht dupliziert.

### WR-08: Verschieben-Menü bleibt offen, wenn der Fokus per Tab herauswandert

**Datei:** `src/board/move-menu.js:194-206`
**Problem:** `role="menu"` verlangt nach APG, dass Tab das Menü schließt. Ein `popover="auto"` schließt sich nur bei Light-Dismiss per Klick oder bei Esc. Nach Tab bleibt das Menü sichtbar über dem Inhalt, `aria-expanded="true"` bleibt am Trigger stehen, und das Menü kann den Fokus verdecken (WCAG 2.4.11).
**Fix:** Im Keydown `if (e.key === 'Tab') { menu.hidePopover(); return; }` ergänzen, oder einen `focusout`-Handler anlegen, der schließt, wenn `relatedTarget` außerhalb des Menüs liegt.

## Info

### IN-01: `moveTask` ohne `version`, also Last-Write-Wins

**Datei:** `src/board/move.js:134`
**Problem:** Gegen gleichzeitige Moves aus einem anderen Tab gibt es keinen Konfliktschutz. Die DOM-Nachbarn können während einer Geste veraltet sein, weil Remote-Änderungen aufgeschoben werden. Andere Felder gehen nicht verloren, weil `moveTask` frisch liest.
**Fix:** Für v2 (HTTP) die `version` aus dem gerenderten Task mitgeben und auf `ConflictError` mit gezielter Meldung reagieren.

### IN-02: Ungeprüfte Spalten-ID im Selektor

**Datei:** `src/board/dnd.js:50`
**Problem:** `placePlaceholder` interpoliert `target.columnId` ohne `ID_RE`, anders als `move.js` und `move-menu.js`. Der Wert stammt aus dem DOM, das ist heute unkritisch, aber inkonsistent.
**Fix:** Denselben `ID_RE`-Guard bzw. `CSS.escape()` verwenden.

### IN-03: Fokusverlust des Fensters bestätigt einen Tastatur-Grab

**Datei:** `src/board/keyboard-move.js:128-133`
**Problem:** Mit Alt-Tab oder einem Klick ins Adressfeld kommt `focusout` mit `relatedTarget === null`, und `drop('keep')` schreibt die Position fest. Der Zeiger-Pfad bricht in diesem Fall dagegen ab (`window.blur` → `cancel`). Das ist inkonsistent und für D-03 nicht spezifiziert.
**Fix:** Bei `relatedTarget === null` und `!document.hasFocus()` `cancel()` statt `drop()` aufrufen, oder die Entscheidung in CONTEXT dokumentieren.

### IN-04: Ghost verschwindet vor der View Transition, die Karte springt zurück

**Datei:** `src/board/dnd.js:206-210`, `src/board/move.js:120-123`
**Problem:** `teardown()` entfernt Ghost und Platzhalter und blendet `li` am Ursprung wieder ein, bevor `applyMove` animiert. Sichtbar springt die Karte erst zurück und gleitet dann zum Ziel. Zudem verzögert `await vt.finished` vor dem `rerender` Fokus und Ansage um die volle Animationsdauer. Das vergrößert auch das Zeitfenster für CR-01.
**Fix:** Den `li` vor dem Teardown an die Platzhalterposition setzen (`placeCard` ohne VT). Danach nur noch rerendern, ohne auf `vt.finished` zu warten.

---

_Reviewed: 2026-12-23_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
