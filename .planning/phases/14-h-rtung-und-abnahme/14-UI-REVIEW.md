# Phase 14: UI-Review

**Geprüft:** 2026-12-30
**Grundlage:** `14-UI-SPEC.md`
**Screenshots:** erstellt (Edge gegen den Server-Modus auf Port 4174), Ablage `.planning/ui-reviews/14-shots/` (per `.gitignore` ausgeschlossen)

Gemessen bei 320x568, 375x667 und 1440x900, für den Task-Fuß zusätzlich bei 400 bis 768px. Nicht geprüft: Firefox, WebKit, Screenreader, echtes Touch-Gerät, 200 % Zoom. Die axe- und Kontrast-Läufe der Phase wurden nicht wiederholt.

---

## Bewertung

| Säule | Note | Wichtigster Befund |
|-------|------|--------------------|
| 1. Copywriting | 4/4 | Neue und geänderte Texte entsprechen der Spec; nur kleine Anmerkungen |
| 2. Visuals | 2/4 | Lange Wörter ohne Leerzeichen sprengen Dialoge bei 320px |
| 3. Color | 4/4 | Keine neuen Farbwerte, Forced Colors in den Stichproben in Ordnung |
| 4. Typografie | 4/4 | Keine neuen Größen oder Gewichte |
| 5. Spacing | 3/4 | 8px und 16px stimmen; Task-Fuß läuft zwischen 401 und 480px über |
| 6. Experience Design | 2/4 | Zustände und Fokusführung gut, aber Reflow-Fehler in zwei Dialogen der Phase (WCAG 1.4.10) |

**Gesamt: 19/24**

---

## Die drei wichtigsten Korrekturen

1. **BLOCKER: Import-Dialog läuft bei langen Datei- oder Aufgabennamen quer über.** Mit dem Kameranamen `IMG_20261230_101532_HDR_PORTRAIT_edited.jpg` ist der Dialog bei 320px 482px statt 318px breit. Fehlertext, Einleitung und Dateifeld sind rechts abgeschnitten. Korrektur: `overflow-wrap: anywhere` und `min-inline-size: 0` für den Textteil von `.import-error` sowie für die Statuszeile des Import-Dialogs.
2. **BLOCKER: Label-Konflikt mit langem Namen läuft über.** Der in dieser Phase ergänzte `{name}` bricht nicht um (Hinweis 386px statt 234px). Titel, Text und der Knopf „Meine Änderung erneut anwenden“ sind abgeschnitten. Die Spec §6 verlangt ausdrücklich „lange Namen brechen um“. Korrektur: `.dialog-notice { overflow-wrap: anywhere; min-inline-size: 0; }` und die Label-Zeile selbst mitprüfen.
3. **WARNUNG: Task-Fuß in der Erledigt-Spalte (DE) läuft zwischen 401 und 480px über.** Betroffen sind gängige Telefonbreiten wie 414 und 430px. Icons stehen außerhalb der Knöpfe, Beschriftungen berühren die Rahmen. Korrektur: Die Regel zum Ausblenden der Icons für den Fall mit vier Aktionen auf `max-width: 480px` anheben, oder besser per Container Query lösen.

Die vorgeschlagenen CSS-Korrekturen sind nicht ausprobiert.

---

## Detailbefunde

### Säule 1: Copywriting (4/4)

- Die neuen Schlüssel und die geänderten Texte (`server.conflict.label`, `…error.duplicate`, `attachmentSize`, `attachmentSizeGeneric`, `linkedSave`, `column.dialog.cancel`, `savedLate`, `contactSavedLate`) stimmen in `de.js` und `en.js` mit der Copy-Tabelle überein.
- „Abbrechen“ in „Umbenennen“ und „WIP-Limit“ ist umgesetzt (`src/board/columns.js`).
- Die Rechtstexte sind wie vorgegeben geändert (Schlichtungsabschnitt entfernt, Freiwilligkeitssatz, 7-Tage-Frist, Stand-Datum).
- Anmerkung: `attachmentSize` setzt `{file}` und `{title}` ungekürzt ein. Bei langen Titeln wird die Meldung sehr lang. `shortTitle()` wie bei `task.savedLate` wäre konsequent.
- Anmerkung: Die Barrierefreiheitserklärung trägt „Stand: 2026-12-30“, das Prüfergebnis nennt weiter den 2026-12-23 und deckt die neuen Server-Oberflächen nicht erkennbar ab. Die Spec erlaubt das; nach den Läufen der Phase wäre eine Aktualisierung ehrlicher.

