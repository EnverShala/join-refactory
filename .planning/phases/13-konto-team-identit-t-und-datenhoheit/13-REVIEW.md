---
phase: 13-konto-team-identitaet-und-datenhoheit
reviewed: 2026-12-29T00:00:00Z
depth: standard
files_reviewed: 40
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
  warning: 6
  info: 6
  total: 13
status: issues_found
---

# Phase 13: Code-Review-Bericht

**Geprüft:** 2026-12-29
**Tiefe:** standard
**Dateien:** 40
**Status:** issues_found

## Narrative Findings (AI reviewer)

## Zusammenfassung

Geprüft wurde der Diff `207ca76..HEAD`: Konto↔Kontakt-Verknüpfung (Migration 0009, Signup in einer Tx, `contactId` in der Sitzung), Merge-Import (`POST /api/import`), Export mit Anhangs-Bytes, Kontolöschung (Server und UI), Löschschutz für verknüpfte Kontakte, versioniertes Kontakt-Löschen mit Konfliktdialog sowie Hinweis- und Fuß-Metriken in Dialogen.

Die Server-Seite ist insgesamt solide. Auth, CSRF und Default-deny greifen auch für die neuen Routen. Alle Queries laufen parametrisiert über postgres.js-Templates. Import und Kontolöschung laufen jeweils in einer Transaktion, die Idempotenz über `imports` ist korrekt, und die Rate-Limit-Reservierungen werden sauber zurückgenommen (`release()` ist idempotent). Die i18n-Schlüssel sind in DE und EN deckungsgleich (660/660, Platzhalter identisch).

Gefunden wurde ein fachlicher Fehler im Import: Zuweisungen werden der falschen Person zugeordnet. Dazu kommen mehrere Robustheitsprobleme. Die Fehlermeldung beim Import verspricht einen Duplikatschutz, den es nicht gibt. Die Umbenennung des eigenen Kontakts scheitert still. Die Server-Invarianten verknüpfter Kontakte gelten nur im Client. Der Ausgleich `translate` am Dialog kann den Dialogkopf aus dem Viewport schieben.

## Critical Issues

### CR-01: Import ordnet den „eigenen Kontakt“ einer fremden Exportdatei dem importierenden Konto zu

**Datei:** `src/data/import-merge.js:85-97`, `src/app/export-download.js:41`, `server/routes/import.mjs:71-72`
**Problem:** Der Server-Export schreibt `meta.selfContactId = account.contactId` des **exportierenden** Kontos in die Datei. `planImport` bildet beim Import den Datei-Kontakt `meta.selfContactId` bedingungslos auf `ownContactId` des **importierenden** Kontos ab. Es prüft weder E-Mail noch Name.

Ein Beispiel: Anna exportiert das Team-Board, Ben importiert die Datei, etwa beim Umzug auf eine neue Instanz oder in ein anderes Team. Annas Kontakt wird dann verworfen, und alle Aufgaben, die Anna zugewiesen waren, gehören danach Ben. Das geschieht still und lässt sich nicht rückgängig machen, weil der Import nur hinzufügt und kein Undo hat. Die Vorschau sagt nur „Dein eigener Kontakt aus der Datei wird mit deinem Konto zusammengeführt“, ohne den Kontakt zu nennen. Ben kann den Fehler also nicht erkennen.

Der lokale Ersetzen-Pfad (`repository.js:215-235`) gleicht den eigenen Kontakt dagegen per E-Mail ab. Die beiden Pfade verhalten sich also uneinheitlich.
**Fix:** Den eigenen Kontakt nur zusammenführen, wenn die E-Mail des Datei-Kontakts zur Konto-E-Mail passt. Die E-Mail muss dafür aus der Sitzung an `planImport` gehen, nicht aus dem Body:
```js
// import-merge.js
export function planImport(file, current, { ownContactId = null, ownEmail = null, uuid = ... } = {}) {
  const selfFile = ownContactId ? file.contacts.find((c) => c.id === file.meta?.selfContactId) : undefined;
  const selfId = selfFile && ownEmail && emailKey(selfFile.email) === emailKey(ownEmail) ? selfFile.id : undefined;
  ...
}
// server/routes/import.mjs
const plan = planImport(file, current, { ownContactId: own, ownEmail: c.get('user').email });
// data-settings-server.js (Vorschau)
planImport(parsed.data, snapshot, { ownContactId: account.contactId, ownEmail: account.email });
```
Zusätzlich sollte die Vorschau den Namen des zusammengeführten Kontakts nennen.

