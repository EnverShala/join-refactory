---
phase: 13-konto-team-identitaet-und-datenhoheit
reviewed: 2026-12-29T22:15:00Z
depth: standard
iteration: 3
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
  critical: 1
  warning: 1
  info: 13
  total: 15
status: issues_found
---

# Phase 13: Code-Review-Bericht (Iteration 3)

**Geprüft:** 2026-12-29
**Tiefe:** standard
**Dateien:** 41
**Status:** issues_found

## Narrative Findings (AI reviewer)

## Zusammenfassung

Im Mittelpunkt standen die Fix-Commits seit 9926b4d (`71aa3fd`, `0e782d0`, `47fd57e`, `05a6d92`). Außerdem wurde der Nebenbefund des Fixers zum eigenen Kontakt mit doppelter E-Mail bewertet.

Bewertung der Fixes:

- **WR-01 (Iteration 2) ist behoben.** `account?.mode !== 'server'` greift korrekt. `toAccount` in `http-gateway.js:20` setzt `mode: 'server'`, lokale bzw. Gast-Konten haben kein `mode`. Im Server-Modus entfällt der zweite Aufruf, die Stale-Meldung gibt es nur noch im lokalen Modus. Eine Regression wurde nicht gefunden. Eine Restschwäche steht in IN-11.
- **WR-02 (Iteration 2) ist im Kern behoben.** Ich habe die Freigabe der Slots auf allen Pfaden geprüft:
  - Nach `importId`-Fehler oder 429 ist noch nichts belegt.
  - Ist ein Lese-Slot belegt, gibt der Code `own` und `rate` frei. Bei `own.ok === false` ist `own.release` ein No-op.
  - Bei 413 aus `bodyLimit` (Content-Length zu groß, oder chunked über dem Limit) gibt das `finally` im Gate frei.
  - Bei Zeitüberschreitung, Client-Abbruch und Parse- oder DB-Fehlern laufen die Lese-Slots über das `finally` der Route und das idempotente `finally` des Gates. Der Verarbeitungs-Slot läuft über das `finally` der Route.

  Hono 5.0.5 `bodyLimit` liest chunked Bodys selbst in einen Puffer (`server/node_modules/hono/dist/middleware/body-limit/index.js`). Die Reihenfolge Gate vor `bodyLimit` ist daher richtig. Ein Fehler im Frist-Stream erreicht über `rawReader.read()` als `HTTPException` den `onError` und wird zu 503. Der Timer wird bei `done`, über `cancel` und über `stop()` gelöscht. Ein Leck habe ich nicht gefunden. Offen bleiben die Folgen des harten 120-s-Limits für die Nutzer (WR-01 unten) und eine Insider-DoS (IN-13).

Der **Nebenbefund des Fixers ist bestätigt und ein Blocker** (CR-01): Wenn die Konto-E-Mail auch bei einem älteren Kontakt steht, kann der Nutzer seinen eigenen Kontakt nicht mehr speichern. D-01/D-02 erlauben genau diesen Zustand ausdrücklich.

IN-01 bis IN-10 sind unverändert offen und werden übernommen, die Zeilennummern sind aktualisiert.

## Critical Issues

### CR-01: Eigener bzw. verknüpfter Kontakt lässt sich nicht speichern, wenn seine E-Mail auch bei einem anderen Kontakt steht

**Datei:** `src/app/contacts/controller.js:308-325`
**Problem:** `runSave` sucht für jeden Speichervorgang nach einem anderen Kontakt mit derselben E-Mail (Zeile 318-320). Dabei spielt es keine Rolle, ob das Feld gesperrt ist (`lock`, Zeile 309). Nach D-01/D-02 legt die Registrierung einen eigenen Kontakt an, und ein älterer Kontakt mit derselben Adresse bleibt unberührt (`test/e2e-server/account.spec.js:46`). In genau diesem Zustand lehnt der Client jedes Speichern des eigenen Kontakts ab, etwa eine Namens- oder Telefonänderung, mit `contacts.error.emailTaken`. Das E-Mail-Feld ist schreibgeschützt (`f.email.readOnly`), und `updateContact` (`actions.js:28-34`) würde die E-Mail ohnehin aus dem Patch entfernen. Der Nutzer kann den Fehler also nicht selbst beheben, und die Prüfung schützt nichts.

