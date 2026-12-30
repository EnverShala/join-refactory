---
phase: 12
slug: sync-konflikte-und-fehler-ux
status: approved
reviewed_at: 2026-12-29
shadcn_initialized: false
preset: none
created: 2026-12-29
---

# Phase 12 — UI Design Contract

> Visueller und Interaktions-Vertrag für Sync-Anzeige, Verbindungs-Banner, Konflikt-Hinweise in Dialogen, Hervorhebung fremder Änderungen und den Sync-Schalter. Autonomer Lauf: Entscheidungen ohne Vorgabe sind mit **[Auto]** markiert.

**Quellen:** `12-CONTEXT.md` (gesperrt), `11-UI-SPEC.md`, `10-UI-SPEC.md`, `REQUIREMENTS.md` (SYNC-02/04/05/06, ACC-07), Code (`src/ui/{notify,toast,announcer,dialog}.js`, `src/board/{labels-dialog,columns,move}.js`, `src/task/{dialog,archive}.js`, `src/app/{prefs,boot-page}.js`, `src/app/contacts/controller.js`, `styles/**`, `board.html`, `contacts.html`, `settings.html`).

**Vererbungsregel:** Tokens, Typografie, Spacing, Farbrollen, Zielgrößen und Fokusregeln aus Phase 1, 3, 10 und 11 gelten unverändert. Keine neuen Farbwerte, Abstände oder Icons. Neue CSS-Klassen nur: `.sync-line`, `.sync-banner`, `.sync-popover`, `.dialog-notice`, `.is-remote-changed`. Sie setzen ausschließlich vorhandene Tokens ein.

**Geltungsbereich:** Alle Sync-Elemente gibt es nur im Server-Modus. Im HTML stehen sie mit `hidden`, das Skript blendet sie ein. Der Gast-Modus sieht keine Änderung. Die Dialog-Verbesserungen (Position der Hinweise, Busy-Guard, Toasts im Dialog, `.boot-error`, doppelte Ansagen) gelten in beiden Modi.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none (Vanilla HTML/CSS/JS; shadcn-Gate entfällt, kein React) |
| Preset | nicht anwendbar |
| Component library | none (native Elemente: `<dialog>`, `popover`, `input[role="switch"]`) |
| Icon library | Lucide (ISC), bestehendes Sprite. Verwendet: `clock`, `info`, `triangle-alert`, `x` |
| Font | Manrope Variable, selbst gehostet |

**[Auto]** Kein neues `refresh`- oder `wifi-off`-Symbol: Die vorhandenen Icons reichen, der Text trägt die Bedeutung, und `board.html` hat wenig Budget.

---

## Spacing Scale

Unverändert: 4, 8, 16, 24, 32, 48, 64 (`--space-xs..3xl`).

| Token | Value | Verwendung in Phase 12 |
|-------|-------|------------------------|
| xs | 4px | Icon zu Text in `.sync-line`; Icon-Abstand im Sitzungshinweis (`auth.css`, heute `--space-sm`) |
| sm | 8px | Abstände in Banner, Popover, Dialog-Hinweis, zwischen Hinweis-Buttons |
| md | 16px | Padding Banner und Hinweis, `margin-block-end` des Dialog-Hinweises |
| lg | 24px | Dialog-Innenabstand (bestehend) |
| xl–3xl | 32–64px | unverändert |

Exceptions (keine Abstandswerte, keine neuen): Zielgrößen `--target` 40px, unter 640px und bei Touch 44px, geerbt aus Phase 1. Begründung: WCAG 2.5.8 (mindestens 24px) und Touch-Bedienbarkeit.

---

## Typography

Keine neuen Größen oder Gewichte.

| Role | Size | Weight | Line Height | Phase-12-Zuordnung |
|------|------|--------|-------------|--------------------|
| Body | 16px | 400 | 1.5 | Banner-Text, Hinweis-Text, Popover-Schalter-Label; Hinweis-Titel in 16px mit Gewicht 700 |
| Label | 14px | 400 / 700 | 1.4 | `.sync-line` (400, `--muted`), Buttons (700) |
| Heading | 20px | 700 | 1.2 | Dialogtitel (bestehend) |
| Display | 28px | 700 | 1.2 | `h1` (bestehend) |

