# Phase 11: UI-Review

**Geprüft:** 2026-12-29
**Grundlage:** `11-UI-SPEC.md` (approved), ergänzend `11-CONTEXT.md`
**Screenshots:** erfasst in `.planning/ui-reviews/11-shots/` (per `.gitignore` ausgeschlossen). Aufgenommen gegen den echten Server (`tools/e2e-server.mjs`, Port 4174, Wegwerf-DB danach gelöscht) mit Edge in 1440x900, 768x1024 und 375x812.

---

## Bewertung

| Säule | Note | Wichtigster Befund |
|-------|------|--------------------|
| 1. Copywriting | 3/4 | Alle neuen Texte entsprechen der Tabelle; der Netzfehlertext passt nicht auf reine Lesefehler |
| 2. Visuals | 2/4 | Dialog-Hinweis sitzt über Titel und Schließen-Button und ist in langen Dialogen unsichtbar |
| 3. Color | 4/4 | Hinweise ohne Accent und ohne Rot, keine neuen Farbwerte |
| 4. Typography | 4/4 | Keine neuen Größen oder Gewichte |
| 5. Spacing | 3/4 | Kein Abstand zwischen Dialog-Hinweis und Titel; Icon-Abstand 8 px statt 4 px |
| 6. Experience Design | 2/4 | Konfliktmeldung beim Speichern außerhalb des Sichtbereichs; Undo im Archiv nicht bedienbar |

**Gesamt: 18/24**

Befunde: 2 Blocker, 9 Warnungen, 4 Hinweise.

---

## Top 3 Prioritäten

1. **BLOCKER: Hinweis im Task-Dialog ist nach "Änderungen speichern" nicht zu sehen.** Gemessen: bei 1440x900 liegt er bei y = -146 bis -62, bei 375x812 bei y = -476 bis -344. Der Nutzer sieht keine Reaktion, der Fokus bleibt auf "Speichern". Ein zweiter Klick überschreibt dann die fremde Änderung, ohne dass die Warnung je gelesen wurde. Gleiches gilt für `server.error.unreachable`, `server.gone.task` und `server.gone.column`. **Abhilfe:** in `src/ui/notify.js:56` nach dem Einfügen des Textes `box.scrollIntoView({ block: 'nearest' })` aufrufen (ohne Fokuswechsel), oder den Hinweis im Dialog `position: sticky; top: 0` setzen. E2E um eine `toBeInViewport()`-Prüfung ergänzen.
2. **BLOCKER (Altbestand, in Phase 11 nicht behoben): "Rückgängig" nach "Endgültig löschen" im Archiv ist nicht bedienbar.** Der Toast liegt außerhalb des modalen Dialogs und ist inert (`elementFromPoint` trifft den Button nicht, `focus()` schlägt fehl). Nach Ablauf wird endgültig gelöscht. **Abhilfe:** in `src/task/archive.js:102` die Rückgängig-Zeile im Archiv-Dialog selbst rendern, oder die Toast-Region für die Dauer des Dialogs in den obersten Dialog verschieben.
3. **WARNING: Der Labels-Dialog meldet Fehler über einen Toast hinter dem Modal.** Bei 409 bleibt für den Nutzer nur, dass seine Eingabe durch den fremden Namen ersetzt wird; die Meldung ist nicht sichtbar und wird nicht angesagt (bestätigt mit `labels-conflict.png`). **Abhilfe:** in `src/board/labels-dialog.js:41` und `:95` `toast(...)` durch `notify(...)` ersetzen. `reload()` läuft in Zeile 41 erst danach, die Meldung bleibt erhalten, weil der Hinweis in der Anlege-Form liegt.

---

## Detailbefunde

### Säule 1: Copywriting (3/4)

Erfüllt:
- Die 16 neuen Schlüssel aus dem Copywriting Contract stehen in `src/i18n/de.js:33-47` und `en.js:33-47` und entsprechen der Tabelle.
- Kein Browser-Speicher-Text im Servermodus (`remoteMessageKey`, `src/app/storage-notice.js:36-42`).