Dasselbe gilt für verknüpfte Kontakte anderer Teammitglieder (`linked.has(target)`), deren E-Mail der Server ohnehin sperrt (`CONTACT_LINKED`). Abgeschwächt trifft es auch den älteren Kontakt selbst: Er lässt sich nur noch speichern, wenn man seine E-Mail ändert, obwohl D-02 die doppelte Adresse ausdrücklich zulässt.

Damit ist ein Kernablauf blockiert: Name und Telefon des eigenen Kontakts lassen sich nicht pflegen. Der Kontoname folgt im Server-Modus nur dem Kontaktnamen (`syncLinkedAccount`), also lässt sich auch der Kontoname nicht ändern.
**Fix:** Die Dublettenprüfung nur ausführen, wenn das Feld bearbeitbar ist und sich die E-Mail gegenüber dem gespeicherten Stand geändert hat:
```js
const before = target ? contacts.find((c) => c.id === target) : null;
const unchanged = before && String(before.email).trim().toLowerCase() === mail;
const other = !lock && !unchanged && mail && !errors.some((x) => x.field === 'c-email')
  ? contacts.find((c) => !own.includes(c.id) && String(c.email).trim().toLowerCase() === mail) : null;
```
Dazu gehört ein Server-E2E-Test: Konto mit älterem Kontakt gleicher E-Mail, eigenen Kontakt umbenennen, „Kontakt gespeichert.“ erwarten. Das Budget von contacts liegt bei 114 B Reserve, also nachmessen.

## Warnings

### WR-01: Langsame Uploads scheitern nach 120 s hart, die Meldung ist irreführend

**Datei:** `server/routes/import.mjs:84, 98-101`; `server/middleware/rate-limit.mjs:21`; `src/app/data-settings-server.js:47-53`
**Problem:** Das neue Lese-Zeitlimit beantwortet jeden Upload, der länger als 120 s dauert, mit `503 BUSY` und `Retry-After: 1`. Der Client hat dafür keinen eigenen Zweig. `submitErrorKey` macht daraus `data.server.import.error.unknown`. Der Nutzer liest also einen unbekannten Fehler, und `Retry-After: 1` legt ein sofortiges Wiederholen nahe, das bei gleicher Leitung genauso scheitert.

Betroffen sind große, aber gültige Dateien über langsame Uplinks: 50 MiB ab etwa 3,5 Mbit/s Upstream, also mobil oder über DSL-Upstream. Vor dem Fix gelangen diese Importe, wenn auch ohne Schutz. Damit ist das eine funktionale Regression des Fixes. Der Client wartet bis zu 300 s (`IMPORT_TIMEOUT_MS`), das Server-Limit ist also strenger als der Client. Die neuen 503-Antworten für belegte Lese-Slots landen ebenfalls bei „unbekannter Fehler“.
**Fix:**
- Bei Zeitüberschreitung einen eigenen Code senden, z. B. `apiError(c, 408, 'READ_TIMEOUT')` ohne `Retry-After`. Alternativ `BUSY` mit einem Grund.
- Im Client `err.status === 503 && err.code === 'BUSY'` auf eine Meldung „Server ausgelastet, bitte gleich noch einmal versuchen“ abbilden.
- Den Timeout auf eine eigene Meldung wie „Upload zu langsam, Datei verkleinern oder bessere Verbindung nutzen“ abbilden.
- Alternativ das Limit an der Bytes-Rate statt an der Gesamtdauer festmachen, etwa Abbruch, wenn 30 s lang kein Chunk kommt, plus eine großzügigere Gesamtfrist.