---

## Color

| Role | Value | Usage |
|------|-------|-------|
| Dominant (60%) | `--bg` | Seitenhintergrund |
| Secondary (30%) | `--surface`, `--surface-solid` | Karten, Dialoge, Popover, Toast; `--surface-solid` als deckende Fläche des sticky Dialog-Hinweises |
| Accent (10%) | `--accent`, `--tint-accent` | siehe unten |
| Destructive | `--danger-fill` | nur bestehende Löschen-Buttons |

Accent reserved for: Primärbutton (einer pro Ansicht), Fokusring, Links im Fließtext, eingeschalteter Schalter (bestehend) und **neu** die 2-s-Hervorhebung fremd geänderter Karten und Kontaktzeilen.

Banner, Konflikt-, Änderungs- und Fehlerhinweise sind **weder rot noch Accent**: Rahmen `--border-control`, Text `--text`. Die Bedeutung steht im Text.

Kontrast: Die Paare Kartentext auf der Hervorhebungsfläche (Karte: `color-mix` aus `--accent` und `--surface`; Kontaktzeile: `--tint-accent`) und `--accent`-Ring gegen Kartenfläche (>= 3:1) kommen in beiden Themes ins Kontrast-Manifest.

---

## Visuelle Hierarchie (Focal Point)

Keine neuen Screens. Blickfang bleiben Board, Liste und der Primärbutton der Ansicht. Sync-Elemente sind nachrangig: `.sync-line` in `--muted`, Sync-Schaltfläche als `secondary`. Ausnahmen mit Vorrang: der Verbindungs-Banner (Rahmen 2px, Icon) und im Dialog der Konflikt-Hinweis (erhält den Fokus).

---

## Komponenten und Interaktion

### 1. Statuszeile `.sync-line` (Board, Kontakte, Übersicht)

- `<p class="sync-line" hidden>` direkt unter dem Seitenkopf: `clock`-Icon (`aria-hidden`) plus Text, 14px, `--muted`.
- **Keine Live-Region**, keine `aria-live`-Attribute.
- Text: `sync.line.updated` mit relativer Zeit. Unter 60 s `sync.time.now`, sonst `Intl.RelativeTimeFormat` (Minuten, ab 60 Minuten Stunden). Bezugszeit ist der letzte erfolgreiche Abruf, auch ohne Änderungen. Neu zeichnen alle 30 s und bei Sprachwechsel; DOM nur bei geändertem Text anfassen.
- Automatik aus: `sync.line.off`. Auf der Übersicht zusätzlich in derselben Zeile ein `btn` `secondary` „Jetzt aktualisieren“ (dort gibt es keine Sync-Schaltfläche). **[Auto]**
- Vor dem ersten erfolgreichen Abruf bleibt die Zeile verborgen.

### 2. Sync-Schaltfläche und Popover (Board, Kontakte)

- Platz: Board in `.board-controls` vor „Archiv“; Kontakte im `.page-head` vor „Kontakt anlegen“ (beide Buttons in einem `.cluster`). Nicht in die Suchleiste (`role="search"`). **[Auto]**
- `<button type="button" class="btn" data-variant="secondary" popovertarget="sync-menu">` mit `clock`-Icon und sichtbarem Text `sync.button.on` bzw. `sync.button.off`. Der sichtbare Text ist der zugängliche Name und trägt den Zustand. Kein `aria-label`.
- `<div id="sync-menu" class="menu sync-popover" popover role="group" aria-label="{sync.auto.label}">`, Positionierung wie die vorhandenen Menüs, Breite `min(320px, 100vw - 2 * --space-sm)`, Innenabstand `--space-md`, Abstand `--space-sm`. Kein `role="menu"`.
- Inhalt in dieser Reihenfolge: (1) Schalter-Zeile wie in den Einstellungen (`.settings-row`, `input[role="switch"]`, Label `sync.auto.label`, `data-switch-state` mit `settings.state.on` / `settings.state.off`), (2) Zeile „Zuletzt aktualisiert“ (gleicher Text wie `.sync-line`), (3) `btn` `secondary` „Jetzt aktualisieren“.
- Esc und Klick außerhalb schließen; Fokus kehrt zur Schaltfläche zurück (natives `popover`).

