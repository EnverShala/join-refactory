---
phase: 02-domain-datenschicht
fixed_at: 2026-12-22T22:00:15Z
review_path: .planning/phases/02-domain-datenschicht/02-REVIEW.md
iteration: 1
findings_in_scope: 10
fixed: 10
skipped: 0
status: all_fixed
---

# Phase 2: Bericht zur Behebung der Review-Befunde

**Behoben am:** 2026-12-22T22:00:15Z
**Quelle:** .planning/phases/02-domain-datenschicht/02-REVIEW.md
**Iteration:** 1

**Zusammenfassung:**
- Befunde im Umfang (Critical + Warning): 10
- Behoben: 10
- Übersprungen: 0

Info-Befunde (IN-01 bis IN-07) lagen außerhalb des Umfangs (`fix_scope: critical_warning`) und wurden nicht bearbeitet.

**Verifikation nach allen Fixes (auf `main`):**
- `npm run test:fast`: 220 von 220 Tests grün (Lint, Kontrast, Abhängigkeiten, Unit-Tests)
- `npx playwright test test/e2e/repository-idb.spec.js test/e2e/storage.spec.js`: 57 von 57 grün (Edge)
- Jeder Fix bekam eigene Tests. Wo die Engine-Parität zählt, liegen sie als Contract-Fall in `test/contract/cases.mjs` und laufen damit in Node (MemoryEngine) und im Browser (IndexedDB).

## Behobene Befunde

### CR-01: `seedDefaultColumns` ist nicht atomar

**Geänderte Dateien:** `src/data/repository.js`, `src/data/defaults.js`, `test/contract/cases.mjs`, `test/unit/storage.test.mjs`, `test/e2e/storage.spec.js`
**Commit:** eeefcf9
**Umsetzung:** Neue benannte Methode `Repository#seedColumns(specs)`. Sie prüft `meta.seeded` und die vorhandenen Spalten und legt alles in **einem** readwrite-Tx über `columns` und `meta` an. `seedDefaultColumns` prüft weiterhin die Titel und ruft dann diese Methode auf. Die WeakMap für die Entdopplung im selben Tab ist entfallen, weil die Engine überlappende Transaktionen serialisiert. Tests: ein Contract-Fall für parallele Aufrufe und für „vorhandene Spalte setzt nur den Merker“, ein Unit-Test für den Abbruch mitten im Tx (kein Teil-Seed, kein Merker, Wiederholung legt alle vier an) und ein E2E-Test mit zwei Repositories auf derselben DB (genau vier Spalten).

### WR-01: Ungültige IDs, IDB wirft rohe `DataError`

**Geänderte Dateien:** `src/data/repository.js`, `src/data/idb-engine.js`, `test/unit/errors-map.test.mjs`, `test/contract/cases.mjs`
**Commit:** 8e67037
**Umsetzung:** `assertId` prüft die `id` in `get`, `update`, `delete`, `moveTask` und `moveColumn`, bevor die Engine sie sieht. Eine ungültige ID ergibt `NOT_FOUND`, weil ein solcher Datensatz nicht existieren kann. Ein ungültiger `list`-Filter (`columnId` bei Tasks, `taskId` bei Anhängen) ergibt `VALIDATION`. Als zusätzliches Netz bildet `mapError` `DataError` und `DataCloneError` auf `VALIDATION` ab (mit `cause`). Ein neuer Contract-Fall deckt `undefined`, `null`, `{}`, `NaN`, Zahlen und Nicht-UUIDs ab.

### WR-02: Nach `markClosed` bleibt der `BroadcastChannel` offen

**Geänderte Dateien:** `src/data/repository.js`, `test/unit/repository-memory.test.mjs`
**Commit:** f2b0319
**Umsetzung:** `markClosed` ist jetzt idempotent und schließt den Channel. Der `onmessage`-Handler ignoriert Fremdereignisse, sobald das Repository geschlossen ist. Ein Unit-Test mit Fake-Channel prüft: Der Channel wird genau einmal geschlossen, es kommen keine Remote-Ereignisse mehr an, und `closed` feuert nur einmal.