## Info

### IN-01: Größenfehler in `onFileChosen` ohne Generationsprüfung (aus Iteration 1, weiter offen)

**Datei:** `src/app/data-settings-server.js:167-168`
**Problem:** Nach `await import('../data/export.js')` ruft der Code `showError(FILE_ERRORS['too-large'])` ohne Prüfung `current === generation` auf. Die Meldung kann so bei einer inzwischen gewählten anderen Datei landen.
**Fix:** Direkt nach dem `await import(...)` `if (current !== generation) return;` einfügen.

### IN-02: `PATCH /api/auth/me` stürzt ab, wenn das Konto parallel gelöscht wird (aus Iteration 1, weiter offen)

**Datei:** `server/routes/auth.mjs:223-224`
**Problem:** `me.contact_id` wird ohne Prüfung gelesen. Ist das Konto gelöscht, ist `me` `undefined`, und die Route antwortet mit 500 statt 401.
**Fix:** `if (!me) return apiError(c, 401, 'UNAUTHENTICATED');`

### IN-03: „Trotzdem löschen“ nutzt bevorzugt `err.currentVersion` statt der angezeigten Version (aus Iteration 1, weiter offen)

**Datei:** `src/app/contacts/controller.js:572`
**Problem:** `currentVersion: err.currentVersion ?? current.version` löscht gegen eine Version, die der Nutzer nicht gesehen hat.
**Fix:** `currentVersion: current.version`.

### IN-04: Die Migration legt Kontakte ohne Prüfung der Namenslänge an (aus Iteration 1, weiter offen)

**Datei:** `server/migrations/0009_account_contact.sql:11-17`
**Problem:** Ein Kontoname mit 60 Codepoints kann über `LIMITS.contactName` (80 UTF-16-Einheiten) liegen. Ein solcher Export ist nicht wieder importierbar.
**Fix:** In einer Folgemigration nach UTF-16-Länge kürzen.

### IN-05: Die Import-Vorschau folgt keinem Sprachwechsel (aus Iteration 1, weiter offen)

**Datei:** `src/app/data-settings-server.js` (`previewNodes`, Statuszeile in `onFileChosen`)
**Problem:** Vorschau und Status sind fester Text aus `t()`. Bei `localechange` wird nur `repaintLastExport` neu gezeichnet (WCAG 3.1.2).
**Fix:** Die Vorschau bei `localechange` aus `plan` und `parsed.counts` neu rendern.

### IN-06: Zu großer einzelner Anhang führt zur Meldung „Datei zu groß“ (aus Iteration 1, weiter offen)

**Datei:** `server/routes/import.mjs:44`
**Problem:** Überschreitet ein einzelner Anhang `uploadLimit`, kommt `QuotaError`. Der Client zeigt dann die Meldung für die Gesamtdatei.
**Fix:** `throw invalid('blob', 'too_large')` und eine eigene Meldung.

### IN-07: Vorhersagbare `importId` und global eindeutige `imports.id` (aus Iteration 2, weiter offen)

**Datei:** `src/app/data-settings-server.js:61-68`; `server/routes/import.mjs:63-65`; `server/migrations/0009_account_contact.sql:26-30`
**Problem:** Der Primärschlüssel ist nur `id`. Wer Konto-ID und Datei eines anderen kennt, kann dessen Import vorwegnehmen. Außerdem fehlt in der Meldung der Hinweis auf das 24-h-Fenster.
**Fix:** `primary key (user_id, id)` setzen und den Meldungstext ergänzen.

### IN-08: Unbeteiligte Patches überschreiben den Kontonamen, verknüpfte Kontakte mit mehr als 60 Zeichen sind nicht bearbeitbar (aus Iteration 2, weiter offen)

