---
phase: 02-domain-datenschicht
reviewed: 2026-12-22T12:00:00Z
depth: standard
files_reviewed: 20
files_reviewed_list:
  - src/app/storage-notice.js
  - src/data/defaults.js
  - src/data/errors.js
  - src/data/fractional-index.js
  - src/data/idb-engine.js
  - src/data/index.js
  - src/data/memory-engine.js
  - src/data/migrations.js
  - src/data/repository.js
  - src/data/schema.js
  - src/data/storage.js
  - src/main.js
  - src/i18n/de.js
  - src/i18n/en.js
  - eslint.config.js
  - test/contract/assert.mjs
  - test/contract/browser-runner.mjs
  - test/contract/cases.mjs
  - test/e2e/repository-idb.spec.js
  - test/e2e/storage.spec.js
findings:
  critical: 1
  warning: 9
  info: 7
  total: 17
status: issues_found
---

# Phase 2: Code-Review-Bericht

**Geprüft:** 2026-12-22
**Tiefe:** standard
**Geprüfte Dateien:** 20 (dazu die Unit-Tests unter `test/unit/` nur oberflächlich)
**Status:** issues_found

## Zusammenfassung

Die Datenschicht ist insgesamt sauber gebaut. Der Fractional Index entspricht Zeile für Zeile der Referenz von rocicorp. Transaktionen werden erst bei `complete` aufgelöst, Ereignisse erst nach dem Commit gefeuert, und die Fehler werden auf typisierte Codes abgebildet. Die i18n-Schlüsselmengen in DE und EN sind identisch.

Einen Blocker gibt es trotzdem: Der Seed der Standardspalten ist nicht atomar. Bricht er ab oder laufen zwei Tabs gleichzeitig, bleibt dauerhaft ein falscher Zustand zurück. Die Warnungen betreffen vor allem drei Dinge:

- Die Engines verhalten sich bei ungültigen IDs unterschiedlich (rohe `DOMException` statt `code`).
- Nach `markClosed` bleibt der `BroadcastChannel` offen und lässt sich nicht mehr schließen.
- Die im Plan zugesagte Referenzprüfung für `labelIds` und `assigneeIds` fehlt.

## Critical Issues

### CR-01: `seedDefaultColumns` ist nicht atomar: Teil-Seed und doppelte Spalten bleiben dauerhaft

**Datei:** `src/data/defaults.js:19-29`
**Problem:** Der Seed läuft über mindestens sechs getrennte Transaktionen: `meta.get`, `columns.list`, viermal `columns.create` und `meta.set`. Das führt zu zwei Fehlern:
1. **Abbruch mittendrin.** Wenn z. B. nach der zweiten Spalte ein `QuotaError` kommt, der Tab geschlossen oder neu geladen wird oder ein `versionchange` eintritt, sind nur ein bis drei Spalten angelegt und `meta.seeded` fehlt. Beim nächsten Start greift Zeile 21 (`columns.list().length > 0`) und setzt `seeded: { skipped: true }`. Das Konto hat dann für immer ein unvollständiges Board ohne Erledigt-Spalte (`isDone`), und nichts repariert das.
2. **Zwei Tabs.** Die `running`-WeakMap entdoppelt nur innerhalb eines Tabs pro Repository-Instanz. Öffnen zwei Tabs gleichzeitig ein neues Konto, sehen beide `seeded === undefined` und eine leere Spaltenliste und legen je vier Spalten an. Es entstehen acht Spalten, darunter zwei Erledigt-Spalten.

**Fix:** Den ganzen Seed in **eine** readwrite-Transaktion über `columns` und `meta` legen. Prüfung und Schreiben laufen dann atomar, IDB serialisiert überlappende readwrite-Transaktionen auch tabübergreifend, und bei einem Abbruch wird alles zurückgerollt:
```js
return repo.write(['columns', 'meta'], async (s) => {
  if (await s.meta.get('seeded')) return [];
  const existing = await s.columns.getAllByIndex('byOrder');
  const at = repo.now();
  if (existing.length > 0) { await s.meta.put({ key: 'seeded', value: { at, skipped: true } }); return []; }
  const keys = keysBetween(null, null, 4);
  const created = titles.map((title, i) => ({
    ...normalizeCreate('columns', { title, isDone: i === 3 }),
    id: repo.uuid(), order: keys[i], version: 1, createdAt: at, updatedAt: at,
  }));
  for (const c of created) await s.columns.put(c);
  await s.meta.put({ key: 'seeded', value: { at } });
  return created;
}, (created) => created.map((c) => ({ entity: 'columns', op: 'create', id: c.id })));
```