### 3. Einstellung „Automatisch aktualisieren“ (`/settings`, nur Server-Konto)

- Eigene `<section class="settings-group" id="sync-section" hidden>` nach „Tastatur“, `h2` `settings.sync.title`, Schalter-Zeile wie oben, Beschreibung `sync.auto.desc` per `aria-describedby`.
- LocalStorage-Präferenz (Muster `readShortcutsEnabled`), Standard an. Wirkt global und per `storage`-Ereignis in anderen Tabs (dort ohne Ansage).
- Ansage beim Umschalten: Der native Schalterzustand ist die Ansage. Das ist eine bewusste Auslegung von CONTEXT („Umschalten wird angesagt“); kein zusätzliches `announce()`, sonst gäbe es zwei Ausgaben. **[Auto]**
- Aus: kein Polling, „Jetzt aktualisieren“ bleibt. Einschalten löst sofort einen Abruf aus.

### 4. „Jetzt aktualisieren“ (Popover, Banner, Übersicht)

- Lädt die Daten über das Repository neu. Kein `location.reload`. Fokus bleibt auf dem Button.
- Laufend: `aria-busy="true"`, `aria-disabled="true"`, Label unverändert, weitere Aktivierung ignoriert. Kein Spinner.
- Erfolg: genau eine Ansage `sync.announce.refreshed`. Sie ersetzt für diese Übernahme die Sammelansage. Fremde Änderungen werden hervorgehoben (Abschnitt 6).
- Fehler: Banner sofort (ohne Zwei-Fehler-Schwelle). Steht er schon, wird sein Text erneut angesagt.

### 5. Verbindungs-Banner `.sync-banner`

- Struktur: `<div class="inline-notice sync-banner" hidden>` mit `<p>` (Icon plus Text) und `btn` `secondary` „Jetzt aktualisieren“. Flex mit Umbruch, `gap: --space-sm`, Button rechtsbündig, unter 640px in voller Breite.
- Platz: unter dem Seitenkopf (nach `.sync-line`) auf Board, Kontakte, Übersicht. **Im Textfluss, nicht sticky** **[Auto]**: So kann er keinen Fokus verdecken (WCAG 2.4.11), `scroll-padding` bleibt unverändert. Während eines Drags wird er erst nach dem Ablegen eingefügt oder entfernt, damit nichts springt.
- Kein Schließen-Button. Er verschwindet beim ersten erfolgreichen Abruf.

| Zustand | Auslöser | Icon | Text | Button |
|---------|----------|------|------|--------|
| `offline` | `offline`-Ereignis (sofort) oder 2 Poll-Fehler Netz/Timeout | `info` | `sync.banner.offline` | aktiv |
| `server` | 2 Poll-Fehler 5xx/503 | `triangle-alert` | `sync.banner.server` | aktiv |
| `rate` | 429 (sofort) **[Auto]** | `info` | `sync.banner.rate` mit Wartezeit aus `Retry-After` | `aria-disabled` bis Ablauf |

- Vorrang: `offline` vor `rate` vor `server`. Kein Countdown; die Wartezeit wird einmal beim Erscheinen berechnet. Ohne `Retry-After`: `sync.banner.rateNoTime`, Button aktiv.
- Ansage: Der Banner selbst ist keine Live-Region. Beim Zustandswechsel genau einmal `announce(Bannertext)`, beim ersten Erfolg danach genau einmal `announce(sync.announce.restored)`; eine anschließende Sammelansage folgt per `announceQueued`. Nie pro Poll-Runde.
- Ist ein modaler Dialog offen, wird die Banner-Ansage bis nach dem Schließen zurückgehalten (nur falls der Zustand dann noch gilt), weil `#announcer` inert ist. Speicherfehler im Dialog meldet weiterhin der Dialog-Hinweis.
- Liegt der Fokus im Banner, wenn er verschwindet, geht er auf die Sync-Schaltfläche, auf der Übersicht auf die `h1`. **[Auto]**

