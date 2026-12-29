---
phase: 14
slug: haertung-und-abnahme
status: approved
reviewed_at: 2026-12-29
shadcn_initialized: false
preset: none
created: 2026-12-29
---

# Phase 14 — UI Design Contract

> Visueller und Interaktions-Vertrag für die UI-Korrekturen der Härtungsphase: sichtbare Fehlermeldungen in Dialogen, offene Warnungen aus den UI-Reviews 12 und 13, Ansagen bei offenem Dialog, UI-relevante IN-Befunde, Sprachwechsel in der Import-Vorschau, Barrierefreiheitserklärung und die ACC-07-Abnahme. Autonomer Lauf: Entscheidungen ohne Vorgabe sind mit **[Auto]** markiert und am Ende gesammelt.

**Quellen:** `14-CONTEXT.md` (D-01 bis D-30, gesperrt), `REQUIREMENTS.md` (ACC-07), `ROADMAP.md` Phase 14, `13-UI-SPEC.md`, `13-UI-REVIEW.md`, `12-UI-SPEC.md`, `12-UI-REVIEW.md`, Review-Befunde §Info der Phasen 11 bis 13, Code (`src/ui/{announcer,notify,toast,busy,dialog-metrics}.js`, `src/app/{account-delete-server,data-settings-server,export-download,boot-page,sync-status,sync,shell}.js`, `src/app/contacts/{controller,delete-conflict}.js`, `src/task/{dialog,archive,attachments}.js`, `src/board/{columns,labels-dialog,move}.js`, `styles/**`, `dashboard.html`, `accessibility.{de,en}.html`).

**Vererbungsregel:** Tokens, Typografie, Spacing, Farbrollen, Zielgrößen und Fokusregeln aus Phase 1, 3, 10, 11, 12 und 13 gelten unverändert. Die Phase bringt **keine neuen Komponenten, Farben, Abstände, Schriftgrößen oder Icons**.

**Korrekturen an 12- und 13-UI-SPEC (diese Phase hat Vorrang):**

| Vorgänger | Neu |
|-----------|-----|
| 13 §3: Zeile „Labels“ der Vorschau zählt die Labels der Datei | zählt nur neue Labels (`counts.newLabels`), siehe §2 |
| 13 §3: Bei jedem Fehler bleiben Datei und Vorschau | Ausnahme `IMPORT_DUPLICATE`: Vorschau und Status werden entfernt, Fokus auf das Dateifeld, siehe §2 |
| 13 Copy: `data.server.import.error.duplicate` | nennt das 24-Stunden-Fenster |
| 12 §1: „Jetzt aktualisieren“ auf der Übersicht (Code: dauerhaft) | nur bei ausgeschalteter Automatik ohne Banner, siehe §5 |
| 12 §10: `.boot-error` | gemeinsamer Block nach der `h1`, siehe §4 |
| 12 Farbe: „Keine neuen Farbwerte“ | `--tint-remote` ist ein dokumentiertes Token, siehe Color |
| 12 Copy: `server.conflict.label` ohne Namen | nennt das Label per `{name}` |
| 12 §9: Ansagen bei offenem Dialog | `announce()` schreibt in die Live-Region des obersten Dialogs, siehe §7 |

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none (Vanilla HTML/CSS/JS; shadcn-Gate entfällt, kein React) |
| Preset | nicht anwendbar |
| Component library | none (native `<dialog>`, `popover`; Bausteine `dialog.css`, `notify.js`, `busy.js`, `toast.js`, `announcer.js`, `.import-error`, `.field-error`, `.inline-notice`, `.boot-error`) |
| Icon library | Lucide (ISC), bestehendes Sprite, keine neuen Symbole |
| Font | Manrope Variable, selbst gehostet |

Projekt-Skills: keine vorhanden.

---

## Spacing Scale

Unverändert: 4, 8, 16, 24, 32, 48, 64 (`--space-xs..3xl`).

| Token | Value | Verwendung in Phase 14 |
|-------|-------|------------------------|
| xs | 4px | bestehend |
| sm | 8px | `scroll-margin-block` der Dialog-Fehler; Boot-Block: Abstand Box zu Button |
| md | 16px | Abstand nach dem Dialog-Hinweis (genau 16, nicht 32) |
| lg bis 3xl | 24 bis 64px | unverändert |

Exceptions (geerbt, keine neuen): `--target` 40px, `--target-touch` 44px unter 640px, Mindestmaß 24px (WCAG 2.5.8). Kompakter Dialogfuß höchstens 72px bei 320px Breite (ohne Toast und Safe-Area).