### WR-03: Referenzprüfung für `labelIds` und `assigneeIds` fehlt

**Geänderte Dateien:** `src/data/repository.js`, `test/contract/cases.mjs`
**Commit:** 70b9d83
**Umsetzung:** `checkTaskRefs` prüft innerhalb des Tx, ob jede Label- und Kontakt-ID existiert. Das gilt für `tasks.create`, `tasks.restore` (über `#prepare`) und `tasks.update`, sofern der Patch Referenzen enthält. Task-Schreibvorgänge öffnen dafür die Stores `tasks`, `columns`, `labels` und `contacts`.
**Entscheidung:** Unbekannte IDs werden mit `NOT_FOUND` abgelehnt und nicht still herausgefiltert. Das entspricht dem bisherigen Verhalten bei `columnId` und D-09. Das hat eine Folge für Undo: Ein `restore` eines Tasks, dessen Label inzwischen gelöscht wurde, scheitert mit `NOT_FOUND`. Die Undo-Schicht in Phase 4 muss dann zuerst das Label wiederherstellen oder die Referenz entfernen.

### WR-04: `restore` ist nicht die Umkehrung von `delete`

**Geänderte Dateien:** `src/data/repository.js`, `test/contract/cases.mjs`
**Commit:** 9834c6e
**Status:** fixed: requires human verification (Designentscheidung, geänderter Rückgabewert)
**Umsetzung:** `delete` gibt jetzt einen `DeleteSnapshot` zurück: `{ entity, record, attachments, tasks, moveTasksTo }`. Darin stehen die mitgelöschten Anhänge samt Blob und die Task-Stände vor der Kaskade. Die neue Methode `restoreDeleted(snapshot)` schreibt alles in **einem** Tx zurück:
- **tasks:** Task und Anhänge kommen zurück, die Blobs sind byte-identisch.
- **contacts/labels:** Die Zuweisung wird an der alten Position wieder eingefügt. Übersprungen werden Tasks, die inzwischen gelöscht sind, die ID schon enthalten oder das Limit erreicht haben.
- **columns:** Tasks, die noch in der `moveTasksTo`-Spalte liegen, kehren mit ihrem alten `order` zurück. Inzwischen weiterbewegte Tasks bleiben, wo sie sind.

`restore(record)` bleibt unverändert für den Import (Phase 7).
**Entscheidung:** Statt „verzögertes Löschen in Phase 4“ nur zu dokumentieren, wurde das vollständige Undo umgesetzt. Es ist die sicherste Option, weil sonst Bilddaten unwiederbringlich verloren gehen. Der Rückgabewert von `delete` ist damit eine Breaking Change gegenüber dem bisherigen Datensatz. Bisher gab es keine Aufrufer außerhalb der Tests. Ein späteres `HttpRepository` muss das Snapshot-Format nachbilden oder ein serverseitiges Undo anbieten. Bitte prüfen, ob diese API-Form für Phase 4 passt.

### WR-05: Migration v1 liest das lebende `STORE_DEFS`

**Geänderte Dateien:** `src/data/migrations.js`, `test/unit/errors-map.test.mjs`
**Commit:** ec63b4b
**Umsetzung:** `v1` nutzt eine eingefrorene Kopie `V1_STORES` und kommt ohne das stille `continue` aus, weil v1 nur bei `oldVersion 0` läuft. Ein neuer Unit-Test spielt alle Migrationsschritte gegen eine protokollierende IDB-Attrappe ab und prüft, dass das Ergebnis `STORE_DEFS` entspricht. Damit fällt ein künftiger Schema-Ausbau ohne eigenen Migrationsschritt sofort auf.

### WR-06: `ORDER_RE` ist lockerer als die Validierung im Fractional Index

