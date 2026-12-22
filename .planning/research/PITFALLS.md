# Domain Pitfalls

**Domain:** Barrierefreies (WCAG 2.2 AA / BITV 2.0), DSGVO-konformes Vanilla-JS-Kanban-Board (Join Refactoring)
**Researched:** 2026-12-22
**Gesamtvertrauen:** MEDIUM. Die WCAG-2.2-Kriterien und die HTML-Dialog-/Inert-Semantik sind stabil und gut bekannt (HIGH). Rechtliche Aussagen (TDDDG §25, BFSG/BITV-Geltungsbereich) beruhen auf Fachwissen ohne Primärquellen-Abruf in dieser Session (MEDIUM, vor Veröffentlichung juristisch prüfen lassen). Einzelne Browser-Details (Safari-Verhalten von `<dialog>`, `popover`, `inert`) sind in der jeweiligen Phase gegen aktuelle Browser zu testen.

Legende: Phase = Vorschlag, wo das Thema adressiert werden muss. Phasennamen sind Platzhalter für die spätere Roadmap (Fundament/Designsystem, Datenschicht, Board, Dialoge/Formulare, Kontakte/Auth, Erweiterungen, Rechtliches/Audit).

---

## Kritische Pitfalls (Rewrite-Risiko)

### P1: Drag & Drop ohne vollwertige Alternative (WCAG 2.5.7) oder nur "Tastatur-Hack"
**Was schiefgeht:** HTML5-DnD (`draggable`) ist auf Touch praktisch unbrauchbar und per Tastatur gar nicht bedienbar. Teams bauen Tastatur-DnD (Space greifen, Pfeile, Space ablegen) nur als Zusatz, vergessen aber die Alternative für Zeiger-Nutzer ohne Drag (Dragon Speech, Tremor): 2.5.7 verlangt eine Single-Pointer-Alternative ohne Ziehen, nicht nur Tastatur.
**Warum:** Tastatur-DnD wird als "die Alternative" abgehakt; Single-Pointer-Variante (Klick-Menü "Verschieben nach...") fehlt.
**Folgen:** AA-Verstoß, Nacharbeit an Karten-DOM und Zustandsmodell; Pointer-Events-Logik muss neu geschrieben werden.
**Prävention:**
- Von Tag 1 EIN zentrales `moveTask(taskId, toColumnId, toIndex)` in der Domain-Schicht; Maus, Touch, Tastatur und Menü rufen nur dieses auf.
- Pointer Events (nicht HTML5-DnD-API) für Maus+Touch; `touch-action: none` nur auf dem Drag-Handle, sonst blockiert man Scrollen auf Mobile.
- Immer sichtbare Alternative: Karten-Menü-Button ("Verschieben nach: Spalte / Position") bzw. "Status ändern"-Select im Task-Dialog. Mind. 24x24 px.
- Tastatur: Space/Enter greift, Pfeile bewegen, Space/Enter legt ab, Esc bricht ab und stellt Ausgangsposition wieder her.
**Warnzeichen:** Es gibt nur `dragstart`/`drop`-Listener; Test mit Touch-Emulation oder reiner Tastatur scheitert; Verschieben geht nur über Drag.
**Phase:** Board (Architektur-Entscheidung vor der ersten Drag-Zeile).

### P2: Keine Screenreader-Ansagen und verlorener Fokus nach dem Verschieben
**Was schiefgeht:** Beim Move wird das DOM neu gerendert (Karte wird zerstört und neu erzeugt), der Fokus fällt auf `<body>`, SR-Nutzer erfahren nicht, wohin die Karte gelangt ist. Live-Region wird bei jedem Render selbst neu erzeugt und deshalb nicht angesagt.
**Prävention:**
- Eine einzige, dauerhaft im DOM liegende `role="status"`/`aria-live="polite"`-Region (visuell versteckt) am `<body>`, Text nur ändern. Kein `aria-live` auf der Board-Wurzel (spricht das ganze Board an).
- Ansage-Texte per i18n: "Aufgabe X aufgenommen. Position 2 von 5 in To do." / "Verschoben nach In progress, Position 1 von 3." / "Abgebrochen."
- Nach dem Move Fokus auf das DOM-Element derselben Karte setzen (Elemente per Key wiederverwenden/verschieben statt neu erstellen) oder nach Render per `data-task-id` `focus()`. Bei Löschen: Fokus auf nächste Karte oder Spaltenüberschrift.
- Spalten als Gruppen/Listen (`<ul>`/`role="list"` mit `aria-labelledby` auf Spaltentitel) mit Anzahl; Karten als `<li>` mit einem echten `<button>`/Link als Haupt-Interaktion. Kein `role="application"`.
- Ansagen leicht verzögern (50-100 ms) bzw. Text wechseln, sonst ignorieren manche SR gleichlautende Updates.
**Warnzeichen:** Nach Verschieben ist `document.activeElement === document.body`; NVDA/VoiceOver sagt nichts.
**Phase:** Board; Test mit NVDA+Firefox/Chrome, VoiceOver iOS/macOS, TalkBack.

### P3: Modale Dialoge: Fokusfalle, Fokus-Rückgabe, Hintergrund nicht inert
**Was schiefgeht:** Eigenbau mit `div` + `aria-modal`, Fokus entkommt, Fokus kehrt nicht zum auslösenden Element zurück (besonders, wenn dieses nach dem Speichern neu gerendert wurde), Hintergrund scrollt, Esc schließt ohne Dirty-Check, `<dialog>` wird mit `.show()` statt `.showModal()` geöffnet.
**Prävention:**
- Natives `<dialog>` mit `showModal()` (liefert Top-Layer, Fokusfalle, Esc, inerten Hintergrund). `autofocus` bewusst setzen (bei langen Formularen auf Titel/Überschrift, bei Löschbestätigung auf "Abbrechen").
- Fokus-Rückgabe selbst absichern: Auslöser merken (per `data-id`, nicht per Elementreferenz, wenn neu gerendert wird) und im `close`-Event fokussieren. Browser macht es meist, aber nicht, wenn das Element weg ist.
- Accessible Name über `aria-labelledby` auf die Überschrift; Schließen-Button mit Label (kein reines "X").
- Body-Scroll sperren (`:has(dialog[open]) { overflow: hidden }`), `overscroll-behavior: contain`.
- Verschachtelte Dialoge (Task-Dialog -> Lightbox -> Löschbestätigung) vermeiden oder strikt stapeln; jeder in den Top-Layer, Fokus-Rückgabe pro Ebene testen.
- Nicht-modale Overlays (Menüs, Command Palette) nicht mit `inert` auf Mobile-Seitenleiste verwechseln: Off-Canvas-Navigation zugeklappt braucht `inert`/`hidden`, sonst bleiben unsichtbare Links tabbar.
- Command Palette: Combobox-Muster (`role="combobox"`, `aria-controls`, `aria-activedescendant`) oder schlicht `<dialog>` + Suchfeld + Liste mit Ergebnisanzahl per Live-Region. Ctrl/Cmd+K darf Browser-Shortcuts nicht dauerhaft kapern und muss abschaltbar/dokumentiert sein (2.1.4 Character Key Shortcuts: Ein-Zeichen-Kürzel ohne Modifier brauchen Abschalt-/Remap-Möglichkeit oder nur im Fokus-Kontext).
**Warnzeichen:** Tab aus dem Dialog landet in der Browser-UI oder dahinter; nach Schließen steht Fokus oben auf der Seite.
**Phase:** Dialoge/Formulare (Basis-Komponente früh im Designsystem bauen).