---

## Typography

Keine neuen Größen oder Gewichte.

| Role | Size | Weight | Line Height | Phase-14-Zuordnung |
|------|------|--------|-------------|--------------------|
| Body | 16px | 400 | 1.5 | Fehlerboxen, Hinweise, Boot-Fehler, Erklärungstext |
| Label | 14px | 400 / 700 | 1.4 | `.field-error` (400), Buttons (700) |
| Heading | 20px | 700 | 1.2 | Dialogtitel |
| Display | 28px | 700 | 1.2 | `h1` |

---

## Color

| Role | Value | Usage |
|------|-------|-------|
| Dominant (60%) | `--bg` | Seitenhintergrund |
| Secondary (30%) | `--surface`, `--surface-solid`, `--tint-neutral` | Karten, Dialoge, Dialogfuß, Popover |
| Accent (10%) | `--accent`, `--grad-a`/`--grad-b` | Primärbutton, Fokusring, Links, eingeschalteter Schalter, Hervorhebung fremder Änderungen |
| Destructive | `--danger-fill` / `--on-danger`, `--urgent` | „Konto endgültig löschen“, „Konto löschen“, „Trotzdem löschen“, Fehlerrahmen |

Accent reserved for: genau die in der Tabelle genannten Elemente. Phase 14 fügt keines hinzu.

**Dokumentiertes Token (kein neuer Wert, D-05):**

| Token | Wert (`styles/10-tokens.css`) | Zweck |
|-------|------------------------------|-------|
| `--tint-remote` | `light-dark(oklch(0.938 0.014 238 / 0.865), oklch(0.330 0.057 256 / 0.73))` | Fläche einer fremd geänderten Karte (2 s), zusammen mit 2px-Rand in `--accent` |

**Kontrast (D-23), beide Themes, `npm run contrast` ohne Fehler:**

| Paar | Minimum |
|------|---------|
| `text`, `muted` auf `card-remote`, `card-remote-glow` | 4,5:1 |
| `accent` (Ring) auf `card-remote`, `col` | 3:1 |
| `text` auf `solid` und `bg` (Banner, Dialog-Hinweis, Boot-Fehler) | 4,5:1 |
| `border-control` auf den Flächen aller Hinweise | 3:1 |
| `urgent` auf Dialogfläche (Feldfehler, Rahmen `.import-error`) | 4,5:1 |
| `muted` auf Glas (Verknüpft- und Eigener-Kontakt-Hinweis) | 4,5:1 |

Die Paare sind im Manifest zu prüfen und nur bei Lücken zu ergänzen. Ein „Verknüpft-Badge“ gibt es nicht; gemeint ist der Hinweistext `contacts.linkedNote` in `--muted`.

---

## Visuelle Hierarchie (Focal Point)

Keine neuen Screens. Nach einem Fehler ist die Fehlermeldung der Blickfang des Dialogs und vollständig sichtbar. Beim Boot-Fehler ist der Block aus Meldung und „Erneut versuchen“ das einzige Element im Inhaltsbereich unter der Überschrift.

---

## Komponenten und Interaktion

### 1. Dialog-Fehler sichtbar machen (D-01 bis D-03, WCAG 2.4.11)

**Ein gemeinsamer Helfer** für alle Dialog-Fehlerboxen (Arbeitsname `revealInDialog(el)`, Ort nach Ermessen des Planers, ohne zusätzliches Gewicht im Startpfad):

1. Aufruf erst, nachdem Text gesetzt und `hidden` entfernt ist.
2. Höhe des klebenden Fußes **synchron** messen (nicht auf den `ResizeObserver` warten), `--dialog-foot-h` setzen. Statischer Fuß zählt als 0.
3. `el.scrollIntoView({ block: 'nearest', inline: 'nearest' })`, ohne `behavior: 'smooth'`.
4. CSS: `.dialog .import-error, .dialog .field { scroll-margin-block: var(--space-sm); }`.

**Sichtbarkeitsregel:** Die Unterkante des Elements liegt mindestens 8px über der Oberkante des klebenden Fußes, die Oberkante innerhalb des Dialogs. Ein unter einem sticky Hinweis liegender Bereich zählt als verdeckt.