Befunde:
- **WARNING:** `server.error.unreachable` sagt "Deine letzte Änderung wurde möglicherweise nicht gespeichert". Derselbe Text erscheint auch bei reinen Lesefehlern (Aufgabe öffnen, Labels-Dialog öffnen, Entwurf wiederherstellen; Codeanalyse). Die Spec gibt den Wortlaut vor, für Lesefehler braucht es aber eine neutrale Variante, etwa "Der Server ist nicht erreichbar. Prüfe die Verbindung und versuche es noch einmal."
- **Hinweis:** `attach.error.size` nennt fest "5 MB" (`de.js:257`), das Serverlimit ist über `UPLOAD_MAX_BYTES` einstellbar.

### Säule 2: Visuals (2/4)

Erfüllt: Login-Anker bleibt "Anmelden", der Sitzungshinweis ist nachrangig (`login-expired-*.png`). `#daten` ist im Servermodus vollständig ausgeblendet (`settings-server.png`).

Befunde:
- **BLOCKER** (siehe Priorität 1): Hinweis außerhalb des Sichtbereichs (`task-conflict-desktop.png`, `task-conflict-mobile.png`).
- **WARNING:** `(dialog.querySelector('form') ?? dialog).prepend(box)` (`src/ui/notify.js:55`) setzt den Hinweis vor die Kopfzeile. In der Task-Ansicht (`move-dialog.png`) und im Kontakt-Dialog (`contact-conflict.png`) steht er über Titel und Schließen-Button und verdrängt die Überschrift. Die Spec verlangt "am Anfang des Dialoginhalts". Abhilfe: nach `.dialog-header` bzw. an den Anfang von `.dialog-body` einfügen.
- **WARNING:** `.boot-error` wird in `src/app/boot-page.js:36` gesetzt, hat aber in `styles/` keine Regel. Die Spec führt es als vorhandene Komponente. Der Boot-Fehler im Servermodus erscheint damit als unformatierter Absatz (Codeanalyse, nicht im Browser aufgenommen).

### Säule 3: Color (4/4)

- `.inline-notice` nutzt `2px solid var(--border-control)` (`styles/components/task-dialog.css:181`), im Browser bestätigt, hell und dunkel.
- Die CSS-Änderung der Phase (`auth.css`, Block `#login-notice`) enthält keine Farbwerte. Keine neuen Hex- oder `rgb()`-Werte.
- Accent bleibt beim Primärbutton, Fokusring und Links.
- Kein Abzug. Die Bedeutung jedes Hinweises steht im Text.

### Säule 4: Typography (4/4)

- Keine neuen Schriftgrößen oder Gewichte. Die Hinweise erben Body 16/400, die Buttons bleiben Label 14/700 (`contact-conflict.png`, `login-expired-mobile.png`).
- Kein Abzug.

### Säule 5: Spacing (3/4)

- **WARNING:** Dialog-Hinweise haben keinen Außenabstand. Im Kontakt-Dialog und in der Task-Ansicht stößt der Rahmen direkt an die Überschrift (Unterkante Hinweis = Oberkante Titel, `contact-conflict.png`, `move-dialog.png`). Abhilfe: `[data-notice] { margin-block-end: var(--space-md); }`.
- **WARNING:** Icon zu Text im Sitzungshinweis ist `gap: var(--space-sm)` (8 px, `styles/components/auth.css:49`), die Spec verlangt `xs` (4 px). Im Browser gemessen: 8 px.
- Erfüllt: Abstand Hinweis zum Formular `--space-md`, Padding des Hinweises `--space-md`, keine freien Pixelwerte.

### Säule 6: Experience Design (2/4)

Im Browser bestätigt: Konflikt im Kontakt-Dialog und Netzfehler beim Speichern (Eingaben bleiben, Fokus auf "Speichern"), Verschiebe-Konflikt aus dem Task-Dialog, fremd gelöschtes Label.

Blocker: siehe Priorität 1 und 2.