## Warnings

### WR-01: Ungültige IDs: Die IDB-Engine wirft eine rohe `DataError`, die Memory-Engine `NOT_FOUND`

**Datei:** `src/data/idb-engine.js:9-24, 113-123`; `src/data/repository.js:257, 276-279, 288-299`
**Problem:** `get`, `update`, `delete` und `moveTask(id)` prüfen die `id` nicht mit `isUuid`. Bei `undefined`, `null`, Objekten oder `NaN` wirft `store.get(key)` in IndexedDB synchron eine `DataError`. Dasselbe gilt für `list({ columnId: null })` wegen `IDBKeyRange.bound([null], …)`. `mapError` kennt weder `DataError` noch `DataCloneError` und gibt die rohe `DOMException` weiter (deren `code` ist numerisch `0`). Die MemoryEngine liefert in denselben Fällen `NOT_FOUND` bzw. `[]`. Damit verletzt die Schicht den Vertrag „Unterscheidung per `code`“ (D-09) und die Engine-Parität (D-13). Die Contract-Suite enthält dafür keinen Fall, deshalb fällt es nicht auf.
**Fix:** IDs zentral im Repository prüfen, bevor die Engine sie sieht, und zusätzlich in `mapError` als Netz abfangen:
```js
const assertId = (entity, id) => { if (!isUuid(id)) throw new NotFoundError(entity, String(id)); };
// in get/update/delete/moveTask/moveColumn am Anfang aufrufen; list: filter.columnId/taskId per isUuid prüfen
// mapError: if (name === 'DataError' || name === 'DataCloneError') return new ValidationError([{ field: '_', code: 'invalid' }]);
```
Außerdem einen Contract-Fall `repo.tasks.get(undefined)` und `repo.tasks.list({ columnId: null })` aufnehmen.

### WR-02: Nach `markClosed` bleibt der `BroadcastChannel` offen, und `close()` wird zum No-op

**Datei:** `src/data/repository.js:85-96`
**Problem:** `markClosed` setzt `#closed = true`, schließt aber den Channel nicht. Ein späteres `repo.close()` bricht in Zeile 86 sofort ab (`if (this.#closed) return;`), deshalb lässt sich der Channel **nie** mehr schließen. Der geschlossene Repository-Zustand empfängt weiter Fremdereignisse (`onmessage`, Zeile 62) und feuert `change` mit `remote: true`. Listener (ab Phase 4) laden dann nach, bekommen `STORAGE_UNAVAILABLE('closed')`, und über `installStorageNotice` erscheint pro Fremdereignis ein eigener Toast mit Aktion. Solche Toasts schließen nie automatisch, sie stapeln sich also (siehe WR-07).
**Fix:**
```js
markClosed(reason) {
  if (this.#closed) return;
  this.#closed = true;
  try { this.#channel?.close(); } catch { /* bereits zu */ }
  this.dispatchEvent(new CustomEvent('closed', { detail: { reason } }));
}
```
Im `onmessage`-Handler zusätzlich `if (this.#closed) return;` prüfen.

### WR-03: Die Referenzprüfung für `labelIds` und `assigneeIds` fehlt (Plan T-02-09 nicht umgesetzt)

**Datei:** `src/data/repository.js:137-146, 276-286, 331-338`
**Problem:** Laut Plan 02-02 (T-02-09) werden Referenzen bei `create` und `restore` auf Existenz geprüft. `#prepare` prüft aber nur `columnId` und `taskId`. `labelIds` und `assigneeIds` werden bei `create`, `update` und `restore` ungeprüft übernommen. Das betrifft konkret:
- **Mehrere Tabs:** Tab A löscht Kontakt K (die Kaskade entfernt K aus allen Tasks). Tab B hat ein Formular „Neue Aufgabe“ offen, in dem K noch zur Auswahl stand, und speichert danach mit `assigneeIds: [K]`. Das `create` gelingt, die Referenz ist dauerhaft verwaist. Ein `update` mit veraltetem Stand fängt die Versionsprüfung ab, weil die Kaskade die Version erhöht. `create`, `restore` und ein `update` mit frisch gelesener Version, das eine fremde ID hinzufügt, sind dagegen ungeschützt.
- **Undo:** `restore` eines Tasks, dessen Label inzwischen gelöscht wurde, schreibt die tote Label-ID zurück.

