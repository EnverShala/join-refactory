---
phase: 05-drag-drop-und-tastatur-verschieben
fixed_at: 2026-12-23T02:25:00Z
review_path: .planning/phases/05-drag-drop-und-tastatur-verschieben/05-REVIEW.md
iteration: 1
findings_in_scope: 9
fixed: 9
skipped: 0
status: all_fixed
---

# Phase 5: Bericht zu den Code-Review-Fixes

**Behoben am:** 2026-12-23
**Quelle:** .planning/phases/05-drag-drop-und-tastatur-verschieben/05-REVIEW.md
**Iteration:** 1
**Umfang:** Critical + Warning (IN-01 bis IN-04 nicht im Umfang)

**Zusammenfassung:**
- Befunde im Umfang: 9
- Behoben: 9 (WR-02 und WR-07 brauchen zusätzlich eine menschliche Prüfung, siehe MORNING-CHECKS)
- Übersprungen: 0
- `npm test` ist vollständig grün (Lint, Kontrast, Abhängigkeiten, 332 Unit-Tests, 360 E2E-Tests).

## Behobene Befunde

### CR-01: Stale `<li>` nach Re-Render während Grab oder Pending

**Dateien:** `src/board/keyboard-move.js`, `src/board/dnd.js`, `src/board/move.js`, `test/e2e/dnd-keyboard.spec.js`
**Commit:** 27f86ba
**Status:** fixed: requires human verification (Nebenläufigkeitslogik)
**Änderung:**
- `pickUp()` bricht ab, wenn `mover.isBusy()` gilt, also auch während eines laufenden `applyMove`.
- Neues `ensureLive()` in `step`, `drop` und `cancel`: Ein abgehängter Grab wird auf die frische Karte umgehängt. Gibt es die Karte nicht mehr, wird der Grab beendet.
- `startDrag()` löst die Karte nach der Pending-Phase neu auf und bricht ab, wenn keine Karte gefunden wird oder ein Move läuft.
- Undo startet nicht parallel (`isBusy()`) und hat ein `.catch`.

Der Regressionstest schlägt ohne den Fix fehl und läuft mit dem Fix durch.

### WR-01: Aufgeschobene Spalten-, Label- und Kontaktänderungen laden nicht neu

**Dateien:** `src/board/move.js`, `src/board/controller.js`, `test/e2e/move-service.spec.js`
**Commit:** fd8fc91
**Änderung:** `shouldDefer` merkt sich jetzt `needsLoad`, sobald die Entity nicht `tasks` ist. `flushDirty` ruft dann `reload()` (= `load()`) auf statt `rerender()`. Der Controller übergibt `reload` an `createMover`. Der Test schlägt ohne den Fix fehl.

### WR-02: Long-Press hängt von einem spät registrierten non-passive `touchmove` ab

**Dateien:** `src/board/dnd.js`
**Commit:** ff2d800
**Status:** fixed: requires human verification (echtes Gerät)
**Änderung:** Der `touchmove`-Blocker hängt jetzt dauerhaft non-passive am Board und ruft `preventDefault()` nur in der Phase `dragging` auf. Die dynamische Registrierung am Dokument entfällt. Ein Test auf echtem Android- und iOS-Gerät steht in MORNING-CHECKS.

### WR-03: Gehaltene Leertaste nimmt auf und legt sofort wieder ab

**Dateien:** `src/board/keyboard-move.js`, `test/e2e/dnd-keyboard.spec.js`
**Commit:** 04b8934
**Änderung:** Steht `e.repeat` auf Leertaste oder Enter, folgt nur `preventDefault()` und ein Return. Der Test schlägt ohne den Fix fehl.

### WR-04: Manuelles Scrollen während des Drags lässt die Trefferberechnung veralten

**Dateien:** `src/board/dnd.js`
**Commit:** b67361c
**Änderung:** Ein `scroll`-Listener (capture, passive) am Dokument setzt `s.dirty = true`. Er wird in `attach()` registriert und in `detach()` wieder entfernt. Einen eigenen Test gibt es nicht, die bestehenden DnD-Tests laufen grün.

### WR-05: Unbehandelte Promise-Rejections auf den Move-Pfaden

**Dateien:** `src/board/move.js`, `src/board/keyboard-move.js`, `src/board/dnd.js`
**Commit:** 9f1cca5
**Änderung:** Im catch-Zweig steht jetzt `await rerender().catch(console.error)`. Alle nicht awaiteten `drop(...)`-Aufrufe (Tastatur und Zeiger) haben ein `.catch`. Undo war schon mit CR-01 abgesichert.

### WR-06: Verschieben aus dem Detail-Dialog tut stillschweigend nichts

**Dateien:** `src/board/move-menu.js`, `src/i18n/de.js`, `src/i18n/en.js`, `test/e2e/move-menu.spec.js`
**Commit:** f6d7e2f
**Änderung:** Fehlt die Karte im Board-DOM, sagt `open()` jetzt `move.notOnBoard` an (DE und EN). Bestimmt wird die Spalte weiterhin aus dem DOM. Ob archivierte Aufgaben verschiebbar sein sollen, muss noch entschieden werden (MORNING-CHECKS).

### WR-07: Fehler- und Erfolgsmeldungen werden doppelt angesagt

**Dateien:** `src/board/move.js`, `test/e2e/move-service.spec.js`
**Commit:** c8e664d
**Status:** fixed: requires human verification (teilweise)
**Änderung:** Fehler werden nur noch über den Toast gemeldet, der selbst eine Live-Region ist. Die Doppelansage `move.dropped` plus Toast beim Spaltenwechsel bleibt vorerst bestehen, weil die Positionsangabe nur im Announcer steht. Ob die beiden Ansagen sich gegenseitig abschneiden, muss mit NVDA oder VoiceOver geprüft und dann entschieden werden (MORNING-CHECKS).

### WR-08: Verschieben-Menü bleibt offen, wenn der Fokus per Tab herauswandert

**Dateien:** `src/board/move-menu.js`, `test/e2e/move-menu.spec.js`
**Commit:** e5d1396
**Änderung:** Tab im Menü schließt das Popover und fokussiert den Auslöser. Die Standard-Tab-Aktion läuft von dort weiter. Zusätzlich schließt ein `focusout`-Handler das Menü, wenn der Fokus außerhalb landet (`relatedTarget`). Der Test prüft, dass das Menü verborgen ist, `aria-expanded="false"` gesetzt ist und der Fokus nicht verloren geht.

---

_Behoben: 2026-12-23_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