### 6. Fremde Änderungen übernehmen und hervorheben

**Puffern** (Poller läuft weiter, nur das Anwenden wartet): Zeiger- oder Tastatur-Drag, laufender eigener Schreibvorgang, offener modaler Dialog, Fokus in einem Texteingabefeld, **[Auto]** offenes Popover oder Menü im Board. Danach wird alles einmal zusammengefasst angewandt.

**Fokus und Scroll:** Nach dem Neurendern Fokus per `data-id` auf dasselbe Element, Scroll-Positionen von Seite, Board und Spalten unverändert, ohne `scrollIntoView`.

| Fokussiertes Element fremd entfernt | Fokusziel | Meldung |
|-------------------------------------|-----------|---------|
| Karte | Nachbarkarte, sonst Spaltenüberschrift | `sync.focus.taskGone` |
| Spaltenelement (Spalte gelöscht) | Überschrift der ersten Spalte, sonst `h1` | `sync.focus.columnGone` |
| Kontaktzeile oder Kontaktdetail | Nachbarzeile, sonst „Kontakt anlegen“; Detail zeigt den Leerzustand „Kontakt auswählen“ | `sync.focus.contactGone` |

**Hervorhebung `.is-remote-changed`** (neue, geänderte, verschobene Karten; Kontaktzeilen; 2 s):

```css
.is-remote-changed {
  /* dickerer Rand, nicht nur Farbe; ein vorhandener Schatten des Elements bleibt als zweite Ebene erhalten */
  box-shadow: inset 0 0 0 2px var(--accent), var(--element-shadow, 0 0 transparent);
}
.card.is-remote-changed { background-color: color-mix(in oklch, var(--accent) 10%, var(--surface)); }
.contact-row.is-remote-changed { background-color: var(--tint-accent); }
@media (forced-colors: active) {
  .is-remote-changed { outline: 2px dashed Highlight; outline-offset: -4px; }
}
```

- Ein- und Ausblenden per `transition` auf `background-color` und `box-shadow` über `--dur-slow`, ergänzt zu den vorhandenen Transitions (`transform`, `border-color` der Karte bleiben). Kein `background-image`, weil Verläufe nicht überblendet werden. `--element-shadow` trägt einen bestehenden Schatten des Elements, damit er nicht überschrieben wird. Bei `prefers-reduced-motion` ist die Dauer 0 s (statisch an, nach 2 s aus). Kein Pulsieren, keine Bewegung.
- Die Klasse sitzt auf dem Karten- bzw. Zeilenelement, sie ändert keine Maße und verdrängt den Fokusring nicht.
- Erneute Änderung startet die 2 s neu. Ausgefilterte Karten, Spalten, Labels und die Übersicht werden nicht hervorgehoben. Es wird nicht zur Karte gescrollt.

**Sammelansage:** höchstens eine pro Übernahme per `announceQueued`, mindestens 15 s Abstand; dazwischen werden Änderungen aufsummiert und danach einmal angesagt. Gezählt werden unterschiedliche Elemente `(entity, id)`. Leere Runden sagen nichts. Kein Toast. Entsteht zugleich eine Fokus-Meldung aus der Tabelle, werden beide Sätze zu **einer** Ansage verbunden (Fokus-Meldung zuerst; sie ist von der 15-s-Sperre ausgenommen).

### 7. Dialog-Hinweis (gemeinsame Komponente, Erweiterung von `src/ui/notify.js`)

**Aufbau**

```
div.inline-notice.dialog-notice[data-notice="server"][role="alert" | "status"]
  h3.notice-title (tabindex="-1")     nur bei Konflikt
  p                                    Meldung
  div.notice-actions                   0 bis 2 btn secondary
```

