# Phase 5: Drag & Drop und Tastatur-Verschieben – Context

**Gathered:** 2026-12-22 (Smart Discuss, alle Empfehlungen angenommen)
**Status:** Ready for planning

<domain>
## Phase Boundary

Karten zwischen und innerhalb von Spalten verschieben: per Maus, Touch und Tastatur sowie über ein Menü „Verschieben nach …“ (WCAG 2.5.7), mit Screenreader-Ansagen.
Anforderungen: BRD-04, BRD-05, BRD-06.
</domain>

<decisions>
## Implementation Decisions

### Zeiger
- **D-01:** Eigenes Modul auf Basis von Pointer Events (kein HTML5-DnD-API, keine Bibliothek). Maus zieht ab 5 px Bewegung. Touch per Long-Press (300 ms), damit horizontales und vertikales Scrollen frei bleibt. Auto-Scroll an Spalten- und Boardrändern.
- **D-02:** Visuell: angehobene Karte (Ghost) folgt dem Zeiger, ein Platzhalter zeigt die Zielposition. `touch-action` bewusst setzen.

### Tastatur
- **D-03:** Eine fokussierte Karte wird mit der Leertaste aufgenommen. ↑/↓ verschieben innerhalb der Spalte, ←/→ zwischen Spalten, Leertaste oder Enter legen ab, Esc bricht ab (Rückkehr an die Ursprungsposition). Der Fokus bleibt auf der Karte.
- **D-04:** Ansagen über den vorhandenen announcer (polite): aufgenommen („Task X aufgenommen, Position 2 von 5 in Spalte To do“), jede Bewegung, abgelegt bzw. abgebrochen. Die Texte stehen in i18n DE/EN. Eine Bedienhilfe ist per `aria-describedby` an jeder Karte verknüpft.

### Alternative
- **D-05:** „Verschieben nach …“ im ⋯-Menü jeder Karte und im Detail-Dialog, mit Spaltenliste und „nach oben/unten“.

### Persistenz und Animation
- **D-06:** Jede Ablage ruft `repository.moveTask(id, {columnId, beforeId, afterId})` auf. Die UI aktualisiert sofort und rollt bei einem Fehler zurück (Toast).
- **D-07:** Animation per `document.startViewTransition`, wenn unterstützt und `prefers-reduced-motion` nicht aktiv ist. Sonst direktes DOM-Update.

### Claude's Discretion
- Interne Architektur des DnD-Moduls, Hit-Testing (Mittelpunkt-Vergleich), Ghost-Rendering.
- Ob auch Spalten per DnD sortierbar sind. Optional: Spaltenreihenfolge wird in Phase 6 über das Menü gelöst.

### Notes
- Die Screenreader-Bewertung (NVDA, VoiceOver) ist nur per Realtest möglich. Sie kommt auf die Morgen-Checkliste. Automatisiert per Playwright: Tastaturfluss, Ansagetexte in der Live-Region, Persistenz nach Reload.
</decisions>

<code_context>
## Existing Code Insights
- `src/ui/announcer.js` (Live-Region), `src/ui/menu.js` (⋯-Menü), Toast.
- Board-DOM aus Phase 4 mit `data-task-id`/`data-column-id`. Repository `moveTask` mit Fractional Index aus Phase 2.
</code_context>

<specifics>
## Specific Ideas
- Zielgrößen ≥ 24 px (2.5.8). Fokus darf beim Verschieben nicht verdeckt werden (2.4.11, `scroll-margin`).
</specifics>

<deferred>
## Deferred Ideas
- Mehrfachauswahl und Verschieben mehrerer Karten: nicht in v1.
</deferred>
