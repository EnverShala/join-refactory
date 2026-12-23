---
phase: 04-board-tasks-detail
fixed_at: 2026-12-23T22:00:00Z
review_path: .planning/phases/04-board-tasks-detail/04-REVIEW.md
iteration: 2
findings_in_scope: 9
fixed: 9
skipped: 0
status: all_fixed
---

# Phase 4: Bericht zu den Code-Review-Fixes

**Behoben am:** 2026-12-23
**Quell-Review:** .planning/phases/04-board-tasks-detail/04-REVIEW.md
**Iteration:** 1

**Zusammenfassung:**
- Befunde im Umfang (Critical + Warning): 9
- Behoben: 3
- Übersprungen: 6 (Kontextlimit erreicht, nicht inhaltlich abgelehnt)

## Behobene Befunde

### CR-01: Undo eines älteren Lösch-Toasts macht die Löschung des falschen Tasks rückgängig

**Geänderte Dateien:** `src/task/delete-queue.js`, `src/task/dialog.js`, `test/unit/delete-queue.test.mjs`
**Commit:** daca168
**Umgesetzter Fix:** `undo(expectedId)` stellt nur dann etwas wieder her, wenn genau dieser Task noch aussteht. Der Toast übergibt dafür `task.id`. Ein älterer Toast bewirkt also nichts mehr. Ein Unit-Test deckt den Fall ab. Status: behoben, menschliche Prüfung nötig (Logikfehler). Offen ist noch, ob der ältere Toast beim nächsten Löschen zusätzlich geschlossen werden soll (siehe MORNING-CHECKS).

### CR-02: Lightbox sammelt bei jedem Öffnen Keydown-Listener an und lässt Object-URLs leaken

**Geänderte Dateien:** `src/task/lightbox.js`
**Commit:** 8f0881d
**Umgesetzter Fix:** Der Keydown-Listener wird mit einem `AbortController`-Signal registriert. Beim `close` ruft der Code `ac.abort()` auf, bevor `scope.revokeAll()` läuft.

### WR-01: Ein fehlgeschlagener Commit in `schedule()` bricht die neue Löschung ab

**Geänderte Dateien:** `src/task/delete-queue.js`, `src/task/dialog.js`, `test/unit/delete-queue.test.mjs`, `.planning/MORNING-CHECKS.md`
**Commit:** 98bfada
**Umgesetzter Fix:** `schedule()` merkt die neue Löschung auch dann vor, wenn der Commit der vorherigen scheitert, und wirft den Fehler erst danach weiter. `deleteTask` fängt ihn mit `reportStorageError` ab, sodass keine unbehandelte Rejection mehr entsteht. Ein Unit-Test deckt den Fall ab. Status: behoben, menschliche Prüfung nötig.

## Übersprungene Befunde

Alle folgenden Befunde wurden übersprungen, weil das Kontextbudget der Fixer-Sitzung erschöpft war. Inhaltlich wurde keiner abgelehnt. Sie stehen in `.planning/MORNING-CHECKS.md` und sollten mit einem neuen Lauf von `/gsd:code-review 04 --fix` bearbeitet werden.

### WR-02: Der Pixel-Check läuft erst nach der vollständigen Dekodierung
**Datei:** `src/task/image-pipeline.js:76-83`
**Grund:** übersprungen, Kontextlimit
**Ursprünglicher Befund:** `createImageBitmap` dekodiert das Bild vollständig, bevor `MAX_PIXELS` geprüft wird (Dekompressionsbombe).

### WR-03: Parallele Datei-Auswahlen umgehen `MAX_IMAGES`
**Datei:** `src/task/attachments.js:167-198`
**Grund:** übersprungen, Kontextlimit
**Ursprünglicher Befund:** Zwei gleichzeitig laufende `addFiles`-Batches passieren beide die Prüfung, sodass mehr als 10 Anhänge möglich sind.

### WR-04: Die Fehlermeldung zum Speichern zeigt UUIDs statt Dateinamen
**Datei:** `src/task/attachments.js:210-212`
**Grund:** übersprungen, Kontextlimit
**Ursprünglicher Befund:** `failed.push(rid)` liefert UUIDs an die Fehlermeldung, und `removedIds` wird nicht bereinigt.

