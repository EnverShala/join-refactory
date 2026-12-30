---
phase: 14-h-rtung-und-abnahme
reviewed: 2026-12-30T12:00:00Z
depth: standard
files_reviewed: 105
files_reviewed_list:
  - .env.example
  - accessibility.de.html
  - accessibility.en.html
  - docs/deploy-allinkl.md
  - docs/hosting-headers.md
  - playwright.server.config.js
  - privacy.de.html
  - privacy.en.html
  - server/config.mjs
  - server/db/pg-engine.mjs
  - server/db/purge.mjs
  - server/main.mjs
  - server/middleware/errors.mjs
  - server/migrations/0010_hardening.sql
  - server/routes/auth.mjs
  - server/routes/changes.mjs
  - server/routes/entities.mjs
  - server/routes/import.mjs
  - server/test/account-contact.db.test.mjs
  - server/test/changes.db.test.mjs
  - server/test/config.test.mjs
  - server/test/errors-mapping.test.mjs
  - server/test/helpers/pg-repo.mjs
  - server/test/import.db.test.mjs
  - server/test/log-audit.db.test.mjs
  - server/test/migrate-0010.db.test.mjs
  - server/test/purge.db.test.mjs
  - server/test/undo.db.test.mjs
  - src/app/account-delete-server.js
  - src/app/auth/memory-registry.js
  - src/app/auth/registry.js
  - src/app/boot-page.js
  - src/app/contacts/controller.js
  - src/app/contacts/save-conflict.js
  - src/app/data-settings.js
  - src/app/data-settings-server.js
  - src/app/export-download.js
  - src/app/shell.js
  - src/app/sync.js
  - src/app/sync-status.js
  - src/board/columns.js
  - src/board/controller.js
  - src/board/labels-dialog.js
  - src/data/create-once.js
  - src/data/export.js
  - src/data/index.js
  - src/data/memory-repository.js
  - src/data/poller.js
  - src/i18n/de.js
  - src/i18n/en.js
  - src/task/dialog.js
  - src/ui/announcer.js
  - src/ui/busy.js
  - src/ui/dialog-metrics.js
  - src/ui/toast.js
  - styles/10-tokens.css
  - styles/components/dialog.css
  - styles/components/settings.css
  - styles/components/sync.css
  - styles/components/task-dialog.css
  - test/e2e/attachments.spec.js
  - test/e2e/contacts.spec.js
  - test/e2e/dialog-announcer.spec.js
  - test/e2e/labels.spec.js
  - test/e2e/palette.spec.js
  - test/e2e/task-dialog.spec.js
  - test/e2e-server/acc07-a11y-dialogs.spec.js
  - test/e2e-server/acc07-a11y-pages.spec.js
  - test/e2e-server/auth-server.spec.js
  - test/e2e-server/conflict.spec.js
  - test/e2e-server/data-a11y.spec.js
  - test/e2e-server/data-server.spec.js
  - test/e2e-server/dialog-errors.spec.js
  - test/e2e-server/hardening-ui.spec.js
  - test/e2e-server/helpers.js
  - test/e2e-server/sync.spec.js
  - test/e2e-server/sync-busy.spec.js
  - test/e2e-server/sync-errors.spec.js
  - test/e2e-server/two-users.spec.js
  - test/unit/archive.test.mjs
  - test/unit/auth-gateway.test.mjs
  - test/unit/board-render-logic.test.mjs
  - test/unit/budget.test.mjs
  - test/unit/busy.test.mjs
  - test/unit/check-deps.test.mjs
  - test/unit/contacts-undo.test.mjs
  - test/unit/create-once.test.mjs
  - test/unit/csp.test.mjs
  - test/unit/data-actions.test.mjs
  - test/unit/data-dom-free.test.mjs
  - test/unit/data-index.test.mjs
  - test/unit/default-labels.test.mjs
  - test/unit/delete-queue.test.mjs
  - test/unit/demo-seed.test.mjs
  - test/unit/export.test.mjs
  - test/unit/i18n.test.mjs
  - test/unit/import-id.test.mjs
  - test/unit/legal-pages.test.mjs
  - test/unit/poller.test.mjs
  - test/unit/repository-memory.test.mjs
  - test/unit/self-contact.test.mjs
  - test/unit/storage.test.mjs
  - test/unit/sync-logic.test.mjs
  - tools/check-deps.mjs
  - tools/e2e-server.mjs
findings:
  critical: 0
  warning: 3
  info: 5
  total: 8
status: issues_found
---

# Phase 14: Code-Review-Bericht

**Geprüft:** 2026-12-30T12:00:00Z
**Tiefe:** standard
**Geprüfte Dateien:** 105
**Status:** issues_found

## Zusammenfassung

Geprüft wurde der in Phase 14 geänderte Code (`git diff be3c715..HEAD`), vorrangig Produktivcode: Server (Aufräumjob `purge.mjs`, Boden des Änderungsprotokolls, Migration 0010, Sammel-Insert beim Import, Undo-Grenze für Anhänge, 500er-Log), Client (Kontakt-Konflikte in `save-conflict.js`, Import-Dialog mit Sprachwechsel, Sync-Status, Öffnungs-Token im Task-Dialog, Announcer im Dialog, `busy.js` für Checkboxen), CSS, Rechtstexte und die Betriebsdoku. Testcode wurde nur auf Zuverlässigkeit überflogen.

