---
phase: 6
slug: bersicht-erweiterungen
status: approved
reviewed_at: 2026-12-23
shadcn_initialized: false
preset: none
created: 2026-12-23
---

# Phase 6 — UI Design Contract

> Visueller und Interaktions-Vertrag für Phase 6 (Dashboard, eigene Spalten und Labels, Filter und Suche, Command Palette, Einstellungen; SUM-01..03, CUS-01..04, FLT-01..03, CMD-01..03). Unbeaufsichtigter Lauf: Entscheidungen ohne Vorgabe sind als **[Auto-Entscheidung]** markiert.

**Quellen:** `06-CONTEXT.md` (D-01 bis D-07, gesperrt), `05-UI-SPEC.md` und `04-UI-SPEC.md` (Board, Karte, Menü, Toast, Announcer, Copy-Regeln), `01-UI-SPEC.md` (Tiefsee, Tokens, Bewegung), vorhandene Komponenten Dialog, Menu, Segmented-Control, Chip, `src/app/prefs.js`.

**Vererbungsregel:** Tokens, Typografie (4 Größen 14/16/20/28, Gewichte 400/700), Spacing-Skala (4..64), Farbrollen, Accent-Liste (7 Punkte, keine Erweiterung), Bewegung (`--dur`, `--ease`), Glas, Zielgrößen (`--target` 40, `--target-touch` 44 bis 640px) und Fokusregeln gelten unverändert. Keine Hex-Literale außerhalb der Label-Palette (dort OKLCH-Tokens), keine Inline-Styles für Layout. Neue Farbpaare ins Kontrast-Manifest `tools/contrast-pairs.mjs`.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none (Vanilla, kein shadcn; Gate entfällt) |
| Preset | nicht anwendbar |
| Component library | none (native `<dialog>`, `popover`, Combobox-Muster, Container Queries) |
| Icon library | Lucide (ISC), bestehendes Sprite |
| Font | Manrope Variable (selbst gehostet), unverändert |

---

## Spacing Scale

Unverändert (4, 8, 16, 24, 32, 48, 64).

| Token | Value | Phase-6-Verwendung |
|-------|-------|--------------------|
| xs | 4px | Abstand Icon-Text in Chips, WIP-Badge-Padding |
| sm | 8px | Chip-Abstand, Listeneintrag-Padding in Palette, Farbfeld-Abstand |
| md | 16px | Kachel-Innenabstand, Toolbar-Abstand, Dialog-Feldabstand |
| lg | 24px | Abstand Dashboard-Abschnitte, Dialog-Padding |
| xl | 32px | Kachelraster-Lücke Desktop |
| 2xl | 48px | Abstand Begrüßung zu Kacheln Desktop |
| 3xl | 64px | Top-Abstand Command Palette (Dialog oben verankert, 64px vom Viewport) |

Phase-6-Maße (Vielfache von 4):
- Dashboard-Kachel: Mindesthöhe 96px, Radius 16px, ganze Kachel ist ein Link (Stretched), Zielgröße >= 44px.
- Kachelraster: `repeat(auto-fit, minmax(min(100%, 200px), 1fr))`, Lücke 16px (mobil) bzw. 24px (ab 640px Container) **[Auto-Entscheidung]**.
- Board-Toolbar: Suchfeld Höhe 40px (mobil 44px), Mindestbreite 200px; Chips Höhe 40px (mobil 44px), Abstand 8px; Umbruch erlaubt (kein Horizontal-Scroll der Toolbar).
- Spaltenkopf-Menüknopf: 40px (mobil 44px), wie Karten-Menüknopf aus Phase 5.
- WIP-Badge im Spaltenkopf: Höhe 24px, Padding 4px 8px, Radius 12px; bei Überschreitung zusätzlich Icon `triangle-alert` 16px.
- Spalte hinzufügen: Spaltenbreite wie bestehende Spalten, Mindesthöhe 56px, gestrichelter 2px-Rahmen, Button 40/44px.
- Labelfarben-Auswahl: Farbfeld 40px (mobil 44px), Abstand 8px, Radiogruppe, 10 Felder (Raster).
- Command Palette: Dialogbreite `min(560px, 100vw - 32px)`, Eintrag Mindesthöhe 44px, Liste max. Höhe 320px mit Scroll.
- Einstellungen: Inhaltsbreite max. 640px, Zeilen-Mindesthöhe 56px, Abstand zwischen Gruppen 32px.
- Dichte kompakt: Kartenpadding 8px statt 16px, Karten-Abstand 4px statt 8px; Zielgrößen bleiben >= 40px (WCAG 2.5.8).

Exceptions: 2px Rahmen für Zustände (Chip aktiv, WIP-Überschreitung, ausgewähltes Farbfeld, gestrichelter Rahmen „Spalte hinzufügen“), 12px Radius des 24px-Badges; sonst keine.

---

## Typography

Unverändert (4 Größen, 2 Gewichte). Keine neue Größe oder Gewicht.

