---
phase: 4
slug: board-tasks-detail
status: approved
reviewed_at: 2026-12-23
shadcn_initialized: false
preset: none
created: 2026-12-23
---

# Phase 4 — UI Design Contract

> Visueller und Interaktions-Vertrag für Phase 4 (Board, Tasks & Detail). Erzeugt von gsd-ui-researcher, zu prüfen von gsd-ui-checker. Unbeaufsichtigter Lauf: Entscheidungen ohne Vorgabe sind als **[Auto-Entscheidung]** markiert.

**Quellen:** `04-CONTEXT.md` (D-01 bis D-12, gesperrt), `01-UI-SPEC.md` (Tiefsee), `03-UI-SPEC.md` (Struktur, Copywriting-Regeln), implementierte Tokens (`styles/10-tokens.css`: `--dot-todo/progress/feedback/done`, `--urgent/--medium/--low` plus `--tint-*`, `--avatar-1..6`), Komponenten in `styles/components/` und `src/ui/`, Icon-Sprite.

**Vererbungsregel:** Tokens, Typografie (4 Größen 14/16/20/28, Gewichte 400/700), Spacing-Skala (4..64), Farbrollen, Accent-Liste (7 Punkte), Bewegung, Glas, Zielgrößen (`--target` 40, `--target-touch` 44 bis 640px) und Fokusregeln gelten unverändert. Neue Hex-Literale verboten; neue Farbpaare ins Kontrast-Manifest `tools/contrast-pairs.mjs`. Keine Inline-Styles (Fortschrittsbreite per `inline`-freiem Weg: `<progress>` oder `data-`-Stufen, siehe Karte).

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none (Vanilla, kein shadcn; Gate entfällt) |
| Preset | nicht anwendbar |
| Component library | none (native `<dialog>`, `popover`, `<form>`, `<progress>`, `<input type=date/file>`) |
| Icon library | Lucide (ISC), bestehendes Sprite; neue Icons siehe Komponentenvertrag |
| Font | Manrope Variable (selbst gehostet), unverändert |

---

## Spacing Scale

Unverändert (4, 8, 16, 24, 32, 48, 64).

| Token | Value | Phase-4-Verwendung |
|-------|-------|--------------------|
| xs | 4px | Icon-Text in Badges, Abstand Label-Chips, Avatar-Überlappung (-4px negativ nur als Margin, Vielfaches von 4) |
| sm | 8px | Abstand Kartenelemente (bequem), Abstand Karten in Spalte (kompakt), Chip-Padding |
| md | 16px | Kartenpadding (bequem), Spaltenpadding, Formularfeldabstand, Mobile-Seitenrand |
| lg | 24px | Dialog-Innenabstand, Abstand Detailabschnitte |
| xl | 32px | Seitenrand Desktop, Spaltenabstand |
| 2xl | 48px | Abstand Seitenkopf zu Board |
| 3xl | 64px | Leerzustand Archiv vertikal |

Phase-4-Maße (Vielfache von 4):
- Spaltenbreite Desktop: `minmax(280px, 1fr)` je Spalte, 4 Spalten ab 1200px nebeneinander; darunter horizontal scrollbar (`overflow-x: auto`). Mobile (<= 640px): Spalte 85 % der Breite, `scroll-snap-type: x mandatory`, `scroll-snap-align: start`, `scroll-padding-inline: 16px`.
- Kartenpadding: bequem 16px, kompakt 8px 16px. Kartenradius 16px (`--radius-lg`), Spaltenradius 20px (`--radius-xl`).
- Avatar auf Karte 24px (Ziel nicht interaktiv), im Formular 32px; Prioritäts-Icon 16px; Fortschrittsbalken Höhe 8px.
- Dialog max-Breite 640px (Task), 960px (Lightbox), Archiv 640px; Mobile: Dialog volle Breite, `max-block-size: 100dvh`, Innenabstand 16px.
- Anhang-Thumbnail 96px quadratisch (`object-fit: cover`), Abstand 8px. Der gesamte Thumbnail ist ein Button (>= 40px).
- Karte als Ganzes: Mindesthöhe 56px; die Karte ist ein Ziel (Link zum Detail), innere Aktionen entfallen auf der Karte (Menü kommt Phase 5/6).
- Fokus-Verdeckung (2.4.11): Quick-Add-Feld und Toast-Stapel verdecken keinen Fokus; Spaltenliste `scroll-padding-block-end` = `--toast-stack-h`.

Exceptions: 3px `outline-offset`, 2px Rahmen für Auswahlzustände; sonst keine.

---

## Typography

Unverändert (4 Größen, 2 Gewichte).

| Role | Size | Weight | Line Height | Phase-4-Zuordnung |
|------|------|--------|-------------|-------------------|
| Body | 16px | 400 | 1.5 | Beschreibung im Detail, Eingabefelder, Subtask-Text, Toast |
| Body (Betont) | 16px | 700 | 1.5 | Kartentitel, Subtask-Titel bleibt 400 |
| Label | 14px | 700 | 1.4 | Spaltenkopf-Titel, Feldlabels, Buttons, Badges, Label-Chips, Fortschritt "x/y", Anzahl. Ausnahme Gewicht 400: gekürzte Kartenbeschreibung (14/400, `--muted`, max. 2 Zeilen via `line-clamp`), Hilfe- und Fehlertexte, Dateiname/-größe |
| Heading | 20px | 700 | 1.2 | Dialogtitel (Task, Archiv, Lightbox), Detail-Abschnittsüberschriften (`h3`) |
| Display | 28px | 700 | 1.2 | Seitentitel `h1` "Board", Task-Titel im Detail-Dialog (`h2`) |