Insgesamt ist die Härtung sauber umgesetzt. Die Pfade für Rollback (Undo-Grenze nach dem Schreiben unter dem Lock, Import in einer Tx), das Routenmuster statt der URL im 500er-Log und die Bindung später Ergebnisse an die Sitzung (`openSeq`, `isCurrent`) sind schlüssig. Ein Blocker wurde nicht gefunden. Die Warnungen betreffen eine zu grobe Reset-Bedingung im Feed (Lücken in `bigserial`), eine Lücke zwischen `users.name` und dem Kontaktnamen nach Migration 0010 und einen unvollständigen Fix von 13-IN-11 im lokalen Kontomodus. Die in D-25 akzeptierten Punkte (11-IN-06, 12-IN-05, 13-IN-12) sind nicht gemeldet.

## Warnungen

### WR-01: Unnötiger Feed-Reset bei Lücken in `change_log.seq`, Kommentar in `purge.mjs` stimmt nicht

**Datei:** `server/routes/changes.mjs:50-55`, `server/db/purge.mjs:19-21`
**Problem:** `seq` ist `bigserial` (0002_entities.sql:77). Jede zurückgerollte Schreib-Tx verbraucht Sequenzwerte, nachdem der AFTER-Trigger schon eingefügt hat. Solche Rollbacks kommen im Normalbetrieb oft vor, etwa durch `ConflictError` in `syncLinkedAccount`, `too_many` in `restoreWithUndo` (entities.mjs:107) oder eine Validierung im Import nach `insertRows`. Die Reset-Bedingung `since < first - 1` mit `first = coalesce(min(seq), floor + 1)` setzt voraus, dass oberhalb des Bodens keine Lücke liegt. Das behauptet auch der Kommentar in purge.mjs:20 („oberhalb des Bodens entsteht keine Lücke“). Wenn die Sequenzwerte direkt nach `floor` zurückgerollt wurden, ist `min(seq) > floor + 1`. Ein Client, dessen Cursor genau auf `floor` steht, bekommt dann einen Reset, obwohl ihm nichts fehlt. Das Gleiche passiert vor dem ersten Aufräumen in einer frischen DB, wenn die erste Schreib-Tx scheitert (`min = 2`, Cursor `0`). Daten gehen dabei nicht verloren, aber es folgt ein unnötiges volles Neuladen mit Ansage und Hervorhebung.
**Lösung:** Gelöscht wird nur `seq <= floor`, deshalb ist der Boden selbst das genaue Kriterium:
```js
const [{ cursor, floor }] = await tx`select coalesce(max(seq), (select seq from change_log_floor))::int as cursor,
  (select seq from change_log_floor)::int as floor from change_log`;
if (since === null) return { cursor, changes: [] };
if (since > cursor || since < floor) return reset;
```
Außerdem den Kommentar in `purge.mjs` korrigieren: Oberhalb des Bodens können Lücken durch Rollbacks entstehen. Der Boden ist trotzdem genau.

### WR-02: Migration 0010 kürzt verknüpfte Kontakte, ohne `users.name` mitzuziehen

**Datei:** `server/migrations/0010_hardening.sql:32-36`
**Problem:** Die Kontogrenze von 60 Zeichen zählt Codepoints (`pwLen = [...s].length`, src/app/auth/password.js:10, geprüft in entities.mjs:148). Ein Kontoname mit 41 bis 60 Zeichen außerhalb der BMP (z. B. Emoji) ist gültig, belegt aber mehr als 80 UTF-16-Einheiten. Die Migration kürzt den verknüpften Kontakt, `users.name` bleibt aber ungekürzt. Damit ist die Invariante aus D-05 verletzt, nach der der Kontaktname in `users.name` gespiegelt wird. Kopfzeile und Benutzermenü zeigen dann den langen Namen, die Kontaktliste den gekürzten. Das bleibt so, bis jemand den Kontakt mit Namen erneut speichert, und nach 13-IN-08 wird ein PATCH ohne `name` nicht mehr gespiegelt.
**Lösung:** In derselben Migration verknüpfte Konten nachziehen, z. B. direkt nach dem Update:
```sql
update users u set name = c.name
  from contacts c
 where u.contact_id = c.id and u.name <> c.name;
```
Alternativ verknüpfte Kontakte von der Kürzung ausnehmen (`and id not in (select contact_id from users where contact_id is not null)`), weil deren Name ohnehin durch die strengere Kontogrenze gedeckt ist.

### WR-03: 13-IN-11 nur im Servermodus behoben, im lokalen Kontomodus bleibt die Kopfzeile veraltet