## Warnings

### WR-01: Die Meldung verspricht einen Duplikatschutz, der nach Schließen des Dialogs nicht mehr gilt

**Datei:** `src/app/data-settings-server.js:180, 224-228`; `src/i18n/de.js` (`data.server.import.error.unknown`)
**Problem:** Die `importId` entsteht je gewählter Datei und wird im `close`-Handler über `reset()` verworfen. Nach einem Timeout oder Netzfehler sagt die Meldung: „Versuche es noch einmal; bereits hinzugefügte Daten werden nicht doppelt angelegt.“ Schließt der Nutzer den Dialog, öffnet ihn neu und wählt dieselbe Datei, bekommt der Import eine neue `importId`. Hatte der Server den ersten Versuch schon committet (die Antwort ging nur verloren), wird das ganze Board ein zweites Mal angelegt. Der Server dedupliziert nicht.
**Fix:** Die `importId` an den Dateiinhalt binden statt an den Dialogzustand, zum Beispiel per SHA-256 des Rohtexts in `sessionStorage` (`importId` je Hash, mit Ablauf nach 24 h wie beim Server-Aufräumen). Alternativ die Meldung entschärfen: „Wiederhole den Versuch hier im Dialog, ohne ihn zu schließen.“

### WR-02: Umbenennung des eigenen Kontakts mit 61 bis 80 Zeichen lässt Konto und Kontakt still auseinanderlaufen

**Datei:** `src/app/contacts/controller.js:324-327`, `src/app/contacts/actions.js:28-33`
**Problem:** Das Formular erlaubt 80 Zeichen (`contacts.html:85`). `updateContact` kürzt den eigenen Namen auf 60 Codepoints und speichert ihn. Danach ruft der Controller `gateway.renameCurrent(data.name)` mit dem **ungekürzten** Namen auf. Der Server lehnt das per `validName` (höchstens 60 Codepoints) mit 400 ab. Der Fehler landet nur in `console.warn`, und `users.name` bleibt alt. Im Server-Modus soll D-05 Konto und Kontakt synchron halten, das gelingt hier nicht. Der Nutzer erfährt davon nichts.
**Fix:** Den tatsächlich gespeicherten Namen weitergeben:
```js
if (self) {
  try { await gateway.renameCurrent(saved.name); } catch (err) { console.warn('renameCurrent', err); notify(t('error.generic')); }
}
```
Zusätzlich beim eigenen Kontakt `maxlength="60"` am Namensfeld setzen.

### WR-03: Invarianten verknüpfter Kontakte gelten nur im Client

**Datei:** `server/routes/entities.mjs` (PATCH/PUT `/api/contacts/:id`), `src/app/contacts/actions.js:28-34`
**Problem:** Dass die E-Mail des eigenen Kontakts unveränderlich ist und der Kontaktname dem Kontonamen entspricht (D-05), erzwingt nur `updateContact` im Browser, und das auch nur für das **eigene** Konto. Jedes andere Teammitglied kann den verknüpften Kontakt einer Kollegin über die UI umbenennen, ihre E-Mail ändern oder ihn per API frei patchen. `users.name` und `users.email` bleiben dabei unverändert. Konto und Kontakt laufen so dauerhaft auseinander, und nur der Server-Pfad `PATCH /api/auth/me` synchronisiert in eine Richtung. Der Löschschutz liegt dagegen korrekt im Server (`CONTACT_LINKED`).
**Fix:** In der Update-Route für `contacts` prüfen, ob der Kontakt verknüpft ist (`select id from users where contact_id = $1`). Ist er das, Änderungen an `email` mit 409 oder 422 (`CONTACT_LINKED`) ablehnen. Einen geänderten `name` entweder ablehnen, wenn er nicht vom Konto selbst kommt, oder per `inTx` in derselben Tx auf `users.name` spiegeln, nach demselben Muster wie `renameOwnContact`. Im Client für fremde verknüpfte Kontakte das E-Mail-Feld schreibgeschützt anzeigen.