Keine weitere Größe; Spaltenanzahl 14/700 im Chip.

---

## Color

Unverändert (Dominant 60 % `--bg`, Secondary 30 % Glas `--surface`, Accent 10 %, Destructive `--danger-fill`).

| Fläche | Token |
|--------|-------|
| Spalte | `--surface-col` (Glas, opaker Fallback), Radius 20px |
| Karte | `--surface` bzw. `--surface-solid`, Rahmen 1px `--line`; Hover nur `--border-control` plus 2px Anheben (entfällt bei reduced motion) |
| Spaltenpunkt vor Titel | `--dot-todo`, `--dot-progress`, `--dot-feedback`, `--dot-done` (dekorativ, Titel trägt die Information) |
| Priorität Dringend | Icon `chevrons-up`, Text, Farbe `--urgent` auf `--tint-urgent` |
| Priorität Mittel | Icon `equal`, `--medium` auf `--tint-medium` |
| Priorität Niedrig | Icon `chevrons-down`, `--low` auf `--tint-low` |
| Fälligkeit Überfällig | Icon `triangle-alert`, Text "Überfällig", `--urgent` auf `--tint-urgent` |
| Fälligkeit Heute | Icon `clock`, Text "Heute", `--medium` auf `--tint-medium` |
| Fälligkeit Bald | Icon `calendar`, Text "Bald", Chip `neutral` |
| Fälligkeit sonst | Icon `calendar`, Datum (`Intl.DateTimeFormat`), `neutral` |
| Label-Chip | Chip `neutral` mit Textlabel; Farbpunkt entfällt (Phase 6 führt Labelfarben ein) **[Auto-Entscheidung]** |
| Archiv-Hinweis, Info | Chip `neutral` mit `info`-Icon |

Alle neuen Text-auf-Tint-Paare ins Kontrast-Manifest (>= 4,5:1 in Hell und Dunkel). Status nie nur über Farbe (Icon plus Text, D-06).

Accent reserved for in Phase 4 (Teilmenge der 7 Punkte, keine Erweiterung):
1. Primärbutton-Verlauf, genau einer pro Ansicht und Dialog: Board "Aufgabe anlegen" (Seitenkopf), Dialog neu "Aufgabe speichern", Dialog bearbeiten "Änderungen speichern", Archiv-Dialog: keiner (nur sekundäre Aktionen).
2. Fokusring.
3. Aktiver Nav-Eintrag "Board".
4. Checkboxen (Subtasks, Zuweisung, Labels) im Zustand "aktiv", Dichte-Segmented (ausgewählte Option).
5. Subtask-Fortschrittsbalken (Verlaufsfüllung) und Chip `data-tone="accent"` (nur: Zähler "+n" gibt es nicht als Accent; Chip accent entfällt in Phase 4).
6. Links im Fließtext.
7. Logo-Kachel.

Nicht Accent: Karten, Spaltenköpfe, Quick-Add-Feld, Prioritäts- und Fälligkeits-Badges, Lightbox-Controls, Avatare.

Destructive: "Aufgabe löschen" (`data-variant="danger"`, im Detail), "Endgültig löschen" (Archiv, `danger`), "Bild löschen" (Lightbox, `danger`). Alle ohne Bestätigungsdialog: Undo-Toast (TSK-05). Ausnahme **[Auto-Entscheidung]**: "Endgültig löschen" im Archiv ist unwiderruflich und bekommt als Absicherung ebenfalls Undo-Toast (D-11-Mechanik), keinen Dialog.

---

## Layout-Vertrag

### Board-Seite (`board.html`)

Shell aus Phase 3. `h1` "Board" (Display), rechts im Seitenkopf in Reihenfolge: Dichte-Umschalter (Segmented "Kompakt | Bequem", Gruppe `role="radiogroup"` bzw. Fieldset-Legende "Kartendichte", persistiert in LocalStorage `join.density`, Standard "Bequem" **[Auto-Entscheidung]**), Button `secondary` "Archiv" (Icon `archive`), Primärbutton "Aufgabe anlegen" (Icon `plus`). Mobil: `h1` oben, darunter eine Zeile mit den drei Steuerungen (umbrechend, kein Overflow bei 320px); Dichte-Umschalter mobil nur Icon plus Text-Label (Text sichtbar, >= 44px).

Board-Region: `<div class="board" role="region" aria-label="Board" tabindex="0">` (scrollbarer Bereich bekommt Fokus, 2.1.1) mit `<section class="column" data-column-id aria-labelledby>` je Spalte.

**Spalte:** Kopf: Farbpunkt (aria-hidden), `h2` Spaltenname (Label 14/700), Anzahl als Chip `neutral` (Text "3", `aria-label="3 Aufgaben"` über sichtbaren Text plus visuell verborgenen Zusatz "Aufgaben"), rechts Button "+" (Icon-Button 40px, `aria-label="Aufgabe zu {Spalte} hinzufügen"`) und Spaltenmenü-Button `ellipsis` ("Spaltenmenü {Spalte}", Menü: "Alle Erledigten archivieren" nur in der Erledigt-Spalte, sonst Menü ohne Einträge nicht gerendert; Menü-Button erscheint nur in der Erledigt-Spalte **[Auto-Entscheidung]**, Phase 6 ergänzt es für alle). Darunter `<ul class="cards" data-column-id>` mit `<li>` je Karte, `data-task-id` am `<li>` (Integration Phase 5). Spaltenkopf sticky innerhalb der Spalte (opaker Hintergrund). Spalte scrollt vertikal intern ab `max-block-size: calc(100dvh - 224px)` auf Desktop; Mobil scrollt die Seite.

