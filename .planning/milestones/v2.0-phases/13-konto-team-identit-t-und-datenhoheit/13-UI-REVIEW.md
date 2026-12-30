# Phase 13: UI-Review

**Geprüft:** 2026-12-29
**Grundlage:** `13-UI-SPEC.md` (approved), ergänzend `13-CONTEXT.md`
**Screenshots:** erfasst in `.planning/ui-reviews/13-shots/` (per `.gitignore` ausgeschlossen, geprüft). Aufgenommen gegen den echten Server (`tools/e2e-server.mjs`, Port 4174, Wegwerf-DBs danach gelöscht) mit Edge in 1440x900, 375x667, 320x568, stichprobenweise 1366x768, 1280x720, 812x375 und 568x320, in Hell und Dunkel, stichprobenweise EN und Forced Colors (emuliert). Serverfehler (429, 500, 409) wurden per Request-Abfangen nachgestellt.

---

## Bewertung

| Säule | Note | Wichtigster Befund |
|-------|------|--------------------|
| 1. Copywriting | 3/4 | Alle Schlüssel der Spec stimmen; die Vorschauzeile "Labels" zählt auch Labels, die nicht hinzugefügt werden |
| 2. Visuals | 3/4 | Import-Dialog klebt mobil links statt die volle Breite zu nutzen |
| 3. Color | 4/4 | Keine neuen Farbwerte, Akzent und Gefahr-Ton nach Vertrag |
| 4. Typography | 4/4 | Keine neuen Größen oder Gewichte |
| 5. Spacing | 3/4 | Über 32 px statt 16 px nach dem Hinweis im Kontakt-Konflikt-Dialog |
| 6. Experience Design | 2/4 | Fehlermeldungen nach dem Absenden liegen mobil unsichtbar unter dem Dialogfuß |

**Gesamt: 19/24**

Befunde: 2 Blocker, 7 Warnungen, 6 Hinweise.

---

## Top 3 Prioritäten

1. **BLOCKER: Konto löschen scheitert mobil ohne sichtbare Rückmeldung.** Bei 429, 5xx oder Netzfehler wird `.import-error` unter dem Passwortfeld eingeblendet, der Dialog scrollt aber nicht. Bei 320x568 sind 0 von 132 px sichtbar, bei 375x667 nur der obere Rand samt angeschnittenem Icon (`loeschen-429-320x568.png`, `loeschen-429-375x667.png`, `loeschen-unbekannt-320.png`). Sichtbar bleibt nur ein geleertes Passwortfeld. Gerade bei "Ob dein Konto gelöscht wurde, ist unklar" ist das kritisch. **Abhilfe:** in `src/app/account-delete-server.js:155` nach `errorBox.hidden = false` ein `errorBox.scrollIntoView({ block: 'nearest' })`; `scroll-padding-block-end` entspricht bereits der Fußhöhe.
2. **BLOCKER: Import-Fehler nach "Daten hinzufügen" sind mobil nicht zu sehen.** Bei 320x568 sind 0 von 180 px sichtbar, bei 375x667 80 von 156 px (`import-500-320x568.png`, `import-500-375x667.png`). Der Knopf springt von "Daten werden hinzugefügt…" zurück, sonst ändert sich nichts. Der Nutzer weiß nicht, ob importiert wurde. **Abhilfe:** in `src/app/data-settings-server.js:158-161` (`showError`) dasselbe `scrollIntoView({ block: 'nearest' })`. E2E in `data-server.spec.js` und `account-delete.spec.js` um `toBeInViewport()` plus `elementFromPoint` für die Fehlerbox bei 320x568 ergänzen.
3. **WARNING: Falsches Passwort: der Feldfehler steckt hinter dem Fuß.** Bei 320x568 sind 12 von 63 px sichtbar (eine halbe Zeile), bei 375x667 36 von 42 px. `input.focus()` holt nur das Feld ins Bild (`loeschen-falsch-320x568-light.png`). **Abhilfe:** in `src/app/account-delete-server.js:143` nach dem Fokus `dialog.querySelector('.field-error').scrollIntoView({ block: 'nearest' })`.

