---
phase: 14-h-rtung-und-abnahme
reviewed: 2026-12-30T14:00:00Z
depth: standard
iteration: 2
files_reviewed: 106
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
  - server/migrations/0011_account_name_sync.sql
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
  warning: 0
  info: 4
  total: 4
status: issues_found
---

# Phase 14: Code-Review-Bericht (Iteration 2)

**Geprüft:** 2026-12-30T14:00:00Z
**Tiefe:** standard
**Geprüfte Dateien:** 106
**Status:** issues_found (nur Info)

## Zusammenfassung

Geprüft wurde erneut der gesamte Phasenumfang (`git diff be3c715..HEAD`). Schwerpunkt waren die drei Fix-Commits aus Iteration 1 (90ae55e, 88c40d5, ff6e114). Danach folgte ein zweiter Durchgang über den übrigen Produktivcode: Server-Routen, PgEngine-Sammel-Insert, Aufräumjob, 500er-Log, Kontakt-Konflikte, Import-Dialog, Sync und Sync-Status, Task-Dialog mit Öffnungs-Token, Announcer, `busy.js`, Rechtstexte und Hosting-Doku. Testcode habe ich nur auf Zuverlässigkeit überflogen. Server und Tests wurden nicht gestartet.

**Bewertung der Fixes:**

- **WR-01 (Feed-Reset am Boden), korrekt.** `server/routes/changes.mjs:53-58` liest `floor` aus `change_log_floor` und setzt nur noch bei `since > cursor || since < floor` zurück. Gelöscht wird ausschließlich in `purgeChangeLog` (`server/db/purge.mjs:32-33`). Dort passiert das in derselben Tx wie `update change_log_floor set seq = greatest(seq, maxSeq)`. Einen anderen Pfad, der `change_log` löscht, gibt es nicht (geprüft per Grep über `server/`). Damit ist der Boden ein genaues Kriterium: Einem Client mit `since >= floor` fehlt keine Zeile, einem mit `since < floor` schon. Die Tabelle hat per Constraint genau eine Zeile (`0010_hardening.sql:39-43`), deshalb wird `floor` nie `null`. Der Snapshot-Cursor (`entities.mjs:122`) nutzt denselben Boden. Der Kommentar in `purge.mjs:20-22` ist korrigiert. Die neuen Tests decken eine Lücke in einer frischen DB und eine Lücke nach dem Aufräumen ab, jeweils mit Cursor auf dem Boden und darunter.
- **WR-02 (Migration 0011), korrekt.** Die neue Migration statt einer Änderung an 0010 ist richtig, weil der Runner Prüfsummen vergleicht. Das Update in `0011_account_name_sync.sql:9-14` hält den Check `char_length(name) between 1 and 60` aus `0005_auth.sql:7` ein. Für Konten, deren Namen ohnehin übereinstimmen, ist es wirkungslos, und bei einem zweiten Lauf ist es idempotent. Dass es jede Abweichung zwischen Konto und verknüpftem Kontakt angleicht und nicht nur die Kürzungen aus 0010, entspricht der Invariante D-05.
- **WR-03 (lokaler Kontomodus), korrekt.** `src/app/contacts/controller.js:348-352` übernimmt `renamed.name` in dasselbe `account`-Objekt, das `renderShell` hält (`boot-page.js:146`, `pages/contacts.js:12`), und löst `accountchange` aus (`shell.js:53`). Für Gäste liefert `renameCurrent` den Gastnamen. Die Kopfzeile zeigt dort wegen `isGuest` ohnehin „Gast“, eine Regression gibt es also nicht.

**Zweiter Durchgang:** Neue Blocker oder Warnungen habe ich nicht gefunden. Von den Info-Befunden aus Iteration 1 gelten IN-01, IN-02 und IN-04 unverändert. IN-05 gilt in eingeschränkter Form und ist unten neu formuliert. **IN-03 entfällt.** `frame()` im Task-Dialog ruft `reattachToastRegion` auf (`src/task/dialog.js:98`), und das legt die Dialog-Region jetzt unbedingt an (`src/ui/toast.js:126`). Beim Öffnen eines modalen Dialogs legt sie der MutationObserver an (`toast.js:135-141` über `ensureRegion`, Zeile 115). Der in IN-03 beschriebene Fall, dass eine Region erst beim `announce()` entsteht, kommt damit praktisch nicht mehr vor. Die in D-25 akzeptierten Punkte (11-IN-06, 12-IN-05, 13-IN-12) sind nicht gemeldet.

