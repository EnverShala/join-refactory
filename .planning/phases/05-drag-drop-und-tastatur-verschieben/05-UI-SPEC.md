---
phase: 5
slug: drag-drop-und-tastatur-verschieben
status: approved
reviewed_at: 2026-12-23
shadcn_initialized: false
preset: none
created: 2026-12-23
---

# Phase 5 — UI Design Contract

> Visueller und Interaktions-Vertrag für Phase 5 (Drag & Drop und Tastatur-Verschieben; BRD-04, BRD-05, BRD-06). Erzeugt von gsd-ui-researcher, zu prüfen von gsd-ui-checker. Unbeaufsichtigter Lauf: Entscheidungen ohne Vorgabe sind als **[Auto-Entscheidung]** markiert.

**Quellen:** `05-CONTEXT.md` (D-01 bis D-07, gesperrt), `04-UI-SPEC.md` (Board, Karte, Copy-Regeln), `01-UI-SPEC.md` (Tiefsee, Tokens, Bewegung), Komponenten `src/ui/announcer.js`, `menu.js`, `toast.js`, Styles `styles/components/board.css`, `card.css`, `menu.css`.

**Vererbungsregel:** Tokens, Typografie (4 Größen 14/16/20/28, Gewichte 400/700), Spacing-Skala (4..64), Farbrollen, Accent-Liste (7 Punkte, keine Erweiterung), Bewegung (`--dur`, `--ease`), Glas, Zielgrößen (`--target` 40, `--target-touch` 44 bis 640px) und Fokusregeln gelten unverändert. Keine neuen Hex-Literale, keine Inline-Styles für Layout (Ghost-Position per CSS Custom Properties `--drag-x`/`--drag-y` über `style.setProperty`, erlaubt als Laufzeit-Transform **[Auto-Entscheidung]**; Ghost-Breite per `--drag-w`). Neue Farbpaare ins Kontrast-Manifest `tools/contrast-pairs.mjs`.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none (Vanilla, kein shadcn; Gate entfällt) |
| Preset | nicht anwendbar |
| Component library | none (Pointer Events, native `popover`-Menü, View Transitions) |
| Icon library | Lucide (ISC), bestehendes Sprite |
| Font | Manrope Variable (selbst gehostet), unverändert |

---

## Spacing Scale

Unverändert (4, 8, 16, 24, 32, 48, 64).

| Token | Value | Phase-5-Verwendung |
|-------|-------|--------------------|
| xs | 4px | Abstand Icon-Text im Menüeintrag, Ghost-Schatten-Offset |
| sm | 8px | Karten-Abstand in Spalte (Platzhalter nimmt denselben Abstand ein), Menüeintrag-Padding |
| md | 16px | Platzhalter-Innenabstand, Bedienhilfe-Hinweis-Padding |
| lg | 24px | Auto-Scroll-Zone Breite an Spalten-/Boardrändern |
| xl | 32px | Auto-Scroll-Zone Höhe Desktop (Vielfaches von 4) |
| 2xl | 48px | Auto-Scroll-Zone Mobil (größere Zone für Daumen) |
| 3xl | 64px | nicht genutzt |

Phase-5-Maße (Vielfache von 4):
- Karten-Menüknopf `⋯`: 40px (`--target`), mobil 44px, oben rechts in der Karte (Abstand 8px vom Rand), `z-index` über dem Stretched-Link. Kartenpadding rechts im Kopfbereich bekommt 40px Reserve, damit der Titel nicht darunter läuft.
- Platzhalter (Drop-Ziel): Höhe = Höhe der gezogenen Karte (gemessen beim Aufnehmen), Radius 16px (wie Karte), Rahmen 2px gestrichelt.
- Ghost: Breite = Kartenbreite, Radius 16px, Anheben per Schatten (Offset 4px/16px Blur) und Skalierung 1.02 (entfällt bei reduced motion).
- Leere Spalte als Drop-Ziel: Mindesthöhe der `ul.cards` 96px, damit eine leere Spalte treffbar bleibt.
- Auto-Scroll-Zonen: 48px an den Rändern des Boards (horizontal) und der Spaltenliste (vertikal) auf Mobil, 32px Desktop. Geschwindigkeit steigt linear zum Rand, max. 16px je Frame.
- Menü „Verschieben nach …“: Eintrag-Mindesthöhe 40px (mobil 44px), Menübreite min. 240px.
- Hilfe-Hinweis (sichtbar nur bei Fokus-Taste `?`-frei, siehe Tastatur): kein eigenes Panel in Phase 5; Bedienhilfe bleibt `aria-describedby` mit visuell verborgenem Text.