Die Abhilfen sind vorgeschlagen, nicht erprobt (kein Code geändert).

---

## Stand der Befunde aus Phase 12

| Befund Phase 12 | Stand | Nachweis |
|-----------------|-------|----------|
| Blocker: Hinweis und Fuß verdecken die Formularfelder (2.4.11) | Behoben | 320x568 und 375x667: Hinweis statisch, Fuß 69 px, Titel und Beschreibung sichtbar (`task-konflikt-*.png`). Dieselbe Fehlerklasse tritt bei Fehlermeldungen neu auf (Blocker oben). |
| Layout-Sprung durch den Fremd-Hinweis | Behoben | Feldposition vor und nach dem Hinweis identisch (0 px) bei 1440x900, 375x667, 320x568 |
| Kontakt-Löschen ohne `version` (W-01) | Behoben | Konfliktdialog in allen Größen, nach Esc liegt der Fokus auf der Kontaktüberschrift |
| 32 px statt 16 px nach dem Hinweis im Spalten-Dialog | Behoben (Code) | `.dialog-body > .dialog-notice { margin-block-end: 0 }`; nicht neu gemessen. Siehe aber Säule 5. |
| Boot-Fehler unausgewogen, 24 px Abstand | Offen | `boot-page.js` und `.boot-error` in dieser Hinsicht unverändert |
| "Jetzt aktualisieren" dauerhaft auf der Übersicht | Offen | `dashboard.html:57`, sichtbar in `dashboard-erinnerung-375.png` |
| `server.conflict.label` nennt das Label nicht | Offen | `src/i18n/de.js:46` |
| Neuer Farbwert `--tint-remote` | Offen | `styles/10-tokens.css:40` |
| Konflikttext mobil zu lang | Entschärft | Weiter 335 px bei 320 px, durch den statischen Hinweis aber nicht mehr verdeckend (Spec, Entscheidung 7) |
| "Eingabe beenden" in Spalten-Dialogen | Offen | `quickAdd.close` unverändert |

---

## Detailbefunde

### Säule 1: Copywriting (3/4)

Erfüllt:
- Alle Zeilen der Copy-Tabellen wurden maschinell gegen `de.js` und `en.js` verglichen: keine Abweichung. Beide Wörterbücher haben 665 Schlüssel.
- Konto-Folgen, Fehlertexte mit Ursache und Zustand, Import-Erfolg mit korrektem Plural ("1 Kontakt, 2 neue Spalten").
- `#team-server` und die neuen Hilfe-Themen sind vorhanden, ohne horizontales Scrollen.

Befunde:
- **WARNING:** Unter "Das wird hinzugefügt" steht "Labels 2", auch wenn beide Labels schon vorhanden sind und keines angelegt wird (`src/app/data-settings-server.js:86`, `fileCounts.labels`). Darunter steht "Vorhandene Labels werden genutzt", die Erfolgsmeldung nennt dann keine Labels. Die Spec schreibt diese Zählung vor (Abschnitt "Import"), der Fehler liegt also auch im Vertrag. Abhilfe: `counts.newLabels` anzeigen, wie bei Kontakten und Anhängen, und die Spec nachziehen.
- **Hinweis:** Die Schlüssel `data.server.import.error.busy`, `.slow`, `contacts.emailReadonlyLinked` und `data.export.readyTooLarge` stehen nicht in der Spec (aus den Review-Fixes). Spec nachziehen.
- **Hinweis:** Bei einer leeren Datei steht "Vorschau für leer.json ist bereit." über "Die Datei enthält nichts zum Hinzufügen." (`import-leerdatei-375.png`). Bei leerer Vorschau den Status weglassen oder ersetzen.

### Säule 2: Visuals (3/4)