### Säule 2: Visuals (2/4)

Gemessene Überläufe bei 320x568:

| Fall | Inhaltsbreite / sichtbare Breite | Screenshot |
|------|---------------------------------|------------|
| Import-Fehler `attachmentSize`, Kameraname ohne Leerzeichen | 482 / 318px | `import-attachment-IMG-320.png` |
| Import-Fehler, sehr langer Name und Titel | 787 / 318px | `import-attachment-long-320.png` |
| Import-Statuszeile „Vorschau für {file} ist bereit.“ mit `join_sicherung_teamboard_vor_umzug_final_v2.json` | 376 / 318px | nur gemessen |
| Label-Konflikt-Hinweis, Name aus 24 × „W“ | 386 / 234px | `label-conflict-320-WWW.png` |

- Gegenprobe: Mit Leerzeichen im Namen („Bildschirmfoto 2026-12-30 um 10.15.32.png“, „Kundenrückmeldungen 2026“, „Kurz“) gibt es keinen Überlauf.
- Der Labels-Dialog läuft mit dem 24 × „W“-Namen auch ohne Hinweis über (370 / 286px). Dieser Teil stammt aus der Label-Zeile und nicht aus Phase 14.
- `styles/components/settings.css:93` bricht nur `[data-names]` um; `.import-error` (Zeile 46) und die Statuszeile nicht.
- Die E2E-Abnahme nutzt nur `riesig.png` und `Fehleraufgabe` (`test/e2e-server/dialog-errors.spec.js:169-230`) und konnte den Fall deshalb nicht finden.
- Positiv: Boot-Fehlerblock ist klar und das einzige Element unter der `h1`; die Fehlerbox ist nach einem Fehler der Blickfang des Dialogs.

### Säule 3: Color (4/4)

- Im CSS-Diff der Phase kommt kein neuer Farbwert hinzu. `--tint-remote` ist nur kommentiert (`styles/10-tokens.css`).
- Accent wird an keinem neuen Element verwendet.
- Forced Colors (320px): Rahmen der Fehlerbox, Fußlinie und Knopfrahmen sind sichtbar (`forced-delete-500-320.png`).
- Kontrast: nicht selbst nachgemessen. Laut `14-VERIFICATION.md` meldet `npm run contrast` 734 Prüfungen, alle AA.
- Anmerkung: Für „Registrierung geschlossen“ und einige Passwort-Fehlerzustände gibt es laut Verifikation keinen axe-Regressionstest.

### Säule 4: Typografie (4/4)

- Der CSS-Diff ändert weder `font-size` noch `font-weight` noch `line-height`.
- Fehlerboxen und Boot-Fehler laufen in Body 16px, die Hierarchie zu Dialogtitel und `h1` bleibt.
- Anmerkung: Bei 401 bis 480px brechen die Knopftexte im Task-Fuß zweizeilig um (siehe Säule 5).

### Säule 5: Spacing (3/4)

Erfüllt:
- Boot-Block: 8px zwischen Box und Button bei 320 und 1440px, `max-inline-size: 640px`, Button unter 640px in voller Breite.
- Kontakt-Konflikt-Dialog: genau 16px nach dem Hinweis (320 und 1440px gemessen).
- Task-Fuß bei 320, 375 und 400px: kein Überlauf, Höhe 65 bis 69px (Grenze 72px), Icon-Buttons 44x44px, DE und EN.
- Import-Dialog: volle Breite bei 320 und 375px, 480px am Desktop.
- Konto-Löschen bei 320px: Fehlerbox endet 8px über dem Fuß.

