---
phase: 7
slug: rechtliches-datenhoheit-haertung
status: approved
reviewed_at: 2026-12-23
shadcn_initialized: false
preset: none
created: 2026-12-23
---

# Phase 7 — UI Design Contract

> Visueller und Interaktions-Vertrag für Phase 7 (Rechtsseiten, Hilfe, Datenhoheit in `/settings`, Härtung; LEG-01..04, DAT-02..04, QLT-01, QLT-02). Unbeaufsichtigter Lauf: Entscheidungen ohne Vorgabe sind als **[Auto-Entscheidung]** markiert.

**Quellen:** `07-CONTEXT.md` (D-01 bis D-09, gesperrt), `06-UI-SPEC.md` (Einstellungen, Dialog, Announcer, Copy-Regeln), `01-UI-SPEC.md` (Tiefsee, Tokens), vorhandene Komponenten Dialog, Button, Toast, Announcer, Segmented, `prefs.js`.

**Vererbungsregel:** Tokens, Typografie (4 Größen 14/16/20/28, Gewichte 400/700), Spacing-Skala (4..64), Farbrollen, Accent-Liste (7 Punkte, keine Erweiterung), Bewegung, Glas, Zielgrößen (`--target` 40, `--target-touch` 44 bis 640px) und Fokusregeln gelten unverändert. Keine Hex-Literale, keine Inline-Styles für Layout, keine Drittanbieter-Requests. Neue Farbpaare ins Kontrast-Manifest `tools/contrast-pairs.mjs`.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | none (Vanilla, kein shadcn; Gate entfällt) |
| Preset | nicht anwendbar |
| Component library | none (native `<dialog>`, `<details>`, semantisches HTML) |
| Icon library | Lucide (ISC), bestehendes Sprite |
| Font | Manrope Variable (selbst gehostet), unverändert |

---

## Spacing Scale

Unverändert (4, 8, 16, 24, 32, 48, 64).

| Token | Value | Phase-7-Verwendung |
|-------|-------|--------------------|
| xs | 4px | Abstand Icon-Text in Links und Buttons, Platzhalter-Markierung Padding |
| sm | 8px | Abstand Listeneinträge Rechtstext, Footer-Linkabstand |
| md | 16px | Absatzabstand Rechtstext, Dialog-Feldabstand, Hinweisbox-Padding |
| lg | 24px | Abstand Abschnitte Rechtstext, Dialog-Padding |
| xl | 32px | Abstand Gruppen in Einstellungen (wie Phase 6) |
| 2xl | 48px | Abstand Seitentitel zu Inhalt Desktop |
| 3xl | 64px | Seitenende-Abstand vor Footer |

Phase-7-Maße (Vielfache von 4):
- Rechtstext-Seite: Lesebreite max. 72ch (Fließtext), Seitenpolster 16px (mobil) bzw. 32px (ab 640px), kein Horizontal-Scroll bei 320px.
- Seitenverzeichnis (Inhaltsübersicht) in langen Texten: Linkzeilen mindestens 40px hoch (mobil 44px).
- Footer: Linkzeile Mindesthöhe 40px (mobil 44px), Abstand der Links 8px (Umbruch erlaubt); Sprachwechsel-Link zur anderen Fassung gleich gestaltet.
- Einstellungen „Daten“: Zeilen-Mindesthöhe 56px, Button 40px (mobil 44px), Inhaltsbreite max. 640px wie Phase 6.
- Hinweisbox (Export-Erinnerung, Platzhalter-Hinweis): Padding 16px, Radius 16px, Rahmen 1px.
- Import-Dialog: Breite `min(480px, 100vw - 32px)`; Datei-Auswahlfeld Höhe 40px (mobil 44px).
- Bestätigungs-Eingabefeld (Konto löschen): Höhe 40px (mobil 44px).
- Hilfe-Seite: Abschnitte als `<details>`-Gruppen, Summary-Zeile Mindesthöhe 48px.

Exceptions: 1px/2px Rahmen für Zustände (wie Phase 6); keine weiteren.

---

## Typography

Unverändert (4 Größen, 2 Gewichte). Keine neue Größe oder Gewicht.

| Role | Size | Weight | Line Height | Phase-7-Zuordnung |
|------|------|--------|-------------|-------------------|
| Body | 16px | 400 | 1.5 | Rechtstexte, Hilfetexte, Beschreibungen in Einstellungen, Fehlertexte |
| Body (Betont) | 16px | 700 | 1.5 | Zeilenlabels Daten, `<summary>` der Hilfe, Begriffe in Definitionslisten |
| Label | 14px | 700 | 1.4 | Footer-Links, Stand-Datum, Platzhalter-Markierung, Dateiname und -größe im Import |
| Heading | 20px | 700 | 1.2 | `h2` Rechtstext-Abschnitte, Dialogtitel, Gruppen in Einstellungen |
| Display | 28px | 700 | 1.2 | `h1` Seitentitel (Impressum, Datenschutzerklärung, Erklärung zur Barrierefreiheit, Hilfe) |