### WR-04: `translate` am Dialog kann Kopf und Schließen-Button aus dem Viewport schieben

**Datei:** `styles/components/dialog.css:12`, `src/ui/notify.js:39-62`
**Problem:** Hat der Dialog keinen Scrollweg (`maxScroll = 0`), gleicht `computeNoticeShift` die gesamte Verschiebung über `--notice-shift` aus. Ein zentrierter Dialog wächst durch den Hinweis um `h` und rückt dabei um `h/2` nach oben. Der Ausgleich verschiebt ihn um weitere `h/2` nach oben. Liegt die Dialoghöhe nahe an `100dvh - 2*space-md`, landet die Oberkante bei negativen Werten. Ein Beispiel: Viewport 800 px, Dialog 760 px, Hinweis 60 px ergeben eine Oberkante bei −10 px. Der Verschiebewert bleibt stehen, solange der Hinweis steht. Bei einem modalen Dialog lässt sich der Viewport nicht scrollen, Titel und Schließen-Button bleiben also teilweise verdeckt (WCAG 2.4.11, 1.4.10).
**Fix:** Die Verschiebung so begrenzen, dass der Dialog im Viewport bleibt:
```js
const rect = dialog.getBoundingClientRect();
const minShift = -rect.top + 8;                       // Oberkante nicht über den Rand
const maxShift = innerHeight - rect.bottom - 8;       // Unterkante nicht unter den Rand
const shift = Math.min(Math.max(next.shift, minShift), maxShift);
```
Alternativ auf `translate` verzichten und nur `scrollTop` nutzen.

### WR-05: Der Export des Team-Boards kann eine Datei erzeugen, die sich nicht wieder importieren lässt

**Datei:** `src/app/export-download.js:38-44`, `src/data/http-repository.js:186-207`
**Problem:** Der Export wird als Sicherung beworben („Datenhoheit“, „Vorher exportieren“ im Löschdialog). `buildExport` prüft aber weder `EXPORT_LIMITS.fileBytes` (50 MiB) noch `perEntity`. Ein Team-Board mit vielen Anhängen, bei dem mehrere Nutzer je bis zu `uploadLimit` hochladen, überschreitet 50 MiB schnell. Die Datei wird dann zwar heruntergeladen, aber `parseExport` (Client und Server) und das `bodyLimit` lehnen sie ab. Der Nutzer erfährt das erst, wenn er die Sicherung braucht.
**Fix:** Nach `buildExport` die Größe des serialisierten Dokuments und die Anzahl je Entität gegen `EXPORT_LIMITS` prüfen. Bei Überschreitung trotzdem exportieren, aber deutlich warnen („Diese Datei ist größer als 50 MB und kann in Join nicht wieder importiert werden“), oder die Grenzen für den Server-Import anheben und dokumentieren.

### WR-06: Der globale Import-Slot wird vor dem Einlesen des Bodys belegt