Abweichungen:
- WARNUNG: Task-Fuß, Erledigt-Spalte, DE (scrollWidth/clientWidth): bei 401px 93/84, 98/84, 95/84; bei 414px 95/87, 100/87, 97/87; bei 430px 97/91, 102/91, 99/91; bei 480px 108/104, 105/104. Ab 540px in Ordnung. `styles/components/task-dialog.css:151` greift nur bis 400px, so wie es die Spec §3 vorgibt. Die Lücke liegt also auch im Vertrag.
- Klein: `styles/components/dialog.css` nutzt für den Export-Knopf `scroll-margin-block: var(--space-md)` statt `--space-sm`. Im Code begründet (Hover-Versatz), Token der Skala.

### Säule 6: Experience Design (2/4)

Nachgestellt und in Ordnung:
- Konto löschen (429): Box sichtbar, Fokus im Passwortfeld, DE und EN.
- Import-Duplikat: Fokus auf `#import-file`, Vorschau entfernt, „Daten hinzufügen“ gesperrt.
- Sprachwechsel bei offener Vorschau und bei offener Fehlermeldung: Texte folgen der neuen Sprache.
- Boot-Fehler auf Übersicht, Board, Kontakte, Einstellungen: nicht initialisierte Bedienelemente verborgen, Navigation bleibt, Übersicht erhält eine Überschrift.
- Übersicht: Automatik an ohne Knopf, Automatik aus nur Knopf in der Statuszeile, offline nur Banner-Knopf, Fokus geht auf die `h1`.
- `CONTACT_LINKED`: E-Mail zurückgesetzt und `readonly`, Fokus auf dem Hinweistitel.

Befunde:
- BLOCKER: die beiden Reflow-Fehler aus Säule 2 (WCAG 1.4.10) in Oberflächen, die diese Phase abnehmen sollte (ACC-07).
- WARNUNG: Die automatisierte Abnahme prüft Umbruch und Reflow nicht mit langen Zeichenketten ohne Leerzeichen. Ein Testfall je Dialog-Meldung mit solchem Namen und `scrollWidth <= clientWidth` am `dialog` schließt die Lücke.
- WARNUNG (aus `14-VERIFICATION.md`, nicht selbst nachgestellt): `lookupOnly` wird nur auf dem Board ausgewertet, Kontakte und Übersicht laden nach „Jetzt aktualisieren“ doppelt (D-24, 12-IN-01).
- Nicht belegt: ob `toast.contactSavedLate` mit einem 80 Zeichen langen Namen ohne Leerzeichen umbricht. Der Name wird ungekürzt eingesetzt (`src/app/contacts/controller.js`) und sollte mitgeprüft werden.

Registry-Audit entfällt (kein shadcn, `components.json` nicht Teil des Projekts).

---

## Geprüfte Dateien

- `.planning/phases/14-h-rtung-und-abnahme/`: `14-UI-SPEC.md`, `14-CONTEXT.md`, `14-VERIFICATION.md`, Auszüge der Summaries
- `src/ui/{announcer,busy,dialog-metrics,toast}.js`
- `src/app/{account-delete-server,data-settings-server,boot-page,sync-status,sync,shell}.js`, `src/app/contacts/{controller,save-conflict}.js`
- `src/board/{columns,controller,labels-dialog}.js`, `src/task/dialog.js`, `src/data/export.js`, `src/i18n/{de,en}.js`
- `styles/10-tokens.css`, `styles/components/{dialog,settings,sync,task-dialog}.css`
- `dashboard.html`, `board.html`, `contacts.html`, `settings.html`, `login.html`, `signup.html`, `accessibility.{de,en}.html`, `privacy.{de,en}.html`
- `test/e2e-server/{helpers.js,dialog-errors.spec.js}` und Auszüge weiterer Specs