### P4: Fokus verdeckt (2.4.11) durch Sticky Header, Sidebar, Toasts, Cookie-/Hinweisbanner
**Was schiefgeht:** Sticky Topbar oder fixierte Mobile-Bottom-Nav überdeckt fokussierte Elemente beim Tabben/Scrollen; Toasts oder Dialog-Aktionsleiste verdecken Felder.
**Prävention:**
- `scroll-padding-block` (Top/Bottom) auf `html` und scrollende Container = Höhe der sticky Elemente (per Custom Property).
- Board-Spalten mit eigenem Scrollcontainer: dort ebenfalls `scroll-padding` und `scroll-margin` auf Karten.
- Sticky Footer in Dialogen: Formular-Body scrollt, nicht der Dialog; `scroll-padding-bottom` = Footer-Höhe.
- Toasts: nicht über interaktiven Elementen platzieren, per Tastatur erreichbar/stoppbar, nicht zeitgesteuert verschwinden lassen, wenn Aktion nötig (2.2.1), Pause bei Hover/Fokus. Undo-Toast ("Aufgabe gelöscht, Rückgängig") braucht Tastaturerreichbarkeit.
- Test bei 320 px Breite, 400 % Zoom (1.4.10 Reflow) und Text-Spacing (1.4.12).
**Warnzeichen:** Beim Tabben durch die letzte Karte verschwindet der Fokusring hinter der Leiste.
**Phase:** Fundament (Layout) + Board.

### P5: Nutzerdefinierte Label-Farben brechen Kontrast (1.4.3, 1.4.11) und Dark Mode verdoppelt das Problem
**Was schiefgeht:** Nutzer wählen beliebige Farben für Labels/Spalten; Text darauf ist unlesbar, Chips verschwinden im Dark Mode. Feste Hex-Werte im Light-Theme werden im Dark-Theme nur invertiert, Grenzen (Rahmen von Inputs, Fokusring 3:1) fallen unter 3:1.
**Prävention:**
- Keine freie Farbwahl (`<input type=color>`), sondern kuratierte Palette (8-12 Farben), jede als Token-Paar (Light/Dark) mit vorab geprüftem Hintergrund-, Text- und Rahmenkontrast. Alternativ Farbe wählen, Textfarbe automatisch per Luminanzberechnung (schwarz/weiß, ≥4.5:1) und Mindestkontrast des Chips zum Untergrund ≥3:1 erzwingen bzw. Rahmen ergänzen.
- Farbe nie alleiniger Bedeutungsträger (1.4.1): Label immer mit Textname; Spalten mit Titel; Priorität mit Icon-Form + Text.
- Kontrast-Test automatisieren: Skript, das alle Token-Kombinationen beider Themes prüft (CI-light, ohne Laufzeit-Dependency). Nicht nur Text: Fokusring, Checkbox-Rahmen, Eingabefeld-Rahmen, Icons, Deaktiviert-Zustand beachten (deaktiviert ist ausgenommen, aber Platzhaltertext nicht).
- Dark Mode: Nicht reines `#000`/`#FFF` (Halos, Flimmern); Elevation über Flächenstufen. `color-scheme: light dark` setzen (native Controls, Scrollbars). Bilder/Logo-Variante für Dark. `forced-colors`/Windows-Kontrastmodus testen: eigene Borders statt nur Background-Farben, `forced-color-adjust` sparsam.
- Theme-Flackern (FOUC): kleines Inline-Skript im `<head>` (CSP-Hash oder externes blockierendes Skript) setzt `data-theme` vor dem ersten Paint. Auswahl "System/Hell/Dunkel" mit drei Zuständen, nicht nur Toggle.
**Warnzeichen:** Nutzer kann Gelb mit weißem Text speichern; Lighthouse meldet Kontrast nur für Standardfarben.
**Phase:** Fundament/Designsystem (Token) + Erweiterung (Labels).

### P6: XSS über innerHTML und fehlerhafte Escape-Strategie
**Was schiefgeht:** Template-Strings mit `innerHTML` für Karten, Kontakte, Suchtreffer (hervorgehobene Treffer!), Toasts. Nutzereingaben (Titel, Beschreibung, Kontaktname, importierte/zukünftige API-Daten, Anhang-Dateinamen) landen unescaped im DOM. Bei Backend und MCP-Server (KI schreibt Tasks!) wird das akut: Prompt-injizierte Inhalte als Angriffsvektor.
**Prävention:**
- Regel: `textContent`, `createElement`, `<template>` + `cloneNode`, `setAttribute` mit Werten. `innerHTML` nur für statische, selbst geschriebene Strings; per Lint/grep-CI-Check verbieten (`innerHTML`, `insertAdjacentHTML`, `outerHTML`, `document.write`).
- Suchtreffer-Highlight: Text in Segmente splitten und `<mark>`-Knoten bauen, kein Regex-Replace auf HTML. User-Input für RegExp escapen.
- `href`/`src` aus Daten validieren (nur `https:`/`mailto:`/`tel:`, kein `javascript:`); Bild-Vorschau über `Blob`-URL, `img` statt `object`/`iframe`; SVG-Uploads ablehnen (Script-fähig).
- CSP: `default-src 'self'; img-src 'self' blob: data:; style-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'` und optional Trusted Types (`require-trusted-types-for 'script'`). Heißt: keine Inline-Handler (`onclick=`), keine Inline-Skripte außer Hash. Für statische Hosts per `<meta>` (frame-ancestors dort wirkungslos; echte Header erst im Backend/Server).
- Eventdelegation per `data-action`, keine Inline-Handler.
**Warnzeichen:** Titel `<img src=x onerror=alert(1)>` wird ausgeführt; `grep innerHTML` zeigt Treffer mit Variablen.
**Phase:** Fundament (Render-Konventionen und Lint-Regel vor Feature-Arbeit).