## Info

### IN-01: `exceedsImportLimits` meldet jeden Parse-Fehler als „zu groß“

**Datei:** `src/data/export.js:137-145`, `src/app/export-download.js:58-59`
**Problem:** Der Probelauf fängt mit `catch {}` alle Fehler ab. Dazu gehören `ImportError('invalid')` für einzelne Datensätze und echte Programmfehler wie ein TypeError. In allen diesen Fällen erscheint der Toast `data.export.readyTooLarge`, der von überschrittenen Grenzen spricht, „zum Beispiel 50 MB“. Das führt in die Irre, wenn in Wahrheit ein Altdatensatz die Validierung nicht besteht.
**Lösung:** Nur `ImportError` als „nicht wieder einlesbar“ werten und andere Fehler loggen oder weiterwerfen. Für `invalid` bei Bedarf einen eigenen Text verwenden:
```js
} catch (err) {
  if (!(err instanceof ImportError)) console.error(err);
  return true;
}
```

### IN-02: Konflikt `linked` bei einer Neuanlage über `createOnce` läuft ins Leere

**Datei:** `src/app/contacts/save-conflict.js:31-39`
**Problem:** Der Zweig sucht den Kontakt nur über `ctx.editingId`. Wenn `createOnce` eine schon angekommene Anlage als PATCH nachzieht, ist `editingId === null` und `pendingId` gesetzt. Der Kontakt wird dann nicht gefunden. Die Meldung erscheint zwar, aber E-Mail-Feld und Sperre bleiben unverändert, und erneutes Speichern führt wieder in denselben Konflikt. Die Zweige `version`, `reapply` und `loadCurrent` verwenden dagegen schon `editingId ?? pendingId`.
**Lösung:** `ctx.contacts.find((c) => c.id === (ctx.editingId ?? ctx.pendingId))`.

### IN-04: Undo einer Aufgabe scheitert endgültig, wenn `UPLOAD_MAX_PER_TASK` gesenkt wurde

**Datei:** `server/routes/entities.mjs:102-107`
**Problem:** Die Prüfung gilt auch für `entity === 'tasks'`. Wurde die Grenze nach dem Löschen gesenkt, lässt sich eine Aufgabe mit damals zulässig vielen Anhängen nicht mehr wiederherstellen (VALIDATION `attachments/too_many`), obwohl kein neuer Anhang hinzukommt. Das ist selten, aber nicht das Ziel von 11-IN-01, das auf das Wiederherstellen einzelner Anhänge zielt.
**Lösung:** Die Prüfung auf `entity === 'attachments'` beschränken oder für Tasks nur dann werfen, wenn der Snapshot selbst schon über der aktuellen Grenze lag. Die Ausnahme dokumentieren.

### IN-05: Kommentar verlangt eine Engine je Lauf, die Konfiguration erzwingt das nicht

**Datei:** `playwright.server.config.js:3-10`
**Problem:** Laut Kommentar läuft je Lauf genau eine Engine (`--project`), weil sich alle Engines eine Server-DB teilen. `ALL_BROWSERS=1 npx playwright test -c playwright.server.config.js` ohne `--project` startet trotzdem alle drei Projekte. Wegen `workers: 1` laufen sie zwar nacheinander, aber gegen dieselbe, zwischen den Projekten nicht zurückgesetzte Wegwerf-DB. Bleibt Zustand aus dem Edge-Lauf liegen (Konten, Board-Inhalt, Import-Merker), kann das die folgenden Engines verfälschen.
**Lösung:** Bei `ALL_BROWSERS=1` ohne `--project` abbrechen, zum Beispiel über eine Prüfung von `process.argv`. Alternativ den Kommentar an das tatsächliche Verhalten anpassen und belegen, dass die Specs nicht vom DB-Zustand abhängen.

---

_Geprüft: 2026-12-30T14:00:00Z_
_Prüfer: Claude (gsd-code-reviewer)_
_Tiefe: standard_