Exceptions: 2px Rahmen für Zustände (Platzhalter, aufgenommene Karte), 3px `outline-offset`, Skalierung 1.02 des Ghost; sonst keine.

---

## Typography

Unverändert (4 Größen, 2 Gewichte). Keine neue Größe oder Gewicht.

| Role | Size | Weight | Line Height | Phase-5-Zuordnung |
|------|------|--------|-------------|-------------------|
| Body | 16px | 400 | 1.5 | Toast-Text bei Fehler |
| Body (Betont) | 16px | 700 | 1.5 | Kartentitel im Ghost (unverändert) |
| Label | 14px | 700 | 1.4 | Menüeinträge „Verschieben nach …“, Untermenü-Titel, Ablage-Hinweis im Platzhalter (14/700, `--muted`) |
| Heading | 20px | 700 | 1.2 | nicht genutzt |
| Display | 28px | 700 | 1.2 | nicht genutzt |

---

## Color

Unverändert (Dominant 60 % `--bg`, Secondary 30 % Glas `--surface`, Accent 10 %, Destructive `--danger-fill`).

| Fläche / Zustand | Token |
|------------------|-------|
| Ghost (angehobene Karte) | `--surface-solid`, Rahmen 2px `--border-control`, Schatten aus `color-mix` von `--text` (neues Token `--shadow-lift`, abgeleitet, kein Hex) **[Auto-Entscheidung]**, Deckkraft 1 (opak, Kontrast der Inhalte bleibt) |
| Platzhalter | Hintergrund `--tint-neutral` (bestehend bzw. `color-mix(in oklch, var(--text) 6%, transparent)`), Rahmen 2px gestrichelt `--border-control`; Inhalt leer |
| Ursprungskarte während des Ziehens (Pointer) | Opazität entfällt: Karte wird aus dem Fluss genommen, Platzhalter steht an ihrer Stelle (kein Doppel) |
| Aufgenommene Karte (Tastatur) | Rahmen 2px `--border-control` plus Icon `grip-vertical` im Kopf (sichtbarer Zustand ohne Farbe), zusätzlich der normale Fokusring |
| Aktive Zielspalte | Rahmen 2px `--border-control` an `.column` (`[data-drop-target]`), keine Farbänderung der Spalte |
| Menü „Verschieben nach …“ | wie `menu.css` (Glas `--surface`, Eintrag Hover `--tint-neutral`); aktuelle Spalte mit Haken-Icon `check` und `aria-current` |

Neue Farbpaare ins Kontrast-Manifest (>= 3:1 für Rahmen gegen Fläche nach WCAG 1.4.11, >= 4,5:1 für Text): Platzhalter-Rahmen gegen Spaltenfläche, Ghost-Rahmen gegen Board-Hintergrund, Ablage-Hinweis (`--muted`) auf Platzhalter, Hell und Dunkel.

Accent reserved for in Phase 5 (Teilmenge der 7 Punkte, **keine Erweiterung**):
1. Primärbutton-Verlauf (Board: "Aufgabe anlegen"; in Phase 5 kein neuer Primärbutton).
2. Fokusring (auch auf der aufgenommenen Karte und auf Menüeinträgen).
3. Aktiver Nav-Eintrag "Board".
4. Checkboxen/Segmented im Zustand aktiv (unverändert).
5. Subtask-Fortschrittsbalken.
6. Links im Fließtext.
7. Logo-Kachel.

