---
phase: 13-konto-team-identitaet-und-datenhoheit
reviewed: 2026-12-29T21:30:00Z
depth: standard
iteration: 2
files_reviewed: 41
files_reviewed_list:
  - server/app.mjs
  - server/auth/sessions.mjs
  - server/main.mjs
  - server/middleware/rate-limit.mjs
  - server/migrations/0009_account_contact.sql
  - server/routes/auth.mjs
  - server/routes/entities.mjs
  - server/routes/import.mjs
  - src/app/account-delete-server.js
  - src/app/auth/gateway.js
  - src/app/auth/http-gateway.js
  - src/app/boot-page.js
  - src/app/contacts/actions.js
  - src/app/contacts/controller.js
  - src/app/contacts/delete-conflict.js
  - src/app/data-settings.js
  - src/app/data-settings-server.js
  - src/app/export-download.js
  - src/app/self-contact.js
  - src/data/errors.js
  - src/data/export.js
  - src/data/http-client.js
  - src/data/http-repository.js
  - src/data/import-merge.js
  - src/data/wire.js
  - src/i18n/de.js
  - src/i18n/en.js
  - src/pages/board.js
  - src/pages/contacts.js
  - src/pages/dashboard.js
  - src/pages/settings.js
  - src/task/dialog.js
  - src/task/form.js
  - src/ui/dialog-metrics.js
  - src/ui/notify.js
  - styles/components/button.css
  - styles/components/contacts.css
  - styles/components/dialog.css
  - styles/components/settings.css
  - styles/components/task-dialog.css
  - tools/e2e-server.mjs
findings:
  critical: 0
  warning: 2
  info: 10
  total: 12
status: issues_found
---

# Phase 13: Code-Review-Bericht (Iteration 2)

**Geprüft:** 2026-12-29
**Tiefe:** standard
**Dateien:** 41
**Status:** issues_found

## Narrative Findings (AI reviewer)

## Zusammenfassung

Schwerpunkt dieser Iteration waren die sieben Fix-Commits `f454260..HEAD` (3be50d0 bis 9926b4d). Daneben wurde stichprobenartig geprüft, ob im Phasen-Diff `207ca76..HEAD` noch kritische Befunde offen sind.

Bewertung der Fixes:

- **CR-01 ist behoben.** `planImport` führt den Datei-Kontakt `meta.selfContactId` nur noch zusammen, wenn seine E-Mail zur Konto-E-Mail passt. Der Server nimmt die E-Mail aus der Sitzung (`sessions.mjs:42-48` liefert `email`), die Vorschau aus `toAccount(...).email`. Beide Seiten nutzen dieselbe Funktion `emailKey`, Vorschau und Server rechnen also gleich. Eine Regression wurde nicht gefunden.
- **WR-01 ist behoben.** `importIdFor` bildet eine UUIDv8. `UUID_RE` in `schema.js:42` akzeptiert Version 8, `readImportId` lehnt sie also nicht ab. Ein schon angewendeter Import liefert 409 und legt nichts doppelt an. Offen bleiben Folgen der Vorhersagbarkeit, siehe IN-07.
- **WR-02 ist für sich behoben.** Zusammen mit WR-03 entsteht aber eine irreführende Meldung, siehe WR-01 unten.
- **WR-03 ist im Kern behoben.** `syncLinkedAccount` läuft über den `inTx`-Hook von `PgEngine` in derselben Schreib-Tx. `result` ist dabei der zusammengeführte Datensatz `next` (`repository.js:496-509`), die E-Mail-Prüfung greift also auch, wenn der Patch keine E-Mail enthält. Der Pfad über `renameOwnContact` (`auth.mjs:29-48`) nutzt einen eigenen Hook und ist nicht betroffen. Randfälle stehen in IN-08 und IN-09.
- **WR-04 ist behoben.** Der Versatz wird auf `[min(0, 8 − top), max(0, viewport − 8 − bottom)]` begrenzt. Die Untergrenze ist nie größer als die Obergrenze. Gemessen wird nach `removeProperty('--notice-shift')`, und `translate` hat keine Transition (`dialog.css:11-12`). Die Messung zeigt also das Layout ohne Versatz. Auch beim Bottom-Sheet unter 640 px bleibt der Versatz korrekt bei 0.
- **WR-05 ist behoben.** Die Prüfung deckt aber nicht alle Gründe ab, aus denen ein Import scheitert, siehe IN-10.
- **WR-06 ist behoben, mit neuer Schwäche.** Der globale Slot wird jetzt erst nach dem Einlesen belegt. Dadurch kann der Server aber beliebig viele Bodys zu je 50 MiB gleichzeitig puffern, siehe WR-02 unten.

