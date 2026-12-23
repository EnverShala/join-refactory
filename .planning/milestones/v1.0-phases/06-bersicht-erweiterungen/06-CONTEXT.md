# Phase 6: Übersicht & Erweiterungen – Context

**Gathered:** 2026-12-22 (Smart Discuss, alle Empfehlungen angenommen)
**Status:** Ready for planning

<domain>
## Phase Boundary

Dashboard/Summary (Kennzahlen wie im Original-Join), eigene Spalten (inkl. WIP-Limit), eigene Labels, Filter und Suche, Command Palette mit Tastenkürzeln sowie die Einstellungsseite.
Anforderungen: SUM-01 bis SUM-03, CUS-01 bis CUS-04, FLT-01 bis FLT-03, CMD-01 bis CMD-03.
</domain>

<decisions>
## Implementation Decisions

### Dashboard
- **D-01:** `/dashboard` ersetzt den Platzhalter aus Phase 3: Begrüßung (tageszeitabhängig, mit Namen), Kennzahlen je Spalte, Dringend-Anzahl mit nächster Frist, Überfällig. Die Kacheln verlinken ins gefilterte Board (z. B. `/board?priority=urgent`).

### Spalten und Labels
- **D-02:** Spalten werden direkt im Board über das Menü im Spaltenkopf verwaltet: umbenennen, WIP-Limit setzen (Überschreitung wird sichtbar mit Icon und Text sowie angesagt), als „Erledigt“-Spalte markieren, nach links oder rechts verschieben, löschen (Pflichtauswahl einer Zielspalte für enthaltene Tasks). „Spalte hinzufügen“ am Boardende.
- **D-03:** Labels werden in einem Dialog „Labels verwalten“ gepflegt (erreichbar aus Board-Toolbar und Task-Formular): anlegen, umbenennen, Farbe aus einer Palette mit 8 bis 10 kontrastgeprüften Farben, löschen (entfernt das Label von den Tasks, mit Bestätigung).

### Filter und Suche
- **D-04:** Board-Toolbar mit Suchfeld (Titel und Beschreibung, entprellt) und Filter-Chips: Zuweisung, Label, Priorität, Fälligkeit (überfällig, heute, diese Woche, ohne Datum). Karten ohne Treffer werden ausgeblendet. Die Trefferzahl wird angesagt. Der Filterzustand spiegelt sich in Query-Parametern (teilbar). „Filter zurücksetzen“.

### Command Palette und Kürzel
- **D-05:** Command Palette per Strg/⌘+K (`<dialog>`, Combobox-Muster mit `aria-activedescendant`): Navigation, „Task anlegen“, Task-Suche, Theme- und Sprachwechsel.
- **D-06:** Einzeltasten-Kürzel `n` (neuer Task), `/` (Suche), `?` (Kürzel-Hilfe) sind standardmäßig an und in den Einstellungen abschaltbar (WCAG 2.1.4). Sie greifen nie in Eingabefeldern.

### Einstellungen
- **D-07:** Eigene Seite `/settings` (Shell-Eintrag im Benutzermenü): Theme, Sprache, Dichte (kompakt/komfortabel), Einzeltasten-Kürzel an/aus. Phase 7 ergänzt Export, Import und „Alle Daten löschen“ bzw. „Konto löschen“.

### Claude's Discretion
- Fuzzy-Matching-Algorithmus der Palette (einfach, ohne Bibliothek), Kachel-Layout des Dashboards, wo Präferenzen gespeichert werden (UI-Prefs in localStorage gemäß `prefs.js`, kontobezogene Einstellungen in `meta`).
</decisions>

<code_context>
## Existing Code Insights
- `src/app/prefs.js` (Theme, Sprache), Segmented-Control und Chip-Komponenten, Dialog, Menu.
- Repository (Spalten- und Label-CRUD, `moveColumn`), Board aus Phase 4/5.
</code_context>

<specifics>
## Specific Ideas
- Das Dashboard entspricht inhaltlich der „Summary“ des Original-Join, in modernem Design.
</specifics>

<deferred>
## Deferred Ideas
- Gespeicherte Filteransichten, Swimlanes: nicht in v1.
</deferred>
