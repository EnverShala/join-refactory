# Phase 4: Board, Tasks & Detail – Context

**Gathered:** 2026-12-22 (Smart Discuss, alle Empfehlungen angenommen)
**Status:** Ready for planning

<domain>
## Phase Boundary

Kanban-Board mit Spalten und Karten, Task anlegen, ansehen, bearbeiten und löschen, Subtasks, Zuweisung an Kontakte, Labels, Priorität, Fälligkeit, Bildanhänge, Archiv und Quick-Add.
Anforderungen: BRD-01, BRD-02, BRD-03, BRD-07, BRD-08, BRD-09, TSK-01 bis TSK-07.
Nicht Teil dieser Phase: Drag & Drop und Tastatur-Verschieben (Phase 5), Spalten- und Labelverwaltung, Filter und Command Palette (Phase 6).
</domain>

<decisions>
## Implementation Decisions

### Anlegen, Detail, Bearbeiten
- **D-01:** Ein Task wird in einem `<dialog>` angelegt, das von überall erreichbar ist (Nav-Eintrag „Task hinzufügen“, Deep-Link `?new=1`, optional `?new=1&column=<id>`). Keine eigene Seite `/add-task`.
- **D-02:** Detail und Bearbeiten teilen sich einen Dialog (`/board?task=<id>`). „Bearbeiten“ schaltet in den Formularmodus. Schließen entfernt den Query-Parameter (`history.replaceState`), Zurück schließt den Dialog.
- **D-03:** Formularfelder: Titel (Pflicht), Beschreibung, Fälligkeit, Priorität (Dringend, Mittel, Niedrig mit Icon und Text), Zuweisung (Mehrfachauswahl Kontakte mit Avatar), Labels, Subtasks (hinzufügen, bearbeiten, abhaken, löschen), Anhänge.

### Board
- **D-04:** Desktop: Spalten nebeneinander. Mobile: Spalten horizontal wischbar mit `scroll-snap`, Spaltenkopf mit Anzahl.
- **D-05:** Karten zeigen Labels, Titel, gekürzte Beschreibung, Subtask-Fortschritt (x/y mit Balken), Avatare (max. 3 + „+n“), Prioritäts-Icon und Fälligkeits-Badge.
- **D-06:** Fälligkeits-Badge: „Überfällig“, „Heute“, „Bald“ (≤ 2 Tage), jeweils mit Icon und Text, nie nur Farbe. Datum per `Intl.DateTimeFormat` bzw. `RelativeTimeFormat`.
- **D-07:** Quick-Add: „+“ im Spaltenkopf öffnet ein Eingabefeld am Spaltenende. Enter legt einen Task (nur mit Titel) an, das Feld bleibt für den nächsten offen, Esc schließt. Das Anlegen wird angesagt (announcer).

### Labels und Kategorien
- **D-08:** Die Kategorien des Originals (User Story, Technical Task) werden zu Standard-Labels: Feature, Bug, Technik, Design (i18n). Die Verwaltung folgt in Phase 6. Hier werden Labels nur zugewiesen.

### Anhänge
- **D-09:** Nur Bilder (JPEG, PNG, WebP, GIF als Standbild). Neu kodieren per Canvas bzw. `createImageBitmap` und Export als WebP oder JPEG. Dadurch entfallen EXIF/GPS automatisch. Max. 2000 px Kantenlänge, Eingabe max. 5 MB pro Datei, max. 10 Bilder pro Task. Speicherung als Blob über das Repository.
- **D-10:** Anzeige als Thumbnails im Detail. Klick öffnet die Lightbox (`<dialog>`, Pfeiltasten, Esc) mit Download und Löschen. `URL.createObjectURL` aufräumen (`revokeObjectURL`).

### Löschen und Archiv
- **D-11:** Löschen blendet sofort aus und zeigt einen Undo-Toast. Endgültig gelöscht wird erst, wenn der Toast schließt bzw. verfällt. Beim Verlassen der Seite wird sofort festgeschrieben.
- **D-12:** Archiv: „Archivieren“ für Tasks in der Erledigt-Spalte plus „Alle Erledigten archivieren“ im Spaltenmenü. Die Archiv-Ansicht (Dialog oder `/board?archive=1`) bietet Wiederherstellen und endgültiges Löschen.

### Claude's Discretion
- Exakte Kartengestaltung im Tiefsee-Stil, Ladezustände, Leerzustände je Spalte.
- Dateiaufteilung (z. B. `src/board/`, `src/task/`).
- Bildqualität bzw. Format-Wahl (WebP mit Fallback JPEG).
</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- Dialog, Menu, Toast, Announcer und Chip/Avatar/Card-Komponenten aus Phase 1.
- Repository aus Phase 2 (`moveTask`, Blobs, Ereignisse) und Shell plus Kontakte aus Phase 3.

### Established Patterns
- Deep-Links per Query-Parameter. Ein Toast mit Aktion schließt nie automatisch (bewusst: Undo-Toast mit Countdown nur, wenn WCAG 2.2.1 eingehalten ist, also verlängerbar oder ohne Zeitlimit. Im Zweifel bleibt der Toast stehen, bis er geschlossen wird bzw. eine neue Aktion erfolgt).

### Integration Points
- Phase 5 hängt Drag & Drop an die Karten- und Spalten-DOM-Struktur an. Daher stabile `data-task-id`/`data-column-id` und eine Kartenliste als `<ol>`/`<ul>`.
- Phase 6 ergänzt Toolbar (Filter) und Spaltenmenü.
</code_context>

<specifics>
## Specific Ideas
- Inhalte und Funktionen des Original-Join (Board mit 4 Spalten, Task-Karten mit Kategorie, Subtask-Fortschritt, Avatare, Priorität) bleiben erhalten, im neuen Design.
</specifics>

<deferred>
## Deferred Ideas
- Kommentare und Aktivitätsverlauf pro Task: nicht in v1.
- Nicht-Bild-Anhänge (PDF usw.): nicht in v1.
</deferred>