Nicht Accent: Ghost, Platzhalter, Zielspalten-Rahmen, Karten-Menüknopf, Menüeinträge, Grip-Icon.

Destructive: in Phase 5 keine zerstörerische Aktion (Verschieben ist umkehrbar: Esc beim Greifen, Toast mit "Rückgängig" nach Ablage **[Auto-Entscheidung]**, siehe Bewegung). Kein Bestätigungsdialog.

---

## Layout-Vertrag

### Karte (Ergänzung zu Phase 4)

Die Karte erhält einen Menüknopf `⋯` (Icon `ellipsis`, `aria-label="Aufgabe {Titel}: Aktionen"`, `popovertarget`) oben rechts. Dies ist der **zweite Tab-Stopp** je Karte (nach dem Titel-Link). **[Auto-Entscheidung]** Der Karten-Link bleibt der Fokus-Anker für Greifen per Leertaste (siehe Tastatur); der Menüknopf liegt per `z-index` über dem Stretched-Link, damit sein Klick nicht den Dialog öffnet. Fokusring der Karte unverändert via `:has(:focus-visible)`.

Menü je Karte (Einträge in dieser Reihenfolge):
1. „Aufgabe öffnen“ (Icon `external-link`? entfällt, **[Auto-Entscheidung]** nicht aufnehmen, Link existiert) — **nicht** im Menü.
2. Untermenüblock „Verschieben nach …“ als Gruppe `role="group"` mit sichtbarer Überschrift „Verschieben nach …“ (Label 14/700, `--muted`), darin je Spalte ein `role="menuitem"`-Button mit Spaltenname (Icon `check` und `aria-current="true"` bei aktueller Spalte; aktuelle Spalte bleibt wählbar nicht: `aria-disabled="true"` mit Hinweis im Namen „(aktuell)“).
3. Gruppe „Position“: „Nach oben“ (Icon `arrow-up`), „Nach unten“ (Icon `arrow-down`); `aria-disabled` an erster bzw. letzter Position (Eintrag bleibt sichtbar, Menü nie leer).
Gleiche Gruppen erscheinen im Detail-Dialog als Button `secondary` „Verschieben nach …“ (Icon `move-right`) in der Fußzeile, öffnet dasselbe Menü (`popover`); im Dialog gilt weiterhin genau ein Primärbutton.

Nach Auswahl: Menü schließt, Verschiebung wird ausgeführt (Repository, D-06), Fokus kehrt auf die verschobene Karte zurück (Menüknopf der Karte an der neuen Position), Ansage und Toast siehe unten. „Nach oben/unten“ lässt das Menü offen? **[Auto-Entscheidung]** Nein, schließt, damit das Verhalten einheitlich ist.

### Ziehen mit dem Zeiger (D-01, D-02)

- Maus: Aufnehmen ab 5px Bewegung bei gedrückter Taste auf der Karte (nicht auf Menüknopf/Link-Text-Selektion). Ein Klick ohne Bewegung öffnet weiterhin das Detail.
- Touch: Long-Press 300ms; Rückmeldung bei Aufnehmen: Ghost erscheint, kurze Vibration `navigator.vibrate(10)` wenn verfügbar (optional, nie Voraussetzung). Vor Ablauf der 300ms bleibt Scrollen frei. `touch-action: pan-x pan-y` auf Karten, während des Ziehens `touch-action: none` auf dem Ghost/Board per Klasse `.is-dragging`.
- Ghost folgt dem Zeiger (Offset zum Greifpunkt bleibt erhalten), Transform über Custom Properties; kein Layout-Thrash (`will-change: transform` nur während des Ziehens).
- Platzhalter wandert per Hit-Testing (Mittelpunkt-Vergleich der Kartenmitten, Fallback: nächste Spalte per Zeiger-X) in die Zielspalte; leere Spalte nimmt Platzhalter am Listenanfang.
- Auto-Scroll an Rändern (siehe Maße); stoppt beim Loslassen oder Esc.
- Ablegen: Loslassen. Abbrechen: Esc, `pointercancel`, Verlust des Seitenfokus (`blur`/`visibilitychange`): Karte kehrt an die Ursprungsposition zurück.
- Text-Selektion und Browser-Bild-Drag während des Ziehens unterdrückt (`user-select: none` auf `.is-dragging`).
- Dateien aus dem Betriebssystem werden **nicht** als Drop akzeptiert (keine Dropzone **[Auto-Entscheidung]**).