| Role | Size | Weight | Line Height | Phase-6-Zuordnung |
|------|------|--------|-------------|-------------------|
| Body | 16px | 400 | 1.5 | Beschreibungen in Einstellungen, Hilfetexte, Treffervorschau in Palette, Fehlertexte |
| Body (Betont) | 16px | 700 | 1.5 | Palette-Eintragstitel, Einstellungs-Zeilenlabels, Kachel-Beschriftung |
| Label | 14px | 700 | 1.4 | Chips, WIP-Badge, Tastenkürzel-Anzeige (`kbd`), Gruppenüberschriften in Palette, Menüeinträge |
| Heading | 20px | 700 | 1.2 | Dialogtitel (Labels verwalten, Spalte löschen, Kürzel), Abschnittsüberschriften Einstellungen |
| Display | 28px | 700 | 1.2 | Begrüßung im Dashboard, Seitentitel Einstellungen, Kennzahl in der Kachel |

---

## Color

Unverändert (Dominant 60 % `--bg`, Secondary 30 % Glas `--surface`, Accent 10 %, Destructive `--danger-fill`).

| Fläche / Zustand | Token |
|------------------|-------|
| Dashboard-Kachel | `--surface` (Glas), Rahmen 1px `--border`; Hover `--tint-neutral`; Kennzahl `--text`, Beschriftung `--muted` |
| Kachel „Überfällig“ bei Wert > 0 | Icon `triangle-alert` plus Text „überfällig“, Farbe `--danger-text` für Zahl; nie nur Farbe **[Auto-Entscheidung]** |
| Filter-Chip inaktiv | `--surface`, Rahmen 1px `--border-control` |
| Filter-Chip aktiv | `--tint-neutral`, Rahmen 2px `--border-control`, Icon `check` vorn (Zustand ohne Farbe), `aria-pressed="true"`; **kein Accent** **[Auto-Entscheidung]** |
| WIP-Badge normal | `--tint-neutral`, Text `--text` |
| WIP-Badge Limit erreicht/überschritten | Rahmen 2px `--danger-text`, Icon `triangle-alert`, Text „{n} von {max}, Limit überschritten“; Spaltenkopf bleibt neutral |
| Label-Pille auf Karte | Hintergrund `--label-{1..10}-bg`, Text `--label-{1..10}-fg` (OKLCH-Tokens, je Theme, >= 4,5:1), Name immer als Text sichtbar |
| Palette-Dialog | `--surface-solid`, Rahmen `--border-control`; aktiver Eintrag `--tint-neutral` plus 2px Linksbalken `--border-control` (kein Accent) |
| Ausgewähltes Farbfeld | 2px Ring `--text` mit 2px Abstand plus Icon `check` im Feld |
| Tastenkürzel `kbd` | `--tint-neutral`, Rahmen 1px `--border-control`, Label 14/700 |

Label-Palette: 10 Farben (Blau, Türkis, Grün, Gelb, Orange, Rot, Rosa, Violett, Grau, Braun) als Token-Paare `bg`/`fg` je Hell und Dunkel; alle 40 Paare (10 Farben x 2 Themes x bg/fg gegen Karte) im Kontrast-Manifest (>= 4,5:1 Text, >= 3:1 Pillen-Rand gegen Kartenfläche). Farbnamen sind `aria-label` der Farbfelder **[Auto-Entscheidung]**.

Accent reserved for in Phase 6 (Teilmenge der 7 Punkte, **keine Erweiterung**):
1. Primärbutton-Verlauf (Board: „Aufgabe anlegen“; im Dialog „Labels verwalten“ genau ein Primärbutton „Label anlegen“; Einstellungen: keiner).
2. Fokusring (Chips, Suchfeld, Palette, Farbfelder, Schalter).
3. Aktiver Nav-Eintrag („Dashboard“, „Board“, „Kontakte“, „Einstellungen“ je nach Seite).
4. Checkboxen, Schalter und Segmented im Zustand aktiv (Einstellungen: Theme, Sprache, Dichte, Kürzel-Schalter).
5. Subtask-Fortschrittsbalken (unverändert).
6. Links im Fließtext.
7. Logo-Kachel.

Nicht Accent: Kacheln, Kennzahlen, Chips, WIP-Badge, Label-Pillen, Palette-Auswahl, `kbd`.

Destructive (`--danger-fill`, nur für Bestätigungsbutton): Spalte löschen, Label löschen. Beide mit Bestätigungsdialog (siehe Copy).

---

## Layout-Vertrag

### Dashboard (`/dashboard`, D-01)

Reihenfolge von oben:
1. Begrüßung `h1` Display 28/700: „Guten Morgen, {Name}“ (05:00 bis 11:59), „Guten Tag, {Name}“ (12:00 bis 17:59), „Guten Abend, {Name}“ (18:00 bis 04:59) **[Auto-Entscheidung]**; darunter Body `--muted` mit Gesamtzahl offener Aufgaben.
2. Hervorgehobene Kachel „Dringend“ (doppelte Breite ab 640px Container): Zahl Display, darunter „nächste Frist: {Datum}“ per `Intl.DateTimeFormat`; Link auf `/board?priority=urgent`.
3. Kachel „Überfällig“ (Link `/board?due=overdue`).
4. Je Spalte eine Kachel (Name, Anzahl Aufgaben, bei WIP-Limit „{n} von {max}“), Link `/board?column={id}` (blendet Filter auf Spalte, bestehende Spalten bleiben sichtbar **[Auto-Entscheidung]**: Parameter hebt die Spalte per Scroll hervor, kein Ausblenden anderer Spalten).
5. Leerer Zustand ohne Tasks: statt Kacheln ein Hinweisblock mit Primärbutton „Aufgabe anlegen“.