Erfüllt:
- Abschnitt "Daten" ist in Hell und Dunkel klar gegliedert; "Konto löschen" steht unten und zurückhaltend im Gefahr-Ton.
- Konfliktdialog mit Hinweis, Aktionen und Serverstand; lange Namen und E-Mails brechen um.
- Eigener, verknüpfter und freier Kontakt unterscheiden sich eindeutig; "Löschen" fehlt bei Konto-Kontakten.
- Dialogfüße bei 320 px deckend, 69 px hoch, beide Aktionen klar unterscheidbar.

Befunde:
- **WARNING:** `#import-dialog` ist mobil 288 px bei 320 px bzw. 343 px bei 375 px breit, linksbündig, mit 32 px Rest rechts. Alle anderen Dialoge nutzen die volle Breite als Bottom-Sheet. Ursache ist `styles/components/settings.css:60` (`inline-size: min(480px, calc(100vw - 32px))`, Bestand seit Phase 7), das die Mobilregel aus `dialog.css` überschreibt. Abhilfe: die Regel auf `@media (min-width: 641px)` begrenzen.
- **WARNING:** Task-Ansicht bei 320 px: In "Verschieben nach …" sitzt der Pfeil auf dem linken Rahmen, der Text reicht bis an den rechten; bei "Aufgabe bearbeiten" klebt das Icon am Rand (`task-ansicht-320x568.png`). Abhilfe: in `styles/components/task-dialog.css` unter 400 px die dekorativen Icons auch bei drei Aktionen ausblenden, wie bereits bei vier.
- **Hinweis:** Der Blickfang laut Spec ist "Export herunterladen"; direkt darüber zieht der breitere Primärbutton "Passwort ändern" mehr Aufmerksamkeit (`daten-1440x900-light-de.png`).
- **Hinweis:** "Konto" (Zwischenüberschrift) und direkt darunter "Konto löschen" (Zeilentitel) und "Konto löschen" (Button) wiederholen sich. Von der Spec so vorgegeben.

### Säule 3: Color (4/4)

- Die CSS-Änderungen der Phase enthalten keine neuen Hex-, `rgb()`- oder `oklch()`-Werte.
- Akzent nur an Export, "Daten hinzufügen", Fokusring und Links. Gefahr nur an "Konto löschen", "Konto endgültig löschen", "Trotzdem löschen" und Fehlerrahmen. Der Import-Bestätigen-Button ist korrekt nicht rot.
- `.btn[data-tone="danger"]` wie vorgegeben nach `button.css` verschoben.
- Forced Colors (emuliert): Rahmen der Knöpfe und Fußlinie bleiben sichtbar; die destruktive Aktion unterscheidet sich dort nur noch durch den Text, was bei der eindeutigen Beschriftung genügt.
- Kein Abzug für Phase 13. Der Altbefund `--tint-remote` steht oben in der Tabelle.

### Säule 4: Typography (4/4)

- Zwischenüberschriften und Vorschautitel 16/700, Text 16/400, Hinweise (`.field-hint`) 14 px, Buttons 14/700. Keine neue Größe, kein neues Gewicht.
- Kein Abzug. Randpunkt (Bestand): Der native Knopf "Datei auswählen" erscheint nicht in Manrope.

### Säule 5: Spacing (3/4)

Erfüllt: Folgenliste `--space-xs` mit Einzug `--space-lg`, Vorschau-Raster `--space-xs`/`--space-md`, kompakter Fuß `--space-sm`/`--space-md`, keine neuen freien Werte.