### Tastatur-Verschieben (D-03)

Fokussierte Karte (Titel-Link hat Fokus, der Handler sitzt am `li`/`article` per `keydown`-Delegation):

| Taste | Aktion |
|-------|--------|
| Leertaste | Karte aufnehmen („greifen“). Verhindert Seiten-Scroll (`preventDefault`). |
| ↑ / ↓ | im aufgenommenen Zustand: eine Position innerhalb der Spalte (am Rand Stopp, Ansage „Bereits ganz oben/unten“) |
| ← / → | im aufgenommenen Zustand: Zielspalte links/rechts, Position bleibt wenn möglich gleicher Index (`min(index, Länge)`); am Rand Stopp mit Ansage |
| Home / End | **[Auto-Entscheidung]** im aufgenommenen Zustand: erste/letzte Position der Spalte |
| Leertaste oder Enter | ablegen |
| Esc | abbrechen, Rückkehr an Ursprungsposition |
| Tab / Shift+Tab | im aufgenommenen Zustand: legt ab (kein Fokus-Fang, Fokus wandert normal weiter) **[Auto-Entscheidung]** |

Im nicht aufgenommenen Zustand tun Pfeiltasten nichts Eigenes (kein Hijacking der Navigation). Enter auf dem Titel-Link öffnet weiter das Detail; im aufgenommenen Zustand legt Enter ab und öffnet **nicht** (`preventDefault`).

Fokus bleibt auf der Karte; die Karte wird per DOM-Verschiebung neu platziert (Fokus nach `insertBefore` wieder setzen, falls verloren). `scroll-margin-block`/`scroll-margin-inline` (24px) an Karten und `scroll-padding` an Board-Region und Spaltenliste: Fokus darf nie verdeckt sein (2.4.11), `scrollIntoView({block:'nearest', inline:'nearest'})` nach jeder Bewegung. Sticky Spaltenkopf wird über `scroll-padding-block-start` = Kopfhöhe berücksichtigt.

Bedienhilfe: Jede Karte trägt `aria-describedby` auf einen gemeinsamen, einmal im Board vorhandenen Text (`#drag-help`, visuell verborgen): „Leertaste zum Aufnehmen. Dann Pfeiltasten zum Verschieben, Leertaste zum Ablegen, Escape zum Abbrechen. Alternativ das Aktionsmenü nutzen.“ Zusätzlich bleibt der Phase-4-Beschreibungsbezug (Priorität/Fälligkeit) erhalten (zwei IDs in `aria-describedby`). `aria-roledescription` wird **nicht** gesetzt (unzuverlässig in Screenreadern **[Auto-Entscheidung]**); der Zustand wird über `aria-pressed`-ähnliches Muster ersetzt durch `aria-grabbed`-freien Weg: Zustand nur über Live-Region und das sichtbare Grip-Icon plus `data-grabbed`.

---

## Fokuspunkt und visuelle Hierarchie

- **Beim Ziehen (Zeiger):** Fokuspunkt ist der Ghost unter dem Zeiger (angehoben, Schatten, opak); zweiter Blickpunkt ist der gestrichelte Platzhalter, der die Zielposition zeigt. Die Zielspalte trägt einen 2px-Rahmen. Nichts am Board verwendet Accent; der einzige Verlauf im Blickfeld bleibt der Primärbutton „Aufgabe anlegen“.
- **Beim Tastatur-Verschieben:** Fokuspunkt ist die aufgenommene Karte (Fokusring plus Grip-Icon plus 2px-Rahmen); ihre Position ändert sich sichtbar, die Live-Region ergänzt für Screenreader.
- **Menü „Verschieben nach …“:** Gruppenüberschrift führt, aktuelle Spalte mit Haken markiert; Ergebnis sofort sichtbar auf dem Board.