**Quick-Add (D-07):** Klick auf "+" blendet am Listenende ein `<form class="quick-add">` ein: Eingabefeld (Label sichtbar versteckt per `visually-hidden` nicht erlaubt: sichtbares Label "Titel der neuen Aufgabe" 14/700 über dem Feld), Placeholder nur Beispiel. Enter legt an, Feld leert sich, Fokus bleibt, neue Karte wird sichtbar (scrollIntoView `nearest`), Ansage. Leerer Titel bei Enter: Feld `aria-invalid`, Fehlertext "Gib einen Titel ein.", kein Anlegen. Esc oder Button "Fertig" (Textbutton) schließt, Fokus zurück auf das "+" der Spalte. Der "+"-Button trägt `aria-expanded`. Genau ein Quick-Add gleichzeitig offen (das andere schließt).

**Karte (D-05):** `<article class="card-task">` im `<li>`; Titel ist der Link (`<a href="/board?task=<id>">`, Stretched-Link über ::after, ganze Karte klickbar, Fokusring umschließt Karte via `:has(:focus-visible)`). Aufbau von oben nach unten:
1. Label-Chips (bis 3 sichtbar, danach Chip "+n"; leer: Zeile entfällt).
2. Titel (16/700, max. 2 Zeilen, `line-clamp`).
3. Beschreibung gekürzt (14/400 muted, 2 Zeilen; nur "Bequem", in "Kompakt" ausgeblendet).
4. Subtask-Fortschritt (nur wenn Subtasks vorhanden): `<progress value max>` 8px mit Verlaufsfüllung plus Text "1/2 Unteraufgaben" (Label 14/700); `<progress>` trägt `aria-label`. In "Kompakt": nur Text "1/2" plus Icon `list-checks`, kein Balken.
5. Fußzeile: links Prioritäts-Badge (Icon plus Text), Fälligkeits-Badge (Icon plus Text, nur wenn Datum gesetzt); rechts Avatare (24px, max. 3, danach Chip "+n", Namen in visuell verborgenem Text "Zugewiesen: A, B, C" für Screenreader; Avatare `aria-hidden`).
Kompakt: Kartenpadding 8px 16px, Beschreibung und Balken weg, Fußzeile bleibt einzeilig. Dichte-Wechsel per CSS (`[data-density="compact"]` am `.board`), kein Neuaufbau, Ansage "Kartendichte: Kompakt." (Live-Region, nicht-unterbrechend).
Reihenfolge der Kartenlisten per Repository-Rang; Tab-Reihenfolge = DOM (Karten-Link je Karte, keine weiteren Tab-Stopps auf der Karte).

**Leerzustand je Spalte (BRD-08):** innerhalb der `<ul>` ein `<li class="empty">` (Icon 24px, Heading-Text, Body 14, Aktion): Aktion ist der Textbutton "Aufgabe hinzufügen" (öffnet Quick-Add der Spalte). Siehe Copy. Verschwindet mit der ersten Karte (`:has()` oder JS).

**Board leer (keine Aufgaben, alle 4 Spalten leer):** Spaltenleerzustände genügen; zusätzlich Hinweiszeile unter dem Seitenkopf **[Auto-Entscheidung]** entfällt (Redundanz). Ladezustand: 4 Skelett-Spalten (`aria-busy="true"` am Board, Skelett-Karten ohne Animation bei reduced motion), Ansage "Board wird geladen…" nur wenn > 300 ms. Fehler beim Laden: Fehlerzusammenfassung-Block im Board-Bereich mit Button "Erneut laden".

### Task-Dialog (Anlegen, Detail, Bearbeiten; D-01 bis D-03)

Ein `<dialog class="task-dialog" aria-labelledby>`, per `showModal()`; Hintergrund inert (nativ), Fokus gefangen, Esc schließt, Fokus kehrt zum Auslöser zurück (Karte bzw. Button; bei gelöschter Karte: nächste Karte der Spalte, sonst Spalten-"+"). URL: `?task=<id>` (Detail), `?new=1` (Anlegen, optional `&column=<id>`); Öffnen per `pushState`, Schließen per `replaceState` ohne Parameter, Zurück-Taste schließt (popstate).