**Position:** direkt nach `.dialog-header`. Dialoge ohne `.dialog-header` (Spalten, Löschbestätigungen): erstes Kind von `.dialog-body`. Gilt für alle Server-Hinweise, auch `server.gone.*` und `server.error.unreachable`.

**Sichtbarkeit:** `position: sticky; inset-block-start: 0; z-index: 3; background: var(--surface-solid); margin-block-end: var(--space-md)`, nach dem Einfügen `scrollIntoView({ block: 'nearest' })`. Solange der Hinweis steht, bekommt der Scroll-Container `scroll-padding-block-start` in Höhe des Hinweises (gemessen wie `--toast-stack-h`), damit er kein fokussiertes Feld verdeckt. Bei `max-height: 500px` ist er `position: static`. **[Auto]**

**Regeln:** Höchstens ein Hinweis je Dialog, ein neuer ersetzt den alten. Er verschwindet beim Schließen, beim erfolgreichen Speichern oder nach einer gewählten Aktion. Kein Schließen-Button. Derselbe Fehler erneut: Hinweis entfernen und neu einsetzen (wird wieder angesagt).

| Art | Rolle | Fokus |
|-----|-------|-------|
| Konflikt (409 nach eigener Aktion) | `alert` | auf `.notice-title` |
| Fehlermeldung ohne Entscheidung | `alert` | bleibt |
| Fremde Änderung, gelöscht, geladen | `status` | bleibt |

#### 7a. Konflikt beim Speichern (Task, Kontakt, Label, Spalte umbenennen/WIP)

- Dialog bleibt offen, Eingaben bleiben unverändert. Titel `conflict.title`, Text `server.conflict.task` / `.contact` / `.label` / `.column`, Aktionen in dieser Reihenfolge:
  1. `conflict.reapply`: speichert die aktuellen Formularwerte mit `currentVersion` aus der 409-Antwort.
  2. `conflict.load`: ersetzt die Formularwerte durch den Serverstand, Fokus auf das erste Feld, Status-Hinweis `conflict.loaded`. Kein zweiter Bestätigungsschritt, der Hinweistext nennt den Verlust. **[Auto]**
- „Speichern“ ohne Wahl sendet weiter die alte Version, führt erneut zum Konflikt und überschreibt nie.
- Erneuter Konflikt beim Anwenden: neuer Hinweis mit neuer `currentVersion`.
- Wiederhergestellter Sitzungs-Entwurf mit veralteter Basis-Version nimmt denselben Weg.

#### 7b. Fremde Änderung am selben Element bei offenem Dialog

- Inhalt bleibt unangetastet. Status-Hinweis `sync.dialog.changedTask` / `changedContact`, Aktion `conflict.load`. Bei ungespeicherten Eingaben zusätzlich Satz `sync.dialog.discardHint`. Entstehen die ersten ungespeicherten Eingaben erst, nachdem der Hinweis steht, wird der Satz dann einmalig im selben Hinweis ergänzt (ohne ihn neu einzusetzen, ohne Fokuswechsel), also immer bevor `conflict.load` Eingaben verwerfen kann.
- Je fremder Version nur einmal. Kein Fokuswechsel. Ein vorhandener Konflikt-Hinweis wird dadurch nicht ersetzt.
- Fremd gelöscht: `server.gone.task` / `server.gone.contact`, keine Aktion, Eingaben bleiben.

#### 7c. Löschen mit Konflikt

| Fall | Verhalten |
|------|-----------|
| Spalte löschen, fremd geändert | Bestätigungsdialog bleibt offen, Zahlen und Zielspalten neu laden, Hinweis `server.delete.columnConflict`, Fokus auf den Button `column.delete.keep` („Spalte behalten“) |
| Label löschen, fremd geändert | analog, `server.delete.labelConflict`, Fokus auf den Button `label.delete.keep` („Label behalten“) |
| Element fremd gelöscht | Dialog schließen, `server.gone.*`, Board neu laden, Fokus auf Nachbarelement (bestehend) |
| Aufgabe löschen | wie Phase 11 (`server.delete.conflict`) |
| Spalte verschieben, „Erledigt“ setzen (ohne Dialog) | `server.conflict.generic`, neu laden, Fokus auf Spaltenmenü |