| Fall | Sichtbar zu machen | Fokus danach | Ansage (genau eine) |
|------|--------------------|--------------|---------------------|
| Konto löschen: 429, 5xx, Netz | `.import-error` | Passwortfeld (Feld ist geleert) | `role="alert"` der Box |
| Konto löschen: falsches Passwort | der ganze `.field` (Beschriftung, Feld, Fehlertext) | Passwortfeld | Fokus mit `aria-describedby` |
| Konto löschen: leeres Feld | der ganze `.field` | Passwortfeld | Fokus mit `aria-describedby` |
| Import: Fehler nach „Daten hinzufügen“ | `.import-error` | bleibt auf „Daten hinzufügen“ | `role="alert"` der Box |
| Import: Fehler beim Lesen der Datei oder der Vorschau | `.import-error` | bleibt auf dem Dateifeld | `role="alert"` der Box |
| Import: `IMPORT_DUPLICATE` | `.import-error` | Dateifeld, siehe §2 | `role="alert"` der Box |

Reihenfolge immer: Fokus setzen, **dann** sichtbar machen. Der Fokus geht beim Löschdialog nach 429/5xx/Netz ausdrücklich auf das Passwortfeld, ohne die Fehlerbox wieder aus dem Bild zu schieben (`focus({ preventScroll: true })`). Bei 320x568 müssen Fehlerbox und fokussiertes Feld nicht gleichzeitig ganz sichtbar sein; Vorrang hat die Box, das Feld darf nicht vollständig verdeckt sein. **[Auto]**

**Abnahme (E2E):** 320x568, 375x667, 1440x900; Fehler per Request-Abfangen (429, 500, Netzabbruch, 403 falsches Passwort). `getBoundingClientRect` der Box bzw. des Fehlertexts liegt vollständig im Viewport und über der Fuß-Oberkante; `elementFromPoint` in der Mitte trifft die Box. In DE und EN (EN-Texte brechen anders um).

### 2. Import-Dialog (D-04, D-23)

| Thema | Vertrag |
|-------|---------|
| Breite | Die Regel `#import-dialog { inline-size: min(480px, calc(100vw - 32px)) }` gilt nur in `@media (min-width: 641px)`. Darunter volle Breite als Bottom-Sheet wie alle Dialoge; bei 320 und 375px ist `dialog.width === viewport.width` |
| Zeile „Labels“ | zeigt `counts.newLabels` (auch 0). Vorhandene und neue Namen stehen weiter darunter |
| `IMPORT_DUPLICATE` | Reihenfolge: Dateifeld wieder aktivieren, Vorschau und Statuszeile entfernen, Fokus auf das Dateifeld, „Daten hinzufügen“ sperren (`disabled`), Fehlerbox einblenden und sichtbar machen. Fokus nie auf `body` **[Auto]** |
| Größenfehler nach abgelöster Datei | Meldung nur, wenn sie zur aktuell gewählten Datei gehört (13-IN-01) |
| Zu großer einzelner Anhang | eigene Meldung `data.server.import.error.attachmentSize`, egal ob die lokale Prüfung oder der Server ihn ablehnt. „Datei zu groß (maximal 50 MB)“ nur noch für die Gesamtdatei (13-IN-06) |

**Sprachwechsel bei offenem Dialog (13-IN-05, WCAG 3.1.2):**

- Vorschau (Überschrift, Zahlen, Namenslisten per `Intl.ListFormat`, Plurale), Statuszeile, Fehlerbox und Knopftexte (auch „Daten werden hinzugefügt…“) folgen der neuen Sprache. Die Vorschau wird aus `plan` und `parsed.counts` neu gerendert, ohne neue Anfrage.
- Fehlertexte als `data-i18n`-Schlüssel am Element halten, nicht als festen Text.
- Datei, `importId`, Scroll-Position, Fokus und Sperrzustand bleiben.
- Während des Neuzeichnens sind Status- und Fehlerregion stumm (`aria-live="off"`, danach zurück); es gibt nur die bestehende Ansage des Sprachwechsels. **[Auto]**

**Abstände, Farben:** unverändert aus 13-UI-SPEC §3.

### 3. Konto löschen, Task-Fuß, Konflikt-Abstände (D-04)