Jede Kachel ist ein einziger `<a>` mit sinnvollem Namen („{Zahl} {Beschriftung}, öffnet gefiltertes Board“). Kennzahlen reflektieren Repository-Daten, Laden zeigt Skeleton nur wenn > 200ms **[Auto-Entscheidung]**.

### Spaltenverwaltung (D-02)

Spaltenkopf: Name (Heading-Rolle 16/700 wie Phase 4, unverändert), Anzahl-Badge, optional WIP-Badge, Menüknopf `ellipsis` (`aria-label="Spalte {Name}: Aktionen"`). Menü (`popover`, `role="menu"`):
1. „Spalte umbenennen“ (Icon `pencil`): öffnet Dialog mit einem Textfeld.
2. „WIP-Limit festlegen“ (Icon `gauge`): Dialog mit Zahlfeld (leer = kein Limit, 1 bis 99).
3. „Als Erledigt-Spalte markieren“ / „Markierung als Erledigt-Spalte entfernen“ (Icon `check`; nur eine Spalte trägt die Markierung, bei Wechsel wird die alte entfernt; Anzeige: Badge „Erledigt“ mit Icon `check` im Kopf).
4. „Spalte nach links verschieben“ / „Spalte nach rechts verschieben“ (Icons `arrow-left`/`arrow-right`; `aria-disabled` am Rand, Eintrag bleibt sichtbar). Das ist die Drag-Alternative für Spalten (2.5.7); Spalten-Drag gibt es nicht.
5. „Spalte löschen“ (Icon `trash-2`, `--danger-text`): Dialog mit Pflicht-Select „Aufgaben verschieben nach“ (Zielspalte, kein Standardwert bei mehr als einer Alternative; bei leerer Spalte entfällt die Auswahl). Bestätigungsbutton „Spalte löschen“ (destructive) bleibt `disabled`, bis Ziel gewählt. Die letzte verbleibende Spalte ist nicht löschbar: Eintrag `aria-disabled` mit Hinweis im Namen „(letzte Spalte)“.

WIP-Überschreitung: Beim Überschreiten zeigt das Badge Icon, Text und 2px-Rahmen; Announcer (`polite`): „Spalte {Name} überschreitet das Limit: {n} von {max}.“ Das Limit blockiert Ablage nicht (weiche Grenze) **[Auto-Entscheidung]**.

„Spalte hinzufügen“: am Boardende eine Pseudo-Spalte mit Button „Spalte hinzufügen“ (Icon `plus`, Variante secondary); öffnet Inline-Formular (Textfeld plus Button „Spalte anlegen“, Esc schließt und gibt Fokus an „Spalte hinzufügen“ zurück). Nach Anlage Fokus auf die neue Spalte (Kopf), Ansage „Spalte {Name} angelegt.“

### Labels (D-03)

Dialog „Labels verwalten“ (`<dialog>`, aus Board-Toolbar und Task-Formular erreichbar; im Task-Formular nach Schließen Fokus zurück auf den Auslöser). Inhalt:
- Liste vorhandener Labels: Pille (Vorschau), Name als editierbares Textfeld, Farbwahl (Radiogruppe, 10 Felder), Button „Label löschen“ (icon-btn `trash-2`, `aria-label="Label {Name} löschen"`).
- Kopf des Formulars „Neues Label“: Textfeld (Pflicht, max. 24 Zeichen, eindeutiger Name je Konto), Farbwahl, Primärbutton „Label anlegen“.
- Änderungen an Name/Farbe speichern beim Verlassen des Feldes (change) mit Ansage „Label {Name} gespeichert.“ **[Auto-Entscheidung]**.
- Löschen: Bestätigungsdialog „{n} Aufgaben tragen dieses Label. Es wird von allen entfernt.“

### Filter und Suche (D-04)

Toolbar über dem Board (sticky unter dem Header, `scroll-padding` berücksichtigt Höhe): Suchfeld (`type="search"`, Label „Aufgaben durchsuchen“, Icon `search`, Entprellung 200ms), Chips als Popover-Auswahl je Kategorie: „Zuweisung“ (Mehrfachauswahl Kontakte plus „Niemand zugewiesen“), „Label“ (Mehrfach), „Priorität“ (Mehrfach: Dringend, Mittel, Niedrig), „Fällig“ (Einfach: Überfällig, Heute, Diese Woche, Ohne Datum). Zugehöriger Chip zeigt aktive Anzahl („Label (2)“). Button „Filter zurücksetzen“ (secondary, nur sichtbar bei aktivem Filter) setzt Suche und Chips zurück, Fokus bleibt auf dem Button-Nachfolger: Suchfeld. Zusätzlich Button „Labels verwalten“ (icon `tag`).