**Aufbau (Formularmodus, Anlegen und Bearbeiten):** Dialogkopf `h2` ("Aufgabe anlegen" bzw. "Aufgabe bearbeiten"), Schließen-Button `x` (Icon-Button, `aria-label="Schließen"`). Inhalt in Reihenfolge (= Tab-Folge), einspaltig, ab Container >= 560px Zweispalt für Priorität und Fälligkeit:
1. Titel (Pflicht, `maxlength` 120, Zähler nicht nötig).
2. Beschreibung (`<textarea>` 4 Zeilen, `maxlength` 2000, `field-sizing: content` als Enhancement).
3. Fälligkeit (`<input type="date">`, Hinweis "Optional", `min` nicht gesetzt: vergangene Daten erlaubt für Import-Fälle **[Auto-Entscheidung]**).
4. Priorität: `<fieldset>` "Priorität" mit drei Radio-Karten (Icon plus Text; Standard "Mittel"; Zustand durch Haken/Rahmen 2px, nicht nur Farbe).
5. Zugewiesen an: `<fieldset>` "Zugewiesen an" mit Checkbox-Liste aller Kontakte (Avatar 32px, Name, "(Du)" beim eigenen); bei > 6 Kontakten scrollbare Liste (max. 240px) mit Suchfeld-Filter entfällt in v1 **[Auto-Entscheidung]**. Ausgewählte als Chips unter dem Fieldset nicht doppelt anzeigen (Zählhinweis "2 ausgewählt" in Legende per Live-Region).
6. Labels: `<fieldset>` "Labels" mit Checkbox-Chips (Feature, Bug, Technik, Design).
7. Unteraufgaben: `<fieldset>` "Unteraufgaben": Liste (`<ul>`): je Zeile Checkbox, Text (bearbeitbar als Inline-Input im Formularmodus), Button `trash-2` "Unteraufgabe {Titel} löschen" (40px). Darunter Eingabefeld "Neue Unteraufgabe" plus Button "Unteraufgabe hinzufügen" (Enter im Feld fügt hinzu, Fokus bleibt im Feld, Ansage). Max. 20 **[Auto-Entscheidung]**.
8. Anhänge: Bereich `h3` "Anhänge": Datei-Button (`<input type=file accept="image/jpeg,image/png,image/webp,image/gif" multiple>` mit sichtbarem Button "Bilder hinzufügen", Icon `image-plus`), Dropzone nicht nötig (kein DnD in Phase 4, **[Auto-Entscheidung]**), Hilfetext "JPEG, PNG, WebP oder GIF, bis 5 MB je Bild, höchstens 10 Bilder. Ortsdaten und Kamera-Infos werden entfernt." Liste der Thumbnails (96px) mit je Button `x` "Bild {Name} entfernen" (40px, Ecke).
Fußzeile (sticky im Dialog, opaker Hintergrund): links `ghost`-Button "Eingaben verwerfen" (Anlegen) bzw. "Änderungen verwerfen" (Bearbeiten), rechts Primär "Aufgabe speichern" bzw. "Änderungen speichern". Im Bearbeiten-Modus zusätzlich links "Aufgabe löschen" (`danger`, trash-2). Enter im Titelfeld sendet; in Textarea nicht.

**Aufbau (Detailmodus, nur Lesen, D-02):** `h2` Titel (Display), Zeile mit Prioritäts- und Fälligkeits-Badge, Labels als Chips; `<dl>` mit "Beschreibung" (Text, `white-space: pre-wrap`; leer: "Keine Beschreibung."), "Fällig am" (Datum lang formatiert plus relative Angabe, z. B. "in 2 Tagen"), "Spalte", "Zugewiesen an" (Liste Avatar 32px plus Name, leer "Niemand zugewiesen"), "Unteraufgaben" (Fortschritt `<progress>` plus Liste mit **bedienbaren** Checkboxen; Abhaken speichert sofort, Ansage "Unteraufgabe erledigt, 2 von 3."), "Anhänge" (Thumbnail-Buttons). Fußzeile: Primär "Aufgabe bearbeiten" (Verlauf; einziger Primärbutton), `secondary` "Archivieren" (nur Erledigt-Spalte, Icon `archive`), `danger` "Aufgabe löschen". Fokus beim Öffnen: auf den `h2` (`tabindex="-1"`) im Detailmodus, auf Titelfeld im Formularmodus. Wechsel Detail zu Formular: Fokus auf Titelfeld; nach Speichern zurück ins Detail, Fokus auf "Aufgabe bearbeiten". Anlegen schließt den Dialog, Fokus auf die neue Karte, Toast.

**Ungespeicherte Änderungen:** Esc, Schließen-Button und "…verwerfen" verwerfen ohne Zusatzdialog bei unveränderten Daten; bei veränderten Daten (dirty) erscheint statt Verlust ein Inline-Hinweis im Dialog (`role="alert"`, Icon `triangle-alert`): "Es gibt ungespeicherte Änderungen." mit zwei Buttons "Weiter bearbeiten" (Fokus zurück ins Formular) und "Änderungen verwerfen" (`danger`). **[Auto-Entscheidung]** (Task-Formular ist umfangreich; Datenverlust vermeiden, 3.3.4-nah). Gilt nicht beim Quick-Add.

**Validierung:** wie Phase 3: `novalidate`, Fehlerzusammenfassung (`role="alert"`, Fokus) mit Links, je Feld `aria-invalid` plus `aria-describedby`. Pflicht: nur Titel. Anhangfehler je Datei als Liste unter dem Datei-Button (Datei-Name plus Grund), `role="status"`.

### Lightbox (D-10)

Eigenes `<dialog class="lightbox" aria-label="Bildansicht">` über dem Task-Dialog (geschachtelt per `showModal()`, Top Layer). Inhalt: Bild (`max-block-size: calc(100dvh - 160px)`, `object-fit: contain`, `alt` = Dateiname, **[Auto-Entscheidung]** da kein freier Alt-Text in v1), Zähler "2 von 5" (Label), Buttons: `chevron-left` "Vorheriges Bild", `chevron-right` "Nächstes Bild" (je 44px, an Rändern deaktiviert nicht: bei erstem/letztem Bild `disabled` mit sichtbarem Zustand, **[Auto-Entscheidung]** kein Umlauf), "Herunterladen" (`secondary`, Icon `download`, `<a download href=blob>`), "Bild löschen" (`danger`, nur im Bearbeiten-Modus, im Detailmodus sichtbar nicht **[Auto-Entscheidung]** (Löschen ist Änderung)), "Schließen" (`x`). Pfeiltasten links/rechts wechseln, Esc schließt nur die Lightbox, Fokus zurück zum auslösenden Thumbnail. Bildwechsel wird angesagt ("Bild 3 von 5"). `revokeObjectURL` beim Schließen und Wechsel. Mobil: Buttons unter dem Bild, Wischen optional **[Auto-Entscheidung]** entfällt (Buttons genügen, 2.5.1).

### Archiv (D-12)