Die Info-Befunde IN-01 bis IN-06 aus Iteration 1 sind alle noch vorhanden und werden übernommen.

## Warnings

### WR-01: „Name deines Kontos konnte nicht angepasst werden“ ist im Server-Modus meist falsch

**Datei:** `src/app/contacts/controller.js:330-344, 369`; `server/routes/entities.mjs:133-142`
**Problem:** Seit WR-03 spiegelt `PATCH /api/contacts/:id` einen geänderten Namen schon in derselben Tx in `users.name`. Wenn `updateContact` erfolgreich zurückkommt, ist der Kontoname auf dem Server also bereits angepasst. Der anschließende `gateway.renameCurrent(saved.name)` ist im Server-Modus redundant, denn `renameOwnContact` findet den gleichen Namen und schreibt nur `users.name` erneut. Scheitert dieser zweite Aufruf, etwa durch Timeout, Netzfehler, 429 oder abgelaufene Sitzung, setzt der Controller trotzdem `accountStale = true`. Der Nutzer liest dann: „Der Name deines Kontos konnte nicht angepasst werden. Speichere den Kontakt später noch einmal.“ Beides stimmt nicht. Der Toast meldet einen Fehler, den es nicht gibt, und fordert eine unnötige Handlung. Zutreffend ist er nur noch im lokalen bzw. Gast-Modus (`local.renameCurrent`).
**Fix:** Den Abgleich nur dort aufrufen und melden, wo der Server nicht spiegelt:
```js
if (self && account.mode !== 'server') {
  try { await gateway.renameCurrent(saved.name); } catch (err) { console.warn('renameCurrent', err); accountStale = true; }
}
```
Alternativ im Server-Modus die zurückgegebene Sitzung neu laden (`/api/auth/me`), ohne bei einem Fehler `accountStale` zu setzen.

### WR-02: Body vor dem Slot lesen erlaubt unbegrenzt viele parallele 50-MiB-Puffer

**Datei:** `server/routes/import.mjs:89-95`; `server/middleware/rate-limit.mjs:16`; `server/app.mjs:77`
**Problem:** Vor dem Fix war der globale Slot die einzige Grenze für gleichzeitig gelesene Import-Bodys. Ein zweiter Import bekam sofort 503, ohne dass sein Body gelesen wurde. Jetzt liest `await c.req.text()` den Body vor `limiter.acquire('import', 1)` vollständig in einen JS-String, bis zu 50 MiB plus 1 KiB laut `bodyLimit`. Bei Nicht-Latin-1-Inhalt belegt der String intern UTF-16, also bis rund 100 MB. Das Per-User-Limit `importUser` begrenzt nur die **Anzahl je 15 Minuten** (10), nicht die **Gleichzeitigkeit**. Ein angemeldeter Nutzer kann also zehn Uploads parallel starten und hält damit 0,5 bis 1 GB Heap. Mehrere Konten multiplizieren das. Auf einem kleinen EU-VPS (Hetzner, netcup) führt das zum OOM-Abbruch des Prozesses und damit zum Ausfall für alle Nutzer. Das Ganze geht auch mit Slow-Uploads, weil kein Lese-Zeitlimit existiert. Der Fix-Bericht nennt die Nebenwirkung, begrenzt sie aber nicht.
**Fix:** Das Einlesen eigens begrenzen, getrennt vom teuren Verarbeitungs-Slot. Dazu kommen höchstens ein laufender Upload je Nutzer und ein Zeitlimit:
```js
const reading = limiter.acquire(`import:read:${c.get('user').id}`, 1);   // je Nutzer 1
const globalRead = reading.ok ? limiter.acquire('import:read', 3) : { ok: false }; // global z. B. 3
if (!reading.ok || !globalRead.ok) { reading.ok && reading.release(); rate.release(); return apiError(c, 503, 'BUSY', { 'Retry-After': '1' }); }
let text;
try {
  text = await Promise.race([c.req.text(), rejectAfter(60_000)]);
} finally { globalRead.release(); reading.release(); }
```
Alternativ ein globales Byte-Budget führen, das die Summe der `content-length` laufender Uploads begrenzt.