Unterabschnitte (`h3`) in Rechtstexten: Body (Betont) 16/700. Keine fünfte Größe.

---

## Color

Unverändert (Dominant 60 % `--bg`, Secondary 30 % Glas `--surface`, Accent 10 %, Destructive `--danger-fill`).

| Fläche / Zustand | Token |
|------------------|-------|
| Rechtstext-Seite | Hintergrund `--bg`, Text `--text`, Lesefläche `--surface` (Glas) mit Rahmen 1px `--border`; Sekundärtext `--muted` |
| Platzhalter `[NAME]`, `[ADRESSE]`, `[E-MAIL]` | `<mark class="placeholder">` mit `--tint-neutral`, Rahmen 1px `--border-control`, Label 14/700; sichtbar als Text in eckigen Klammern (nie nur Farbe) **[Auto-Entscheidung]** |
| Hinweisbox „Platzhalter“ (Rechtsseiten) | `--tint-neutral`, Icon `info`, Text `--text`; im Quelltext zusätzlich HTML-Kommentar |
| Export-Erinnerung (Hinweisbox) | `--tint-neutral`, Icon `info`; kein Warnrot **[Auto-Entscheidung]** |
| Zeile „Alle Daten löschen“/„Konto löschen“ | Beschriftung `--text`; Button secondary mit Icon `trash-2`, Text `--danger-text`; Bestätigung im Dialog destructive (`--danger-fill`) |
| Import-Fehlerbox | Rahmen 2px `--danger-text`, Icon `triangle-alert`, Text `--text` (nie nur Farbe) |
| Footer | Glas `--surface`, Links `--muted`, Hover/aktuelle Seite `--text` mit Unterstreichung |

Accent reserved for in Phase 7 (Teilmenge der 7 Punkte, **keine Erweiterung**):
1. Primärbutton-Verlauf: nur „Export herunterladen“ in Einstellungen/Daten (der einzige Primärbutton der Seite); Rechtsseiten und Hilfe: keiner.
2. Fokusring (Footer-Links, Summary, Import-Feld, Dialoge).
3. Aktiver Nav-Eintrag „Einstellungen“ bzw. „Hilfe“.
4. Checkboxen, Schalter, Segmented aktiv (unverändert aus Phase 6).
5. Subtask-Fortschrittsbalken (unverändert, nicht in Phase 7 sichtbar).
6. Links im Fließtext (Rechtstexte, Hilfe), unterstrichen, Kontrast >= 4,5:1.
7. Logo-Kachel.

Nicht Accent: Hinweisboxen, Platzhalter-Markierung, Footer-Links, `<details>`, Import-/Löschbuttons.

Destructive (`--danger-fill`, nur Bestätigungsbutton): „Alle Daten löschen“, „Konto löschen“, „Import ersetzen“ **[Auto-Entscheidung]** (Import überschreibt Daten, daher destruktiv).

---

## Layout-Vertrag

### Rechtsseiten (D-01, LEG-01, LEG-02)

Statische Seiten: `imprint.de.html`, `imprint.en.html`, `privacy.de.html`, `privacy.en.html`, `accessibility.de.html`, `accessibility.en.html`; saubere URLs (`/imprint`, `/privacy`, `/accessibility` liefern die Fassung nach Sprache, mit `<link rel="alternate" hreflang>`; Fallback: direkte Dateipfade) **[Auto-Entscheidung]**. Sie sind ohne JavaScript lesbar und tragen Theme per CSS (`prefers-color-scheme`; gespeicherte Wahl nur mit Inline-Script, ohne JS bleibt System).

Aufbau von oben:
1. Kopfleiste (schlicht): Logo-Link „Join“ zur Startseite, Link „Zur App“ (Board bzw. Login), Link zur anderen Sprachfassung (`lang`/`hreflang` am Link).
2. `h1` Display, darunter Stand-Datum (Label, `--muted`) „Stand: {Datum}“.
3. Hinweisbox Platzhalter (Icon `info`): Text siehe Copy; nur solange Platzhalter vorhanden **[Auto-Entscheidung]**.
4. Inhaltsübersicht (`nav` mit `aria-label`, Liste interner Ankerlinks) bei Datenschutz und Barrierefreiheitserklärung; Impressum ohne.
5. Abschnitte mit `h2`/`h3`, Ankerziele mit `scroll-margin-top`.
6. Footer mit Links Impressum, Datenschutz, Barrierefreiheit, Hilfe.