Logik: UND zwischen Kategorien, ODER innerhalb einer Kategorie. Karten ohne Treffer: `hidden`; Spalten bleiben sichtbar (mit Anzahl „0“ und Text „Keine Treffer in dieser Spalte“). Query-Parameter: `q`, `assignee`, `label`, `priority`, `due`, `column` (Mehrfach kommasepariert); `history.replaceState` beim Tippen, `pushState` beim Chipwechsel **[Auto-Entscheidung]**; beim Laden werden Parameter angewendet, ungültige ignoriert. Trefferzahl per Announcer (`polite`, entprellt 500ms): „{n} Aufgaben gefunden.“ / „Keine Aufgaben gefunden.“ Sichtbar zusätzlich als Text in der Toolbar (`aria-live` aus, Announcer übernimmt). Während aktiver Filter ist Drag-and-Drop erlaubt, Rangberechnung bezieht ausgeblendete Karten ein (Position wird gegen die vollständige Liste berechnet) **[Auto-Entscheidung]**.

### Command Palette (D-05)

`<dialog>` oben verankert (64px), geöffnet per Strg/⌘+K (auch aus Eingabefeldern, da Modifier) oder Kopf-Button „Befehle öffnen“ (Icon `command`). Aufbau: Suchfeld `role="combobox"` mit `aria-expanded`, `aria-controls`, `aria-activedescendant`; Liste `role="listbox"` mit `role="option"`-Einträgen in `role="group"` mit sichtbarer Überschrift. Gruppen und Reihenfolge: „Aktionen“ („Aufgabe anlegen“), „Navigation“ (Dashboard, Board, Kontakte, Einstellungen, Hilfe), „Darstellung“ („Dunkles Design aktivieren“ bzw. „Helles Design aktivieren“, „Sprache auf Englisch wechseln“ bzw. „Sprache auf Deutsch wechseln“), „Aufgaben“ (Treffer der Task-Suche, max. 8, Titel plus Spaltenname). Fuzzy-Matching: einfaches Teilsequenz-Scoring (Präfix > Wortanfang > Teilsequenz), Umlaute normalisiert (`localeCompare`/NFD), ohne Bibliothek. Tasten: ↑/↓ bewegen aktive Option (Rundlauf), Enter führt aus, Esc schließt (Fokus zurück an Auslöser), Home/End erste/letzte Option. Kein Treffer: Text „Keine Treffer für „{Eingabe}““ als `role="status"`. Ansage der Trefferzahl bei Eingabe (`polite`, entprellt). Task-Treffer öffnen `board?task={id}`. Rechts im Eintrag steht, wo vorhanden, das Kürzel als `kbd`.

### Einzeltasten-Kürzel (D-06)

`n` neuer Task, `/` Suchfeld, `?` Kürzel-Hilfe (Dialog „Tastenkürzel“ mit Tabelle: Strg/⌘+K, n, /, ?, im Board Leertaste/Pfeile aus Phase 5). Greifen nicht in `input`, `textarea`, `select`, `contenteditable`, nicht bei offenem Dialog/Popover, nicht mit Modifier (außer Strg/⌘+K). Abschaltbar in den Einstellungen (WCAG 2.1.4); Zustand in localStorage (`prefs.js`, Key `shortcuts`). Strg/⌘+K bleibt immer aktiv (Modifier-Kürzel).

### Einstellungen (`/settings`, D-07)

Seite mit `h1` „Einstellungen“ und Gruppen (`fieldset`/`legend`, Heading 20/700): 
1. „Darstellung“: Theme (Segmented: System, Hell, Dunkel), Dichte (Segmented: Komfortabel, Kompakt).
2. „Sprache“: Segmented Deutsch, English.
3. „Tastatur“: Schalter „Einzeltasten-Kürzel verwenden“ mit Beschreibung („n, / und ? funktionieren nur außerhalb von Eingabefeldern. Strg/⌘+K bleibt immer aktiv.“), Link „Alle Kürzel anzeigen“.
4. Platzhalterabschnitt „Daten“ wird erst in Phase 7 ergänzt; in Phase 6 nicht sichtbar.
Änderungen wirken sofort (kein Speichern-Button), Ansage „Einstellung gespeichert: {Name}.“ Dichte setzt `data-density` am `<html>`, Theme/Sprache bestehende Mechanik aus `prefs.js`; Dichte in localStorage (`density`), vor erstem Paint per Inline-Script gelesen. Shell-Eintrag „Einstellungen“ im Benutzermenü (Icon `settings`).

---

## Fokuspunkt und visuelle Hierarchie

- **Dashboard:** Fokuspunkt ist die Begrüßung (Display 28/700) gefolgt von der hervorgehobenen Kachel „Dringend“ (doppelt breit, größte Kennzahl). Danach Kachel „Überfällig“ und die Spaltenkacheln gleichrangig. Der einzige Verlauf im Blickfeld ist der Primärbutton (nur im Leerzustand).
- **Board mit Toolbar:** Fokuspunkt bleibt der Primärbutton „Aufgabe anlegen“; die Toolbar ist visuell zurückgenommen (Glas, neutrale Chips). Aktive Filter erkennt man an Haken, Zähler und Button „Filter zurücksetzen“.
- **Spaltenkopf:** WIP-Überschreitung ist das einzige Signal mit Warnrahmen, zusätzlich Icon und Text.
- **Command Palette:** Fokuspunkt ist das Suchfeld; die aktive Option führt per Linksbalken und Tint.
- **Einstellungen:** ruhige Liste, Fokuspunkt ist die erste Gruppe „Darstellung“; keine Primärbuttons.