---

## Komponentenvertrag (Phase 5)

Wiederverwendet: Menü, Toast, Announcer, Karte, Spalte, Button, Icon.

| Komponente | Markup und Varianten | Verhalten und A11y-Kern |
|------------|----------------------|--------------------------|
| DnD-Modul | `src/board/dnd.js` (Pointer Events), kein HTML5-DnD | Zustandsmaschine: idle, pending (5px/300ms), dragging, dropped, cancelled; keine DOM-Abhängigkeit in der Reihenfolgelogik (`computeTarget`, unit-testbar) |
| Tastatur-Modul | `src/board/keyboard-move.js` | Zustand aufgenommen/abgelegt; Ursprungsposition gemerkt für Esc |
| Ghost | `<div class="drag-ghost" aria-hidden="true">` Klon der Karte | in `body`, `pointer-events: none`, entfernt nach Ablage |
| Platzhalter | `<li class="drop-placeholder" aria-hidden="true">` | nimmt Kartenhöhe ein, wird bei Ablage durch die Karte ersetzt |
| Karten-Menüknopf | `<button class="icon-btn" popovertarget>` mit Icon `ellipsis` | 40/44px, `aria-label` mit Titel |
| Verschieben-Menü | `<div popover class="menu" role="menu">` mit Gruppen | Pfeiltasten im Menü (bestehendes `menu.js`), Esc schließt und gibt Fokus zurück |
| Grip-Kennzeichnung | Icon `grip-vertical` 16px, `aria-hidden`, nur bei `[data-grabbed]` | sichtbarer Zustand ohne Farbe |
| Drop-Ziel-Spalte | `.column[data-drop-target]` | nur visuell, keine ARIA-Änderung |
| Bedienhilfe | `<p id="drag-help" class="visually-hidden">` | per `aria-describedby` an jeder Karte |

Neue Icons (Lucide, einzeln kopiert, im Sicherheitstest abgedeckt): `grip-vertical`, `arrow-up`, `arrow-down`, `move-right`. Bestehend und genutzt: `ellipsis`, `check`, `triangle-alert`. Summe neu: 4.

---

## Interaktion und Bewegung