Inhalte:
- **Impressum:** Anbieter ([NAME], [ADRESSE], [E-MAIL], [TELEFON] als Platzhalter), Verantwortlich für Inhalte ([NAME]), Hinweis „Dies ist ein Lern- und Portfolioprojekt“ **[Auto-Entscheidung]**. Keine erfundenen Personendaten.
- **Datenschutzerklärung (D-03):** Verantwortlicher ([Platzhalter]); „Welche Daten wir verarbeiten“ (Konto, Aufgaben, Kontakte, Anhänge, Einstellungen); „Wo die Daten liegen“ (nur im Browser: IndexedDB für Inhalte, localStorage für Theme, Sprache, Dichte, Kürzel, sessionStorage für die Sitzung); „Cookies“ (keine); „Drittanbieter“ (keine, Schriften selbst gehostet, keine externen Anfragen); „Server-Logs“ (Platzhalter für das spätere Hosting); „Deine Rechte“ (Auskunft/Übertragbarkeit Art. 15/20 über Export, Löschung Art. 17 über Löschfunktionen, Beschwerde bei Aufsichtsbehörde [Platzhalter]); Verweis auf `/settings`.
- **Erklärung zur Barrierefreiheit (LEG-02):** Geltungsbereich, Stand der Vereinbarkeit (Selbstbewertung nach WCAG 2.2 AA / BITV 2.0, beruht auf dem Audit aus Phase 7: axe, Lighthouse, manueller Test; Ergebnis wird bei Abschluss eingetragen, bis dahin Platzhalter „[ERGEBNIS DES AUDITS]“), bekannte Einschränkungen (Liste, leer = „keine bekannt“), Erstellung/Prüfdatum, **Feedback-Kontakt** ([E-MAIL] als Platzhalter plus sichtbarer Link `mailto:`), **Schlichtungsstelle** (Schlichtungsstelle BGG bei der Beauftragten der Bundesregierung für die Belange von Menschen mit Behinderungen, mit Hinweis auf [ADRESSE/URL zur Prüfung vor Veröffentlichung]; Link als Platzhalter bis juristisch geprüft) **[Auto-Entscheidung]**.

Verlinkung: Footer auf jeder App-Seite (Dashboard, Board, Kontakte, Einstellungen, Hilfe), Login und Registrierung (unter dem Formular, Textlinks).

### Hilfe (`/help`, LEG-03)

`h1` „Hilfe“, kurzer Einleitungsabsatz, danach `<details name="help">`-Gruppen (Akkordeon, nativ, Einzelöffnung per `name`; ohne Unterstützung mehrere offen, akzeptabel) mit Themen: „Aufgaben anlegen und bearbeiten“, „Aufgaben verschieben (Maus, Touch, Tastatur)“, „Spalten und Labels verwalten“, „Filtern und Suchen“, „Befehle und Tastenkürzel“, „Kontakte“, „Daten sichern und wiederherstellen“, „Barrierefreiheit und Bedienhilfen“. Jede Antwort kurz, mit Link zur jeweiligen Seite. Tastenkürzel als `kbd`. Hilfe ist ohne JavaScript lesbar (statisches HTML pro Sprache `help.de.html`/`help.en.html`) **[Auto-Entscheidung]**. Fokuspunkt: `h1`, danach erster Abschnitt.

### Einstellungen, Abschnitt „Daten“ (D-04 bis D-06, DAT-02..04)

Vierte Gruppe in `/settings` (`fieldset`/`legend`, Heading 20/700), **oberhalb** von „Gefahrenzone“ und unter „Tastatur“; Reihenfolge der Seite: Darstellung, Sprache, Tastatur, Daten **[Auto-Entscheidung]** (Export prominent per Hinweisbox, weil Safari-Eviction).

Untergruppen in „Daten“:
1. **Sichern** (zuerst, Fokuspunkt der Gruppe): Hinweisbox „Sichere deine Daten regelmäßig“ (Erklärung Safari/Browser-Speicher), Primärbutton „Export herunterladen“ (Icon `download`), Text „Letzter Export: {Datum}“ oder „Noch kein Export“ (aus localStorage `lastExport`). Download per Blob-URL, Dateiname `join-export-<JJJJ-MM-TT>.json`. Nach Erfolg Toast und Announcer.
2. **Wiederherstellen:** Button secondary „Export importieren“ (Icon `upload`) öffnet Dialog mit `<input type="file" accept="application/json,.json">`; nach Dateiwahl zeigt der Dialog Dateiname, Schema-Version und Zusammenfassung („{t} Aufgaben, {c} Kontakte, {l} Labels“), dann Bestätigung. Fokus initial auf dem Dateifeld; Bestätigungsbutton `disabled`, bis eine gültige Datei geprüft ist. Prüfung vor jeder Änderung (Version, Struktur); bei Fehler Fehlerbox im Dialog (`role="alert"`), Daten unverändert. Import ist atomar (D-05).
3. **Löschen:** zwei Zeilen mit Beschreibung und Button.
   - „Alle Daten löschen“ (Inhalte leeren, Konto bleibt): Dialog mit Erklärung, Hinweis „Exportiere vorher“ (Link-Button „Export herunterladen“ im Dialog), Bestätigungsbutton destructive. Explizite Bestätigung per Checkbox „Ich möchte alle meine Aufgaben, Kontakte und Anhänge löschen.“; Button bleibt `disabled`, bis gesetzt.
   - „Konto löschen“ (Datenbank, Registry-Eintrag, Session): Dialog mit Eingabe der E-Mail-Adresse des Kontos (bzw. des Wortes „LÖSCHEN“/„DELETE“ bei Gastkonto ohne E-Mail) **[Auto-Entscheidung]**; Bestätigungsbutton destructive, `disabled`, bis Eingabe exakt stimmt (Vergleich ohne Beachtung der Groß-/Kleinschreibung, getrimmt). Danach Weiterleitung zum Login mit Hinweis (Toast/Statusbox auf Login).