**Datei:** `server/routes/import.mjs:91-98`
**Problem:** `limiter.acquire('import', 1)` sichert serverweit genau einen Import. Der Slot wird belegt, **bevor** `c.req.text()` den bis zu 50 MiB großen Body liest. Ein angemeldeter Nutzer mit langsamer Leitung, oder absichtlich per Slow-Upload, blockiert damit alle Importe aller Nutzer für die Dauer des Uploads (503 `BUSY`). Das Per-User-Rate-Limit greift dabei nicht.
**Fix:** Den Body zuerst einlesen, er ist durch `bodyLimit` begrenzt, und erst danach den Slot für Parsen, Prüfung und Transaktion belegen. Alternativ ein Zeitlimit für das Einlesen setzen (`AbortSignal.timeout`) und den Slot bei Überschreitung freigeben.

## Info

### IN-01: Größenfehler in `onFileChosen` ohne Generationsprüfung

**Datei:** `src/app/data-settings-server.js:152-153`
**Problem:** Nach `await import('../data/export.js')` ruft der Code `showError(too-large)` ohne den Vergleich `current === generation` auf. Wird inzwischen eine andere Datei gewählt, kann die Meldung zur alten Datei bei der neuen stehen.
**Fix:** `if (current !== generation) return;` direkt nach dem `await import(...)` einfügen.

### IN-02: `PATCH /api/auth/me` stürzt ab, wenn das Konto parallel gelöscht wird

**Datei:** `server/routes/auth.mjs:223-224`
**Problem:** `me.contact_id` greift ohne Prüfung zu. Wird das Konto zwischen Sitzungs-Lookup und Query gelöscht, ist `me` `undefined`, und die Route antwortet mit 500 statt 401.
**Fix:** `if (!me) return apiError(c, 401, 'UNAUTHENTICATED');`

### IN-03: „Trotzdem löschen“ nutzt `err.currentVersion` statt der angezeigten Version

**Datei:** `src/app/contacts/controller.js:562-563`
**Problem:** Der Dialog zeigt `current` aus `repo.contacts.get(id)`, gelöscht wird aber mit `err.currentVersion`. Hat sich der Kontakt dazwischen erneut geändert, gibt es eine unnötige zweite Konfliktrunde.
**Fix:** `currentVersion: current.version`.

### IN-04: Die Migration legt Kontakte ohne Prüfung der Namenslänge an

**Datei:** `server/migrations/0009_account_contact.sql:11-17`
**Problem:** Bestandskonten konnten bis 60 Codepoints haben, also bis zu 120 UTF-16-Einheiten. `LIMITS.contactName` liegt bei 80 UTF-16-Einheiten. Solche Kontakte entstehen ungeprüft und machen jeden späteren Export für `parseExport` ungültig, weil der ganze Import scheitert.
**Fix:** In der Migration `left(name, 80)` verwenden oder in einer Folgemigration nachkürzen. Sicherer ist eine Prüfung auf UTF-16-Länge in einer Folgemigration.

### IN-05: Die Import-Vorschau folgt keinem Sprachwechsel

**Datei:** `src/app/data-settings-server.js:62-82, 182`
**Problem:** Vorschau und Statuszeile entstehen mit `t()` als fester Text, ohne `data-i18n`. Nach einem Sprachwechsel bei offenem Dialog bleibt die alte Sprache stehen. `<html lang>` passt dann nicht mehr zum Inhalt (WCAG 3.1.2).
**Fix:** Die Vorschau bei `localechange` aus `plan` und `parsed.counts` neu rendern.

### IN-06: Zu großer einzelner Anhang führt zur Meldung „Datei zu groß“

**Datei:** `server/routes/import.mjs:42`, `src/app/data-settings-server.js:50`
**Problem:** Überschreitet ein einzelner Anhang `uploadLimit`, wirft der Server `QuotaError`. Der Client zeigt dafür `data.import.error.size` an, also die Meldung zur Gesamtdatei. Das irritiert, wenn die Datei klein genug ist.
**Fix:** Stattdessen `ValidationError([{ field: 'blob', code: 'too_large' }])` werfen und dafür eine eigene Meldung anzeigen.

---

_Geprüft: 2026-12-29_
_Reviewer: Claude (gsd-code-reviewer)_
_Tiefe: standard_