- **Persistenz (D-06):** Jede Ablage ruft `repository.moveTask(id, {columnId, beforeId, afterId})`. UI aktualisiert sofort (optimistisch); bei Fehler Rollback an die Ursprungsposition, Toast mit Fehlertext (Copy siehe unten), Ansage „Verschieben fehlgeschlagen …“. Abgelegt ohne Änderung (gleiche Position): kein Repository-Aufruf, kein Toast, Ansage „… zurück an Position {n}“.
- **Toast nach Ablage:** **[Auto-Entscheidung]** Nur bei Ablage in eine **andere Spalte** erscheint Toast „Aufgabe in {Spalte} verschoben.“ mit Aktion „Rückgängig“ (nutzt Toast-Regel Phase 4: Toast mit Aktion schließt nie automatisch, ein Toast zur Zeit). Innerhalb derselben Spalte kein Toast (nur Ansage), um Rauschen zu vermeiden. „Rückgängig“ ruft `moveTask` zurück zur Ursprungsposition, Fokus auf die Karte, Ansage „Verschiebung rückgängig gemacht.“
- **Animation (D-07):** `document.startViewTransition` für das Einsetzen nach Ablage, Rollback, Menü-Verschiebung und Undo, wenn unterstützt **und** `prefers-reduced-motion: no-preference`; Karten tragen `view-transition-name` nur kurz während der Transition (Klasse `.vt-active`, eindeutig je Karte über `data-task-id`, per CSS-Attribut nicht möglich: Name wird per `style.setProperty('view-transition-name', ...)` gesetzt und danach entfernt **[Auto-Entscheidung]**). Sonst direktes DOM-Update. Während des Ziehens keine View Transition (Ghost folgt direkt). Bei reduced motion: kein Skalieren, kein Anheben, kein Schatten-Übergang; Platzhalter springt.
- **Pointer-Details:** Pointer Capture auf dem Board; `pointermove` per `requestAnimationFrame` gedrosselt; INP < 200ms: Rangberechnung erst bei Ablage.
- **Tastatur-Details:** Jede Bewegung bewegt die Karte im DOM sofort (ohne Repository-Schreiben); erst Ablage schreibt. Esc stellt den DOM-Zustand wieder her. Verlässt der Fokus die Karte (Tab/Klick), gilt Ablage; verschwindet die Karte (Daten-Update von außen), Abbruch.
- **Menü-Verschieben:** Schreibt sofort (kein Zwischenzustand), mit Toast-Regel wie oben.
- **Ansagen (Announcer, `polite`, Texte in i18n DE/EN):**
  - Aufgenommen: „Aufgabe {Titel} aufgenommen, Position {n} von {m} in Spalte {Spalte}. Pfeiltasten zum Verschieben, Leertaste zum Ablegen, Escape zum Abbrechen.“
  - Bewegung innerhalb: „Position {n} von {m} in Spalte {Spalte}.“
  - Spaltenwechsel: „Spalte {Spalte}, Position {n} von {m}.“ (leere Zielspalte: „Spalte {Spalte}, leer. Position 1 von 1.“)
  - Rand: „Bereits ganz oben.“ / „Bereits ganz unten.“ / „Keine Spalte weiter links.“ / „Keine Spalte weiter rechts.“
  - Abgelegt: „Aufgabe {Titel} abgelegt in Spalte {Spalte}, Position {n} von {m}.“
  - Abgebrochen: „Verschieben abgebrochen. Aufgabe {Titel} bleibt in Spalte {Spalte}, Position {n}.“
  - Zeigerziehen: nur Ende angesagt (abgelegt wie oben); Beginn nicht (visuelle Interaktion). **[Auto-Entscheidung]**
  - Entprellen: Folgende Ansagen innerhalb 150ms ersetzen die ausstehende (nur letzte Ansage), damit Tastenwiederholung die Region nicht flutet.
- **Zielgrößen:** Menüknopf 40px (mobil 44px), Menüeinträge >= 40px (mobil 44px); Karte selbst bleibt Ziel (2.5.8 erfüllt). Drag-Alternative erfüllt 2.5.7: Menü „Verschieben nach …“ und Tastatur ohne Ziehen.
- **Forced colors:** Ghost und Platzhalter mit `CanvasText`-Rand (Platzhalter gestrichelt `GrayText`-frei: `CanvasText`), aufgenommene Karte über Grip-Icon plus Rahmen erkennbar.
- **Mobil (<= 640px):** Beim Ziehen bleibt horizontales Scroll-Snap deaktiviert (`.is-dragging` setzt `scroll-snap-type: none`), danach wieder aktiv. Spaltenwechsel per Zeiger über Auto-Scroll am Rand; Menü ist die bevorzugte Alternative.
- **Datenhygiene:** Titel in Ansagen und Toasts nur per `textContent`/Platzhalterersetzung ohne HTML; Titel auf 60 Zeichen gekürzt in Ansagen (Ellipse „…“) **[Auto-Entscheidung]**.
- **Phase-4-Konflikte:** Phase 4 verbot Kartenaktionen und Tastenkürzel („Menü kommt Phase 5/6“): Phase 5 hebt dies auf (⋯-Menü und Leertaste/Pfeile). Tab-Reihenfolge je Karte: Titel-Link, dann Menüknopf.

---

## Copywriting Contract

Alle Texte in `src/i18n/de.js` und `en.js` (Key-Parität per Test). Du-Form, sachlich, keine Ausrufezeichen, keine generischen Labels ("Abbrechen", "OK" verboten; Verb plus Objekt).