**Labels-Dialog:** kein `toast()` mehr hinter dem Modal; alle Konflikte und Fehler laufen über den Dialog-Hinweis.

**Spalten-Dialoge:** bleiben bis zur Serverantwort offen und schließen erst bei Erfolg. Fehler und Konflikt erscheinen im Dialog.

### 8. Busy-Guard (alle schreibenden Dialogaktionen)

- `aria-busy="true"` und `aria-disabled="true"` statt `disabled`, Label unverändert, weitere Aktivierung (Klick, Enter) wird ignoriert.
- Gilt für: Task und Kontakt speichern, Label anlegen/umbenennen/umfärben/löschen, Archiv wiederherstellen/endgültig löschen, Spalten-Dialoge, die Hinweis-Aktionen aus 7a.
- Schließen und Abbrechen bleiben während der Anfrage möglich; ein spätes Ergebnis geht über den Kanal aus Phase 11 (`notify`).

### 9. Toasts bei offenem modalem Dialog

- `toast()` rendert in eine `.toast-region` **innerhalb des obersten Dialogs** (`role="status"`, beim Öffnen leer angelegt).
- Weil `.dialog` durch `backdrop-filter` `position: fixed` einfängt, ist die Region im Dialog `position: sticky; inset-block-end: 0`; bei vorhandenem `.dialog-footer` steht sie dort als erste Zeile in voller Breite. **[Auto]**
- Schließt der Dialog, wandert ein laufender Toast nach `#toasts`, ohne erneut angesagt zu werden (Live-Region beim Umhängen kurz `aria-live="off"`).
- „Rückgängig“ im Verschiebe-Toast wird bei laufendem Schreibvorgang eingereiht, nie still verworfen.
- Genau eine Ausgabe je Meldung: kein zusätzliches `announce()` mit gleichem Text neben `toast()` (`task/dialog.js`, `contacts/controller.js`, `archive.js`).

### 10. Boot- und Lesefehler

- `.boot-error`: Optik wie `.inline-notice` (2px `--border-control`, `--radius-md`, Padding `--space-md`, Text `--text`, kein Rot), Abstand `--space-sm` zum Button „Erneut versuchen“.
- Scheitert erst das Laden der Aufgaben, gilt `showBootError` statt `board.loadError`.
- Reine Lesefehler zeigen `server.error.read`; `server.error.unreachable` bleibt Schreibfehlern vorbehalten.

### 11. Barrierefreiheit (WCAG 2.2 AA)

- 2.2.2: Automatik abschaltbar (Popover und Einstellungen), manuelles Aktualisieren immer möglich.
- 4.1.3: Status höflich; `alert` nur für Konflikt und Fehler im Dialog und bestehende Fehlerzusammenfassungen.
- 2.4.3: Fokus nach Übernahme, Konflikt oder Schließen nie auf `body`. 2.4.11: siehe Abschnitte 5 und 7.
- 1.4.1: Hervorhebung zusätzlich durch Randstärke, Zustände immer als Text.
- 3.3.7: Eingaben bleiben bei Konflikt und Netzfehler erhalten.
- Reflow 320px: Banner, Popover, Hinweis-Buttons brechen um, kein horizontales Scrollen.
- axe in beiden Themes und Sprachen für: Banner (3 Zustände), Popover offen, jeder Dialog mit Konflikt-Hinweis, Toast im Dialog, Hervorhebung aktiv, `.boot-error`.

---

## Copywriting Contract

Identische Schlüsselmenge DE/EN. Anzeige nur per `textContent`, keine Servertexte. Plurale über `Intl.PluralRules` (`one` / `other`).

### Geänderte Schlüssel