Dialogregeln (zusätzlich zu Phase 6): Fokus initial beim Löschen auf dem Gegenstück („Daten behalten“ bzw. „Konto behalten“), nach Schließen zurück an Auslöser; nach „Alle Daten löschen“ und nach Import Fokus auf `h1` der Seite bzw. Statusmeldung (`role="status"`); nach „Konto löschen“ Seitenwechsel (Titel wird angesagt).

Export-Erinnerung (D-Specifics, optional): Auf dem Dashboard erscheint höchstens alle 30 Tage und nur wenn mindestens eine Aufgabe existiert eine dezente Hinweiszeile „Dein letzter Export ist {n} Tage her.“ mit Link „Zu den Datensicherungen“ (Link auf `/settings#daten`). Wegklickbar („Erinnerung ausblenden“, 30 Tage Ruhe, localStorage) **[Auto-Entscheidung]**; kein Dialog, kein Toast, kein Fokusraub.

### Härtung (D-07 bis D-09, QLT-01, QLT-02, LEG-04)

Kein neues sichtbares UI außer Footer und Fehlerseiten. Verbindlich für die Oberfläche:
- **Fokus nie verdeckt** (sticky Header/Toolbar mit `scroll-padding`), Zielgrößen >= 24px (real >= 40px), `prefers-reduced-motion`, `forced-colors` für alle neuen Elemente (Platzhalter `mark` mit `Mark`/`CanvasText`-Rand und Text; Hinweisboxen mit `CanvasText`-Rand).
- **Kontrast:** neue Paare (Platzhalter, Footer-Links, Hinweisbox, Fehlerbox, Link im Fließtext) im Kontrast-Manifest, Hell und Dunkel, >= 4,5:1.
- **Performance:** Rechtsseiten und Hilfe laden kein JavaScript außer dem winzigen Theme-Inline-Script; CSS getrennt (`legal.css`, nur diese Seiten) **[Auto-Entscheidung]**. Einstellungen laden Export/Import-Logik nur per dynamischem `import()` bei Klick **[Auto-Entscheidung]**.
- **Messbare Ziele:** Lighthouse Performance >= 95, Accessibility 100 auf allen Views; INP < 200 ms bei 200 Tasks für Karte verschieben, Dialog öffnen, Filtern; Messskript plus Morgen-Checkliste, falls kein lokales Chrome-Lighthouse ohne neue Abhängigkeit möglich ist.
- **Sicherheits-Header/CSP:** `serve.mjs` prüft und dokumentiert; Import/Export nutzen `blob:`/`data:` nur wo nötig. CSP erlaubt `blob:` ausschließlich für Download-Links (kein `connect-src`-Zugriff nach außen); Abgleich per bestehendem CSP-Test **[Auto-Entscheidung]**.

---

## Fokuspunkt und visuelle Hierarchie

- **Rechtsseiten:** Fokuspunkt ist der `h1` (Display 28/700) auf ruhiger Lesefläche; danach die Hinweisbox, dann Inhaltsübersicht. Kein Verlauf im Blickfeld.
- **Hilfe:** Fokuspunkt `h1`, danach die erste `<details>`-Gruppe; Zeile mit Pfeil-Indikator (Chevron-Icon, dreht per CSS, bei reduced motion ohne Animation).
- **Einstellungen/Daten:** Fokuspunkt ist der Primärbutton „Export herunterladen“ (einziger Verlauf der Seite); Löschaktionen sind bewusst zurückgenommen (secondary) und räumlich getrennt, die Hierarchie führt von Sichern zu Wiederherstellen zu Löschen.
- **Dialoge Import/Löschen:** Fokuspunkt ist die Folge (was passiert mit den Daten), nicht der Button; der destruktive Button ist erst nach Bestätigung aktiv.