`<dialog class="archive-dialog">` per Button "Archiv" (Deep-Link `/board?archive=1`, Zurück schließt). Titel "Archiv". Liste `<ul>` archivierter Aufgaben (neueste Archivierung zuerst): Zeile = Titel (16/700), Archivierungsdatum (14/400 muted, `<time>`), Aktionen `secondary` "Wiederherstellen" (Icon `archive-restore`) und `danger` "Endgültig löschen" (Icon `trash-2`); Aktionsnamen mit Aufgabentitel per `aria-label`/`aria-describedby` eindeutig ("Aufgabe {Titel} wiederherstellen"). Oben `secondary`-Button "Archiv leeren" entfällt **[Auto-Entscheidung]** (zu riskant, kein Bedarf in v1). Wiederherstellen legt die Aufgabe zurück in die Spalte "Erledigt" (Ende), Toast "Aufgabe wiederhergestellt." Fokus nach Aktion: nächste Zeile, sonst vorherige, sonst Leerzustand-Text (`tabindex="-1"`). Leer: Leerzustand mit Icon `archive`. Karten im Archiv sind nicht öffnbar (nur Aktionen) **[Auto-Entscheidung]**.

---

## Fokuspunkt und visuelle Hierarchie

- **Board:** Erster Blickpunkt ist der Primärbutton "Aufgabe anlegen" neben dem `h1`, danach die vier Spalten; die Karten tragen über Titel (16/700) und Fußzeilen-Badges. Einziger Verlauf im Blickfeld ist der Primärbutton, plus kleine Verlaufsbalken der Subtask-Fortschritte als ruhige Sekundärakzente.
- **Detail-Dialog:** Task-Titel (Display 28/700) dominiert, Primärbutton "Aufgabe bearbeiten" am Fuß; Badges direkt darunter geben den Status in einem Blick.
- **Formular-Dialog:** Titelfeld ist das erste und größte Feld, Primärbutton unten rechts in der sticky Fußzeile.
- **Archiv:** Zeilenliste ohne Primärbutton; Fokus auf Titel plus "Wiederherstellen" (`secondary`).

---

## Komponentenvertrag (Phase 4)

Wiederverwendet: Button, Feld, Chip, Avatar, Dialog, Toast, Menü, Segmented, Checkbox, Fehlerzusammenfassung, Announcer, Leerzustand.

| Komponente | Markup und Varianten | Verhalten und A11y-Kern |
|------------|----------------------|--------------------------|
| Spalte | `<section class="column" data-column-id aria-labelledby>` mit `h2` | Anzahl im Chip, Überschriftenebene `h2` (unter `h1`) |
| Kartenliste | `<ul class="cards" data-column-id>` | stabile `data-task-id` am `<li>`, DOM-Reihenfolge = Rang |
| Task-Karte | `<article class="card-task" data-density>` mit Stretched-Link | Ganze Karte klickbar, ein Tab-Stopp, Fokusring um die Karte, Name per Link-Text = Titel; Prioritäts-/Fälligkeitstext ist Teil des Zugriffsnamens über `aria-describedby` auf die Fußzeile |
| Prioritäts-Badge | `.badge[data-priority]` Icon 16px plus Text | Icon `aria-hidden`, Text sichtbar |
| Fälligkeits-Badge | `.badge[data-due="overdue|today|soon|later"]` Icon plus Text, `<time datetime>` | "Bald" = 1 bis 2 Tage; Berechnung lokale Tagesgrenze; Datum per `Intl.DateTimeFormat` |
| Fortschritt | `<progress>` plus Text "x/y" | Zugriffsname "Unteraufgaben", Wert als Text, Füllung Verlauf, in `forced-colors` Systemfarbe |
| Avatar-Stapel | `.avatar-stack` | max. 3, "+n" als Chip, versteckter Text für Screenreader |
| Quick-Add | `<form class="quick-add">` | siehe Layout; Ansage nach Anlegen |
| Dichte-Umschalter | `.segmented` mit Radios | Wechsel wirkt sofort, wird in LocalStorage gespeichert und angesagt |
| Task-Dialog | `<dialog class="task-dialog">` (Modi: view, edit, create) | Modus-Attribut `data-mode`; Fokusmanagement wie oben |
| Subtask-Zeile | `<li class="subtask">` Checkbox + Text + Löschen | Checkbox 24px Box, Zeile 40px; Löschen mit Undo nicht nötig im Formular (Datenänderung erst beim Speichern) |
| Thumbnail | `<button class="thumb"><img alt></button>` | öffnet Lightbox, `aria-label="Bild {n} von {m} ansehen: {Name}"` |
| Lightbox | `<dialog class="lightbox">` | siehe Layout |
| Archiv-Zeile | `<li class="archive-row">` | siehe Layout |
| Dirty-Hinweis | `<div role="alert" class="inline-notice">` | siehe Layout |

Neue Icons (Lucide, einzeln kopiert, im Sicherheitstest abgedeckt): `clock`, `calendar`, `archive`, `archive-restore`, `list-checks`, `image-plus`, `download`, `chevron-right`. Bestehend und genutzt: `plus`, `x`, `ellipsis`, `check`, `chevrons-up`, `equal`, `chevrons-down`, `info`, `triangle-alert`, `trash-2`, `pencil`, `chevron-left`. Summe neu: 8.

---

## Interaktion und Bewegung

