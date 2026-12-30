---
phase: 13-konto-team-identitaet-und-datenhoheit
fixed_at: 2026-12-29T20:35:52Z
review_path: .planning/phases/13-konto-team-identit-t-und-datenhoheit/13-REVIEW.md
iteration: 1
findings_in_scope: 7
fixed: 7
skipped: 0
status: all_fixed
---

# Phase 13: Bericht zur Behebung der Review-Befunde

**Behoben am:** 2026-12-29T20:35:52Z
**Quelle:** .planning/phases/13-konto-team-identit-t-und-datenhoheit/13-REVIEW.md
**Iteration:** 1

**Zusammenfassung:**
- Befunde im Umfang (Critical und Warning): 7
- Behoben: 7
- Übersprungen: 0

Info-Befunde (IN-01 bis IN-06) lagen außerhalb des Umfangs `critical_warning` und sind unverändert offen.

**Prüfung nach allen Fixes:** `npm run test:unit` 763/763 bestanden, `npm run test:server:full` 460/460 bestanden (Test-Postgres auf 55433, nichts übersprungen), `npm run lint` ohne Befund. Gezielt mit Playwright (edge): `contacts.spec.js` 11/11 und `server-notices.spec.js` 8/8 bestanden.

**JS-Budgets:** Es wurde nichts angehoben. Gemessen nach allen Fixes (B gzip, CRLF-Checkout): board 140205 (Budget 141312), contacts 77670 (Budget 77824), settings 61288 (Budget 61440), dashboard 63711 (Budget 65536). Die neuen i18n-Schlüssel kosten kein Budget, weil `de.js` und `en.js` dynamisch geladen werden. Dasselbe gilt für `data-settings-server.js`, `export-download.js` und `export.js`. In settings verbraucht der WR-04-Fix in `notify.js` rund 200 B. Danach bleiben in settings rund 150 B Reserve.

## Behobene Befunde

### CR-01: Import ordnet den „eigenen Kontakt“ einer fremden Exportdatei dem importierenden Konto zu

**Geänderte Dateien:** `src/data/import-merge.js`, `server/routes/import.mjs`, `src/app/data-settings-server.js`, `test/unit/import-merge.test.mjs`, `server/test/import.db.test.mjs`
**Commit:** 3be50d0
**Umsetzung:** `planImport` bekommt die neue Option `ownEmail`. Der Datei-Kontakt `meta.selfContactId` wird nur noch dann auf den eigenen Kontakt abgebildet, wenn seine E-Mail (getrimmt, kleingeschrieben) zur Konto-E-Mail passt. Die Server-Route nimmt die E-Mail aus der Sitzung (`c.get('user').email`), die Vorschau aus `account.email`. Fehlt die E-Mail oder passt sie nicht, wird der Kontakt wie jeder andere neu angelegt.
**Entscheidung:** Die Vorschau nennt den Namen des zusammengeführten Kontakts nicht zusätzlich. Mit dem E-Mail-Abgleich stimmt der bisherige Satz „Dein eigener Kontakt …“ jetzt, und der Plan behält seine geprüfte Schlüsselmenge.
**Tests:** Unit-Fall „fremde Datei mit anderer E-Mail“ und ein Server-Test mit fremdem `selfContactId` sind neu. Der bestehende Server-Test setzt jetzt die passende E-Mail.

### WR-01: Die Meldung verspricht einen Duplikatschutz, der nach Schließen des Dialogs nicht mehr gilt