## Info

### IN-01: Größenfehler in `onFileChosen` ohne Generationsprüfung (aus Iteration 1, weiter offen)

**Datei:** `src/app/data-settings-server.js:167-168`
**Problem:** Nach `await import('../data/export.js')` ruft der Code `showError(FILE_ERRORS['too-large'])` auf, ohne `current === generation` zu prüfen. Wählt der Nutzer inzwischen eine andere Datei, kann die Meldung zur alten Datei bei der neuen stehen.
**Fix:** Direkt nach dem `await import(...)` `if (current !== generation) return;` einfügen.

### IN-02: `PATCH /api/auth/me` stürzt ab, wenn das Konto parallel gelöscht wird (aus Iteration 1, weiter offen)

**Datei:** `server/routes/auth.mjs:223-224`
**Problem:** `me.contact_id` wird ohne Prüfung gelesen. Ist das Konto inzwischen gelöscht, wird `me` zu `undefined`, und die Route antwortet mit 500 statt 401.
**Fix:** `if (!me) return apiError(c, 401, 'UNAUTHENTICATED');`

### IN-03: „Trotzdem löschen“ nutzt bevorzugt `err.currentVersion` statt der angezeigten Version (aus Iteration 1, weiter offen)

**Datei:** `src/app/contacts/controller.js:571`
**Problem:** `currentVersion: err.currentVersion ?? current.version` löscht gegen eine Version, die der Nutzer nicht gesehen hat, wenn sich der Kontakt zwischen Konflikt und Anzeige erneut geändert hat. Das kostet eine unnötige zweite Konfliktrunde.
**Fix:** `currentVersion: current.version`.

### IN-04: Die Migration legt Kontakte ohne Prüfung der Namenslänge an (aus Iteration 1, weiter offen)

**Datei:** `server/migrations/0009_account_contact.sql:11-17`
**Problem:** Ein Kontoname mit bis zu 60 Codepoints kann über `LIMITS.contactName` (80 UTF-16-Einheiten) liegen. `validateRecord` lehnt solche Kontakte beim Import ab, ein Export wird dadurch nicht wieder importierbar. `exceedsImportLimits` erkennt das nicht, siehe IN-10.
**Fix:** In einer Folgemigration nach UTF-16-Länge kürzen oder `left(name, 80)` in Verbindung mit einer Prüfung verwenden.

### IN-05: Die Import-Vorschau folgt keinem Sprachwechsel (aus Iteration 1, weiter offen)

**Datei:** `src/app/data-settings-server.js` (`previewNodes`, `status.textContent` in `onFileChosen`, Zeile 197)
**Problem:** Vorschau und Statuszeile entstehen als fester Text über `t()`, ohne `data-i18n`. Nur `repaintLastExport` hört auf `localechange` (Zeile 270). Wechselt die Sprache bei offenem Dialog, bleibt der Inhalt in der alten Sprache (WCAG 3.1.2).
**Fix:** Bei `localechange` die Vorschau aus `plan` und `parsed.counts` neu rendern.

### IN-06: Zu großer einzelner Anhang führt zur Meldung „Datei zu groß“ (aus Iteration 1, weiter offen)

**Datei:** `server/routes/import.mjs:43`
**Problem:** Überschreitet ein einzelner Anhang `uploadLimit`, wirft der Server `QuotaError`. Der Client zeigt dafür die Meldung zur Gesamtdatei an.
**Fix:** `throw invalid('blob', 'too_large')` und dafür eine eigene Meldung.

### IN-07: Vorhersagbare `importId` und global eindeutige `imports.id`