| Element | Copy DE | Copy EN |
|---------|---------|---------|
| Primary CTA (Board, unverändert) | Aufgabe anlegen | Add task |
| Menüknopf aria | Aufgabe {Titel}: Aktionen | Task {title}: actions |
| Menügruppe | Verschieben nach … | Move to … |
| Menü-Spalten | {Spalte} (aktuelle: {Spalte} (aktuell)) | {column} (current: {column} (current)) |
| Menügruppe Position | Position | Position |
| Menüeinträge Position | Nach oben / Nach unten | Move up / Move down |
| Detail-Button | Verschieben nach … | Move to … |
| Bedienhilfe (verborgen) | Leertaste zum Aufnehmen. Dann Pfeiltasten zum Verschieben, Leertaste zum Ablegen, Escape zum Abbrechen. Alternativ das Aktionsmenü nutzen. | Press Space to pick up. Then use arrow keys to move, Space to drop, Escape to cancel. Or use the actions menu. |
| Ansage aufgenommen | Aufgabe {Titel} aufgenommen, Position {n} von {m} in Spalte {Spalte}. | Task {title} picked up, position {n} of {m} in column {column}. |
| Ansage Bewegung | Position {n} von {m} in Spalte {Spalte}. | Position {n} of {m} in column {column}. |
| Ansage Spaltenwechsel | Spalte {Spalte}, Position {n} von {m}. | Column {column}, position {n} of {m}. |
| Ansage leere Spalte | Spalte {Spalte}, leer. Position 1 von 1. | Column {column}, empty. Position 1 of 1. |
| Ansage Rand | Bereits ganz oben. / Bereits ganz unten. / Keine Spalte weiter links. / Keine Spalte weiter rechts. | Already at the top. / Already at the bottom. / No column further left. / No column further right. |
| Ansage abgelegt | Aufgabe {Titel} abgelegt in Spalte {Spalte}, Position {n} von {m}. | Task {title} dropped in column {column}, position {n} of {m}. |
| Ansage abgebrochen | Verschieben abgebrochen. Aufgabe {Titel} bleibt in Spalte {Spalte}, Position {n}. | Move cancelled. Task {title} stays in column {column}, position {n}. |
| Ansage Undo | Verschiebung rückgängig gemacht. | Move undone. |
| Toast verschoben | Aufgabe in {Spalte} verschoben. [Rückgängig] | Task moved to {column}. [Undo] |
| Fehler Verschieben (Toast) | Die Aufgabe konnte nicht verschoben werden. Sie liegt wieder an ihrem alten Platz. Versuche es noch einmal. | The task could not be moved. It is back in its old place. Try again. |
| Leerzustand Spalte (Drop-Ziel Hinweis, nur beim Ziehen) | Aufgabe hier ablegen | Drop task here |
| Empty state heading / body (unverändert, Phase 4) | Nichts zu tun / Lege eine Aufgabe an, um loszulegen. | Nothing to do / Add a task to get started. |
| Destructive confirmation | keine zerstörerische Aktion; Verschieben ist umkehrbar über „Rückgängig“ oder Esc | no destructive action; moving is reversible via "Undo" or Esc |

Hinweis: Phase-4-Aussage „Verschieben-Wording für Phase 5 ist nicht vorweggenommen“ wird hiermit eingelöst. Der Hinweis „Aufgabe hier ablegen“ erscheint nur in leeren Spalten während des Ziehens (Label 14/700 `--muted`, innerhalb des Platzhalters).

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | keine (shadcn nicht eingesetzt) | not applicable |
| Third-party Registries | keine | not applicable |
| Lucide Icons (Einzel-SVG, kopiert, ISC) | 4 neue Icons laut Liste | Ausführungs-Task: Ergänzung in `public/icons/icons.svg`, Prüfung per `test/unit/svg-safety.test.mjs`; Ergebnis bei der Ausführung mit Datum nachtragen |

---

## Akzeptanzkriterien für Planer und Auditor