---

## Komponentenvertrag (Phase 7)

Wiederverwendet: Dialog, Button, Icon, Toast, Announcer, Segmented, Einstellungsseite.

| Komponente | Markup und Varianten | Verhalten und A11y-Kern |
|------------|----------------------|--------------------------|
| Rechtsseite | `legal.<name>.<lang>.html`, `<main id="main">`, `h1`, `h2`, `nav`, Footer | Ohne JS lesbar, `lang` am `<html>`, eindeutiger `<title>`, Skip-Link, Landmarken |
| Platzhalter | `<mark class="placeholder">[NAME]</mark>` | Text sichtbar, per Test auffindbar (Skript meldet übrig gebliebene Platzhalter) |
| Footer | `<footer>` mit `<nav aria-label="Rechtliches">` | Textlinks, aktuelle Seite `aria-current="page"` |
| Sprachlink | `<a hreflang lang>` zur anderen Fassung | Name nennt die Sprache („English“, „Deutsch“) |
| Hilfe-Akkordeon | `<details name="help"><summary>` | Nativ, Pfeiltasten nicht nötig, Summary >= 48px |
| Hinweisbox | `<aside class="note">` mit Icon `info`, Text | `role` nicht nötig (statisch); dynamisch `role="status"` |
| Datenmodul | `src/data/export.js` (`buildExport(repo)`, `parseExport(text)`, `migrate(doc)`), `src/data/import.js` (`replaceAll(repo, doc)`) | DOM-frei, per `node:test` (Schema-Version, Struktur, Migration, Ablehnung neuerer Version, Atomarität) |
| Export-Dateiname | `exportFileName(date)` | reine Funktion, testbar |
| Import-Dialog | `<dialog>` mit Dateifeld, Zusammenfassung, Fehlerbox | `aria-describedby` auf Hinweis, Fehler `role="alert"`, Ladezustand `aria-busy` |
| Löschdialoge | `<dialog>` mit Checkbox bzw. Bestätigungsfeld | Bestätigungsbutton `disabled` bis erfüllt; `aria-describedby` auf Folgetext |
| Erinnerungszeile | `<p class="note">` mit Link und Button „Erinnerung ausblenden“ | Kein Fokusraub, kein Announcer beim Laden |

Neue Icons (Lucide, einzeln kopiert, im Sicherheitstest abgedeckt) **[Auto-Entscheidung]**: `upload`, `shield-check` (Rechtliches/Datenschutz-Hinweis in Einstellungen), `file-text` (Hilfe/Rechtsseiten-Links). Vorhanden und wiederverwendet: `download`, `trash-2`, `info`, `triangle-alert`, `check`, `x`, `chevron-right`, `circle-help`. Summe neu: höchstens 3; nur Fehlendes ergänzen.

---

## Interaktion und Bewegung

- **Export:** Klick erzeugt JSON im Speicher (Anhänge als Base64-Data-URL), Button zeigt `aria-busy` und Text „Export wird erstellt…“ bei > 200 ms; danach Download, Toast und Announcer. Kein Dialog. Fehler: Toast mit Lösungsweg.
- **Import:** Datei lesen, parsen, validieren, Zusammenfassung zeigen, nach Bestätigung in einer Transaktion ersetzen; bei Fehler Rollback und Fehlerbox. Nach Erfolg Toast „Import abgeschlossen“ und Announcer; Seite lädt Daten neu (Zustand frisch).
- **Löschen:** Transaktion bzw. `deleteDatabase`; Erfolg per Announcer; bei Konto löschen Session beenden und zum Login.
- **Dialoge:** Native `<dialog>`, Esc schließt (außer während laufender Operation), `@starting-style` nur ohne reduced motion.
- **Ansagen (`polite`, DE/EN):** Export bereit, Import abgeschlossen, Daten gelöscht. Fehler per `role="alert"` im Dialog bzw. Toast.
- **Responsive:** Rechtsseiten einspaltig, Inhaltsübersicht klappt ab < 640px in `<details>` „Inhaltsübersicht“; Reflow bei 320px ohne Horizontal-Scroll; 200 % Zoom ohne Verlust.
- **Druck:** Rechtsseiten mit schlichtem Druck-CSS (hell, ohne Glas) **[Auto-Entscheidung]**.
- **Datenhygiene:** Importinhalte werden nie per `innerHTML` gerendert (nur `textContent`); Dateigröße-Limit 50 MB mit Fehlermeldung; nur `.json`; Export enthält keine Passwörter oder Sitzungen **[Auto-Entscheidung]**.
- **Zielgrößen:** alle Bedienelemente >= 40px (mobil 44px); 2.5.8 erfüllt.

---

## Copywriting Contract