Warnungen:
- **Toast hinter Modal** im Labels-Dialog (Priorität 3). Derselbe Weg besteht in `src/app/contacts/controller.js:321` (`reportFailure`) für Fehler beim Nachladen bei offenem Kontakt-Dialog.
- **Doppel-Submit beim Label-Anlegen:** `create()` (`labels-dialog.js:133`) hat keine Sperre. Mit 700 ms Latenz erzeugt zweimal Enter zwei Labels "Doppelt" (nachgestellt). Spec §4 verlangt `aria-busy`, `aria-disabled` und ignorierten Doppelklick. Auch "Wiederherstellen" und "Endgültig löschen" im Archiv (`archive.js:80`, `:94`) haben keine Sperre; `labels-dialog.js:170` nutzt `disabled` und verliert damit den Fokus.
- **Eingaben gehen in Spalten-Dialogen verloren:** `renameDlg.close()`, `wipDlg.close()`, `deleteDlg.close()` laufen vor der Anfrage (`columns.js:90`, `:125`, `:173`). Bei Netzfehler ist der Dialog zu und der Name weg (nachgestellt, `column-network.png`). Mit Serverlatenz ist das neu relevant. Der Verlust bei Sitzungsablauf steht zusätzlich offen in `11-HUMAN-UAT.md`, Test 1.
- **"Rückgängig" im Verschiebe-Toast kann still verpuffen:** `if (isBusy()) return;` (`move.js:260`). Der Toast schließt nach dem Klick trotzdem. Läuft gerade eine andere Verschiebung, passiert nichts und es gibt keine Meldung (Codeanalyse). Spec §2 bezieht "Rückgängig" ausdrücklich ein. Abhilfe: den Auftrag einreihen statt verwerfen.
- **Doppelte Ansagen:** `toast()` plus `announce()` mit gleichem Text (`task/dialog.js:318/320`, `contacts/controller.js:294`, mehrere Stellen in `archive.js`). Spec §1 verlangt genau eine Ausgabe. Größtenteils Altbestand.

Hinweise:
- Schlägt derselbe Speicherversuch erneut fehl, ändert sich sichtbar nichts, weil die gleiche Meldung nicht neu ausgegeben wird (spec-konform, aber ohne Rückmeldung).
- Scheitert auf dem Board erst das Laden der Aufgaben (nach den Labels), erscheint `board.loadError` statt `showBootError` mit `auth.error.network` (Spec §4, Codeanalyse).

Nicht selbst geprüft: Weiterleitung und Entwurfs-Wiederherstellung nach Sitzungsablauf (nur Code gelesen; `test/e2e-server/session-expiry.spec.js` deckt sie ab), Screenreader, Firefox und Safari.

Nebenbefund außerhalb der Phase: Bei 375 px ragt im Bearbeiten-Dialog der Button "Unteraufgabe hinzufügen" rechts über den Rand (`task-conflict-mobile.png`).

Registry-Audit: entfällt (shadcn nicht verwendet).

---

## Geprüfte Dateien

- `src/ui/notify.js`, `src/ui/toast.js`
- `src/app/storage-notice.js`, `session-expiry.js`, `boot-page.js`, `page-repo.js`, `palette.js` (Ausschnitt), `shell.js` (Ausschnitt)
- `src/app/contacts/controller.js`, `actions.js`
- `src/task/dialog.js`, `archive.js`, `archive-logic.js`, `attachments.js`, `delete-queue.js`
- `src/board/controller.js`, `move.js`, `move-menu.js`, `columns.js`, `labels-dialog.js`
- `src/pages/board.js`, `contacts.js`, `dashboard.js`, `login.js`, `settings.js`
- `src/data/http-client.js`, `src/i18n/de.js`, `en.js` (relevante Schlüssel)
- `login.html`, `contacts.html`, `settings.html` (Ausschnitte)
- `styles/components/auth.css`, `task-dialog.css`, `dialog.css`, `button.css`, `labels.css` (Ausschnitte)