- Tokens und `prefers-reduced-motion` unverändert. Erlaubt: Farbwechsel, Dialog/Popover/Toast Ein-/Ausblenden (`@starting-style`), Karten-Hover-Anheben 2px (nicht bei reduced motion). View Transition für neue/entfernte Karte optional per Feature-Detect, nie Voraussetzung. Keine Bewegung beim Dichte-Wechsel.
- **Anlegen:** Speichern validiert, schreibt über Repository, schließt, Fokus auf neue Karte (scroll nearest), Toast "Aufgabe gespeichert." Speicherfehler: Dialog bleibt offen, Toast mit Fehlertext, Eingaben bleiben erhalten.
- **Bearbeiten:** wie oben. Subtask-Abhaken im Detailmodus speichert sofort (optimistisch, bei Fehler Zurücksetzen plus Toast).
- **Löschen (D-11, TSK-05):** "Aufgabe löschen" (Detail oder Formular) schließt den Dialog, blendet die Karte sofort aus, Toast "Aufgabe gelöscht." mit Aktion "Rückgängig". **Zeitlimit-Entscheidung [Auto-Entscheidung]:** Der Toast mit Aktion schließt nie automatisch (Phase-1-Regel, WCAG 2.2.1). Endgültig gelöscht wird beim Schließen des Toasts (Schließen-Button), bei einer nachfolgenden neuen Lösch-Aktion (vorheriger wird festgeschrieben, ein Undo-Toast zur Zeit) und beim Verlassen der Seite (`pagehide`, sofort festschreiben). Kein Countdown. Fokus nach dem Löschen: nächste Karte der Spalte, sonst vorherige, sonst Spalten-"+". Rückgängig: Karte erscheint an alter Position, Fokus auf der Karte, Ansage "Aufgabe wiederhergestellt." Blob-Anhänge werden erst beim Festschreiben entfernt.
- **Archivieren:** Aus Detailmodus (nur Erledigt-Spalte) oder Spaltenmenü "Alle Erledigten archivieren": Karten verschwinden, Toast "Aufgabe archiviert." bzw. "{n} Aufgaben archiviert." mit "Rückgängig". Spaltenmenü-Eintrag ist deaktiviert (nicht `disabled`, sondern `aria-disabled` mit Hinweis "Keine erledigten Aufgaben.") wenn leer **[Auto-Entscheidung]**; alternativ Eintrag ausgeblendet ist verboten, damit das Menü nie leer ist.
- **Anhänge (D-09):** Auswahl, dann pro Datei: Typ- und Größenprüfung (Typ per Dateikopf, nicht nur Endung), Neukodierung (`createImageBitmap` plus Canvas, max. 2000 px lange Kante, WebP Qualität 0,85, Fallback JPEG 0,85 wenn WebP-Encoding nicht unterstützt; GIF/animiert wird zum Standbild des ersten Frames, Hinweis im Ergebnis). Fortschritt: je Datei Zeile mit Status "Wird verarbeitet…" (`aria-busy`), Abschluss angesagt "{Name} hinzugefügt." Fehler je Datei benannt (zu groß, falscher Typ, Limit erreicht, Dekodierfehler). Hochgeladene Vorschauen via `URL.createObjectURL`, `revokeObjectURL` beim Entfernen und Dialog-Schließen.
- **Tastatur:** Karte Enter öffnet Detail (Link). Tab-Reihenfolge Board: Seitenkopf-Steuerungen, Board-Region (`tabindex=0`), je Spalte "+" / Menü / Karten-Links. Dialog: Tab-Fokusfalle nativ, Shift+Tab rückwärts, Esc schließt (mit Dirty-Hinweis). Lightbox: Pfeile, Esc. Quick-Add: Enter, Esc. Phase 5 setzt Pfeil-/Greif-Tasten auf die Karte; Phase 4 vergibt auf der Karte keine eigenen Tastenkürzel.
- **Ankündigungen (Announcer):** Aufgabe angelegt ("Aufgabe {Titel} in {Spalte} angelegt."), gespeichert, gelöscht, archiviert, wiederhergestellt, Subtask abgehakt, Bild hinzugefügt/entfernt, Dichte gewechselt, Bildwechsel Lightbox. Höflich (`polite`), Texte kurz.
- **Zielgrößen:** >= 24px überall, Standard 40px, mobil 44px (Icon-Buttons, Checkboxen-Labelflächen, Thumbnails, Subtask-Zeilen).
- **Reflow/Zoom:** 320px ohne Zwei-Richtungs-Scrollen (Board horizontal scroll ist erlaubt, da Spalten als Karussell/Region bewusst; Dialoge und Formulare scrollen nur vertikal); 200 % Zoom ohne Verlust; Dialog mit sticky Fußzeile, bei 400 % Zoom Fußzeile nicht sticky (Medienabfrage `max-height`), damit Inhalt nicht verdeckt wird.
- **Forced colors:** Karten, Badges und Fortschritt mit `CanvasText`-Rand; Priorität/Fälligkeit bleiben über Icon plus Text lesbar.
- **Datenhygiene:** Alle Nutzertexte per `textContent`; Beschreibung `pre-wrap`, kein HTML. Deep-Link `?task=<id>` mit unbekannter ID: Dialog öffnet nicht, Toast "Diese Aufgabe gibt es nicht (mehr)." und Parameter wird entfernt.

---

## Copywriting Contract

Alle Texte in `src/i18n/de.js` und `en.js` (Key-Parität per Test). Du-Form, sachlich, keine Ausrufezeichen, keine generischen Labels ("Abbrechen", "OK" verboten; Verb plus Objekt).