**Geänderte Dateien:** `src/data/fractional-index.js`, `src/data/schema.js`, `test/unit/schema.test.mjs`, `test/unit/fractional-index.test.mjs`, `test/contract/cases.mjs`
**Commit:** 010586e
**Umsetzung:** `fractional-index.js` exportiert `isValidKey` mit derselben Prüfung wie `keyBetween`. `validateRecord` lehnt Schlüssel wie `'0'`, `'A'`, `'b'`, `'a10'` und den kleinsten Schlüssel zusätzlich zu `ORDER_RE` mit `{ field: 'order', code: 'invalid' }` ab. Ein Contract-Fall zeigt: Ein `restore` mit ungültigem `order` meldet `VALIDATION`, und `tasks.create` funktioniert danach weiter.

### WR-07: Der Storage-Toast wird nicht entdoppelt

**Geänderte Dateien:** `src/app/storage-notice.js`, `test/e2e/storage.spec.js`
**Commit:** cbc1578
**Umsetzung:** `reportStorageError` zeigt einen Hinweis nur, wenn noch kein Toast mit demselben Text offen ist (`toastOnce`).
**Entscheidung:** Die Prüfung fragt das DOM ab und nutzt keinen Merker. Toasts verschwinden auf mehreren Wegen (Schließen-Knopf, Aktion, Timeout, Verdrängung über `MAX_TOASTS`), und `src/ui/toast.js` meldet das Schließen nicht zurück. So bleibt `toast.js` unverändert. Ein E2E-Test prüft: Drei gleiche `closed`-Fehler und zwei Quota-Fehler ergeben zwei Toasts, und nach dem Schließen erscheint der Hinweis wieder.

### WR-08: Doppelte Subtask-IDs werden akzeptiert, injizierte `uuid` wird ignoriert

**Geänderte Dateien:** `src/data/schema.js`, `src/data/repository.js`, `test/unit/schema.test.mjs`, `test/unit/repository-memory.test.mjs`, `test/contract/cases.mjs`
**Commit:** 387e89f
**Umsetzung:** `subtaskList` merkt sich die IDs in einem `Set` und meldet Duplikate als `subtasks/duplicate`. Die ID-Quelle wird durch `run`, `checkField` und `subtaskList` gereicht. `normalizeCreate`, `normalizePatch` und `validateRecord` nehmen `{ uuid }` entgegen, und das Repository übergibt überall seine injizierte `uuid`. Tests decken Duplikate bei create und update ab (Contract) sowie deterministische IDs mit injizierter `uuid` (Unit).

### WR-09: `Repository.write`, `now` und `uuid` sind öffentlich

**Geänderte Dateien:** `src/data/repository.js`, `test/unit/repository-memory.test.mjs`
**Commit:** 1bb3510
**Umsetzung:** `write` heißt jetzt `#write`, und der überflüssige Wrapper ist entfallen. Die öffentlichen Getter `now` und `uuid` sind entfernt. Der einzige Sonderfall, der Seed, läuft über die benannte Methode `seedColumns` aus CR-01. Ein Unit-Test stellt sicher, dass `write`, `now` und `uuid` nicht mehr am Repository hängen.

## Hinweise

- **Arbeitsweise:** Alle Fixes entstanden in einem isolierten Git-Worktree und wurden per Fast-Forward auf `main` übernommen. Nichts wurde gepusht, und kein Commit nutzte `--no-verify`.
- **Umgebung:** Im Worktree, dessen Pfad ein Leerzeichen enthält, schlug der Unit-Test `public/ enthält nur WOFF2-Schriften` fehl. Ursache ist ein URL-kodierter Pfad in `test/unit/assets.test.mjs`, nicht diese Fixes. Im Hauptverzeichnis ist der Test grün.
- **Bitte manuell prüfen:** WR-04 (neue Form von `delete` und `restoreDeleted`) und die Ablehnungsstrategie aus WR-03 (`NOT_FOUND` statt stillem Filtern), bevor Phase 4 darauf aufbaut.

---

_Behoben: 2026-12-22T22:00:15Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