### WR-05: Browser-Zurück schließt einen geänderten Dialog ohne Nachfrage
**Datei:** `src/task/dialog.js:143-148`
**Grund:** übersprungen, Kontextlimit
**Ursprünglicher Befund:** `syncFromUrl()` prüft `dirty()` nicht, dadurch gehen ungespeicherte Eingaben verloren.

### WR-06: Unbehandelte Rejections in Event-Handlern
**Datei:** `src/task/dialog.js:233, 277, 286, 291-298`
**Grund:** übersprungen, Kontextlimit
**Ursprünglicher Befund:** Bei `board.rerender()`, `openTask`, `openCreate` und `syncFromUrl` fehlt ein `.catch`. In `openTask` fehlt die Prüfung auf `null`.

### WR-07: Ein `quick-add`-Submit nach dem Re-Render läuft auf dem alten Formular
**Datei:** `src/board/controller.js:36-42, 105-120`
**Grund:** übersprungen, Kontextlimit
**Ursprünglicher Befund:** Das `busy`-Flag hängt pro Formular-Closure. Nach einem Re-Render sind dadurch doppelte Tasks möglich.

---

_Behoben: 2026-12-23_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_

## Iteration 2 (2026-12-23)

Alle restlichen Befunde WR-02 bis WR-07 sind behoben. Gesamtstand: 9 von 9 behoben, 0 übersprungen.

### WR-02: Pixel-Check erst nach der vollständigen Dekodierung

**Geänderte Dateien:** `src/task/image-pipeline.js`, `test/unit/image-pipeline.test.mjs`
**Commit:** 244b5c6
**Umgesetzter Fix:** Neue Funktion `readImageSize()` liest Breite und Höhe aus dem Header (PNG IHDR, GIF, WebP VP8/VP8L/VP8X, JPEG SOFn, bis 256 KB wegen EXIF). `processImage` lehnt Bilder über `MAX_PIXELS` vor `createImageBitmap` ab. Der Check danach bleibt als Rückfallebene. Unit-Test deckt alle Formate ab.

### WR-03: Parallele Datei-Auswahlen umgehen `MAX_IMAGES`

**Geänderte Dateien:** `src/task/attachments.js`
**Commit:** e5883fe (zusammen mit WR-04, gleiche Datei)
**Umgesetzter Fix:** Die Batches laufen nacheinander über eine Promise-Kette. Direkt vor `items.push` wird das Limit nach dem `await` erneut geprüft. Status: behoben, menschliche Prüfung nötig (Nebenläufigkeit).

### WR-04: Fehlermeldung zeigt UUIDs statt Dateinamen

**Geänderte Dateien:** `src/task/attachments.js`
**Commit:** e5883fe
**Umgesetzter Fix:** `removed` führt `{ id, name }`. Fehlschläge melden den Namen, erfolgreich gelöschte Einträge werden aus der Liste entfernt.

### WR-05: Browser-Zurück schließt geänderten Dialog ohne Nachfrage

**Geänderte Dateien:** `src/task/dialog.js`
**Commit:** e836412 (zusammen mit WR-06, gleiche Datei)
**Umgesetzter Fix:** `show()` merkt sich die Dialog-URL. Ist der Dialog bei `popstate` geändert, stellt `syncFromUrl` die URL per `pushState` wieder her und zeigt `askDiscard()`. Status: behoben, menschliche Prüfung nötig (Zustandslogik, manuell mit Zurück-Taste testen).

### WR-06: Unbehandelte Rejections in Event-Handlern

**Geänderte Dateien:** `src/task/dialog.js`
**Commit:** e836412
**Umgesetzter Fix:** `.catch(reportStorageError)` an `board.rerender()` (Subtask), `openTask`, `openCreate` und `syncFromUrl`. `openTask` prüft `if (!task)` und zeigt dann `task.notFound`.

### WR-07: Quick-Add-Submit nach Re-Render auf altem Formular

**Geänderte Dateien:** `src/board/controller.js`
**Commit:** 6484b65
**Umgesetzter Fix:** Der Busy-Zustand liegt in `quickBusy` (Set pro Spalte) auf Controller-Ebene. Ein während des Submits neu gerendertes Formular startet `readOnly` und `aria-busy`. Status: behoben, menschliche Prüfung nötig.

---

_Fixed: 2026-12-23_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 2_