---

## Komponentenvertrag (Phase 6)

Wiederverwendet: Dialog, Menü, Popover, Segmented, Chip, Toast, Announcer, Button, Icon, Karte, Spalte.

| Komponente | Markup und Varianten | Verhalten und A11y-Kern |
|------------|----------------------|--------------------------|
| Dashboard-Kachel | `<a class="stat-tile">` mit `<span class="stat-value">` und `<span class="stat-label">` | Ganze Kachel Link, Name zusammengesetzt; Container Queries für Raster |
| Greeting | `h1` mit Tageszeit-Funktion `greetingKey(date)` (unit-testbar, DOM-frei) | `lang` per Seite |
| Filter-Chip | `<button class="chip" aria-pressed aria-haspopup="true" popovertarget>` | Popover mit Checkboxgruppe, Esc schließt, Fokus zurück |
| Suchfeld | `<input type="search">` mit sichtbarem Label (visuell verborgen erlaubt) und Icon | Entprellung 200ms, `/` fokussiert |
| Filter-Modul | `src/board/filter.js` (`matches(task, filter)`, `parseQuery`, `serializeQuery`) | DOM-frei, per `node:test` |
| Spaltenmenü | `popover` `role="menu"` wie Phase 5 | Pfeiltasten über `menu.js` |
| WIP-Badge | `<span class="wip-badge" data-over>` mit Icon und Text | Nie nur Farbe; Announcer bei Zustandswechsel |
| Label-Pille | `<span class="label-pill" data-color="1..10">` | Text immer sichtbar |
| Farbwahl | `<fieldset role="radiogroup">` mit 10 `<input type="radio">` als Farbfelder | Pfeiltasten (native), `aria-label` Farbname |
| Command Palette | `<dialog class="palette">` Combobox-Muster, `src/app/palette.js` plus `fuzzy.js` (DOM-frei) | `aria-activedescendant`, Fokus bleibt im Eingabefeld |
| Kürzel-Modul | `src/app/shortcuts.js`, Ignorierregeln als reine Funktion `shouldHandle(event)` | WCAG 2.1.4 abschaltbar |
| Kürzel-Dialog | `<dialog>` mit Tabelle (`<th scope>`), `kbd`-Elemente | Öffnet per `?` und Link |
| Schalter | `<input type="checkbox" role="switch">` mit Label | Zustand Text „An“/„Aus“ neben dem Schalter |
| Einstellungsseite | `settings.html` plus `settings.js`/`settings.css` | Ladet nur eigenes JS/CSS (MPA) |

Neue Icons (Lucide, einzeln kopiert, im Sicherheitstest abgedeckt) **[Auto-Entscheidung]**: `search`, `settings`, `command`, `tag`, `pencil`, `trash-2`, `gauge`, `arrow-left`, `arrow-right`, `layout-dashboard`, `x`, `keyboard`. Vorhandene aus Phasen 3 bis 5 (z. B. `plus`, `check`, `ellipsis`, `triangle-alert`, `arrow-up`, `arrow-down`) werden nicht dupliziert; bei der Ausführung wird jedes Symbol gegen das Sprite geprüft und nur Fehlendes ergänzt. Summe neu: höchstens 12.

---

## Interaktion und Bewegung

- **Persistenz:** Spalten- und Label-CRUD über Repository (`createColumn`, `updateColumn`, `moveColumn`, `deleteColumn(id, targetColumnId)`, Label analog); UI optimistisch, bei Fehler Rollback und Toast (Copy unten). Filterzustand nicht im Repository, nur in der URL.
- **Spalte löschen:** Transaktional (Tasks verschieben, dann Spalte löschen); Toast „Spalte {Name} gelöscht. {n} Aufgaben liegen in {Ziel}.“ ohne Rückgängig (Bestätigung vorher) **[Auto-Entscheidung]**.
- **Dialoge:** Native `<dialog>`, Fokus initial auf erstem Feld (bei Löschen auf dem Bestätigungs-Gegenstück „Spalte behalten“), Fokus zurück an Auslöser, Esc schließt. Ein-/Ausblenden mit `@starting-style`, bei reduced motion ohne Animation.
- **Ansagen (Announcer, `polite`, DE/EN):** Trefferzahl, WIP-Überschreitung, Spalte angelegt/umbenannt/verschoben/gelöscht, Label gespeichert, Einstellung gespeichert. Entprellung 150ms wie Phase 5.
- **Spalten verschieben:** Menü ändert Reihenfolge, Fokus auf den Menüknopf der Spalte an neuer Position; Ansage „Spalte {Name} an Position {n} von {m}.“ View Transition nur ohne reduced motion.
- **Kürzel-Konflikte:** Leertaste/Pfeile aus Phase 5 nur auf fokussierter Karte; `n`, `/`, `?` nie bei aufgenommener Karte oder offenem Overlay.
- **Responsive:** Bis 640px: Toolbar umbricht in zwei Zeilen (Suche volle Breite, Chips darunter mit Umbruch), Palette fast vollbreit, Dashboard Einspalter. Reflow bei 320px ohne Horizontal-Scroll außer Board-Spalten (wie Phase 4).
- **Forced colors:** Chips aktiv über Haken-Icon plus `CanvasText`-Rand; WIP-Rand `Mark`/`CanvasText`; Label-Pillen mit `ButtonText`-Rand und Text sichtbar.
- **Datenhygiene:** Alle Namen (Spalte, Label, Task) nur per `textContent`; Länge: Spaltenname 1 bis 40, Label 1 bis 24 Zeichen; Query-Parameter werden validiert.
- **Zielgrößen:** alle Bedienelemente >= 40px (mobil 44px) außer Badge (nicht interaktiv); 2.5.8 erfüllt.