**Datei:** `src/app/contacts/controller.js:344-351`
**Problem:** Im Servermodus setzt der Controller nach dem Umbenennen des eigenen Kontakts `account.name` und löst `accountchange` aus (shell.js:53). Im lokalen Kontomodus (`account.mode !== 'server'`) wird `gateway.renameCurrent()` aufgerufen. Das zurückgegebene Konto wird aber verworfen, und es gibt weder `account.name = …` noch `accountchange`. Kopfzeile, Avatar-Initialen und Benutzermenü zeigen also bis zum Neuladen den alten Namen. Der Defekt aus 13-IN-11 besteht in diesem Modus weiter.
**Lösung:**
```js
if (self && account?.mode !== 'server') {
  try {
    const renamed = await gateway.renameCurrent(saved.name);
    account.name = renamed.name;
    document.dispatchEvent(new Event('accountchange'));
  } catch (err) { console.warn('renameCurrent', err); accountStale = true; }
} else if (self) { … }
```

## Info

### IN-01: `exceedsImportLimits` meldet jeden Parse-Fehler als „zu groß“

**Datei:** `src/data/export.js:139-145`, `src/app/export-download.js:58-59`
**Problem:** Der Probelauf fängt mit `catch {}` alle Fehler ab, auch `ImportError('invalid')` für einzelne Datensätze und echte Programmfehler (TypeError). In allen diesen Fällen erscheint der Toast `data.export.readyTooLarge` („überschreitet die Grenzen … zum Beispiel 50 MB“). Das ist irreführend, wenn tatsächlich ein Altdatensatz die Validierung nicht besteht.
**Lösung:** Nur `ImportError` als „nicht wieder einlesbar“ werten, andere Fehler weiterwerfen oder loggen. Für `invalid` gegebenenfalls einen eigenen Text verwenden.

### IN-02: Konflikt `linked` bei einer Neuanlage über `createOnce` läuft ins Leere

**Datei:** `src/app/contacts/save-conflict.js:31-39`
**Problem:** Der Zweig sucht den Kontakt nur über `ctx.editingId`. Zieht `createOnce` eine schon angekommene Anlage als PATCH nach (`editingId === null`, `pendingId` gesetzt), wird der Kontakt nicht gefunden. Die Meldung erscheint dann, aber E-Mail-Feld und Sperre bleiben unverändert, und erneutes Speichern führt wieder in denselben Konflikt.
**Lösung:** `ctx.editingId ?? ctx.pendingId` für die Suche verwenden, analog zum Zweig `version`.

### IN-03: Neu angelegte Live-Region im Dialog wird nach 50 ms gefüllt

**Datei:** `src/ui/announcer.js:53-57`
**Problem:** Existiert im obersten Dialog noch keine Region (z. B. nach `replaceChildren()` in `frame()` des Task-Dialogs), legt `announce()` sie an und füllt sie 50 ms später. Manche Kombinationen aus Screenreader und Browser sagen Inhalte einer gerade erst eingefügten Live-Region nicht an. `toast.js` sorgt zwar meist schon vorher für die Region, ein direkter `announce()` kurz nach dem Neuaufbau ist aber nicht abgedeckt.
**Lösung:** `ensureDialogAnnouncer(dialog)` auch in `frame()`/`openDialog()` aufrufen oder die Verzögerung nur dann verlängern, wenn die Region gerade neu angelegt wurde.

### IN-04: Undo einer Aufgabe scheitert endgültig, wenn `UPLOAD_MAX_PER_TASK` gesenkt wurde

**Datei:** `server/routes/entities.mjs:102-107`
**Problem:** Die neue Prüfung gilt auch für `tasks`. Wurde die Grenze nach dem Löschen gesenkt, lässt sich eine Aufgabe mit damals zulässig vielen Anhängen nicht mehr wiederherstellen (VALIDATION `attachments/too_many`), obwohl kein neuer Anhang hinzukommt. Das kommt selten vor, ist aber kein gewolltes Verhalten von 11-IN-01, das auf das Wiederherstellen einzelner Anhänge zielt.
**Lösung:** Für `entity === 'tasks'` nur prüfen, ob der Snapshot schon über der Grenze lag, oder die Prüfung auf `attachments` beschränken und die Ausnahme dokumentieren.

### IN-05: `ALL_BROWSERS=1` ohne `--project` startet drei Engines gegen dieselbe Server-DB

**Datei:** `playwright.server.config.js:4-11`
**Problem:** Der Kommentar verlangt genau eine Engine je Lauf, die Konfiguration erzwingt das aber nicht. `ALL_BROWSERS=1 npx playwright test -c playwright.server.config.js` lässt Edge, Firefox und WebKit gegen dieselbe DB laufen. Das macht die Tests unzuverlässig (gegenseitige Daten und Rate-Limits).
**Lösung:** Bei `ALL_BROWSERS=1` ohne `--project` abbrechen, z. B. per Prüfung von `process.argv`, oder `fullyParallel: false` und `workers: 1` setzen und die Projekte über `dependencies` hintereinander schalten.

---

_Geprüft: 2026-12-30T12:00:00Z_
_Prüfer: Claude (gsd-code-reviewer)_
_Tiefe: standard_