**Datei:** `server/routes/entities.mjs:138-141`
**Problem:** `syncLinkedAccount` vergleicht mit `users.name`, nicht mit dem alten Kontaktnamen. Jeder Patch spiegelt bzw. prüft deshalb den Namen.
**Fix:** Nur spiegeln und prüfen, wenn der Patch `name` enthält.

### IN-09: 409 `CONTACT_LINKED` beim Speichern führt zur allgemeinen Konfliktmeldung (aus Iteration 2, weiter offen)

**Datei:** `src/app/contacts/controller.js:387-407`
**Problem:** `saveFailed` kennt nur `gone` und `version`. Für `linked` kommt `server.conflict.generic`.
**Fix:** Einen Zweig für `err.reason === 'linked'` mit `contacts.emailReadonlyLinked` ergänzen und das Feld sperren.

### IN-10: `exceedsImportLimits` übersieht Gründe, an denen der Import scheitert (aus Iteration 2, weiter offen)

**Datei:** `src/data/export.js:126-132`
**Problem:** Feldgrenzen aus `validateRecord`, `attachmentBytes` und die Serverlimits für Anhänge werden nicht geprüft.
**Fix:** Nach `buildExport` einen Probelauf der Prüfungen aus `parseExport` ausführen, ohne die Daten zu dekodieren.

### IN-11: Kontoname in der laufenden Seite bleibt im Server-Modus veraltet

**Datei:** `src/app/contacts/controller.js:332-336`
**Problem:** Seit dem Fix ändert der Server `users.name` korrekt. Das `account`-Objekt im Speicher und damit Kopfzeile und Benutzermenü der offenen Seite zeigen aber bis zum nächsten Seitenaufruf den alten Namen. Der Fixer hat das bewusst so entschieden. Es ist eine sichtbare Inkonsistenz, aber kein Datenfehler.
**Fix:** Nach dem Speichern im Server-Modus `account.name = saved.name` setzen und die Kopfzeile neu zeichnen (ohne Request). Alternativ die Entscheidung dokumentieren.

### IN-12: Insider kann das Einlesen von Importen dauerhaft blockieren

**Datei:** `server/middleware/rate-limit.mjs:16-21`; `server/routes/import.mjs:132-138`
**Problem:** Ein Konto darf 10 Importe je 15 min starten, jeder darf 120 s lesen. 10 × 120 s = 1200 s ist mehr als das Fenster von 900 s. Ein einzelnes Konto kann mit hängenden Uploads also einen der zwei globalen Lese-Slots durchgehend halten, zwei Konten blockieren alle Importe des Servers. Ein Timeout zählt gegen das Rate-Limit, ein abgelehnter BUSY-Versuch nicht. Der Angreifer braucht angemeldete Team-Konten, die Folge ist nur, dass Importe nicht verfügbar sind. Darum steht der Befund unter Info.
**Fix:** Für Uploads, die am Zeitlimit scheitern, ein eigenes, strengeres Limit führen, etwa 2 je 15 min. Oder die Gesamtlesezeit je Konto im Fenster begrenzen.

### IN-13: Server-Tests synchronisieren mit festen 50-ms-Pausen

**Datei:** `server/test/import.db.test.mjs` (neue WR-02-Tests, `await new Promise((r) => setTimeout(r, 50))`)
**Problem:** Die Tests nehmen an, dass der erste Upload nach 50 ms das Gate passiert und den Slot belegt hat. Auf einer stark belasteten CI-Maschine kann das zu spät sein. Dann bekommt der zweite Request den Slot, und der Test schlägt sporadisch fehl.
**Fix:** Auf einen beobachtbaren Zustand warten, z. B. in einer Schleife bis `limiter.inflightSize > 0`, oder ein Signal aus dem `start` des Test-Streams nutzen, das beim ersten `pull` auslöst.

---

_Geprüft: 2026-12-29_
_Reviewer: Claude (gsd-code-reviewer)_
_Tiefe: standard_