### P7: Datenschicht nicht von Anfang an async und API-förmig
**Was schiefgeht:** LocalStorage ist synchron; Komponenten rufen `JSON.parse(localStorage.getItem(...))` direkt. Beim Wechsel auf REST muss jeder Aufrufer auf `await` umgebaut werden; Fehlerzustände, Ladezustände und Konflikte existieren in der UI nicht.
**Prävention:**
- Repository-Interface ausschließlich Promise-basiert (`list/get/create/update/delete/move`), Fehler als typisierte Fehler (`NotFound`, `Conflict`, `Validation`, `Offline`), Pagination/Filter als Parameter (nicht clientseitig alles laden und filtern annehmen).
- UI kennt Zustände loading / empty / error / success von Anfang an (auch bei Mock-Latenz: künstliches Delay 50-300 ms im Dev-Adapter als Schalter, plus Fehlerinjektion).
- IDs: UUID (`crypto.randomUUID()`) clientseitig, keine Inkrementzähler; Timestamps ISO-8601 UTC; Felder `createdAt`, `updatedAt`, `version`/`etag` bereits im Schema.
- Reihenfolge: NICHT Array-Index speichern. Verwende fractional indexing/LexoRank-artige Strings (`position` als Sortierschlüssel) oder lineare `position` + serverseitige Neuberechnung; Move-Endpunkt `move(taskId, columnId, beforeId/afterId)` statt kompletter Listen-Überschreibung. Sonst gleichzeitige Moves zweier Nutzer überschreiben sich.
- Optimistic Updates: mit Rollback und Fehlermeldung (Live-Region!), Ordnung der Antworten beachten (Request-Sequenznummer), `If-Match`/Version für Konflikte (412/409 -> UI-Pfad "Aufgabe wurde geändert").
- DTOs getrennt von DB-Form: Schema-Versionierung der gespeicherten Daten (`schemaVersion`, Migrationsfunktionen), sonst verwaiste Altdaten nach Updates.
- Normalisierte Datenform (Tasks referenzieren Kontakte/Labels per ID, kein Duplizieren von Namen); Löschen eines Kontakts/Labels/einer Spalte: definierte Kaskaden-Regel (Zuweisung entfernen, Tasks in andere Spalte verschieben mit Bestätigung).
- Auth-Simulation: Nie so tun, als sei lokale "Anmeldung" Sicherheit. Passwörter nie im Klartext in LocalStorage speichern (auch nicht "nur vorerst"); stattdessen Demo-Profil ohne Passwort oder gehasht und deutlich als Simulation markiert. Beim Backend-Wechsel Session-Cookie `HttpOnly; Secure; SameSite` statt Token im LocalStorage.
**Warnzeichen:** `localStorage` kommt außerhalb des Adapters vor; Repository-Methoden geben Werte statt Promises zurück.
**Phase:** Datenschicht (vor allen UI-Features).

### P8: Browser-Storage-Limits, base64-Bilder und fehlende Fehlerbehandlung
**Was schiefgeht:** Bildanhänge als base64 in LocalStorage (~5 MB je Origin, Strings UTF-16 -> effektiv weniger, +33 % base64-Overhead); `QuotaExceededError` wird nicht abgefangen, Daten gehen still verloren; ein einzelner großer JSON-Blob wird bei jeder Änderung komplett geschrieben und synchron geparst (blockiert Main Thread, INP).
**Prävention:**
- Metadaten (Tasks, Kontakte, Spalten, Labels) in IndexedDB (Object Stores pro Entität) oder mindestens pro Entität ein Key; Bilder als `Blob` in IndexedDB (nicht base64), Thumbnail separat.
- `try/catch` um jeden Schreibzugriff, nutzerlesbare Fehlermeldung, `navigator.storage.estimate()` zur Anzeige/Warnung, `navigator.storage.persist()` anfragen (Eviction bei Safari-ITP: 7 Tage ohne Interaktion können Skript-beschreibbaren Speicher löschen -> Export-Funktion/Hinweis).
- Bild-Pipeline: Dateityp whitelisten (JPEG/PNG/WebP, per Magic Bytes, nicht nur Endung), Größenlimit, clientseitig auf max. Kantenlänge verkleinern via `createImageBitmap` + `canvas`/`OffscreenCanvas` und als WebP/JPEG neu kodieren (siehe EXIF, P13). `URL.revokeObjectURL` nach Nutzung, sonst Speicherleck.
- Alt-Text-Pflichtfeld (oder bewusst "dekorativ") pro Anhang (1.1.1); Lightbox mit `<dialog>`, Alt-Text, Download mit sinnvollem Dateinamen.
- JSON-Export/Import als Backup (und späterer Migrationspfad ins Backend); Import validieren (Schema, Größe), nie ungeprüft in DOM/Store.
- Mehrere Tabs: `storage`-Event bzw. `BroadcastChannel` für Synchronisation, sonst überschreibt Tab B Daten von Tab A (Lost Update).
**Warnzeichen:** `localStorage.length` wächst mit Bildern; Safari-Testgerät verliert Daten.
**Phase:** Datenschicht + Anhänge.

---

## Barrierefreiheit: weitere kritische bis mittlere Pitfalls

### P9: Zielgröße (2.5.8) und Dichte
**Was schiefgeht:** Kompakte Kanban-Karten mit kleinen Icon-Buttons (16-20 px) dicht nebeneinander; Checkboxen der Subtasks; Avatar-Stapel; Schließen-X.
**Prävention:** Mindestens 24x24 CSS-px Zielfläche oder 24-px-Kreis ohne Überlappung mit Nachbarn (Spacing-Ausnahme); Ziel 32-44 px bei Touch. Zielgröße per `min-inline-size/min-block-size` im Button-Basisstil erzwingen, nicht pro Fall. Inline-Links in Fließtext sind ausgenommen. Avatar-Stapel: nicht klickbar oder aufklappbar. Automatisierter Test (Playwright-Skript misst `getBoundingClientRect`) in CI.
**Phase:** Fundament (Button-Komponente) + Audit.