| Thema | Vertrag | Viewports |
|-------|---------|-----------|
| „Vorher exportieren“ nach dem Export-Toast | Sobald der Export (Erfolg oder Fehler) seinen Toast im Dialogfuß gezeigt hat und der Dialog noch offen ist, wird der Knopf mit dem Helfer aus §1 sichtbar gemacht. Fokus bleibt auf dem Knopf, keine zusätzliche Ansage | 320x568: Knopf vollständig über dem gewachsenen Fuß |
| Task-Ansicht, Fuß | `@media (max-width: 400px)`: die dekorativen Icons in „Bearbeiten“ und „Verschieben nach …“ sind immer ausgeblendet (drei und vier Aktionen). Zugängliche Namen unverändert. „Löschen“ und „Archivieren“ bleiben Icon-Buttons 44x44px | 320x568, 375x667: kein Text oder Icon berührt den Rahmen (`scrollWidth <= clientWidth` je Button), DE und EN, Fuß höchstens 72px |
| Kontakt-Konflikt-Dialog | `.dialog-notice + .dialog-body { padding-block-start: 0; }`; sichtbarer Abstand Hinweis zu Inhalt = 16px | alle |
| Spalten-Dialog | Abstand Hinweis zum ersten Feld nachmessen: 16px; nur bei Abweichung ändern | alle |

### 4. Boot-Fehler (D-05)

```
h1 (bzw. .page-head)
div.boot-error-block
  p.boot-error[role="alert"]     data-i18n je nach Ursache
  button.btn secondary           „Erneut versuchen“ (nur bei Netz- und Serverfehlern)
(Fußzeile mit Rechtslinks bleibt)
```

- Block: `display: grid; gap: var(--space-sm); justify-items: start; max-inline-size: 640px`. Die Box füllt die Blockbreite, der Button hat seine natürliche Breite; unter 640px ist er so breit wie der Block (wie im Banner). `.boot-error` verliert `margin-block-end`, damit der Abstand 8px ist und nicht 24px.
- **Nicht initialisierte Bedienelemente:** Auf geschützten Seiten erhalten alle Inhalte von `main` außer Überschrift, Boot-Block und Rechts-Fußzeile das Attribut `hidden`, auch die Aktionen in `.page-head` (Sync, Archiv, Anlegen), Filterleiste, Board, Liste, Kacheln und Einstellungsgruppen. Die Hauptnavigation bleibt bedienbar. Sichtbarkeit im Browser prüfen (CSS-`display` darf `hidden` nicht überstimmen).
- Login und Registrierung: Formular bleibt sichtbar und gesperrt (bestehendes `lockForms`); der Block steht nach der `h1`.
- Leere `h1` (Übersicht vor der Begrüßung) erhält den Seitennamen (`nav.dashboard`), damit keine leere Überschrift entsteht. **[Auto]**
- Meldung, Button und Ersatz-Überschrift folgen dem Sprachwechsel (`data-i18n`).
- Fokus wird nicht bewegt. Ansage: nur `role="alert"`.

### 5. „Jetzt aktualisieren“ auf der Übersicht (D-05)

| Zustand | Knopf in der Statuszeile | Knopf im Banner |
|---------|--------------------------|-----------------|
| Automatik an, kein Fehler | verborgen | Banner verborgen |
| Automatik aus, kein Fehler | sichtbar | Banner verborgen |
| Banner sichtbar (offline, Server, Rate) | verborgen | sichtbar |

Es gibt nie zwei sichtbare Knöpfe mit diesem Namen. Trägt der Knopf den Fokus, wenn er verschwindet, geht der Fokus auf die `h1`. Die Statuszeile selbst bleibt unverändert. **[Auto]**

### 6. Konflikttexte, Spalten-Dialog, Kontakte

**Label-Konflikt:** `server.conflict.label` erhält `{name}` = der in der Zeile angezeigte Name (Pille). Nur per `textContent`; lange Namen brechen um. Titel, Aktionen, Fokus und Rolle unverändert.

**Hinweistexte mobil:** keine Kürzung; der Hinweis scrollt seit Phase 13 statisch mit (D-05).

**Spalten-Dialoge „Umbenennen“ und „WIP-Limit“:** Der Sekundärknopf heißt `column.dialog.cancel` („Abbrechen“). Die Schnelleingabe auf dem Board behält `quickAdd.close`.

**`CONTACT_LINKED` beim Speichern (13-IN-09):**

- Dialog bleibt offen. Das E-Mail-Feld bekommt wieder den Serverwert, wird `readonly` und erhält den bestehenden Hinweis `contacts.emailReadonlyLinked` als Feldbeschreibung. Andere Eingaben bleiben.
- Dialog-Hinweis mit Titel `conflict.title`, Text `contacts.error.linkedSave`, ohne Aktionen, `role="alert"`, Fokus auf den Titel (dadurch sichtbar, auch bei statischem Hinweis auf kleinen Viewports).
- Liste und Detail im Hintergrund werden neu geladen.