| Schlüssel | DE | EN |
|-----------|----|----|
| `server.conflict.task` | Jemand anderes hat diese Aufgabe inzwischen geändert. Deine Eingaben bleiben erhalten. Erneut anwenden überschreibt die andere Änderung. Aktuellen Stand laden verwirft deine Eingaben. | Someone else has changed this task in the meantime. Your entries are kept. Applying again overwrites that change. Loading the current version discards your entries. |
| `server.conflict.contact` | Jemand anderes hat diesen Kontakt inzwischen geändert. Deine Eingaben bleiben erhalten. Erneut anwenden überschreibt die andere Änderung. Aktuellen Stand laden verwirft deine Eingaben. | Someone else has changed this contact in the meantime. Your entries are kept. Applying again overwrites that change. Loading the current version discards your entries. |

### Neue Schlüssel

| Schlüssel | DE | EN |
|-----------|----|----|
| `conflict.title` | Änderung nicht gespeichert | Change not saved |
| `conflict.reapply` | Meine Änderung erneut anwenden | Apply my change again |
| `conflict.load` | Aktuellen Stand laden | Load current version |
| `conflict.loaded` | Aktueller Stand geladen. | Current version loaded. |
| `server.conflict.label` | Jemand anderes hat dieses Label inzwischen geändert. Deine Eingaben bleiben erhalten. Erneut anwenden überschreibt die andere Änderung. Aktuellen Stand laden verwirft deine Eingaben. | Someone else has changed this label in the meantime. Your entries are kept. Applying again overwrites that change. Loading the current version discards your entries. |
| `server.conflict.column` | Jemand anderes hat diese Spalte inzwischen geändert. Deine Eingaben bleiben erhalten. Erneut anwenden überschreibt die andere Änderung. Aktuellen Stand laden verwirft deine Eingaben. | Someone else has changed this column in the meantime. Your entries are kept. Applying again overwrites that change. Loading the current version discards your entries. |
| `server.delete.columnConflict` | Die Spalte wurde nicht gelöscht, weil sie inzwischen geändert wurde. Prüfe die Angaben und lösche sie bei Bedarf erneut. | The column was not deleted because it has been changed in the meantime. Check the details and delete it again if needed. |
| `server.delete.labelConflict` | Das Label wurde nicht gelöscht, weil es inzwischen geändert wurde. Prüfe es und lösche es bei Bedarf erneut. | The label was not deleted because it has been changed in the meantime. Check it and delete it again if needed. |
| `server.error.read` | Der Server ist nicht erreichbar. Prüfe die Verbindung und versuche es noch einmal. | The server cannot be reached. Check your connection and try again. |
| `sync.dialog.changedTask` | Diese Aufgabe wurde inzwischen von jemand anderem geändert. | Someone else has changed this task in the meantime. |
| `sync.dialog.changedContact` | Dieser Kontakt wurde inzwischen von jemand anderem geändert. | Someone else has changed this contact in the meantime. |
| `sync.dialog.discardHint` | Beim Laden werden deine Eingaben verworfen. | Loading will discard your entries. |
| `sync.banner.offline` | Keine Verbindung zum Server. Änderungen anderer werden gerade nicht angezeigt. | No connection to the server. Changes by others are not shown right now. |
| `sync.banner.server` | Der Server antwortet gerade nicht richtig. Änderungen anderer werden nicht angezeigt. Aktualisiere gleich noch einmal. | The server is not responding properly right now. Changes by others are not shown. Refresh again in a moment. |
| `sync.banner.rate` | Zu viele Anfragen. Der nächste Versuch ist {time} möglich. (`{time}` aus `Intl.RelativeTimeFormat`, z. B. „in 30 Sekunden“) | Too many requests. The next attempt is possible {time}. |
| `sync.banner.rateNoTime` | Zu viele Anfragen. Warte einen Moment und versuche es dann noch einmal. | Too many requests. Wait a moment and try again. |
| `sync.refresh` | Jetzt aktualisieren | Refresh now |
| `sync.button.on` | Aktualisierung: an | Updates: on |
| `sync.button.off` | Aktualisierung: aus | Updates: off |
| `sync.auto.label` | Automatisch aktualisieren | Update automatically |
| `sync.auto.desc` | Holt Änderungen anderer alle paar Sekunden. Wenn du das ausschaltest, aktualisierst du mit „Jetzt aktualisieren“. | Fetches changes by others every few seconds. If you turn this off, use "Refresh now". |
| `settings.sync.title` | Synchronisierung | Synchronisation |
| `sync.line.updated` | Zuletzt aktualisiert: {time} | Last updated: {time} |
| `sync.line.off` | Automatische Aktualisierung aus | Automatic updates are off |
| `sync.time.now` | gerade eben | just now |
| `sync.announce.board` (`one`) | Board aktualisiert: 1 Änderung von anderen. | Board updated: 1 change by others. |
| `sync.announce.board` (`other`) | Board aktualisiert: {n} Änderungen von anderen. | Board updated: {n} changes by others. |
| `sync.announce.contacts` (`one` / `other`) | Kontakte aktualisiert: 1 Änderung von anderen. / Kontakte aktualisiert: {n} Änderungen von anderen. | Contacts updated: 1 change by others. / Contacts updated: {n} changes by others. |
| `sync.announce.dashboard` (`one` / `other`) | Übersicht aktualisiert: 1 Änderung von anderen. / Übersicht aktualisiert: {n} Änderungen von anderen. | Overview updated: 1 change by others. / Overview updated: {n} changes by others. |
| `sync.announce.refreshed` | Daten neu geladen. | Data reloaded. |
| `sync.announce.restored` | Verbindung wiederhergestellt. | Connection restored. |
| `sync.focus.taskGone` | Die ausgewählte Aufgabe wurde von jemand anderem gelöscht. | Someone else deleted the selected task. |
| `sync.focus.columnGone` | Die ausgewählte Spalte wurde von jemand anderem gelöscht. | Someone else deleted the selected column. |
| `sync.focus.contactGone` | Der ausgewählte Kontakt wurde von jemand anderem gelöscht. | Someone else deleted the selected contact. |