**Geänderte Dateien:** `src/app/data-settings-server.js`, `test/unit/import-id.test.mjs` (neu)
**Commit:** c50ec3a
**Umsetzung:** Die `importId` ist keine Zufalls-UUID je Dialogzustand mehr. Sie wird deterministisch abgeleitet: `importIdFor(accountId, raw)` bildet SHA-256 über Konto-ID und Rohtext und formt daraus eine UUIDv8. Ging die Antwort verloren und wählt der Nutzer dieselbe Datei nach dem Neuöffnen erneut, entsteht dieselbe Kennung. Der Server antwortet dann mit 409 (`IMPORT_DUPLICATE`, Meldung „bereits ausgeführt“) und legt nichts doppelt an. Die Meldung `data.server.import.error.unknown` stimmt damit wieder und blieb unverändert.
**Entscheidung:** Kein `sessionStorage`, also kein Zustand und kein Ablauf auf dem Client. Die 24-h-Aufräumung der Tabelle `imports` auf dem Server bestimmt das Fenster. Folge: Wer dieselbe Datei innerhalb von 24 h absichtlich ein zweites Mal importieren will, bekommt „bereits ausgeführt“. Das ist bei einem reinen Hinzufügen-Import gewollt. Die Konto-ID steckt im Hash, damit sich die Importe zweier Konten mit derselben Datei nicht gegenseitig blockieren.

### WR-02: Umbenennung des eigenen Kontakts mit 61 bis 80 Zeichen lässt Konto und Kontakt still auseinanderlaufen

**Geänderte Dateien:** `src/app/contacts/controller.js`, `src/i18n/de.js`, `src/i18n/en.js`
**Commit:** e5b1867
**Umsetzung:** `renameCurrent` bekommt jetzt `saved.name`, also den tatsächlich gespeicherten und gegebenenfalls gekürzten Namen. Scheitert der Abgleich, geht der Fehler nicht mehr nur in `console.warn`. Der Abschluss-Toast lautet dann `toast.contactSavedAccountStale` („Kontakt gespeichert. Der Name deines Kontos konnte nicht angepasst werden. …“). Das gilt auch für den Pfad mit abgelöster Dialogsitzung.
**Hinweis:** `maxlength="60"` und die Validierung auf 60 Codepoints für den eigenen Kontakt gab es schon (`fillForm`, `runSave`). Dieser Teil des Vorschlags war bereits umgesetzt.

### WR-03: Invarianten verknüpfter Kontakte gelten nur im Client

**Geänderte Dateien:** `server/routes/entities.mjs`, `server/test/contact-linked.db.test.mjs`, `src/app/contacts/controller.js`, `src/i18n/de.js`, `src/i18n/en.js`
**Commit:** 8788f5d
**Umsetzung:** `PATCH /api/contacts/:id` läuft jetzt mit dem `inTx`-Hook `syncLinkedAccount`. Er prüft in derselben Transaktion, ob der Kontakt verknüpft ist:
- Weicht die E-Mail (nach `normEmail`) von `users.email_norm` ab, kommt 409 `CONTACT_LINKED`, und alles wird zurückgerollt. Wird dieselbe E-Mail mitgeschickt, ist das erlaubt, denn das Formular sendet sie bei jeder Änderung mit.
- Ein geänderter Name wird in `users.name` gespiegelt. Bei mehr als 60 Codepoints kommt 422 `VALIDATION` (`name`/`too_long`), ebenfalls mit Rollback.

Im Client ist bei fremden verknüpften Kontakten das E-Mail-Feld jetzt schreibgeschützt. Der Hinweis dazu heißt `contacts.emailReadonlyLinked`, DE und EN. Das Namensfeld ist wie beim eigenen Kontakt auf 60 Zeichen begrenzt.
**Entscheidung:** Den Namen spiegeln statt ablehnen. Das entspricht dem Muster von `renameOwnContact`, erhält das bisherige Verhalten (Teammitglieder dürfen Kontakte umbenennen) und hält D-05 (Kontaktname = Kontoname) auf dem Server ein. Es braucht keine UI-Sperre des Namens. Läuft danach `PATCH /api/auth/me`, ändert er nichts doppelt (`renameOwnContact` vergleicht mit dem Kontaktnamen).
**Tests:** Zwei neue Server-Tests prüfen 409 bei geänderter E-Mail, Erfolg bei gleicher E-Mail, das Spiegeln in den Kontonamen und 422 bei mehr als 60 Zeichen samt Rollback.