**Datei:** `src/app/data-settings-server.js:61-68`; `server/routes/import.mjs:62-64`; `server/migrations/0009_account_contact.sql:26-30`
**Problem:** Die Kennung ist jetzt eine Funktion aus Konto-ID und Dateiinhalt. Der Primärschlüssel von `imports` ist aber nur `id`, und `on conflict do nothing` meldet `duplicate`, egal welcher Nutzer die Zeile angelegt hat. Wer Konto-ID und Datei eines anderen kennt, kann dessen Import mit derselben Kennung vorwegnehmen. Das Opfer bekommt dann „bereits ausgeführt“, obwohl es nichts importiert hat. Das ist praktisch schwer auszunutzen, weil Konto-IDs nicht an andere Nutzer ausgeliefert werden. Bei zufälligen UUIDs war es aber gar nicht möglich. Hinzu kommt eine gewollte, aber nicht dokumentierte Folge: Dieselbe Datei lässt sich bis zu rund 25 h (24 h plus stündliches Aufräumen) nicht absichtlich ein zweites Mal importieren, auch nicht, wenn die Daten inzwischen gelöscht wurden.
**Fix:** Den Schlüssel auf `primary key (user_id, id)` umstellen (Folgemigration), damit sich Konten nicht gegenseitig blockieren. Zusätzlich die Meldung `data.server.import.error.duplicate` um den Hinweis auf das 24-h-Fenster ergänzen.

### IN-08: Ein umbenannter verknüpfter Kontakt mit mehr als 60 Zeichen lässt sich nicht mehr bearbeiten, unbeteiligte Patches überschreiben den Kontonamen

**Datei:** `server/routes/entities.mjs:138-141`
**Problem:** `syncLinkedAccount` vergleicht den Kontaktnamen mit `users.name`, nicht mit dem bisherigen Kontaktnamen. Ein Patch, der nur `phone` ändert, schreibt deshalb still einen abweichenden Kontaktnamen in das Konto, ohne dass jemand den Namen angefasst hat. Hat ein verknüpfter Kontakt schon einen Namen mit mehr als 60 Codepoints, wird jeder Patch mit 422 `name/too_long` abgelehnt. Solche Namen konnte vor WR-03 jedes Teammitglied setzen. Der Kontakt bleibt dann unbearbeitbar, bis jemand den Namen kürzt.
**Fix:** Den Namen nur prüfen und spiegeln, wenn der Patch `name` tatsächlich enthält. Dazu `body.name` an den Hook weiterreichen, oder vor dem Update den alten Stand lesen. Bestehende Abweichungen einmalig per Migration bereinigen.

### IN-09: 409 `CONTACT_LINKED` beim Speichern führt zur allgemeinen Konfliktmeldung

**Datei:** `src/app/contacts/controller.js:388-406`
**Problem:** `saveFailed` kennt bei `ConflictError` nur `gone` und `version`. Lehnt der Server eine E-Mail-Änderung an einem verknüpften Kontakt ab (Grund `linked`), sieht der Nutzer `server.conflict.generic`. Das passiert, wenn `linkedContactIds` beim Laden scheiterte (Zeile 86-88) und das Feld deshalb nicht schreibgeschützt war. Der Nutzer erfährt nicht, dass die E-Mail eines Kontos nicht änderbar ist.
**Fix:** Einen eigenen Zweig `err.reason === 'linked'` ergänzen, der `contacts.emailReadonlyLinked` meldet und das E-Mail-Feld nachträglich sperrt.

### IN-10: `exceedsImportLimits` übersieht Gründe, an denen der Import scheitert

**Datei:** `src/data/export.js:126-132`
**Problem:** Geprüft werden nur Dateigröße, Anzahl je Entität und Anhänge je Aufgabe. `parseExport` lehnt aber auch Datensätze ab, die `validateRecord` nicht bestehen, etwa Kontaktnamen über 80 UTF-16-Einheiten (IN-04). Ebenso lehnt es Anhänge über `EXPORT_LIMITS.attachmentBytes` ab. Der Server prüft zusätzlich `uploadLimit` und `uploadMaxPerTask` aus der Konfiguration. In diesen Fällen meldet der Export „bereit“ ohne Warnung, obwohl sich die Datei nicht wieder einlesen lässt.
**Fix:** Nach `buildExport` einen Probelauf der Prüfungen aus `parseExport` auf dem Dokument ausführen, ohne die Daten-URLs zu dekodieren, oder die Feldgrenzen in `exceedsImportLimits` ergänzen.

---

_Geprüft: 2026-12-29_
_Reviewer: Claude (gsd-code-reviewer)_
_Tiefe: standard_