Befunde:
- **WARNING:** Im Kontakt-Konflikt-Dialog steht der Hinweis direkt nach dem Kopf und außerhalb von `.dialog-body`. `margin-block-end` (16 px, `styles/components/dialog.css:107`) und das `padding-block` des Körpers addieren sich auf über 32 px (`kontakt-konflikt-320x568-light.png`). Die Phase hat nur den Fall innerhalb des Körpers korrigiert. Abhilfe: `.dialog-notice + .dialog-body { padding-block-start: 0; }`.
- **Hinweis:** Im Abschnitt "Daten" ist der Abstand zwischen den Unterblöcken so groß wie innerhalb (16 px). "Noch kein Export" und die nächste Überschrift "Daten hinzufügen" wirken dadurch zusammengehörig.

### Säule 6: Experience Design (2/4)

Im Browser bestätigt: Vorschau, Formatfehler bei der Dateiwahl, Busy-Zustände mit gesperrten Knöpfen, Import-Erfolg mit Toast und Fokus auf "Export importieren", Feldfehler ohne Abmelden, Fokus auf "Konto behalten" beim Öffnen, Export-Erinnerung für Server-Konten, keine Lösch- oder Ersetzen-Elemente sichtbar. Beim Tabben durch Import- und Löschdialog blieb kein fokussiertes Element verdeckt.

Blocker: siehe Prioritäten 1 und 2. `role="alert"` sorgt für die Ansage, sehende Nutzer auf kleinen Bildschirmen bekommen aber nichts zu sehen. Die vorhandenen E2E-Tests prüfen Fußhöhe und Text, nicht die Sichtbarkeit der Meldung.

Warnungen:
- **Feldfehler beim falschen Passwort verdeckt**, siehe Priorität 3.
- **Fokus auf `body` nach doppeltem Import:** Bei `IMPORT_DUPLICATE` wird der fokussierte Knopf mit `disabled` gesperrt (`src/app/data-settings-server.js:224`), danach ist `document.activeElement` das `body`. Die Spec verlangt "Fokus bleibt auf dem Button" (§3) und "Nie auf body" (§10). Abhilfe: Fokus vor dem Sperren auf das Dateifeld setzen.
- **Export-Toast im Löschdialog:** Bei 320 px wächst der Fuß auf 187 px (ein Drittel der Höhe) und schneidet den eben benutzten, noch fokussierten Knopf "Vorher exportieren" an (`loeschen-export-toast-320.png`). Die Spec nimmt den Toast von den 72 px aus; die Verdeckung bleibt. Abhilfe: nach dem Toast den Knopf mit `scrollIntoView({ block: 'nearest' })` nachführen.

Hinweise:
- Während "Konto wird gelöscht…" zeigt das Passwortfeld in Edge zwei Augen-Symbole (nativer und eigener Knopf, `loeschen-busy-320.png`). Vermutlich Bestand aller Passwortfelder; `::-ms-reveal { display: none; }` würde es lösen.

Nicht geprüft: Screenreader (NVDA, VoiceOver), Firefox und Safari, echte Mobilgeräte mit Bildschirmtastatur, 200 % Zoom direkt (nur über kleine Viewports angenähert), Fehlerboxen im Querformat unter 480 px Höhe, Gast-Modus visuell (laut Spec unverändert).

Registry-Audit: entfällt (shadcn nicht verwendet).

---

## Geprüfte Dateien

- `src/app/data-settings-server.js`, `account-delete-server.js`, `export-download.js`, `contacts/delete-conflict.js`, `contacts/actions.js`, `contacts/controller.js` (Ausschnitte)
- `src/ui/notify.js`, `dialog-metrics.js`, `busy.js` (Ausschnitt), `src/app/boot-page.js`, `sync-status.js` (Ausschnitte)
- `src/i18n/de.js`, `en.js`
- `settings.html`, `dashboard.html` (Ausschnitte)
- `styles/components/dialog.css`, `settings.css`, `task-dialog.css`, `button.css`, `contacts.css`, `field.css`, `auth.css` (Ausschnitte), `sync.css` (Ausschnitte)
- `test/e2e-server/dialog-small.spec.js`, `data-server.spec.js`, `account-delete.spec.js` (Ausschnitte)
- `privacy.de.html` und `help.de.html` (im Browser)