**Fix:** In `#prepare` (und in `update`, sobald `changes.labelIds` oder `changes.assigneeIds` gesetzt sind) die Stores `labels` und `contacts` in den Tx aufnehmen und unbekannte IDs entweder mit `NotFoundError` ablehnen oder still herausfiltern:
```js
for (const [field, store] of [['labelIds', 'labels'], ['assigneeIds', 'contacts']]) {
  for (const ref of rec[field] ?? []) if (!(await s[store].get(ref))) throw new NotFoundError(store, ref);
}
```

### WR-04: `restore` ist nicht die Umkehrung von `delete`: Anhänge und Kaskaden gehen beim Undo verloren

**Datei:** `src/data/repository.js:288-329`
**Problem:** `tasks.delete` löscht alle Anhänge mit (Zeilen 301-305), gibt aber nur den Task-Datensatz zurück (`return cur`). Der Aufrufer bekommt die Anhang-IDs nur über Ereignisse, die Blobs selbst sind nach dem Commit weg. Ein Undo per `restore(task)` (Plan 02-02: „Undo in Phase 4“) kann die Anhänge deshalb nicht wiederherstellen, und die Bilddaten sind verloren. Dasselbe gilt für `contacts.delete` und `labels.delete` (Zuweisungen in Tasks werden nicht zurückgesetzt) sowie für `columns.delete` mit `moveTasksTo` (Tasks bleiben in der Zielspalte). Die Research-Notiz („Anhänge müssten dann mitgesichert werden“) wurde nicht umgesetzt.
**Fix:** `delete` gibt einen vollständigen Snapshot zurück, z. B. `{ record: cur, cascade: { attachments: [...], tasks: [...vorher] } }`, und ein `restore` für diesen Snapshot schreibt alles in **einer** Transaktion zurück. Alternativ in Phase 4 verzögertes Löschen festlegen und das hier dokumentieren.

### WR-05: Migration v1 liest das lebende `STORE_DEFS`: Ein späterer Schema-Ausbau verändert v1 rückwirkend

**Datei:** `src/data/migrations.js:9-17`
**Problem:** Die Regel im Dateikopf lautet „Neue Schritte werden nur angehängt, nie verändert“. `v1` iteriert aber über das aktuelle `STORE_DEFS`. Bekommt `STORE_DEFS` später einen Index oder Store (z. B. `byDue`) und zusätzlich einen Schritt `v2`, der ihn anlegt, dann erzeugt bei neuen Datenbanken schon `v1` den Index, und `v2` scheitert mit `ConstraintError` (Index existiert bereits). Bestehende Datenbanken laufen dagegen sauber, die beiden Pfade divergieren also. Durch das „idempotente“ `continue` fehlen in einem bereits vorhandenen Store außerdem neue Indizes stillschweigend.
**Fix:** In `v1` eine eingefrorene Kopie der v1-Definition verwenden:
```js
const V1_STORES = Object.freeze({ tasks: { keyPath: 'id', indexes: [{ name: 'byColumn', keyPath: ['columnId', 'order'] }] }, /* ... */ });
function v1(db) { for (const [name, def] of Object.entries(V1_STORES)) { /* ... */ } }
```
Zusätzlich einen Unit-Test schreiben, der prüft, dass die Summe aller Migrationsschritte `STORE_DEFS` ergibt.

### WR-06: `ORDER_RE` ist lockerer als die Validierung im Fractional Index: `create` scheitert mit generischem `Error`

**Datei:** `src/data/schema.js:42, 274-278`; `src/data/repository.js:140, 142, 318-319`
**Problem:** `validateRecord` akzeptiert jeden Base62-String mit 1 bis 64 Zeichen als `order`, z. B. `'0'`, `'A'`, `'a10'` oder `'b'`. `keyBetween` lehnt diese Werte ab (ungültiger Kopf, zu kurzer Ganzzahlteil, abschließende `0`) und wirft einen einfachen `Error`. `#place` fängt das ab und nummeriert neu. `#prepare` (Anhängen am Ende bei `create`) und `columns.delete({ moveTasksTo })` fangen es nicht ab. Ein einziger per `restore` (Import in Phase 7) eingespielter Datensatz mit einem solchen `order` am Spaltenende blockiert damit jedes weitere `tasks.create` in dieser Spalte, und zwar mit einem Fehler ohne `code`.
**Fix:** In `validateRecord` dieselbe Prüfung wie im Fractional Index verwenden. Dazu `validate` aus `fractional-index.js` exportieren und in `try/catch` aufrufen, dann `{ field: 'order', code: 'invalid' }` melden. Alternativ in `#prepare` bei einem Fehler auf Neu-Nummerierung zurückfallen.