| Element | Copy DE | Copy EN |
|---------|---------|---------|
| Primary CTA (Board) | Aufgabe anlegen | Add task |
| Dialog-Primär (neu) | Aufgabe speichern | Save task |
| Dialog-Primär (Bearbeiten) | Änderungen speichern | Save changes |
| Detail-Primär | Aufgabe bearbeiten | Edit task |
| Verwerfen (neu / Bearbeiten) | Eingaben verwerfen / Änderungen verwerfen | Discard input / Discard changes |
| Dirty-Hinweis | Es gibt ungespeicherte Änderungen. | You have unsaved changes. |
| Dirty-Aktionen | Weiter bearbeiten / Änderungen verwerfen | Keep editing / Discard changes |
| Dialog-Titel | Aufgabe anlegen / Aufgabe bearbeiten | Add task / Edit task |
| Schließen | Schließen | Close |
| Spalten (Standard) | To do, In Arbeit, Warte auf Feedback, Erledigt | To do, In progress, Awaiting feedback, Done |
| Spalten-Plus aria | Aufgabe zu {Spalte} hinzufügen | Add task to {column} |
| Anzahl aria | {n} Aufgabe(n) (Plural via `Intl.PluralRules`) | {n} task(s) |
| Quick-Add Label | Titel der neuen Aufgabe | Title of the new task |
| Quick-Add Fertig | Fertig | Done adding |
| Quick-Add Fehler | Gib einen Titel ein. | Enter a title. |
| Felder | Titel, Beschreibung, Fällig am, Priorität, Zugewiesen an, Labels, Unteraufgaben, Anhänge | Title, Description, Due date, Priority, Assigned to, Labels, Subtasks, Attachments |
| Prioritäten | Dringend, Mittel, Niedrig | Urgent, Medium, Low |
| Standard-Labels | Feature, Bug, Technik, Design | Feature, Bug, Technical, Design |
| Fälligkeit | Überfällig, Heute, Bald | Overdue, Today, Soon |
| Fortschritt | {x}/{y} Unteraufgaben | {x}/{y} subtasks |
| Neue Unteraufgabe | Neue Unteraufgabe / Unteraufgabe hinzufügen | New subtask / Add subtask |
| Unteraufgabe löschen aria | Unteraufgabe {Titel} löschen | Delete subtask {title} |
| Subtask abgehakt (Ansage) | Unteraufgabe erledigt, {x} von {y}. | Subtask done, {x} of {y}. |
| Bilder hinzufügen | Bilder hinzufügen | Add images |
| Anhang-Hilfe | JPEG, PNG, WebP oder GIF, bis 5 MB je Bild, höchstens 10 Bilder. Ortsdaten und Kamera-Infos werden entfernt. | JPEG, PNG, WebP or GIF, up to 5 MB each, at most 10 images. Location data and camera info are removed. |
| Bild entfernen aria | Bild {Name} entfernen | Remove image {name} |
| Fehler Dateityp | {Name}: Dieses Format wird nicht unterstützt. Wähle JPEG, PNG, WebP oder GIF. | {name}: This format is not supported. Choose JPEG, PNG, WebP or GIF. |
| Fehler Dateigröße | {Name} ist größer als 5 MB. Wähle ein kleineres Bild. | {name} is larger than 5 MB. Choose a smaller image. |
| Fehler Limit | Es sind höchstens 10 Bilder pro Aufgabe möglich. Entferne ein Bild, um ein neues hinzuzufügen. | A task can have at most 10 images. Remove one to add another. |
| Fehler Dekodieren | {Name} konnte nicht gelesen werden. Wähle ein anderes Bild. | {name} could not be read. Choose a different image. |
| Fehler Pflichtfeld Titel | Gib einen Titel ein, um die Aufgabe zu speichern. | Enter a title to save the task. |
| Fehler Speichern (Toast) | Die Aufgabe konnte nicht gespeichert werden. Prüfe den freien Speicher deines Browsers und versuche es noch einmal. | The task could not be saved. Check your browser's free storage and try again. |
| Fehler Laden | Das Board konnte nicht geladen werden. Lade die Seite neu. | The board could not be loaded. Reload the page. |
| Ladeaktion | Erneut laden | Reload |
| Toast gespeichert | Aufgabe gespeichert. | Task saved. |
| Toast gelöscht | Aufgabe gelöscht. [Rückgängig] | Task deleted. [Undo] |
| Toast wiederhergestellt | Aufgabe wiederhergestellt. | Task restored. |
| Toast archiviert | Aufgabe archiviert. / {n} Aufgaben archiviert. [Rückgängig] | Task archived. / {n} tasks archived. [Undo] |
| Löschen (Destructive) | Aufgabe löschen: wird sofort ausgeblendet, "Rückgängig" im Hinweis stellt sie wieder her. | Delete task: hidden immediately, "Undo" in the notice restores it. |
| Archiv | Archiv | Archive |
| Archivieren | Archivieren | Archive |
| Alle Erledigten archivieren | Alle Erledigten archivieren | Archive all done tasks |
| Keine Erledigten | Keine erledigten Aufgaben. | No done tasks. |
| Wiederherstellen aria | Aufgabe {Titel} wiederherstellen | Restore task {title} |
| Endgültig löschen | Endgültig löschen | Delete permanently |
| Archiv leer (Heading) | Das Archiv ist leer | The archive is empty |
| Archiv leer (Body) | Archivierte Aufgaben erscheinen hier. Archiviere erledigte Aufgaben, um das Board übersichtlich zu halten. | Archived tasks appear here. Archive done tasks to keep the board tidy. |
| Dichte | Kartendichte: Kompakt / Bequem | Card density: Compact / Comfortable |
| Dichte Ansage | Kartendichte: {Wert}. | Card density: {value}. |
| Leerzustand To do (Heading / Body) | Nichts zu tun | Nothing to do |
|  | Lege eine Aufgabe an, um loszulegen. | Add a task to get started. |
| Leerzustand In Arbeit | Nichts in Arbeit / Verschiebe eine Aufgabe hierher, sobald du daran arbeitest. | Nothing in progress / Move a task here once you start working on it. |
| Leerzustand Feedback | Kein Feedback offen / Aufgaben, die auf eine Rückmeldung warten, erscheinen hier. | No feedback pending / Tasks waiting for a reply appear here. |
| Leerzustand Erledigt | Noch nichts erledigt / Erledigte Aufgaben landen hier. | Nothing done yet / Finished tasks end up here. |
| Leerzustand Aktion | Aufgabe hinzufügen | Add task |
| Lightbox | Bildansicht, {n} von {m}, Vorheriges Bild, Nächstes Bild, Herunterladen, Bild löschen | Image view, {n} of {m}, Previous image, Next image, Download, Delete image |
| Task nicht gefunden | Diese Aufgabe gibt es nicht (mehr). | This task doesn't exist (anymore). |
| Keine Beschreibung | Keine Beschreibung. | No description. |
| Niemand zugewiesen | Niemand zugewiesen | Nobody assigned |