---

## Copywriting Contract

Alle Texte in `src/i18n/de.js` und `en.js` (Key-Parität per Test). Du-Form, sachlich, keine Ausrufezeichen, keine generischen Labels („Abbrechen“, „OK“, „Speichern“ allein verboten; Verb plus Objekt).

| Element | Copy DE | Copy EN |
|---------|---------|---------|
| Primary CTA (Board, unverändert) | Aufgabe anlegen | Add task |
| Primary CTA (Labels-Dialog) | Label anlegen | Create label |
| Dashboard Begrüßung | Guten Morgen, {Name} / Guten Tag, {Name} / Guten Abend, {Name} | Good morning, {name} / Good afternoon, {name} / Good evening, {name} |
| Dashboard Untertitel | {n} offene Aufgaben | {n} open tasks |
| Kachel Dringend | {n} dringend, nächste Frist {Datum} | {n} urgent, next due {date} |
| Kachel Dringend ohne Frist | {n} dringend, keine Frist gesetzt | {n} urgent, no due date set |
| Kachel Überfällig | {n} überfällig | {n} overdue |
| Kachel Spalte | {n} in {Spalte} | {n} in {column} |
| Dashboard Leerzustand Überschrift | Noch keine Aufgaben | No tasks yet |
| Dashboard Leerzustand Text | Lege deine erste Aufgabe an, dann erscheinen hier deine Kennzahlen. | Add your first task and your numbers will show up here. |
| Spaltenmenü aria | Spalte {Name}: Aktionen | Column {name}: actions |
| Menüeinträge Spalte | Spalte umbenennen / WIP-Limit festlegen / Als Erledigt-Spalte markieren / Markierung als Erledigt-Spalte entfernen / Spalte nach links verschieben / Spalte nach rechts verschieben / Spalte löschen | Rename column / Set WIP limit / Mark as done column / Remove done column mark / Move column left / Move column right / Delete column |
| WIP-Text | {n} von {max} | {n} of {max} |
| WIP-Überschreitung | {n} von {max}, Limit überschritten | {n} of {max}, limit exceeded |
| Ansage WIP | Spalte {Name} überschreitet das Limit: {n} von {max}. | Column {name} exceeds its limit: {n} of {max}. |
| Dialog Umbenennen (Titel / Button) | Spalte umbenennen / Name übernehmen | Rename column / Apply name |
| Dialog WIP (Titel / Button / Hilfe) | WIP-Limit festlegen / Limit übernehmen / Leer lassen für kein Limit. Erlaubt sind 1 bis 99. | Set WIP limit / Apply limit / Leave empty for no limit. 1 to 99 allowed. |
| Spalte hinzufügen (Button / Anlegen) | Spalte hinzufügen / Spalte anlegen | Add column / Create column |
| Spalte löschen (Titel) | Spalte „{Name}“ löschen? | Delete column “{name}”? |
| Spalte löschen (Text) | Die {n} Aufgaben dieser Spalte werden in die gewählte Spalte verschoben. | The {n} tasks in this column are moved to the column you choose. |
| Spalte löschen (Select-Label) | Aufgaben verschieben nach | Move tasks to |
| Spalte löschen (Bestätigen / Gegenstück) | Spalte löschen / Spalte behalten | Delete column / Keep column |
| Letzte Spalte | Spalte löschen (letzte Spalte) | Delete column (last column) |
| Labels verwalten (Button/Titel) | Labels verwalten | Manage labels |
| Label löschen (Titel) | Label „{Name}“ löschen? | Delete label “{name}”? |
| Label löschen (Text) | {n} Aufgaben tragen dieses Label. Es wird von allen entfernt. | {n} tasks carry this label. It is removed from all of them. |
| Label löschen (Bestätigen / Gegenstück) | Label löschen / Label behalten | Delete label / Keep label |
| Label Ansage | Label {Name} gespeichert. | Label {name} saved. |
| Label-Feld Fehler (doppelt) | Dieses Label gibt es schon. Wähle einen anderen Namen. | This label already exists. Choose a different name. |
| Suchfeld | Aufgaben durchsuchen | Search tasks |
| Chip-Namen | Zuweisung / Label / Priorität / Fällig | Assignee / Label / Priority / Due |
| Fällig-Optionen | Überfällig / Heute / Diese Woche / Ohne Datum | Overdue / Today / This week / No date |
| Filter-Button | Filter zurücksetzen | Reset filters |
| Trefferansage | {n} Aufgaben gefunden. / Keine Aufgaben gefunden. | {n} tasks found. / No tasks found. |
| Spalte ohne Treffer | Keine Treffer in dieser Spalte | No matches in this column |
| Filter Leerzustand Board | Keine Aufgaben passen zu deinen Filtern. Setze die Filter zurück oder ändere die Suche. | No tasks match your filters. Reset the filters or change your search. |
| Palette Titel / Platzhalter | Befehle und Aufgaben / Befehl oder Aufgabe eingeben | Commands and tasks / Type a command or task |
| Palette Gruppen | Aktionen / Navigation / Darstellung / Aufgaben | Actions / Navigation / Appearance / Tasks |
| Palette Befehle | Aufgabe anlegen / Zum Dashboard wechseln / Zum Board wechseln / Zu den Kontakten wechseln / Einstellungen öffnen / Hilfe öffnen / Dunkles Design aktivieren / Helles Design aktivieren / Sprache auf Englisch wechseln / Sprache auf Deutsch wechseln | Add task / Go to dashboard / Go to board / Go to contacts / Open settings / Open help / Switch to dark theme / Switch to light theme / Switch language to English / Switch language to German |
| Palette Kein Treffer | Keine Treffer für „{Eingabe}“. Probiere einen anderen Begriff. | No results for “{input}”. Try a different term. |
| Palette Kopf-Button aria | Befehle öffnen (Strg+K) | Open commands (Ctrl+K) |
| Kürzel-Dialog Titel | Tastenkürzel | Keyboard shortcuts |
| Kürzel-Dialog Schließen | Kürzel-Hilfe schließen | Close shortcut help |
| Kürzel-Beschreibungen | Neue Aufgabe anlegen / Suche fokussieren / Kürzel anzeigen / Befehle öffnen | Add a new task / Focus search / Show shortcuts / Open commands |
| Einstellungen Titel | Einstellungen | Settings |
| Einstellungen Gruppen | Darstellung / Sprache / Tastatur | Appearance / Language / Keyboard |
| Theme-Optionen | System / Hell / Dunkel | System / Light / Dark |
| Dichte-Optionen | Komfortabel / Kompakt | Comfortable / Compact |
| Kürzel-Schalter | Einzeltasten-Kürzel verwenden | Use single-key shortcuts |
| Kürzel-Beschreibung | n, / und ? funktionieren nur außerhalb von Eingabefeldern. Strg/⌘+K bleibt immer aktiv. | n, / and ? only work outside input fields. Ctrl/⌘+K is always active. |
| Link Kürzel | Alle Kürzel anzeigen | Show all shortcuts |
| Ansage Einstellung | Einstellung gespeichert: {Name}. | Setting saved: {name}. |
| Ansage Spalte angelegt | Spalte {Name} angelegt. | Column {name} created. |
| Ansage Spalte verschoben | Spalte {Name} an Position {n} von {m}. | Column {name} at position {n} of {m}. |
| Toast Spalte gelöscht | Spalte {Name} gelöscht. {n} Aufgaben liegen in {Ziel}. | Column {name} deleted. {n} tasks are now in {target}. |
| Fehler Spalte/Label (Toast) | Die Änderung konnte nicht gespeichert werden. Der alte Stand ist wiederhergestellt. Versuche es noch einmal. | The change could not be saved. The previous state is restored. Try again. |
| Fehler Spaltenname leer | Gib einen Namen für die Spalte ein. | Enter a name for the column. |
| Fehler WIP-Wert | Gib eine Zahl von 1 bis 99 ein oder lass das Feld leer. | Enter a number from 1 to 99 or leave the field empty. |
| Destructive confirmation | Spalte löschen: „Die {n} Aufgaben dieser Spalte werden in die gewählte Spalte verschoben.“ Label löschen: „{n} Aufgaben tragen dieses Label. Es wird von allen entfernt.“ | Delete column: “The {n} tasks in this column are moved to the column you choose.” Delete label: “{n} tasks carry this label. It is removed from all of them.” |

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | keine (shadcn nicht eingesetzt) | not applicable |
| Third-party Registries | keine | not applicable |
| Lucide Icons (Einzel-SVG, kopiert, ISC) | höchstens 12 neue Icons laut Liste | Ausführungs-Task: Ergänzung in `public/icons/icons.svg`, Prüfung per `test/unit/svg-safety.test.mjs`; Ergebnis bei der Ausführung mit Datum nachtragen |