**„Trotzdem löschen“ (13-IN-03):** löscht nur gegen die angezeigte Version. Hat sich der Stand erneut geändert, erscheint ein neuer Konflikt-Hinweis mit den neuen Angaben (Verhalten aus 13 §8).

**Kontoname in der Kopfzeile (13-IN-11):** Nach dem Speichern des eigenen Kontakts im Server-Modus werden Name in Kopfzeile und Benutzermenü sowie die Avatar-Initialen ohne Neuladen aktualisiert. Keine eigene Ansage, kein Fokuswechsel (der Toast „Kontakt gespeichert.“ genügt).

### 7. Ansagen bei offenem modalem Dialog (D-06)

`#announcer` ist hinter einem modalen Dialog inert. **Zentrale Regel statt Einzelumbau** **[Auto]**: `announce()` und `announceQueued()` schreiben in die Live-Region des obersten modalen Dialogs, sonst in `#announcer`.

- Jeder modale Dialog erhält beim Öffnen eine leere, visuell verborgene Region `[data-announcer]` (`role="status"`), getrennt von der Toast-Region. Nach `replaceChildren()` im Dialog wird sie wieder angehängt (Muster `reattachToastRegion`).
- Der Zielort wird beim Einfügen des Textes bestimmt, nicht beim Aufruf: Schließt der Dialog dazwischen, landet der Text in `#announcer`.
- Toast und `announce()` nie mit demselben Inhalt für ein Ereignis.
- Ausnahme unverändert: Der Verbindungs-Banner (`sync-status.js`) hält seine Ansage bis zum Schließen zurück (12 §5).
- **Warteschlange (12-IN-06):** `announceQueued` führt eine FIFO; eine Sammelansage verdrängt keine WIP-Ansage.

Per grep gefundene Stellen, die bei offenem Dialog auftreten können und damit abgedeckt sein müssen:

| Stelle | Anlass | Dialog |
|--------|--------|--------|
| `task/dialog.js` 591 | Unteraufgabe abgehakt | Task |
| `task/dialog.js` 638 | Aufgabe wiederhergestellt | ggf. ein anderer offener Dialog |
| `task/attachments.js` 71, 106, 114 | Bild entfernt, hinzugefügt, abgelehnt | Task |
| `task/form.js` 135 | Limit für Unteraufgaben | Task |
| `task/lightbox.js` 46 | Bildposition | Lightbox |
| `task/archive.js` 135 | Wiederherstellen nach Archivieren | Archiv oder ein anderer |
| `board/move.js` 211, 272, 273 und `board/move-menu.js` 33 | Verschieben aus dem Task-Dialog | Task, Verschiebemenü |
| `board/columns.js` 216, 416 und `board/controller.js` 331, 334 | späte Bestätigung nach Öffnen eines Dialogs | beliebig |
| `app/sync.js` 261 und `flushAnnounce` | „Daten neu geladen“, Sammelansage | beliebig |
| `app/contacts/controller.js` 504 | Kontakt wiederhergestellt | beliebig |
| `app/boot-page.js` 87, 91 | Theme- oder Sprachwechsel | beliebig |

**Abnahme (E2E):** Bei offenem Task-Dialog Unteraufgabe abhaken und Bild hinzufügen: Der Text steht in `[data-announcer]` des Dialogs, nicht in `#announcer`.

### 8. Weitere IN-Befunde mit sichtbarer Wirkung (D-24)