### P10: Formulare: Fehlerbehandlung (3.3.1, 3.3.3, 3.3.4), Redundante Eingabe (3.3.7), Zugängliche Authentifizierung (3.3.8)
**Was schiefgeht:**
- Nur `required`-Browserblasen oder rote Rahmen; Fehler nicht programmatisch verknüpft; Fokus bleibt am Submit.
- Placeholder statt Label; Pflichtfeld nur per Sternchen ohne Erklärung.
- Fälligkeits-Datum: `type=date` unterschiedlich lokalisiert; eigene Datepicker sind meist unzugänglich.
- Registrierung: "Passwort wiederholen" mit Paste-Sperre, Passwortmanager blockiert (`autocomplete="off"`), Captcha-Rätsel -> 3.3.8-Verstoß. 3.3.7: mehrstufige Eingaben (z. B. E-Mail zweimal) verlangen.
**Prävention:**
- `novalidate` plus eigene Validierung; Fehlerzusammenfassung oben (`role="alert"` oder Fokus auf Zusammenfassung, Links zu Feldern) UND Inline-Fehler per `aria-describedby`, `aria-invalid="true"`; Fokus auf erstes fehlerhaftes Feld bzw. Zusammenfassung. Fehlertext sagt, wie es zu beheben ist ("Titel darf nicht leer sein", nicht "Ungültig"). Validierung bei `blur` zurückhaltend, nicht beim ersten Tastendruck.
- Native `<input type="date">` nutzen (zugänglich, gute Mobile-UX), Format-Hinweis, Lokalisierung über `lang`.
- `autocomplete`-Tokens (1.3.5): `name`, `email`, `username`, `current-password`, `new-password`, `tel`. Paste erlauben, Passwort-Anzeigen-Button (Button mit `aria-pressed`, nicht nur Auge-Icon ohne Label). Keine kognitiven Funktionstests (Captcha, Rechenaufgaben) bei Login; Gast-Zugang ist hier ein Plus und muss ohne Hürde funktionieren.
- 3.3.7: Daten, die im selben Prozess schon eingegeben wurden, vorausfüllen (z. B. Bearbeiten-Dialog), kein Doppelabfragen; "Passwort bestätigen" nur wenn Passwort sichtbar-schaltbar nicht ausreicht, dann Paste erlauben.
- 3.3.4 Fehlervermeidung: Löschen (Task, Kontakt, Spalte, Label) mit Bestätigung ODER Undo (Undo ist besser UX; aber Undo-Zeit ≥ 10 s und tastaturerreichbar, 2.2.1).
- Konsistente Hilfe (3.2.6 Consistent Help): Hilfe-Link an gleicher Stelle auf jeder Seite. 3.2.3/3.2.4 konsistente Navigation und Bezeichnung.
**Phase:** Dialoge/Formulare + Auth-UI.

### P11: Sprachwechsel DE/EN: `lang`, Titel, Ansagen, Formate
**Was schiefgeht:** `<html lang>` bleibt "de" nach Umschalten auf EN (SR liest Englisch mit deutscher Stimme); `document.title` und `aria-label`/`alt`/Live-Texte werden nicht übersetzt; Fremdsprachige Nutzerinhalte ohne `lang`; Datums-/Zahlenformate hart kodiert; Layout bricht durch längere deutsche Wörter (Komposita, "Barrierefreiheitserklärung"); fehlende Übersetzungsschlüssel zeigen Key im UI; Sprache flackert beim Laden.
**Prävention:**
- `document.documentElement.lang` bei jedem Wechsel setzen und persistieren (siehe P12: Consent/Notwendigkeit), Sprache vor dem ersten Paint ermitteln. Ersten Wert aus `navigator.language` nur vorschlagen, Standard Deutsch.
- Alle sichtbaren und unsichtbaren Texte (aria-labels, alt, title, Live-Ansagen, Fehlermeldungen, Dialog-Titel, `<title>`) laufen durch dieselbe `t()`-Funktion; Pluralisierung via `Intl.PluralRules`, Datum `Intl.DateTimeFormat`, Zahlen `Intl.NumberFormat`, Relativzeit `Intl.RelativeTimeFormat`. Keine String-Konkatenation für Sätze (Wortstellung); Platzhalter benannt (`{count}`).
- Beim Umschalten Fokus behalten und Wechsel ansagen (3.1.1/3.1.2); Sprachumschalter selbst mit `lang="en"`/`lang="de"` pro Option beschriften ("English", "Deutsch") statt in der aktuellen Sprache (3.1.2).
- Test: Skript, das DE- und EN-Schlüsselmengen vergleicht (CI), und Pseudo-Lokalisierung (+40 % Länge) zum Layout-Test.
- Rechtstexte (Impressum, Datenschutz, BFE) in beiden Sprachen oder klar kennzeichnen, dass die deutsche Fassung maßgeblich ist.
- SEO/Teilen nicht relevant, aber `hreflang` entfällt, wenn eine URL; bei getrennten URLs (`/de/`, `/en/`) wäre `lang` automatisch richtig, aber doppelte Pflege.
**Phase:** Fundament (i18n-Kern) + durchgehend; Audit.

### P12: Filter, Suche, Live-Updates ohne SR-Rückmeldung
**Was schiefgeht:** Filtern/Suchen ändert das Board still; SR-Nutzer wissen nicht, dass sich Ergebnisse geändert haben (4.1.3 Status Messages); Fokus springt beim Filter-Re-Render; Filter-Chips nur farblich als aktiv erkennbar; "Keine Treffer" nicht angesagt.
**Prävention:** Zentrale Live-Region (siehe P2) für "12 von 40 Aufgaben angezeigt" mit Debounce (300-500 ms) und nur Endergebnis (nicht jeden Tastendruck). Filter als Gruppe mit `fieldset/legend` bzw. Toggle-Buttons mit `aria-pressed`; "Filter zurücksetzen"-Button; aktiver Zustand mit Text/Icon plus Farbe. Suchfeld `type="search"` mit Label. Nach dem Filtern bleibt Fokus im Eingabeelement. Leerer Zustand sichtbar und angesagt. Gefilterte Karten wirklich entfernen oder `hidden` setzen (nicht nur `opacity: 0`), sonst bleiben sie tabbar. Drag in gefilterter Ansicht: definieren (Position relativ zu sichtbaren Nachbarn -> `afterId` mit Bezug auf die Gesamtliste).
**Phase:** Erweiterungen.