Alle Texte in `src/i18n/de.js` und `en.js` (Key-Parität per Test); Rechtstexte statisch pro Sprache. Du-Form, sachlich, keine Ausrufezeichen, keine generischen Labels („Abbrechen“, „OK“, „Speichern“ allein verboten; Verb plus Objekt).

| Element | Copy DE | Copy EN |
|---------|---------|---------|
| Primary CTA (Daten) | Export herunterladen | Download export |
| Footer-Links | Impressum / Datenschutz / Barrierefreiheit / Hilfe | Legal notice / Privacy policy / Accessibility / Help |
| Footer-Navigation aria | Rechtliches | Legal |
| Seitentitel | Impressum / Datenschutzerklärung / Erklärung zur Barrierefreiheit / Hilfe | Legal notice / Privacy policy / Accessibility statement / Help |
| Stand | Stand: {Datum} | Last updated: {date} |
| Link andere Sprache | English | Deutsch |
| Link zur App | Zur App | Back to the app |
| Hinweisbox Platzhalter | Dieser Text ist eine Vorlage. Die Angaben in eckigen Klammern fehlen noch. Trage sie ein und lass den Text vor der Veröffentlichung rechtlich prüfen. | This text is a template. The details in square brackets are still missing. Fill them in and have the text legally reviewed before you publish. |
| Platzhalter-Beispiele | [NAME] / [ADRESSE] / [E-MAIL] / [TELEFON] | [NAME] / [ADDRESS] / [EMAIL] / [PHONE] |
| Impressum-Hinweis | Join ist ein Lern- und Portfolioprojekt. | Join is a learning and portfolio project. |
| Datenschutz Kern | Deine Daten bleiben in deinem Browser. Join setzt keine Cookies und lädt nichts von Drittanbietern. | Your data stays in your browser. Join sets no cookies and loads nothing from third parties. |
| Datenschutz Rechte-Link | Daten exportieren oder löschen | Export or delete your data |
| Barrierefreiheit Feedback | Barriere gefunden? Schreib uns an [E-MAIL]. Wir antworten innerhalb von [FRIST]. | Found a barrier? Write to [EMAIL]. We reply within [TIMEFRAME]. |
| Barrierefreiheit Schlichtung | Wenn unsere Antwort nicht ausreicht, kannst du die Schlichtungsstelle anrufen: [SCHLICHTUNGSSTELLE]. | If our answer is not enough, you can contact the conciliation body: [CONCILIATION BODY]. |
| Hilfe Einleitung | So bedienst du Join mit Maus, Touch und Tastatur. | How to use Join with mouse, touch and keyboard. |
| Einstellungen Gruppe | Daten | Data |
| Sichern Überschrift/Hinweis | Daten sichern / Dein Browser kann gespeicherte Daten löschen, zum Beispiel Safari nach längerer Inaktivität. Lade regelmäßig einen Export herunter. | Back up your data / Your browser may delete stored data, for example Safari after long inactivity. Download an export regularly. |
| Letzter Export | Letzter Export: {Datum} / Noch kein Export | Last export: {date} / No export yet |
| Export Ansage / Toast | Export bereit: {Datei}. | Export ready: {file}. |
| Export Fehler | Der Export konnte nicht erstellt werden. Versuche es noch einmal oder gib Speicher frei. | The export could not be created. Try again or free up storage. |
| Wiederherstellen Button/Titel | Export importieren / Export importieren | Import export / Import export |
| Import Hilfe | Wähle eine Join-Exportdatei (.json). Deine aktuellen Daten werden dabei ersetzt. | Choose a Join export file (.json). Your current data will be replaced. |
| Import Zusammenfassung | {t} Aufgaben, {c} Kontakte, {l} Labels, Export vom {Datum} | {t} tasks, {c} contacts, {l} labels, exported on {date} |
| Import Bestätigen / Gegenstück | Daten ersetzen / Aktuelle Daten behalten | Replace data / Keep current data |
| Import Fehler Format | Diese Datei ist keine gültige Join-Sicherung. Wähle eine Datei, die du mit „Export herunterladen“ erstellt hast. | This file is not a valid Join backup. Choose a file created with “Download export”. |
| Import Fehler Version | Diese Sicherung stammt aus einer neueren Version von Join. Aktualisiere Join und versuche es noch einmal. | This backup comes from a newer version of Join. Update Join and try again. |
| Import Fehler Größe | Die Datei ist zu groß (maximal 50 MB). Wähle eine kleinere Sicherung. | The file is too large (50 MB maximum). Choose a smaller backup. |
| Import Fehler Lesen | Die Datei konnte nicht gelesen werden. Deine Daten sind unverändert. Prüfe die Datei und versuche es noch einmal. | The file could not be read. Your data is unchanged. Check the file and try again. |
| Import Erfolg | Import abgeschlossen: {t} Aufgaben, {c} Kontakte. | Import complete: {t} tasks, {c} contacts. |
| Löschen Zeile 1 (Label / Hilfe / Button) | Alle Daten löschen / Entfernt alle Aufgaben, Kontakte, Labels und Anhänge. Dein Konto bleibt. / Alle Daten löschen | Delete all data / Removes all tasks, contacts, labels and attachments. Your account stays. / Delete all data |
| Löschen Zeile 2 (Label / Hilfe / Button) | Konto löschen / Entfernt dein Konto und alle zugehörigen Daten von diesem Gerät. / Konto löschen | Delete account / Removes your account and all related data from this device. / Delete account |
| Alle Daten löschen (Titel) | Alle Daten löschen? | Delete all data? |
| Alle Daten löschen (Text) | Alle Aufgaben, Kontakte, Labels und Anhänge werden endgültig gelöscht. Das lässt sich nicht rückgängig machen. | All tasks, contacts, labels and attachments are deleted permanently. This cannot be undone. |
| Alle Daten löschen (Checkbox) | Ich möchte alle meine Aufgaben, Kontakte und Anhänge löschen. | I want to delete all my tasks, contacts and attachments. |
| Alle Daten löschen (Bestätigen / Gegenstück) | Alle Daten löschen / Daten behalten | Delete all data / Keep data |
| Konto löschen (Titel) | Konto löschen? | Delete account? |
| Konto löschen (Text) | Dein Konto und alle Daten werden von diesem Gerät gelöscht. Das lässt sich nicht rückgängig machen. Exportiere vorher, wenn du etwas behalten willst. | Your account and all data are deleted from this device. This cannot be undone. Export first if you want to keep anything. |
| Konto löschen (Eingabe-Label) | Gib zur Bestätigung {Eingabe} ein | Type {input} to confirm |
| Konto löschen (Bestätigen / Gegenstück) | Konto löschen / Konto behalten | Delete account / Keep account |
| Konto gelöscht (Login-Hinweis) | Dein Konto wurde gelöscht. | Your account has been deleted. |
| Daten gelöscht (Ansage) | Alle Daten wurden gelöscht. | All data has been deleted. |
| Löschen Fehler | Das Löschen ist fehlgeschlagen. Deine Daten sind unverändert. Lade die Seite neu und versuche es noch einmal. | Deleting failed. Your data is unchanged. Reload the page and try again. |
| Erinnerung | Dein letzter Export ist {n} Tage her. | Your last export was {n} days ago. |
| Erinnerung Link / Ausblenden | Zu den Datensicherungen / Erinnerung ausblenden | Go to data backup / Dismiss reminder |
| Empty state Daten (Heading) | Noch keine Daten zum Sichern | No data to back up yet |
| Empty state Daten (Body) | Lege Aufgaben oder Kontakte an, dann kannst du sie hier exportieren. | Add tasks or contacts and you can export them here. |
| Destructive confirmation | Alle Daten löschen: „Alle Aufgaben, Kontakte, Labels und Anhänge werden endgültig gelöscht.“ Konto löschen: „Dein Konto und alle Daten werden von diesem Gerät gelöscht.“ Import: „Deine aktuellen Daten werden durch die Sicherung ersetzt.“ | Delete all data: “All tasks, contacts, labels and attachments are deleted permanently.” Delete account: “Your account and all data are deleted from this device.” Import: “Your current data is replaced by the backup.” |