### WR-07: Der Storage-Toast wird nicht entdoppelt, Toasts mit Aktion stapeln sich endlos

**Datei:** `src/app/storage-notice.js:13-38`
**Problem:** Jede unbehandelte Ablehnung mit `STORAGE_UNAVAILABLE`/`closed` oder `version-downgrade` erzeugt einen neuen Toast mit „Neu laden“-Aktion. Laut CONTEXT schließen Toasts mit Aktion nie automatisch. Nach einem `versionchange` reicht eine Handvoll fehlschlagender Lese- oder Schreibaufrufe (Polling, mehrere Listener, siehe WR-02), und der Bildschirm füllt sich mit gleichen Toasts. Das ist auch ein Problem für die Barrierefreiheit: Jede Meldung wird erneut angesagt.
**Fix:** Pro `reason` höchstens einen offenen Toast zulassen, z. B. ein `Set` der aktiven Gründe, das beim Schließen geleert wird, oder ein Merker `shown` für Gründe, die ein Neuladen erfordern.

### WR-08: Doppelte Subtask-IDs werden akzeptiert, und neue Subtask-IDs ignorieren die injizierte `uuid`

**Datei:** `src/data/schema.js:117-132, 295-299`
**Problem:** `subtaskList` prüft nicht, ob die IDs eindeutig sind. `[{id: X, title: 'a'}, {id: X, title: 'b'}]` wird gespeichert, und eine UI, die nach `id` umschaltet oder per `id` als Schlüssel rendert, ändert dann den falschen Eintrag. Außerdem erzeugt `subtaskList` fehlende IDs mit `createId()` statt mit der an das Repository übergebenen `uuid`. `normalizeCreate` nimmt `uuid` zwar entgegen, verwirft sie aber per `void uuid`. Das widerspricht dem Zweck der Injektion (deterministische Tests, später Server-IDs).
**Fix:** In `subtaskList` ein `Set` der IDs führen und bei Duplikaten `{ ok: false, code: 'duplicate' }` zurückgeben. `uuid` durch `run`, `checkField` und `subtaskList` reichen und auch in `normalizePatch` und `validateRecord` aus dem Repository mitgeben.

### WR-09: `Repository.write`, `now` und `uuid` sind öffentlich und umgehen Validierung und Referenzprüfung

**Datei:** `src/data/repository.js:98-130`
**Problem:** `write(storeNames, fn, toEvents)` ist eine öffentliche Methode, die jeden beliebigen Datensatz ohne `validateRecord`, ohne Versionslogik und ohne Referenzprüfung in jeden Store schreiben kann. Gedacht ist sie für „Erweiterungen (Plan 03)“, die alle in derselben Klasse liegen. Damit ist der Kern-Invariant aus D-08 (Validierung im Repository) nur noch eine Konvention. Spätestens beim Tausch gegen `HttpRepository` (v2) gibt es dafür kein Gegenstück, und Aufrufer, die `write` nutzen, brechen.
**Fix:** `write` privat machen (`#write` gibt es schon) und benötigte Sonderfälle wie den Seed (CR-01) als benannte Methoden im Repository anbieten. Wenn ein Hook nötig bleibt, ihn per Symbol oder Modul-intern exportiertem Schlüssel verstecken und in der JSDoc mit `@internal` markieren.

## Info

### IN-01: Fremdereignisse werden nicht gegen die bekannten Entitäten und Operationen geprüft

**Datei:** `src/data/repository.js:62-67`
**Problem:** `onmessage` prüft nur, ob `entity`, `op` und `id` Strings sind. Beliebige Werte wie `entity: 'meta'` oder `op: 'drop'` werden als `change` weitergereicht. Die Quelle ist zwar dieselbe Origin, aber eine Allowlist (`ENTITIES`, Ops-Liste) kostet nichts und schützt die Listener ab Phase 4.
**Fix:** `if (!ENTITIES.includes(m.entity) || !OPS.includes(m.op) || !isUuid(m.id)) return;`