### P13: Farbe als einziger Prioritätsindikator (1.4.1) und Icon-only-Controls
**Prävention:** Priorität = Icon mit unterschiedlicher Form (nicht nur Farbton; Rot/Grün-Schwäche) + Text ("Dringend") mindestens als SR-Text (`visually-hidden`) und sichtbar im Detail. Icons als Inline-SVG mit `aria-hidden="true"` und Textalternative am Button; `title` allein genügt nicht. Fälligkeit überfällig: Text "überfällig", nicht nur Rot. Fortschrittsbalken Subtasks: `<progress>` oder Text "2 von 5".
**Phase:** Fundament + Board.

### P14: Reduced Motion und Animationen (2.3.3 AAA, aber BITV/Best Practice; 2.2.2)
**Was schiefgeht:** Ziehen-Animation, Dialog-Transitions, Toasts, View Transitions, Skeleton-Shimmer laufen trotz Systemeinstellung. Auto-Scrolling beim Ziehen ist hektisch.
**Prävention:** `@media (prefers-reduced-motion: reduce)` global: Dauern auf ~0, `scroll-behavior: auto`, View-Transitions deaktivieren (`::view-transition-*` Animation none). Standard: Animationen nur `transform/opacity`. Nichts blinkt >3x/s (2.3.1). Auto-Updates/Carousels vermeiden. Zusätzlich manueller Schalter in Einstellungen, falls Nutzer es gezielt wollen.
**Phase:** Fundament.

### P15: Fokus-Darstellung und Tastaturnavigation allgemein
**Was schiefgeht:** `outline: none` ohne Ersatz; Fokusring in Dark Mode unsichtbar; `:focus-visible` greift bei Programmatik-Fokus uneinheitlich; Roving-Tabindex fehlt, so dass 50 Karten = 50 Tab-Stopps; Skip-Link fehlt; Tab-Reihenfolge weicht von visueller ab (CSS `order`, Grid-Umordnung); Überschriftenhierarchie fehlt; Landmarks fehlen; `<title>` pro Seite gleich (2.4.2); Seitenwechsel (MPA) vs. SPA-Routing: bei Router-Wechsel Fokus auf `<h1>` setzen und Titel ansagen.
**Prävention:** Globaler Fokus-Stil 2 px, ≥3:1 gegen alle Hintergründe (Zweifarbiger Ring: innen hell/außen dunkel), `outline-offset`. Skip-Link zu `<main>` (und "Zum Board"). Karten: ein Tab-Stopp je Karte (Haupt-Button), Zusatzaktionen im Menü oder per Pfeiltasten. Landmarks (`header`, `nav`, `main`, `footer`), eindeutige Labels bei mehrfachen `nav`. MPA-Seiten (wie das Original) vermeiden Routing-Fokus-Probleme, aber kosten Ladezeit; Entscheidung bewusst treffen und `<title>` je Route setzen.
**Phase:** Fundament.

### P16: Textalternativen für Initialen-Avatare, Icons, Logo, Dekoration
Initialen-Avatare: `aria-hidden`, daneben Name als Text. Kontaktgruppen A-Z: Überschriften (`<h2>`/`<h3>`) statt nur Buchstaben-Div; Sprungleiste. Logo mit `alt` (Markenname), dekorative Bilder `alt=""`. Farbige Avatar-Hintergründe aus Namens-Hash: Kontrast der Initialen sicherstellen (wie P5).
**Phase:** Kontakte.

---

## BITV 2.0 / Rechtliches (Deutschland)

### P17: Barrierefreiheitserklärung und Feedback-Mechanismus nur formal vorhanden
**Was schiefgeht:** Erklärung ohne Konformitätsstatus, ohne Datum, ohne Liste bekannter Mängel; Feedback-Mechanismus fehlt oder ist selbst unzugänglich; Schlichtungsstelle (BfIT/Schlichtungsstelle BGG bei der Behindertenbeauftragten) fehlt; Link nicht auf jeder Seite auffindbar.
**Prävention/Einordnung:**
- BITV 2.0 gilt zwingend für Stellen des Bundes (Verweis auf EN 301 549 / WCAG). Für ein privates Produkt greift primär das BFSG (seit 28.06.2025) nur für bestimmte Verbraucher-Produkte/-Dienstleistungen (u. a. E-Commerce); ein internes Team-Kanban ist wohl nicht erfasst, aber Zielgruppe öffentlicher Auftraggeber würde BITV/EN 301 549 in Ausschreibungen verlangen. Status juristisch klären (MEDIUM/LOW: nicht verifiziert), Erklärung dennoch freiwillig und ehrlich führen.
- Inhalt gemäß Muster der Bundesfachstelle Barrierefreiheit: Stand der Vereinbarkeit (voll/teilweise/nicht), nicht barrierefreie Inhalte mit Begründung, Datum der Erstellung und letzten Prüfung, Prüfmethode (Selbstbewertung), Feedback-Kontakt (E-Mail/Formular, Antwortfrist), Verweis auf Schlichtungsverfahren. Link im Footer jeder Seite, in DE und EN.
- Feedback-Mechanismus ohne Backend: `mailto:` mit Betreff (kein Tracking, keine Formular-Dienste Dritter).
- Erklärung NICHT vorab behaupten, sondern aus echter Prüfung (axe + manuell + SR) ableiten; "Stand" aktualisieren.
- Leichte Sprache und DGS-Video: Pflicht nur für Bundesbehörden (BITV §4: Informationen zu Inhalt, Navigation, Hinweise auf Erklärung in Leichter Sprache und DGS auf der Startseite). Für dieses Projekt optional: Hilfe-Seite in einfacher Sprache als späteres Differenzierungsmerkmal. Leichte Sprache ist ein eigenes Regelwerk (nicht "einfaches Deutsch"); Qualität braucht Prüfgruppe; keine Halbheiten. DGS-Video wäre selbst gehostet (kein YouTube-Embed: DSGVO!) mit Untertiteln. Für v1 als bewusst zurückgestellt dokumentieren.
**Phase:** Rechtliches/Audit (Entwurf früh anlegen, Fakten am Ende).