Hinweis zur Länge: Der Export-Button bleibt ein Primärbutton mit Verb plus Objekt; der Leerzustand verhindert nicht den Export (Button bleibt aktiv, exportiert eine gültige Datei mit leeren Listen) **[Auto-Entscheidung]**.

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | keine (shadcn nicht eingesetzt) | not applicable |
| Third-party Registries | keine | not applicable |
| Lucide Icons (Einzel-SVG, kopiert, ISC) | höchstens 3 neue Icons laut Liste | Ausführungs-Task: Ergänzung in `public/icons/icons.svg`, Prüfung per `test/unit/svg-safety.test.mjs`; Ergebnis bei der Ausführung mit Datum nachtragen |

---

## Akzeptanzkriterien für Planer und Auditor

1. Impressum, Datenschutz und Barrierefreiheitserklärung existieren je DE/EN als statische Seiten, ohne JavaScript lesbar, mit Footer-Links auf allen App-Seiten sowie auf Login und Registrierung.
2. Alle Betreiberdaten sind Platzhalter in `[…]`; kein erfundener Name, keine echte Adresse; Hinweisbox sichtbar; Prüfskript listet verbliebene Platzhalter; Eintrag in der Morgen-Checkliste.
3. Datenschutztext entspricht der tatsächlichen Verarbeitung (IndexedDB, localStorage, sessionStorage, keine Cookies, keine Drittanbieter); Barrierefreiheitserklärung enthält Feedback-Kontakt und Schlichtungsstelle und nennt das Audit-Ergebnis.
4. Hilfe-Seite (DE/EN) deckt Anlegen, Verschieben (inkl. Tastatur), Spalten/Labels, Filter, Befehle/Kürzel, Kontakte, Datensicherung und Barrierefreiheit ab.
5. Export erzeugt `join-export-<Datum>.json` mit Schema-Version, allen Entitäten und Anhängen (Data-URL); Round-Trip Export, Löschen, Import ergibt identische Daten (`node:test` plus E2E).
6. Import: Bestätigungsdialog, Prüfung von Version (ältere migrieren, neuere ablehnen) und Struktur, verständliche Fehlermeldung, atomar (bei Fehler alter Stand); Fehlerfälle per `node:test`.
7. „Alle Daten löschen“ und „Konto löschen“ mit explizitem Bestätigungsschritt (Checkbox bzw. Eingabe); Konto löschen entfernt Datenbank, Registry-Eintrag und Session; Fokus nach jeder Aktion definiert.
8. Export-Bereich prominent (erste Untergruppe der Daten, einziger Primärbutton), Erinnerung höchstens alle 30 Tage, wegklickbar, ohne Fokusraub.
9. axe (WCAG 2.2 AA) besteht für alle Seiten, Hell/Dunkel, DE/EN, 320 und 1280px, auch bei offenen Dialogen (Import, Alle Daten löschen, Konto löschen).
10. Lighthouse Performance >= 95, Accessibility 100 auf allen Views; INP < 200 ms bei 200 Tasks (Verschieben, Dialog öffnen, Filtern) per Playwright-Messung; CSP/Security-Header in `serve.mjs` geprüft und dokumentiert.
11. Genau ein Primärbutton pro Ansicht (Einstellungen: „Export herunterladen“; Rechtsseiten und Hilfe: keiner); Accent nur an den 7 gelisteten Stellen; keine Hex-Literale, keine Drittanbieter-Requests, keine Bibliothek, kein `innerHTML` mit Nutzerdaten; i18n-Key-Parität.
12. Manuell (Morgen-Checkliste): NVDA plus Firefox, VoiceOver plus Safari, 200 % Zoom und Reflow bei 320px, Tastaturdurchlauf, juristische Prüfung der Rechtstexte, Platzhalter ausfüllen.