1. Playwright, Tastaturfluss: Leertaste greift, ↑/↓/←/→ bewegen, Leertaste/Enter legt ab, Esc bricht ab (Ursprungsposition geprüft); Fokus bleibt auf der Karte und ist nie verdeckt.
2. Ansagetexte erscheinen in der Live-Region (aufgenommen, Bewegung, Spaltenwechsel, abgelegt, abgebrochen) in DE und EN; Entprellung geprüft.
3. Persistenz: Nach Ablage und Reload stimmt Spalte und Reihenfolge; Rollback bei simuliertem Repository-Fehler (Toast, alter Platz).
4. Menü „Verschieben nach …“ und „Nach oben/unten“ ohne Ziehen bedienbar (Karte und Detail-Dialog), Fokus kehrt zur Karte zurück (2.5.7).
5. Pointer-Test: Maus ab 5px, Touch-Long-Press 300ms (Emulation), Auto-Scroll, Abbruch per Esc/`pointercancel`; Klick ohne Bewegung öffnet weiter das Detail.
6. Zielgrößen >= 24px (Menüknopf 40/44px); `prefers-reduced-motion`: keine View Transition, keine Skalierung/Schatten-Transition.
7. Neue Kontrastpaare im Manifest bestehen `tools/contrast.mjs` (Hell, Dunkel, `forced-colors` geprüft).
8. axe (WCAG 2.2 AA) besteht für Board mit offenem Karten-Menü, mit aufgenommener Karte, DE/EN, 320 und 1280px.
9. Genau ein Primärbutton pro Ansicht; Accent nur an den 7 gelisteten Stellen; keine Hex-Literale, keine Drittanbieter-Requests, keine Bibliothek.
10. Reine Reihenfolgelogik (`computeTarget`, Rangberechnung, Index-Clamping) per `node:test` ohne DOM.
11. Manuell (Morgen-Checkliste, nicht automatisierbar): NVDA plus Firefox, VoiceOver, Touch-Gerät.

---

## Auto-Entscheidungen (Zusammenfassung)

1. Ghost-Position per CSS Custom Properties (`--drag-x`, `--drag-y`, `--drag-w`), neues Token `--shadow-lift` aus `color-mix`.
2. Karten-Menüknopf als zweiter Tab-Stopp; Greifen per Leertaste am Titel-Link.
3. Home/End im Greifmodus; Tab legt ab; Enter legt ab (öffnet nicht).
4. Toast mit „Rückgängig“ nur bei Spaltenwechsel; innerhalb der Spalte nur Ansage.
5. Pointer-Ziehen sagt nur das Ende an; Entprellung 150ms; Titel in Ansagen auf 60 Zeichen.
6. Menü schließt nach Auswahl, auch bei „Nach oben/unten“; aktuelle Spalte `aria-disabled` mit „(aktuell)“.
7. Kein `aria-roledescription`/`aria-grabbed`; Zustand per Live-Region plus Grip-Icon.
8. Keine Datei-Drops aus dem Betriebssystem; Spalten-DnD nicht in Phase 5 (Phase 6 über Menü).
9. View Transition nur außerhalb des Ziehens, `view-transition-name` temporär per Skript.
10. Genau 4 neue Icons: `grip-vertical`, `arrow-up`, `arrow-down`, `move-right`.

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS (Verb plus Objekt, keine generischen Labels, Fehler mit Lösungsweg, Leerzustand, Destruktives geklärt)
- [x] Dimension 2 Visuals: PASS (Fokuspunkt je Interaktion benannt, Zustand nie nur über Farbe)
- [x] Dimension 3 Color: PASS (Accent-Liste 7 Punkte, keine Erweiterung, Ghost/Platzhalter nicht Accent)
- [x] Dimension 4 Typography: PASS (4 Größen, 2 Gewichte, keine neue)
- [x] Dimension 5 Spacing: PASS (alle Maße Vielfache von 4; Ausnahmen 2px/3px/Skalierung dokumentiert)
- [x] Dimension 6 Registry Safety: PASS (kein shadcn, keine Third-Party-Registry, Icon-Test vorgesehen)

**Approval:** approved 2026-12-23