### P18: Automatisierte Tests geben falsche Sicherheit
axe/Lighthouse finden nur ~30-40 % der WCAG-Probleme. Nicht erfasst: sinnvolle Fokusreihenfolge, SR-Ansagen, Drag-Alternative, Kontrast von Nutzerfarben, Verständlichkeit. **Prävention:** Pro Phase Checkliste: Tastatur-only-Durchlauf, 200 %/400 % Zoom, 320 px, NVDA+Firefox oder Chrome, VoiceOver iOS, Windows-Kontrastmodus, Reduced Motion, Textabstände. axe in CI (Playwright), aber als Mindestmaß. Lighthouse-Accessibility 100 ≠ konform.
**Phase:** durchgehend; Audit-Phase.

---

## DSGVO / TDDDG

### P19: Fremdanfragen schleichen sich ein
**Was schiefgeht:** Google Fonts/CDN-Icons (LG München I, 3 O 17493/20: Schadensersatz wegen dynamisch eingebundener Google Fonts), versehentliche externe Requests: Favicon-/OG-Dienste, `<iframe>` für Karten/YouTube, Gravatar für Avatare, Logo von externer URL, `@import` in CSS, Source-Maps zu CDN, Dev-Dependencies mit Telemetrie, Browser-"Preconnect".
**Prävention:** Fonts als WOFF2 selbst hosten (Variable Fonts, Subset, `font-display: swap` oder `optional`, `size-adjust` gegen CLS; Lizenz prüfen: OFL-Fonts wie Inter/Source Sans; Lizenztext beilegen). Icons als lokales SVG-Sprite. CSP `default-src 'self'` erzwingt Verstöße sichtbar; CI-Test (Playwright) bricht bei jedem Request an fremde Origin ab. Keine Avatar-Dienste. Systemschrift-Stack als Fallback.
**Phase:** Fundament (CSP + Netzwerk-Test von Anfang an).

### P20: LocalStorage/IndexedDB und Einwilligung (§25 TDDDG)
**Was schiefgeht:** Zwei Fehler in Gegenrichtungen: (a) unnötiges Cookie-Banner, das selbst Dark-Pattern/Barriere ist; (b) Speicherung nicht unbedingt erforderlicher Daten ohne Einwilligung und ohne Information.
**Einordnung (MEDIUM, juristisch prüfen):** §25 TDDDG gilt für Speichern/Auslesen auf Endgeräten, nicht nur Cookies, also auch LocalStorage/IndexedDB. Ausnahme §25 Abs. 2 Nr. 2: "unbedingt erforderlich", damit ein vom Nutzer ausdrücklich gewünschter Dienst zur Verfügung gestellt werden kann. Dazu zählen nach üblicher Auslegung (DSK-Orientierungshilfe): Warenkorb, Session/Login, Sicherheit, Lastverteilung, **Speichern einer vom Nutzer gewählten Einstellung (Sprache, Theme)**, wenn sie zur Nutzung erforderlich ist. Die Kerndaten der App (Tasks) sind der gewünschte Dienst -> ausnahmefähig. Nicht erforderlich: Analytics, Tracking, Marketing, Fremdinhalte.
**Prävention:**
- Auf Banner verzichten, wenn nur erforderliche Speicherung erfolgt; stattdessen in der Datenschutzerklärung transparent auflisten (Schlüssel, Zweck, Dauer, Rechtsgrundlage: §25 Abs. 2 Nr. 2 TDDDG, Art. 6 Abs. 1 lit. b/f DSGVO).
- Sprache/Theme erst speichern, wenn der Nutzer sie aktiv wählt (Nutzerwunsch); Standard aus Systemeinstellung ohne Persistenz.
- "Zuletzt verwendet"/Statistiken/Telemetrie nicht speichern, "Eingeloggt bleiben" nur auf Wunsch.
- Löschmöglichkeit: "Alle lokalen Daten löschen" in Einstellungen (Art. 17), Export (Art. 20 Datenportabilität; JSON-Export löst es zugleich für P8).
- Gast-Modus: separate Daten-Namespace; Gast-Daten bei Logout löschen oder klar kommunizieren; Gast-Daten auf geteilten Geräten (Demos/Messestand) sind Datenschutzrisiko: Ablauf/Reset-Button.
**Phase:** Rechtliches + Datenschicht (Schlüsselinventar von Anfang an pflegen).

### P21: Kontakte = personenbezogene Daten Dritter; Datensparsamkeit und späteres Backend
**Was schiefgeht:** Name, E-Mail, Telefon von Dritten werden gespeichert, ohne dass Nutzer informiert sind; Verzeichnis der Verarbeitungstätigkeiten, AV-Vertrag mit Hoster, TOMs fehlen, sobald Backend existiert; Kontakt-Löschung erzeugt Waisen in Tasks; Logs enthalten personenbezogene Daten; Demo-Daten mit echten Namen.
**Prävention:** Nur nötige Felder (Name Pflicht, E-Mail/Telefon optional; keine Adresse/Geburtstag). Hinweis im Kontaktformular ("nur Daten mit Berechtigung erfassen"). Im lokalen v1 verbleiben Daten im Gerät (Haushaltsausnahme/Verantwortlicher = Nutzer), das mit Backend (v2) ändert die Rollenverteilung: Betreiber wird Verantwortlicher/Auftragsverarbeiter -> frühzeitig Schema für Löschfristen, Datenexport, Audit-Log ohne Klartext-PII; Hetzner/netcup AVV; Backups mit Aufbewahrungsfrist. Fiktive Demo-Daten (Gast-Zugang). Datenschutzerklärung: kein Muster-Copy-Paste, passend zum realen Datenfluss (Server-Logs/IP beim Hosting, Speicherdauer, Rechte, Aufsichtsbehörde).
**Phase:** Rechtliches (v1), Backend-Milestone (v2) erneut.