Wiederverwendet: `server.gone.{task,contact,column,label}`, `server.delete.conflict`, `server.conflict.generic`, `server.error.unreachable`, `move.error.conflict`, `auth.error.retry`, `error.generic`, `attach.error.*` (Text „5 MB“ bleibt **[Auto]**), `settings.state.on` („An“ / „On“), `settings.state.off` („Aus“ / „Off“), `column.delete.keep` („Spalte behalten“ / „Keep column“), `label.delete.keep` („Label behalten“ / „Keep label“).

| Element | Copy |
|---------|------|
| Primary CTA | Kein neuer Primärbutton; „Jetzt aktualisieren“ und die Konflikt-Aktionen sind `secondary` |
| Empty state | Keine neuen Listen. Kontaktdetail nach fremdem Löschen: bestehend „Kontakt auswählen“ |
| Error state | Banner-, Konflikt- und Lesefehlertexte oben: Problem plus nächster Schritt |
| Destructive confirmation | Keine neue destruktive Aktion. „Aktuellen Stand laden“ verwirft Eingaben: Ankündigung im Hinweistext, keine zweite Rückfrage. Löschen behält die bestehenden Bestätigungen und Undo |

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | none | not required (shadcn nicht verwendet) |
| Third-party | none | not applicable |

---

## Manuelle Prüfungen

- NVDA + Firefox und VoiceOver + Safari: Sammelansage, Konflikt-Hinweis, Banner und „Verbindung wiederhergestellt“ je genau einmal. Liest der Konflikt-Hinweis wegen `role="alert"` plus Fokus doppelt, `role="alert"` entfernen und den Titel per `aria-describedby` mit dem Text verbinden.
- Tastatur: Konflikt in jedem Dialog lösen; „Rückgängig“ im Archiv-Dialog erreichen; Sync-Popover bedienen.
- Visuell (Hell/Dunkel, Forced Colors, reduced motion, 320px, 200 % Zoom): Hervorhebung, Banner, sticky Hinweis, Toast im Dialog.
- Zwei Browser: Während Drag, Tippen und offenem Dialog springt nichts.

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: PASS
- [x] Dimension 6 Registry Safety: PASS

**Approval:** approved 2026-12-29