Hinweis: Leerzustände der Spalten 2 bis 4 verwenden Heading und Body getrennt (Trenner "/" oben dient nur der Tabelle). Das Verschieben-Wording für Phase 5 ist hier nicht vorweggenommen. Beim Gastkonto gibt es Demo-Aufgaben in der aktuellen Sprache (Seed aus Phase 3).

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | keine (shadcn nicht eingesetzt) | not applicable |
| Third-party Registries | keine | not applicable |
| Lucide Icons (Einzel-SVG, kopiert, ISC) | 8 neue Icons laut Liste | Ausführungs-Task: Ergänzung in `public/icons/icons.svg`, Prüfung per `test/unit/svg-safety.test.mjs`; Ergebnis bei der Ausführung mit Datum nachtragen |

---

## Akzeptanzkriterien für Planer und Auditor

1. Alle Seiten und Dialogzustände bestehen `html-rules` und axe (WCAG 2.2 AA): Board (Standard, Quick-Add offen, kompakt, leer), Task-Dialog (anlegen, Detail, bearbeiten, Dirty-Hinweis), Lightbox, Archiv; Dunkel/Hell, DE/EN, 320 und 1280px.
2. Neue Farbpaare (Prioritäts-, Fälligkeits-Badges auf Tint, Spalten- und Kartenflächen, Fortschrittsbalken gegen Track) stehen im Kontrast-Manifest und bestehen `tools/contrast.mjs`.
3. Tastaturtest: Login, Quick-Add (mehrfach), Task anlegen, Detail, Subtask abhaken, Bearbeiten, Bild anhängen, Lightbox mit Pfeilen, Löschen, Rückgängig, Archivieren, Wiederherstellen, ohne Maus; Fokus nie verdeckt; Fokus-Rückgabe an jeder Stelle geprüft.
4. Prioritäts- und Fälligkeitsstatus sind ohne Farbe erkennbar (Graustufen-Test).
5. Genau ein Primärbutton pro Ansicht und Dialog; Accent nur an gelisteten Stellen.
6. Hochgeladene Bilder enthalten nach dem Speichern keine EXIF/GPS-Daten (Unit-Test mit Fixture), maximal 2000 px, abgelehnte Dateien erzeugen benannte Fehler.
7. DOM-Struktur: `ul.cards[data-column-id] > li[data-task-id]` stabil (Vorbereitung Phase 5).
8. Keine Inline-Styles, keine Hex-Literale außerhalb der Tokens, keine Drittanbieter-Requests, `revokeObjectURL` für jede erzeugte Objekt-URL.

---

## Auto-Entscheidungen (Zusammenfassung)

1. Dichte-Standard "Bequem", Dichte in LocalStorage; Wechsel nur per CSS.
2. Label-Chips ohne Farbe (Phase 6 ergänzt Farben).
3. Spaltenmenü nur in der Erledigt-Spalte; Eintrag bei leerer Spalte `aria-disabled` statt ausgeblendet.
4. Dirty-Hinweis im Dialog statt stilles Verwerfen (nicht bei Quick-Add).
5. Undo-Toast ohne Auto-Schließen und ohne Countdown (WCAG 2.2.1); Festschreiben bei Schließen, neuer Löschaktion und `pagehide`. Auch "Endgültig löschen" im Archiv nutzt diesen Mechanismus.
6. Lightbox: kein Umlauf, Bild-Alt = Dateiname, "Bild löschen" nur im Bearbeiten-Modus, kein Wischen.
7. Keine Dropzone, keine Zuweisungssuche, Subtask-Limit 20, Fälligkeit auch in der Vergangenheit erlaubt.
8. Archiv: Zeilen nicht öffenbar, kein "Archiv leeren".
9. Fokus: Detail öffnet auf `h2`, Formular auf Titelfeld.
10. Genau 8 neue Icons.

---

## Checker Sign-Off

- [ ] Dimension 1 Copywriting: PASS
- [ ] Dimension 2 Visuals: PASS
- [ ] Dimension 3 Color: PASS
- [ ] Dimension 4 Typography: PASS
- [ ] Dimension 5 Spacing: PASS
- [ ] Dimension 6 Registry Safety: PASS

**Approval:** pending

## Nachtrag (Orchestrator, Checker-Empfehlungen)

- Der Nav-Eintrag „Task hinzufügen“ (Sidebar und Bottom-Nav aus Phase 3) öffnet den Anlegen-Dialog global (D-01). Auf Seiten außer `/board` führt er auf `/board?new=1`.
- Das Quick-Add-Label „Fertig“ heißt jetzt „Eingabe beenden“ / „Close input“.