### P22: EXIF-/Metadaten in Bildanhängen
**Was schiefgeht:** Fotos enthalten GPS, Gerät, Zeitstempel; werden unverändert gespeichert, geteilt/heruntergeladen. Beim Zurückschreiben mit Canvas gehen EXIF-Orientierung und ICC-Profile verloren oder Bilder erscheinen gedreht.
**Prävention:** Beim Upload über `createImageBitmap(file, {imageOrientation: 'from-image'})` dekodieren, auf Canvas zeichnen, als WebP/JPEG neu kodieren: strippt EXIF (inklusive GPS) und korrigiert Rotation. Original nicht aufbewahren. Dateinamen sanitisieren (Name kann PII enthalten: "Scan_MaxMustermann.jpg"). Hinweis im UI "Metadaten werden entfernt". SVG/GIF-Animationen: ablehnen bzw. animiertes Verhalten (2.2.2) beachten. Serverseitig später erneut verarbeiten (nie dem Client trauen).
**Phase:** Anhänge.

---

## Performance (Vanilla JS)

### P23: Komplettes Board bei jeder Änderung neu rendern
**Was schiefgeht:** `board.innerHTML = renderAll(state)` nach jedem Move/Tippen im Suchfeld: verliert Fokus, Scrollposition, laufende Drag-Geste, Textselektion; Layout-Thrashing; INP > 200 ms bei 200+ Karten.
**Prävention:** Keyed-Rendering: Karten-Elemente per `Map<id, Element>` halten, nur geänderte aktualisieren/verschieben (`replaceChildren`, `before/after`, `moveBefore` wo verfügbar). Kleines Pub/Sub oder `EventTarget`-Store mit granularen Events (`task:moved`, `task:updated`). Batch-DOM-Writes in `requestAnimationFrame`, Lesen/Schreiben trennen. Suchfeld debouncen. `content-visibility: auto` + `contain-intrinsic-size` für lange Spalten (Achtung: Fokus/Find-in-Page/SR-Verhalten testen; nur bei großen Listen). Für Drag nur `transform` animieren, Ghost nicht per Layout. Performance-Budget (JS ≤ ~50 KB gz, CSS ≤ ~30 KB gz) in CI messen.
**Warnzeichen:** Fokusverlust nach jeder Aktion (siehe P2); DevTools Performance zeigt lange Tasks bei Eingabe.
**Phase:** Fundament (Render-Architektur) + Board.

### P24: Event-Listener-Lecks und Lifecycle
**Was schiefgeht:** Listener pro Karte bei jedem Render neu registriert, nie entfernt; Dialog-Inhalte klonen Listener; globale `keydown`/`resize`/`matchMedia`-Handler stapeln sich; Objekt-URLs nicht freigegeben; Intervalle (Fälligkeits-Aktualisierung) laufen weiter.
**Prävention:** Event-Delegation am Board-Root (`data-action`, `closest()`); `AbortController` pro Komponente/Dialog-Sitzung (`{signal}` bei `addEventListener`) und `abort()` beim Schließen; `matchMedia` einmal zentral; `revokeObjectURL`; Heap-Snapshot-Test nach 50 Öffnen/Schließen-Zyklen. Pointer-Capture (`setPointerCapture`) statt globaler `mousemove`-Listener beim Drag; Cleanup bei `pointercancel`/`lostpointercapture`.
**Phase:** Fundament + Board.

### P25: Vanilla-Eigenbau-Komplexität ohne Struktur (Wartbarkeit)
**Was schiefgeht:** 4.000 Zeilen Spaghetti wie im Alt-Projekt; globale Funktionen; "≤14 Zeilen"-Regel führt zu übermäßigem Zerstückeln; Mischen von Zustand und DOM (DOM als Wahrheitsquelle).
**Prävention:** ES-Module, klare Schichten: `domain` (reine Logik, testbar ohne DOM) -> `data` (Repository) -> `state/store` -> `ui` (Komponenten) -> `i18n`/`a11y`-Helfer (Live-Region, Dialog, Fokus). Zustand als Single Source of Truth; DOM wird abgeleitet. Unit-Tests mit `node:test` (kein Dependency) für Domain/Repository. Ohne Build: Modul-Waterfall beachten (`<link rel=modulepreload>`), Cache-Busting über Dateihashes/Version (ohne Build manuell fehleranfällig: früh entscheiden, ob ein minimaler Build-Schritt vertretbar ist; Projektregel "Build nur wenn unvermeidbar").
**Phase:** Fundament.

### P26: CSS-Pitfalls moderner Features
**Was schiefgeht:** `:has()`/Container Queries/Nesting in älteren Browsern (Baseline prüfen, Fallbacks definieren, `@supports`); `100vh` auf Mobile (dynamische Toolbars) -> `dvh`; Horizontal-Scroll des Boards auf Mobile: SR/Tastatur erreichen Spalten nicht -> Spalten fokussierbar machen oder Mobile-Layout als Einspalten-Tabs/Accordion; `scroll-snap` stört Drag; `overflow: hidden` schneidet Fokusring ab; `z-index`-Kriege mit Top-Layer (Dialog/popover liegen darüber, Toasts im Top-Layer separat via `popover`).
**Prävention:** Baseline-Zielliste festlegen (z. B. "Baseline Widely available"), progressive enhancement; Layer-Reihenfolge per `@layer` (reset, tokens, base, components, utilities); Logische Properties (`inline/block`) für spätere RTL-Fähigkeit; `@media (hover: hover)`/`(pointer: coarse)` für Touch-Größen.
**Phase:** Fundament.

---

## Mittlere Pitfalls (Kurzliste)