### WR-04: `translate` am Dialog kann Kopf und Schließen-Button aus dem Viewport schieben

**Geänderte Dateien:** `src/ui/notify.js`, `test/unit/notify.test.mjs`
**Commit:** 969a542
**Umsetzung:** `computeNoticeShift` nimmt jetzt optional `top`, `bottom` und `viewport` entgegen und begrenzt den Restversatz. Die Oberkante rückt höchstens bis 8 px unter den oberen Rand, die Unterkante höchstens bis 8 px vor den unteren. Steht der Dialog schon am Rand, gibt es keinen Versatz. `keepInPlace` misst die Dialogkanten, nachdem `--notice-shift` entfernt wurde, und nutzt die Viewport-Höhe aus `documentElement.clientHeight`. Ohne diese Angaben verhält sich die Funktion wie vorher, die bestehenden Tests laufen unverändert.
**Entscheidung:** Ist der Platz zu knapp, geht die Sichtbarkeit von Kopf und Schließen-Button der Positionstreue des fokussierten Felds vor (WCAG 2.4.11, 1.4.10).

### WR-05: Der Export des Team-Boards kann eine Datei erzeugen, die sich nicht wieder importieren lässt

**Geänderte Dateien:** `src/data/export.js`, `src/app/export-download.js`, `src/i18n/de.js`, `src/i18n/en.js`, `test/unit/export.test.mjs`
**Commit:** 5a2a15f
**Umsetzung:** Die neue Funktion `exceedsImportLimits(doc, bytes)` prüft die Dateigröße gegen `EXPORT_LIMITS.fileBytes`, die Anzahl je Entität gegen `perEntity` und die Anhänge je Aufgabe gegen `attachmentsPerTask`. `runExport` misst die tatsächliche Blob-Größe. Überschreitet die Datei eine Grenze, wird sie trotzdem heruntergeladen, aber der Toast `data.export.readyTooLarge` warnt sofort, dass Join sie nicht wieder einlesen kann.
**Entscheidung:** Exportieren und warnen, statt die Grenzen anzuheben. Die Grenzen schützen den Server-Import (bodyLimit, Speicher). Eine Sicherung zurückzuhalten wäre bei „Datenhoheit“ schlechter als eine Warnung. Ein eigenes Server-Limit wie `uploadMaxPerTask` ist nicht Teil der Prüfung. Sie folgt den Grenzen von `parseExport`, also den Grenzen der Datei.

### WR-06: Der globale Import-Slot wird vor dem Einlesen des Bodys belegt

**Geänderte Dateien:** `server/routes/import.mjs`, `server/test/import.db.test.mjs`
**Commit:** 9926b4d
**Umsetzung:** Die Route liest den Body (`c.req.text()`, durch `bodyLimit` auf 50 MiB plus 1 KiB begrenzt) jetzt vor `limiter.acquire('import', 1)`. Der Slot gilt nur noch für Parsen, Anhangsprüfung und Transaktion. Die Per-User-Reservierung kommt weiterhin vor dem Lesen.
**Entscheidung:** Diese minimal-invasive Variante aus dem Review, ohne zusätzliches Lese-Zeitlimit. Nebenwirkung: Laden mehrere Nutzer gleichzeitig hoch, können mehrere Bodys parallel im Speicher liegen. Das Per-User-Rate-Limit und `bodyLimit` begrenzen das. Mit vielen Nutzern ließe sich später ein globales Byte-Budget für laufende Uploads ergänzen.
**Test:** Ein neuer Server-Test schickt einen gedrosselten Stream mit Content-Length. Nur dann reicht `bodyLimit` den Stream durch, ohne Content-Length puffert es ihn selbst. Der Test prüft, dass der globale Slot während des Uploads frei bleibt. Mit dem alten Code schlägt er fehl, mit dem neuen besteht er.

---

_Behoben: 2026-12-29T20:35:52Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