| Befund | Verhalten | Fokus / Ansage |
|--------|-----------|----------------|
| 12-IN-09 später Erfolg | Nur wenn der Ursprungsdialog abgelöst oder geschlossen ist: `task.savedLate` bzw. `toast.contactSavedLate` mit Titel/Name (Titel wie beim Verschieben gekürzt). Im aktiven Dialog weiter `task.saved` | Toast, kein Fokuswechsel |
| 12-IN-14 später Fehler, Aufgabe gelöscht | `server.gone.task` statt `task.error.late`; Board neu laden | Toast, kein Fokuswechsel |
| 11-IN-11 eigene Anlage fremd gelöscht | `server.gone.task` als Dialog-Hinweis, Eingaben bleiben, erst erneutes Speichern legt neu an | wie bestehend |
| 12-IN-13 gesperrte Unteraufgaben-Checkbox | `aria-disabled="true"` und `aria-busy="true"` während der Anfrage, **kein** `disabled`; Klick und Leertaste ändern nichts. Kein neues Styling (gilt nur für die Dauer der Anfrage). Gilt auch für andere per `guard()` gesperrte Checkboxen und Radios | Fokus bleibt auf der Checkbox |
| 13-IN-07 doppelter Import | Text nennt 24 Stunden; Ablauf siehe §2 | siehe §2 |
| 12-IN-11 `renderView` scheitert nach dem Speichern | „Aufgabe gespeichert.“; Schließen fragt nicht nach „Änderungen verwerfen“ | unverändert |
| 12-IN-02 „Jetzt aktualisieren“ abgelöst | Jede Betätigung endet in `sync.announce.refreshed` oder im Banner, nie still | wie 12 §4 |
| 12-IN-03 neue Retry-After-Zeit | Bannertext und Sperrdauer werden aktualisiert; keine neue Ansage beim Poll | unverändert |
| 12-IN-01 doppeltes Neuladen | kein sichtbares zweites Neurendern | Fokus und Scroll bleiben |
| 12-IN-12 schnelle Doppelauswahl | Die zuletzt gewählte Karte gewinnt; Anzeige und `?task=` stimmen überein | Fokus im Dialog der gewählten Aufgabe |
| 12-IN-10 Meldungen abgelöster Kontakt-Sitzung | nie als Hinweis im Dialog eines anderen Kontakts, sondern als Toast | unverändert |
| 11-IN-05 fremder Entwurf | wird nach Login mit anderem Konto still verworfen, keine Meldung | unverändert |
| 11-IN-08, 11-IN-10, 12-IN-07 | Entwurf legt nicht doppelt an; eigene Anlage nie als „E-Mail vergeben“ (prüfen, teils schon umgesetzt) | unverändert |
| 13-IN-10 zu große Sicherung | `data.export.readyTooLarge` erscheint in allen Fällen, in denen der Import scheitern würde; Text unverändert | Toast |

Ohne Oberflächenwirkung (nicht Teil dieses Vertrags): 11-IN-01 bis IN-04, 12-IN-04, IN-08, 13-IN-02, IN-04, IN-08, IN-13. 13-IN-02 führt im Client in den bestehenden Weg „Sitzung abgelaufen“.

### 9. Barrierefreiheitserklärung und Datenschutz (D-27, D-16)

`accessibility.de.html` und `accessibility.en.html`, beide mit gleicher Gliederung und gleichen Ids:

- Entfernen: `<li><a href="#schlichtung">…</a></li>` und `h2#schlichtung` samt Absatz. Keine Verlinkung auf die Schlichtungsstelle mehr.
- Ergänzen im Abschnitt `h2#erstellung`, als eigener Absatz nach dem Erstellungsdatum (Texte in der Copy-Tabelle), mit Link auf `#feedback`.
- „Stand:“ bzw. „Last updated:“ auf das Umsetzungsdatum setzen. Das Erstellungsdatum bleibt.
- `#pruefung` nur mit tatsächlich gemessenen Ergebnissen des Phase-14-Laufs aktualisieren; sonst unverändert lassen.
- Tests nachziehen: `legal-pages.test.mjs` (Id-Liste ohne `schlichtung`, erlaubte Adressen) und `tools/check-deps.mjs` (genau zwei externe Ziele, D-26).
- Keine Platzhalter im Text.

Datenschutzerklärung DE/EN: nur der Satz zum Änderungsprotokoll wird ersetzt, Stand-Datum aktualisiert.

### 10. ACC-07-Abnahme (D-22, D-23)

**axe** (`wcag2a, wcag2aa, wcag21aa, wcag22aa`, 0 Verstöße), jeweils DE und EN, Hell und Dunkel, vorhandene a11y-Muster wiederverwenden:

| Seite | Zustände |
|-------|----------|
| Registrierung / Login | Code-Feld leer und mit Fehler, Login-Sperre 429, Sitzungsablauf-Hinweis |
| Board | Banner offline, Server, Rate; Sync-Popover; Hervorhebung aktiv; Boot-Fehler |
| Task-Dialog | Konflikt, fremde Änderung, gelöscht, Toast im Dialog |
| Labels- und Spalten-Dialog | Konflikt, Lösch-Konflikt |
| Kontakte | eigener, verknüpfter, freier Kontakt; Konflikt beim Speichern; `CONTACT_LINKED`; Lösch-Konflikt-Dialog |
| Einstellungen | Daten-Abschnitt Server; Import leer, Vorschau, Fehler, Duplikat, Erfolg; Konto löschen leer, Feldfehler, Serverfehler |
| Übersicht | Automatik aus, Banner, Boot-Fehler |