---

## Auto-Entscheidungen (Zusammenfassung)

1. Rechtsseiten: saubere URLs mit Sprachfassung per Datei, `hreflang`-Alternativen, Theme ohne JS nach System.
2. Platzhalter als sichtbares `<mark>` mit Text in eckigen Klammern; Hinweisbox solange Platzhalter existieren.
3. Hilfe als statisches HTML pro Sprache mit `<details name>`; Barrierefreiheitserklärung mit Schlichtungsstelle als geprüfter Platzhalter-Link.
4. „Daten“ als vierte Gruppe in `/settings`: Sichern (Primär), Wiederherstellen, Löschen; Export ohne Dialog.
5. Import- und Löschbestätigung als destruktive Dialoge; Checkbox für „Alle Daten“, Eingabe für „Konto“.
6. Export-Erinnerung höchstens alle 30 Tage, dezent, ohne Dialog, wegklickbar.
7. Dateigrößenlimit 50 MB beim Import, nur `.json`, nur `textContent`.
8. Dynamischer `import()` der Export/Import-Module; eigenes `legal.css`, kein JS auf Rechtsseiten.
9. Bis zu 3 neue Icons (`upload`, `shield-check`, `file-text`).
10. CSP erlaubt `blob:` nur für Download-Links, keine externen Verbindungen.
11. Druck-CSS für Rechtsseiten.

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS (Verb plus Objekt, keine generischen Labels, Fehler mit Lösungsweg, Leerzustand, Destruktives mit Bestätigung und Gegenstück)
- [x] Dimension 2 Visuals: PASS (Fokuspunkt je Ansicht benannt, Zustände nie nur über Farbe, Hierarchie Sichern vor Löschen)
- [x] Dimension 3 Color: PASS (Accent-Liste 7 Punkte, keine Erweiterung, Hinweisboxen und Platzhalter nicht Accent, Destructive nur Bestätigung)
- [x] Dimension 4 Typography: PASS (4 Größen 14/16/20/28, 2 Gewichte 400/700)
- [x] Dimension 5 Spacing: PASS (alle Maße Vielfache von 4; Ausnahmen 1px/2px Rahmen dokumentiert)
- [x] Dimension 6 Registry Safety: PASS (kein shadcn, keine Third-Party-Registry, Icon-Test vorgesehen)

**Approval:** approved 2026-12-23