---

## Akzeptanzkriterien für Planer und Auditor

1. Dashboard: Kennzahlen je Spalte, Dringend mit nächster Frist, Überfällig stimmen mit Repository-Daten überein; Kacheln führen ins gefilterte Board (Query-Parameter greifen); Begrüßung wechselt nach Tageszeit (`greetingKey` per `node:test`).
2. Spalten: Anlegen, Umbenennen, WIP-Limit, Erledigt-Markierung, Verschieben links/rechts, Löschen mit Pflicht-Zielspalte, letzte Spalte nicht löschbar; Persistenz nach Reload; Fokus nach jeder Aktion definiert.
3. WIP-Überschreitung sichtbar (Icon, Text, Rahmen) und angesagt; blockiert nicht.
4. Labels: Anlegen, Umbenennen, Farbwahl (10 Paare im Kontrast-Manifest bestanden, Hell und Dunkel), Löschen mit Bestätigung entfernt Label von Tasks.
5. Filter und Suche: UND/ODER-Logik per `node:test` (`matches`, `parseQuery`, `serializeQuery`); Trefferzahl angesagt; URL teilbar und beim Laden angewendet; „Filter zurücksetzen“ funktioniert; DnD bleibt konsistent bei aktivem Filter.
6. Palette: Strg/⌘+K öffnet, Combobox-Verhalten (`aria-activedescendant`, Pfeile, Enter, Esc, Home/End), Fuzzy-Treffer inkl. Umlaute (`fuzzy.js` per `node:test`), Navigation, Task anlegen, Task-Suche, Theme- und Sprachwechsel; Fokus kehrt zurück.
7. Kürzel `n`, `/`, `?` greifen nie in Eingabefeldern und bei offenem Overlay (`shouldHandle` per `node:test`); in Einstellungen abschaltbar und persistent (WCAG 2.1.4).
8. Einstellungen: Theme, Sprache, Dichte (kompakt: Zielgrößen >= 24px, real >= 40px), Kürzel-Schalter wirken sofort und überleben Reload ohne Theme-Flash.
9. Zielgrößen >= 24px, Fokus nie verdeckt (sticky Toolbar mit `scroll-padding`), `prefers-reduced-motion` respektiert, `forced-colors` geprüft.
10. axe (WCAG 2.2 AA) besteht für Dashboard, Board mit Filter, Palette offen, Labels-Dialog, Spalte-löschen-Dialog, Einstellungen; DE/EN, Hell/Dunkel, 320 und 1280px.
11. Genau ein Primärbutton pro Ansicht (oder keiner); Accent nur an den 7 gelisteten Stellen; keine Hex-Literale außerhalb der Tokens, keine Drittanbieter-Requests, keine Bibliothek; i18n-Key-Parität.
12. Manuell (Morgen-Checkliste): NVDA plus Firefox, VoiceOver für Palette, Trefferansagen, WIP-Ansage; Touch-Bedienung der Toolbar.