**Viewports und Modi für die Sichtprüfung der Fixes:**

| Prüfung | 320x568 | 375x667 | 1440x900 | Hell/Dunkel | Forced Colors |
|---------|---------|---------|----------|-------------|---------------|
| Dialog-Fehler sichtbar (§1) | E2E | E2E | E2E | ja | Rahmen der Box und Fußlinie sichtbar |
| Import-Breite und Vorschau (§2) | E2E | E2E | 480px | ja | Rahmen sichtbar |
| Task-Fuß (§3) | E2E | E2E | unverändert | ja | Button-Rahmen sichtbar, Icon-Buttons erkennbar |
| Hinweis-Abstand 16px (§3) | messen | messen | messen | ja | unverändert |
| Boot-Fehler (§4) | E2E | prüfen | E2E | ja | Rahmen von Box und Button sichtbar |
| Übersicht-Knopf (§5) | prüfen | prüfen | E2E | ja | unverändert |

Durchgehend: Reflow bei 320px und 200 % Zoom ohne horizontales Scrollen; keine neuen Animationen (`prefers-reduced-motion` unberührt); Zielgrößen mindestens 24px, unter 640px 44px.

**Übersetzung:** identische Schlüsselmengen DE/EN; zusätzlich ein Test, dass kein Schlüssel der Phasen 10 bis 14 in EN den DE-Text unverändert trägt, mit ausdrücklicher Ausnahmeliste für gleichlautende Wörter (zum Beispiel „Board“, „Labels“).

---

## Copywriting Contract

| Element | Copy |
|---------|------|
| Primary CTA | Kein neuer Primärbutton. Bestehend: „Daten hinzufügen“ / „Add data“ |
| Empty state | Keine neuen Listen. Bestehend: `data.server.preview.empty` |
| Error state | Tabellen unten: Ursache plus Zustand bzw. nächster Schritt |
| Destructive confirmation | Keine neue destruktive Aktion. Bestehend: „Konto endgültig löschen“ (Folgenliste plus Passwort), „Trotzdem löschen“ |

Anzeige nur per `textContent`, keine Servertexte. Identische Schlüsselmengen in `de.js` und `en.js`.

### Geänderte Schlüssel

| Schlüssel | DE | EN |
|-----------|----|----|
| `server.conflict.label` | Jemand anderes hat das Label „{name}“ inzwischen geändert. Deine Eingaben bleiben erhalten. Erneut anwenden überschreibt die andere Änderung. Aktuellen Stand laden verwirft deine Eingaben. | Someone else has changed the label “{name}” in the meantime. Your entries are kept. Applying again overwrites that change. Loading the current version discards your entries. |
| `data.server.import.error.duplicate` | Dieser Import wurde in den letzten 24 Stunden bereits ausgeführt. Es wurde nichts hinzugefügt. Prüfe das Board. | This import has already been applied within the last 24 hours. Nothing was added. Check the board. |

### Neue Schlüssel

| Schlüssel | DE | EN |
|-----------|----|----|
| `data.server.import.error.attachmentSize` | Das Bild „{file}“ in der Aufgabe „{title}“ ist zu groß für den Server. Es wurde nichts hinzugefügt. Entferne das Bild aus der Aufgabe, exportiere neu und versuche es noch einmal. | The image “{file}” in the task “{title}” is too large for the server. Nothing was added. Remove the image from the task, export again and retry. |
| `data.server.import.error.attachmentSizeGeneric` | Ein Bild in der Datei ist zu groß für den Server. Es wurde nichts hinzugefügt. Entferne das Bild aus der Aufgabe, exportiere neu und versuche es noch einmal. | An image in the file is too large for the server. Nothing was added. Remove the image from the task, export again and retry. |
| `contacts.error.linkedSave` | Dieser Kontakt gehört inzwischen zu einem Konto. Seine E-Mail-Adresse bleibt unverändert. Speichere erneut, um deine übrigen Änderungen zu übernehmen. | This contact now belongs to an account. Its email address stays unchanged. Save again to apply your other changes. |
| `column.dialog.cancel` | Abbrechen | Cancel |
| `task.savedLate` | „{title}“ wurde gespeichert. | “{title}” was saved. |
| `toast.contactSavedLate` | Der Kontakt „{name}“ wurde gespeichert. | The contact “{name}” was saved. |