### IN-02: Umständlicher Store-Ausdruck in `list` und überflüssiger `#write`-Wrapper

**Datei:** `src/data/repository.js:130, 249`
**Problem:** `['tasks', 'columns', 'labels', 'contacts', 'attachments'].filter((n) => n === entity)` ist gleichbedeutend mit `[entity]`. `#write` reicht nur an `write` weiter. Die Store-Auswahl in `create`, `restore` und `delete` ist außerdem dreimal per verschachteltem Ternary dupliziert (Zeilen 268, 294-296, 333).
**Fix:** `[entity]` verwenden und eine Tabelle `TX_STORES = { create: {...}, delete: {...} }` anlegen.

### IN-03: `moveTask` mit `afterId`/`beforeId` gleich der eigenen ID liefert `CONFLICT` statt `VALIDATION`

**Datei:** `src/data/repository.js:206-209, 219-226`
**Problem:** Die eigene Karte ist aus `siblings` herausgefiltert, deshalb meldet der Aufruf `CONFLICT/neighbor`. Das ist ein Aufruffehler und kein Konflikt. Ein Retry-Mechanismus, der bei `CONFLICT` neu lädt und wiederholt, würde in einer Schleife hängen.
**Fix:** In `#checkMoveArgs` die `id` mitgeben und `beforeId === id || afterId === id` als `ValidationError` melden.

### IN-04: Spaltentitel aus dem Seed werden als übersetzter Text gespeichert

**Datei:** `src/data/defaults.js:26`
**Problem:** Die CONTEXT-Vorgabe lautet „Namen über i18n-Schlüssel beim Seed setzen, nicht hart in der DB“. Die Umsetzung speichert das bereits übersetzte `t('column.default.*')`. Ein Sprachwechsel lässt die Standardspalten deshalb in der Seed-Sprache stehen. Das ist vertretbar, wenn es so gewollt ist, sollte dann aber festgehalten werden.
**Fix:** Entweder als Entscheidung dokumentieren oder optional `titleKey` speichern und beim Rendern bevorzugen, solange der Titel nicht umbenannt wurde.

### IN-05: `installStorageNotice` ignoriert ab dem zweiten Aufruf das `target`, `reload` nutzt das globale `location`

**Datei:** `src/app/storage-notice.js:22, 29-38`
**Problem:** Der modulweite Merker `installed` verhindert eine zweite Installation auf einem anderen `target`, und `location.reload()` nutzt das globale Objekt statt `target.location`. Das ist nur für Tests relevant.
**Fix:** Pro `target` merken (z. B. per `WeakSet`) und `target.location.reload()` verwenden.

### IN-06: Erkennung der Blob-Fälle in den E2E-Tests per `run.toString()`-Regex ist fragil

**Datei:** `test/e2e/repository-idb.spec.js:33`
**Problem:** `/attachments\./.test(c.run.toString())` hängt vom Quelltext ab. Ein Helfer wie `att(repo)` oder eine Umbenennung lässt WebKit-Blob-Fälle unbemerkt laufen oder überspringt fälschlich Fälle ohne Blobs.
**Fix:** Den Fällen in `cases.mjs` ein explizites Flag `needsBlob: true` geben und darauf prüfen.

### IN-07: CDP-Quota-Test mit hart codierter Origin, E2E-Repos ohne Aufräumen

**Datei:** `test/e2e/storage.spec.js:85, 17-23, 47-51`
**Problem:** `origin: 'http://127.0.0.1:4173'` dupliziert die `baseURL` aus `playwright.config`. Ändert sich der Port, greift das Quota-Override nicht, und der Test schreibt bis zu 40 MB, bevor er rot wird. Mehrere Tests öffnen Repositories, ohne sie zu schließen oder `deleteDatabase` aufzurufen. Da jeder Test einen frischen Kontext bekommt, ist das unkritisch, aber nicht konsistent mit `browser-runner.mjs`.
**Fix:** `new URL(page.url()).origin` verwenden und `repo.close()` in den Tests aufrufen.

---

_Geprüft: 2026-12-22T12:00:00Z_
_Prüfer: Claude (gsd-code-reviewer)_
_Tiefe: standard_