---

## Auto-Entscheidungen (Zusammenfassung)

1. Begrüßung nach Tageszeit: 05:00 bis 11:59 / 12:00 bis 17:59 / 18:00 bis 04:59.
2. Dashboard-Kachel „Spalte“ verlinkt per `column`-Parameter, hebt Spalte hervor statt andere auszublenden.
3. Aktive Filter-Chips ohne Accent: Haken-Icon, 2px-Rahmen, `aria-pressed`.
4. UND zwischen Filterkategorien, ODER innerhalb; Karten per `hidden`, Spalten bleiben sichtbar; `replaceState` beim Tippen, `pushState` beim Chipwechsel.
5. WIP-Limit ist weiche Grenze (blockiert nicht); Warnung nur per Icon, Text und Rahmen.
6. Spalten-Verschieben ausschließlich über Menü (kein Spalten-DnD); letzte Spalte nicht löschbar.
7. Label-Änderungen speichern beim Verlassen des Feldes; Farbnamen als `aria-label`.
8. Palette oben verankert (64px), Task-Treffer max. 8, Fuzzy-Scoring Präfix > Wortanfang > Teilsequenz.
9. Strg/⌘+K ist von der Abschaltung ausgenommen (Modifier-Kürzel, WCAG 2.1.4 erfüllt).
10. Dichte kompakt verkleinert nur Abstände, nie Zielgrößen unter 40px; Speicherung in localStorage.
11. Bis zu 12 neue Icons, nur Fehlendes wird ergänzt.
12. Kein Rückgängig-Toast beim Löschen von Spalte/Label (Bestätigungsdialog stattdessen).

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS (Verb plus Objekt, keine generischen Labels, Fehler mit Lösungsweg, Leerzustände, Destruktives mit Bestätigung)
- [x] Dimension 2 Visuals: PASS (Fokuspunkt je Ansicht benannt, Zustände nie nur über Farbe)
- [x] Dimension 3 Color: PASS (Accent-Liste 7 Punkte, keine Erweiterung, Chips/Kacheln/Palette nicht Accent)
- [x] Dimension 4 Typography: PASS (4 Größen 14/16/20/28, 2 Gewichte 400/700)
- [x] Dimension 5 Spacing: PASS (alle Maße Vielfache von 4; Ausnahmen 2px/12px dokumentiert)
- [x] Dimension 6 Registry Safety: PASS (kein shadcn, keine Third-Party-Registry, Icon-Test vorgesehen)

**Approval:** approved 2026-12-23