Wiederverwendet: `server.gone.task`, `conflict.title`, `contacts.emailReadonlyLinked`, `nav.dashboard`, `auth.error.network`, `auth.error.retry`, `sync.refresh`, `sync.announce.refreshed`, `data.export.readyTooLarge`, `task.saved`.

### Rechtstexte (HTML, nicht in den Wörterbüchern)

| Ort | DE | EN |
|-----|----|----|
| `accessibility.*.html`, nach dem Erstellungsdatum | Diese Erklärung ist freiwillig und orientiert sich am Vorbild der BITV 2.0. Rückmeldungen gehen über den Kontakt im Impressum, siehe Feedback und Kontakt. | This statement is voluntary and modelled on BITV 2.0. Please send feedback using the contact details in the legal notice, see Feedback and contact. |
| `privacy.*.html`, Änderungsprotokoll (ersetzt „Es wird derzeit nicht automatisch gelöscht.“ / „It is currently not deleted automatically.“) | Einträge werden nach 7 Tagen automatisch gelöscht. | Entries are deleted automatically after 7 days. |

„Feedback und Kontakt“ bzw. „Feedback and contact“ ist der Linktext auf `#feedback`.

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | none | not required (shadcn nicht verwendet) |
| Third-party | none | not applicable |

---

## Manuelle Prüfungen (nach `MORNING-CHECKS.md`)

- NVDA + Firefox, VoiceOver + Safari: Passwortfehler, Importfehler, Duplikat, `CONTACT_LINKED`, Ansagen im offenen Dialog und Boot-Fehler je genau einmal. Liest ein Hinweis wegen `role="alert"` plus Fokus doppelt, wie in Phase 12 auflösen.
- Echtes Mobilgerät mit Bildschirmtastatur (auch iOS Safari): Passwortfehler beim Konto-Löschen sichtbar.
- Juristische Bestätigung der freiwilligen Barrierefreiheitserklärung ohne Schlichtungsabschnitt.

---

## Autonome Entscheidungen

1. Ein Helfer mit synchroner Fußmessung statt bloßem `scrollIntoView`, weil der Fuß durch Toasts wachsen kann, bevor der Beobachter misst.
2. Beim Löschdialog geht Sichtbarkeit der Fehlerbox vor gleichzeitiger voller Sichtbarkeit des Passwortfelds. Die E2E-Abnahme misst bei 320x568 zusätzlich, dass das fokussierte Passwortfeld nicht vollständig vom Fuß verdeckt ist (WCAG 2.4.11).
   Checker-Empfehlung übernommen: `attachmentSize` nennt Datei und Aufgabe (`{file}`, `{title}`); kennt der Pfad den Namen nicht (Serverantwort ohne Bezug), fällt der Text auf die bisherige Fassung ohne Platzhalter zurück (Schlüssel `data.server.import.error.attachmentSizeGeneric`).
3. Bei `IMPORT_DUPLICATE` werden Vorschau und Status entfernt, damit Dateifeld und Meldung bei 320x568 zusammen sichtbar sind (Abweichung von 13 §3).
4. Sprachwechsel zeichnet die Import-Vorschau stumm neu.
5. Leere `h1` beim Boot-Fehler der Übersicht erhält den Seitennamen.
6. Bei sichtbarem Banner trägt nur der Banner „Jetzt aktualisieren“.
7. Ansagen werden zentral in `announcer.js` in den obersten Dialog umgeleitet, statt jede Stelle einzeln umzubauen.
8. `CONTACT_LINKED` beim Speichern nutzt den Konflikt-Hinweis mit Titel und Fokus und einen eigenen Schlüssel.
9. Meldung zum zu großen Anhang nennt keine Zahl, weil die Servergrenze konfigurierbar ist.
10. Gesperrte Checkboxen bekommen nur ARIA-Zustände, kein neues Styling.
11. Der freiwillige Hinweis der Barrierefreiheitserklärung steht unter „Erstellung dieser Erklärung“.
12. Keine neuen Farben, Abstände, Schriftgrößen, Icons oder Komponenten.

---

## Checker Sign-Off

- [ ] Dimension 1 Copywriting: PASS
- [ ] Dimension 2 Visuals: PASS
- [ ] Dimension 3 Color: PASS
- [ ] Dimension 4 Typography: PASS
- [ ] Dimension 5 Spacing: PASS
- [ ] Dimension 6 Registry Safety: PASS

**Approval:** pending