| Pitfall | Prävention | Phase |
|---|---|---|
| Autoplay/zeitbegrenzte Toasts verschwinden zu schnell (2.2.1) | Mind. 6-10 s oder bis Aktion; Pause bei Fokus/Hover | Dialoge |
| Hover-only Inhalte (1.4.13) wie Tooltips | Tooltip schließbar (Esc), hoverbar, persistent; oder Verzicht | Fundament |
| Drag-Ziele nicht erkennbar (Drop-Indikator nur Farbe) | Platzhalterlinie/-karte mit Form + Text für SR | Board |
| Datum "Fälligkeit" Zeitzonen-Bug (`new Date('2026-12-31')` = UTC) | Datum als reines `YYYY-MM-DD` ohne Zeit speichern, lokal parsen | Datenschicht |
| Alphabetische Sortierung ignoriert Umlaute | `Intl.Collator(lang)` verwenden, nicht `localeCompare` ohne Locale | Kontakte |
| Initialen bei Sonderfällen (Emoji, ein Name, Bindestrich) | `Array.from`/`Intl.Segmenter` | Kontakte |
| Doppelte IDs in DOM/`for`-Zuordnung bei geklonten Templates | IDs mit Zähler generieren | Dialoge |
| Seitenzoom/Textvergrößerung bricht Karten (1.4.4, 1.4.10) | `rem`/`ch`-basierte Größen, kein feste Höhen | Fundament |
| Print/Download-Dateiname und Typ bei Anhang-Download | `Content-Disposition`/`download`-Attribut, Typ prüfen | Anhänge |
| Service Worker/Offline-Cache liefert veraltete Version | Nur wenn wirklich nötig; Versionierung und Update-Hinweis | später |
| `prefers-color-scheme` ändert sich zur Laufzeit | `matchMedia` `change`-Listener, nur wenn "System" gewählt | Erweiterungen |
| Doppelte Tastenkürzel kollidieren mit SR/Browser (Ein-Buchstaben-Keys, 2.1.4) | Modifier verwenden oder abschaltbar; Hilfe-Dialog mit `?` | Erweiterungen |
| Tastatur-Fokusfalle in Lightbox-Zoom/Pan | Esc, Buttons statt nur Gesten; Pinch-Zoom nie verbieten (`user-scalable=no` vermeiden) | Anhänge |
| Pfeiltasten-Gesten/Wisch-Aktionen ohne Alternative (2.5.1) | Jede Mehrfinger-/Pfad-Geste mit Einfach-Klick-Alternative | Board |
| Orientierung gesperrt (1.3.4) | Kein `orientation`-Lock | Fundament |

---

## Phasenspezifische Warnungen

| Phase | Wahrscheinliches Pitfall | Mitigation |
|---|---|---|
| Fundament/Designsystem | Tokens ohne Kontrastprüfung (P5), kein `lang`/i18n-Kern (P11), `innerHTML`-Gewohnheit (P6), fehlende CSP/Netzwerk-Test (P19), Fokus-/Zielgrößen-Basis (P9, P15) | Token-Kontrast-Skript, Lint-Regel, CSP von Tag 1, Button/Dialog-Basiskomponenten zuerst |
| Datenschicht | Sync-Storage-Annahmen (P7), Quota (P8), Positions-Modell (P7), Schema-Version | Async-Repository, IndexedDB, fractional position, Migrationen, Export |
| Board/Drag&Drop | Keine Single-Pointer-Alternative (P1), Fokusverlust/Ansagen (P2), Full-Rerender (P23), Touch-Scroll-Konflikt | `moveTask`-Kern, Live-Region, Keyed-Rendering, Handle + `touch-action` |
| Dialoge/Formulare/Auth | Fokusfalle/-Rückgabe (P3), Fehlerbehandlung (P10), Klartext-Passwörter lokal (P7) | Natives `<dialog>`, Fehlerzusammenfassung, Gast ohne Hürde |
| Kontakte | PII-Sparsamkeit (P21), Sortierung/Avatare (P16) | Pflichtfelder minimal, `Intl.Collator`, Kontrast-Avatare |
| Anhänge | EXIF/Metadaten (P22), Quota/Blob (P8), SVG/XSS (P6), Alt-Text | Re-Encode via Canvas, Typ-Whitelist, Alt-Pflicht |
| Erweiterungen (Spalten/Labels/Filter/Command Palette/Dark Mode) | Nutzerfarben (P5), Filter-Ansagen (P12), Kürzel (P3/2.1.4), Spalten-Löschen-Kaskade | Kuratierte Palette, Live-Region, abschaltbare Kürzel |
| Rechtliches/Audit | Erklärung ohne Prüfung (P17), falsche Consent-Annahmen (P20), Datenschutzerklärung-Template (P21) | Echter Audit (axe + manuell + SR), Schlüsselinventar, Fachjurist-Review |
| Backend-Milestone (v2) | Optimistic-Update-Konflikte, Cookies/CSRF, PII/AVV, CSP-Header | Konflikt-Pfad in UI vorhanden (P7), `HttpOnly`-Sessions, DSGVO-Check neu |
| MCP/KI (v3) | Prompt-Injection über Task-Inhalte, XSS durch KI-Content | Jeder Text bleibt untrusted (P6), Berechtigungsscope der API, Audit-Log |

## Empfohlene Research-Flags für Roadmap

- **Board/Drag&Drop:** vertiefte Phase-Research (Pointer-Events-Muster, Tastatur-Interaktionsmodell, SR-Verhalten NVDA/VoiceOver realtest). Bibliotheken wie SortableJS sind verboten (Zero-Dependency), also Eigenbau: Referenz-Muster aus WAI-ARIA APG und Atlassian Pragmatic DnD (Muster, nicht Code) ansehen. Vertrauen MEDIUM.
- **Rechtliches:** juristische Prüfung von Datenschutzerklärung/Impressum/BFE-Geltung durch Fachperson; Aussagen oben sind keine Rechtsberatung.
- **Daten-Positionsmodell (fractional indexing):** kurze Spezifikation vor der Datenschicht-Phase.
- **Standard-Muster, wenig Research nötig:** Dark-Mode-Tokens, i18n-`t()`, Dialog-Basis, Kontakte-Liste.

## Sources

Hinweis: In dieser Session wurden keine Live-Abrufe durchgeführt; folgende Quellen sind die maßgeblichen Referenzen zur Verifikation in den Phasen (Wissensstand: Fachwissen/Trainingsdaten, Vertrauen MEDIUM, einzeln zu prüfen).
- W3C WCAG 2.2 (2.4.11, 2.5.7, 2.5.8, 3.3.7, 3.3.8, 3.2.6): https://www.w3.org/TR/WCAG22/
- WAI-ARIA Authoring Practices (Dialog, Combobox, Listbox, Live Regions): https://www.w3.org/WAI/ARIA/apg/
- MDN: `<dialog>`, `inert`, `prefers-reduced-motion`, `scroll-padding`, `createImageBitmap`, Storage quotas: https://developer.mozilla.org/
- BITV 2.0 / Bundesfachstelle Barrierefreiheit (Muster-Erklärung): https://www.bundesfachstelle-barrierefreiheit.de/
- TDDDG §25 und DSK Orientierungshilfe Telemedien: https://www.gesetze-im-internet.de/ttdsg/ ; https://www.datenschutzkonferenz-online.de/
- LG München I, Urteil vom 20.01.2022, 3 O 17493/20 (Google Fonts)
- OWASP XSS Prevention / Trusted Types: https://cheatsheetseries.owasp.org/
