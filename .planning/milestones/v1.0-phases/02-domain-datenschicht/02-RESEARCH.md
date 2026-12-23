# Phase 2: Domain & Datenschicht - Research

**Researched:** 2026-12-22
**Domain:** Async, intent-basierte Repository-Schicht über IndexedDB (Vanilla JS, null Runtime-Abhängigkeiten), Fractional Index, optimistische Versionen, Blob-Anhänge, Schema-Migration, geteilte Contract-Tests (node:test + Playwright)
**Confidence:** MEDIUM-HIGH (IDB-Spezifikation, Fractional-Index-Algorithmus und Teststrategie HIGH, lokal verifiziert bzw. aus Primärquellen; WebKit-Eigenheiten und Quota-Verhalten pro Engine MEDIUM)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Datenmodell und Stores**
- **D-01:** Subtasks liegen eingebettet im Task (`subtasks: [{id, title, done}]`). Anhänge stehen als Blob in einem eigenen Store `attachments` (Metadaten im Task: `attachmentIds`, oder Index über `taskId`).
- **D-02:** Stores: `tasks`, `columns`, `labels`, `contacts`, `attachments`, `meta` (Schema-Version, Einstellungen pro Konto). Konten und Session liegen in einer separaten Konto-DB (siehe D-05).
- **D-03:** IDs per `crypto.randomUUID()`. Reihenfolge per Fractional Index (eigene Implementierung, ca. 50 Zeilen, String-Schlüssel, Base62), mit Feld `order` an Tasks und Spalten.
- **D-04:** Jeder Datensatz trägt `version` (Integer, beginnend bei 1) sowie `createdAt` und `updatedAt` (ISO). Ein Update mit veralteter `version` wirft `ConflictError`. Das bereitet die optimistische Nebenläufigkeit für v2 vor.

**Isolation und Mehr-Tab-Betrieb**
- **D-05:** Jedes Konto hat eine eigene IndexedDB (`join-<accountId>`), auch der Gast (`join-guest`). Eine kleine Konto-Registry-DB (`join-accounts`) hält die Konten. Das ermöglicht sauberes Löschen nach DSGVO per `deleteDatabase`. Phase 2 liefert die Fabrik `openRepository(accountId)`. Die Konto-Registry folgt in Phase 3, darf hier aber vorbereitet werden.
- **D-06:** Änderungsereignisse: Das Repository ist ein `EventTarget` und feuert `change` mit `{entity, op, id}`. Über `BroadcastChannel('join-<accountId>')` werden die Ereignisse an andere Tabs weitergegeben (andere Tabs laden betroffene Daten neu).

**API**
- **D-07:** CRUD pro Entität (`list`, `get`, `create`, `update`, `delete`) plus Absicht-Methoden, mindestens `moveTask(id, {columnId, beforeId?, afterId?})` und `moveColumn(id, {beforeId?, afterId?})`. Den Fractional Index berechnet das Repository, nicht das UI.
- **D-08:** Validierung im Repository (Pflichtfelder, Längen, Enums wie Priorität). Fehler werfen `ValidationError` mit Feldangaben.

**Fehler**
- **D-09:** Typisierte Fehlerklassen (`extends Error`, Feld `code`): `NotFoundError`, `ConflictError`, `ValidationError`, `QuotaError`, `StorageUnavailableError` (z. B. privater Modus oder blockierte IDB).

**Speicher**
- **D-10:** `navigator.storage.persist()` wird beim ersten Schreibvorgang angefragt, einmalig pro Konto (Merker in `meta`). Ergebnis und `estimate()` gibt eine kleine API `storageStatus()` aus.
- **D-11:** Bei `QuotaExceededError` wirft das Repository einen `QuotaError`. Das UI-Bindeglied zeigt einen Toast mit verständlicher Erklärung (i18n DE/EN): was passiert ist, was man tun kann (Anhänge löschen, ab Phase 7 exportieren).

**Migration**
- **D-12:** Eine Versionsnummer in `indexedDB.open(name, VERSION)`. In `onupgradeneeded` laufen die Migrationsschritte von `oldVersion` bis `VERSION` nacheinander (Array von Funktionen). Ein Test migriert v1 → v2 mit Daten ohne Verlust (Test-Migration oder echte zweite Version).

**Tests**
- **D-13:** Eine Contract-Suite, zweimal ausgeführt: in Node (`node:test`) gegen einen `MemoryRepository` mit identischer Semantik (Versionen, Fehler, Index) und im Browser (Playwright, drei Engines) gegen `IdbRepository`. Keine neue Abhängigkeit (kein `fake-indexeddb`).
- **D-14:** Reload-Persistenz und Migration ohne Datenverlust werden per Playwright geprüft.

### Claude's Discretion
- Exakte Dateistruktur unter `src/data/` (z. B. `idb.js`, `repository.js`, `memory-repository.js`, `errors.js`, `fractional-index.js`, `migrations.js`).
- Index-Felder in den Stores, Form der JSDoc-Typen, Batch- und Transaktionshelfer.
- Wie die Contract-Suite für Browser und Node geteilt wird (gemeinsames ES-Modul mit injizierter Fabrik).

### Deferred Ideas (OUT OF SCOPE)
- `HttpRepository` und Sync gehören zu Milestone v2.
- Export/Import und das Löschen aller Daten kommen in Phase 7.

Zusätzlich aus CONTEXT.md (Specifics): Repository-Methoden spiegeln spätere REST-Ressourcen (`/tasks`, `/columns`, `/labels`, `/contacts`, `/attachments`). Standardspalten: To do, In Arbeit, Warten auf Feedback, Erledigt (`isDone`), Namen über i18n beim Seed, nicht hart in der DB. UI-SPEC übersprungen; Quota-Meldung nutzt `src/ui/toast.js`. Nicht Teil: Views, Auth-UI, Seed-Daten (Phase 3).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| DAT-01 | Alle Daten liegen lokal in IndexedDB hinter einem async Repository-Interface, das später gegen die REST-API austauschbar ist (UUIDs, Fractional-Index-Positionen, Versionen) | Abschnitte "Architecture Patterns" (Engine/Repository-Trennung, Intent-API), "Code Examples" (tx-Helper, Fractional Index, moveTask), "Validation Architecture" (Contract-Suite) |
| DAT-05 | Daten bleiben nach dem Neuladen erhalten, und die App fordert persistenten Speicher an | Pitfalls 2, 9, 10; Pattern "persist() fire-and-forget"; Playwright-Reload-Test; `storageStatus()`; Quota-Mapping |
</phase_requirements>

## Summary

Die Phase ist reine Logik plus ein dünner IDB-Adapter, ohne neue Pakete. Die wichtigste Architekturentscheidung für das Planen: **Die Repository-Logik (Validierung, Versionsprüfung, Fractional Index, Kaskaden, Ereignisse) wird genau einmal geschrieben** und läuft auf einer winzigen "Engine"-Schnittstelle (`tx(stores, mode, fn)` mit `get/put/delete/getAll/getAllByIndex`). Es gibt zwei Engines: `IdbEngine` (ca. 80 Zeilen) und `MemoryEngine` (Snapshot-Klon plus Commit/Rollback, serialisiert). `MemoryRepository` und `IdbRepository` sind dann dieselbe Klasse mit verschiedener Engine. Das erfüllt D-13 ("identische Semantik") strukturell statt nur per Test und verkleinert das Drift-Risiko stark. Die Contract-Suite wird als Liste von `{name, run(ctx)}`-Fällen ohne Imports geschrieben; Node führt sie per `node:test`, Playwright enumeriert dieselbe Liste in Node und führt jeden Fall per `page.evaluate` im Browser aus (Modul-Auslieferung über `page.route`, ohne `serve.mjs`-Allowlist zu erweitern).

Die gefährlichsten Fallstricke sind IDB-spezifisch: Transaktionen committen automatisch, sobald man auf etwas anderes als einen IDB-Request wartet; Quota-Fehler tauchen häufig erst beim Commit (`tx.onabort`) auf, nicht am Request; Promises müssen deshalb auf `tx.oncomplete` auflösen. Optimistische Versionsprüfung muss im selben readwrite-Tx wie das Schreiben laufen (dann ist sie tab-übergreifend atomar). Strings im Fractional Index werden von IDB nach UTF-16-Code-Units sortiert; die Memory-Engine darf deshalb nie `localeCompare` benutzen und muss wie IDB bei gleichem `order` nach Primärschlüssel sortieren.

Der Fractional-Index-Algorithmus (Greenspan / rocicorp, CC0) wurde als gekürzter Port (ca. 100 Zeilen mit Validierung, Base62, Standardköpfe `A-Z/a-z`) lokal implementiert und gegen die bekannten Referenzwerte der Originalbibliothek sowie einen Zufallstest mit 5000 Einfügungen geprüft; der Code steht unten und kann übernommen werden. `navigator.storage.persist()` darf nie im Schreibpfad awaited werden (Firefox zeigt einen Dialog), und Playwright kann Safari-Eviction nicht testen; getestet wird nur Marker und Form von `storageStatus()`.

**Primary recommendation:** Eine Repository-Klasse über einer `Engine`-Schnittstelle (IdbEngine + MemoryEngine), Fractional Index als eigener gekürzter CC0-Port, Contract-Suite als importfreie Fall-Liste, in Node per `node:test` und im Browser per `page.evaluate` ausgeführt; alle Schreiboperationen als genau ein readwrite-Tx mit Auflösung auf `oncomplete`.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Persistenz von Entitäten und Blobs | Browser Storage (IndexedDB) | — | Phase 2 ist rein lokal; später ersetzt Datenbank/API-Tier diesen Adapter |
| Validierung, Versionen, Fractional Index, Kaskaden | Repository (Domain-Logik, DOM-frei) | — | Muss 1:1 im späteren Backend/`HttpRepository`-Vertrag gelten; im UI wäre es nicht testbar und nicht tauschbar |
| Konfliktprüfung (optimistisch) | Repository innerhalb der Transaktion | — | Atomarität nur innerhalb des readwrite-Tx; UI-Prüfung wäre racy |
| Tab-übergreifende Änderungsbenachrichtigung | Browser (BroadcastChannel) | Repository-EventTarget | Kanal gehört zum Browser; Repository kapselt und feuert lokal `change` |
| Persistenz-Anfrage, Quota-Schätzung | Browser (Storage API) | Repository (`storageStatus()`) | Browser-API; Repository liefert nur die schmale Fassade |
| Quota-Meldung an den Nutzer | Browser/UI (`toast`, i18n) | — | UI-Bindeglied, das `QuotaError` abfängt; Repository bleibt UI-frei |
| Schema-Migration | Browser Storage (`onupgradeneeded`) | — | Nur dort möglich (versionchange-Tx) |
| Konto-Isolation (DB pro Konto) | Browser Storage | Fabrik `openRepository` | `deleteDatabase` löscht ein Konto vollständig (DSGVO, Phase 7) |

## Standard Stack

### Core

Keine neuen Pakete. Alles ist Plattform-API oder eigener Code.

| Baustein | Version | Zweck | Warum Standard |
|----------|---------|-------|----------------|
| IndexedDB (nativ) | Living Standard (alle drei Engines) | Persistenz inkl. Blobs | Projektentscheidung, kein `idb`/Dexie |
| `crypto.randomUUID()` | Baseline (nur Secure Context) | UUID v4 | Plattform; Fallback über `getRandomValues` für unsichere Kontexte |
| `structuredClone` | Baseline, Node ≥ 17 | Kopieren in MemoryEngine, Klon-Semantik wie IDB | Gleiche Klonregeln wie IDB (Blob, Date, keine Klassen/Funktionen) |
| `BroadcastChannel` | Baseline (Safari ≥ 15.4), Node-Global | Tab-übergreifende Ereignisse | Plattform |
| `navigator.storage` (`persist`, `persisted`, `estimate`) | Baseline, Secure Context | Persistenz und Quota | Plattform |
| Fractional Index (eigener Port, CC0-Algorithmus) | n/a | `order`-Schlüssel | Siehe Code Examples; Original `rocicorp/fractional-indexing` (CC0) |
| `node:test` + `node:assert` | Node 26.1.0 lokal, `engines >=24` | Memory-Contract und Unit-Tests | Bereits im Projekt |
| `@playwright/test` | 1.66.1 (bereits gepinnt) | IDB-Contract im Browser, Reload, Migration, Zwei-Tab | Bereits im Projekt |

### Supporting

| Baustein | Zweck | Wann |
|----------|-------|------|
| Eigener `assert`-Shim (ca. 25 Zeilen, `test/contract/assert.mjs`) | Assertions im Browser (kein `node:assert`) | Nur für den Browserlauf; Node nutzt `node:assert/strict` |
| CDP `Storage.overrideQuotaForOrigin` | Quota-Fehler in Chromium/Edge provozieren | Optionaler E2E-Test, nur Chromium [ASSUMED] |

### Alternatives Considered

| Statt | Alternative | Tradeoff |
|-------|-------------|----------|
| Eine Repository-Klasse über Engines | Zwei separat geschriebene Repositories (Memory + IDB) | Doppelte Logik, Drift-Risiko; nur die Tests fangen es auf. Nicht empfohlen |
| `fake-indexeddb` | — | Per D-13 und `check-deps.mjs`-Allowlist ausgeschlossen |
| `page.route` für Contract-Module | `serve.mjs`-Allowlist um `/test/contract/` erweitern | Würde Testcode im Produktions-Server ausliefern; nicht nötig |

**Installation:**
```bash
# Nichts zu installieren. Für die Browsermatrix (D-13) einmalig:
npx playwright install firefox webkit
# Aktuell gilt: playwright.config.js startet standardmäßig nur Edge (channel msedge);
# Firefox/WebKit nur mit ALL_BROWSERS=1.
```

**Version verification:** Keine neuen Pakete, daher keine Registry-Prüfung. `npx playwright install --dry-run` (2026-12-22) zeigt Firefox 162.0.1 und WebKit 27.2 als noch nicht installiert (`%LOCALAPPDATA%\ms-playwright` existiert nicht). `[VERIFIED: lokales Dry-Run]`

## Package Legitimacy Audit

Diese Phase installiert keine externen Pakete. `package.json` und die Allowlist in `tools/check-deps.mjs` bleiben unverändert. Der Fractional-Index-Algorithmus wird als Quellcode portiert (CC0), nicht als Paket installiert.

**Packages removed due to slopcheck [SLOP] verdict:** none (kein Paket)
**Packages flagged as suspicious [SUS]:** none

Hinweis: `// @ts-check` bleibt reine Editor-Hilfe. `typescript` steht nicht in der `DEV_ALLOW`-Liste von `tools/check-deps.mjs`; ein `tsc --noEmit`-Skript würde eine Allowlist-Änderung brauchen und ist nicht Teil dieser Phase.

## Architecture Patterns

### System Architecture Diagram

```
 UI (Phase 3-6)                                     Andere Tabs
   |  repo.moveTask(id,{columnId,afterId})            ^
   |  repo.update(id,{title,version})                 | BroadcastChannel('join-<accountId>')
   v                                                  |  {entity, op, id}  (nur NACH tx.oncomplete)
 openRepository(accountId) --Fabrik--> Repository(engine, {channel, clock, uuid})
                                          |
         +--------------------------------+---------------------------------+
         | pro Aufruf: validate(input) -> engine.tx(stores, 'readwrite', fn)  |
         |   fn: lesen -> Version prüfen (ConflictError) -> Order berechnen  |
         |       -> schreiben (mehrere Stores, Kaskaden) -> Ergebnis          |
         | Fehler in fn -> Tx abort -> typisierter Fehler                     |
         | Erfolg -> oncomplete -> EventTarget 'change' + Channel.postMessage |
         +----------------------+----------------------------+---------------+
                                |                            |
                         IdbEngine                      MemoryEngine
                  (indexedDB.open, Migrationen,     (Snapshot-Klon, Commit/Rollback,
                   tx.oncomplete/onabort,            Mutex-Queue, Sortierung wie IDB)
                   mapError: Quota/Unavailable)
                                |
                    IndexedDB 'join-<accountId>'
        Stores: tasks | columns | labels | contacts | attachments(Blob) | meta

 Erste Schreiboperation -> meta.persist = {requested:true} -> navigator.storage.persist() (nicht awaiten)
 QuotaError -> UI-Bindeglied -> toast(t('storage.quota...'))
```

### Recommended Project Structure
```
src/data/
├── errors.js            # RepositoryError + 5 Klassen (code, name, fields/cause)
├── fractional-index.js  # keyBetween, keysBetween (reine Funktionen)
├── schema.js            # Entitäts-Definitionen, validate/normalize (rein, DOM-frei), Enums, Limits
├── repository.js        # class Repository(engine, opts): CRUD + moveTask/moveColumn + Kaskaden + Events
├── idb-engine.js        # openIdb(name, {migrations}), IdbEngine, tx-Helfer, mapError
├── memory-engine.js     # MemoryEngine (gleiche Engine-Schnittstelle)
├── migrations.js        # MIGRATIONS = [v1, ...], jeder Schritt (db, tx, oldVersion)
├── storage.js           # requestPersistence(repo), storageStatus()
├── defaults.js          # seedDefaultColumns(repo, titles) (idempotent, nutzt meta.seeded)
└── index.js             # openRepository(accountId), createMemoryRepository()
src/app/storage-notice.js # UI-Bindeglied: QuotaError/StorageUnavailableError -> toast
test/contract/
├── cases.mjs            # export const cases = [{ name, run(ctx) }]  (KEINE Imports)
├── assert.mjs           # Mini-Assert für den Browser
└── browser-runner.mjs   # läuft im Seiten-Kontext: importiert /src/data/..., führt Fall aus
test/unit/
├── fractional-index.test.mjs
├── schema.test.mjs
├── repository-memory.test.mjs     # führt cases.mjs gegen MemoryEngine aus
└── errors-map.test.mjs            # mapError mit synthetischen DOMExceptions
test/e2e/
└── repository-idb.spec.js         # cases gegen IdbEngine, Reload, Migration, Zwei-Tab, persist
```
Dateinamen sind Claude's Discretion; die Trennung Engine/Repository ist die eigentliche Empfehlung. Quelle für den Server: `/src/` ist bereits in der Allowlist von `scripts/serve.mjs`, `src/data/*` wird also ohne Änderung ausgeliefert. `[VERIFIED: scripts/serve.mjs]`

### Pattern 1: Engine-Schnittstelle (einmal Logik, zwei Speicher)
**What:** `engine.tx(storeNames, mode, async (stores) => result)`. `stores` bietet pro Store `get(id)`, `put(rec)`, `delete(id)`, `getAll()`, `getAllByIndex(indexName, range?)`. Alle Methoden geben Promises zurück und dürfen nur auf Engine-Aufrufe warten.
**When to use:** Immer; das Repository kennt weder `IDBRequest` noch `indexedDB`.
**Memory-Semantik:** `tx(...)` reiht in eine Promise-Warteschlange (nur ein Tx gleichzeitig), arbeitet auf `structuredClone` der Store-Maps, committet nur bei Erfolg (sonst Rollback = Verwerfen des Klons). Das entspricht Abort bei Fehler in IDB. Lesen und Schreiben klonen (`structuredClone`) wie IDB (Klassen-Instanzen und Funktionen scheitern in beiden mit `DataCloneError`).
**Sortierung:** `getAllByIndex('byColumn', range)` sortiert nach `[columnId, order]` per Code-Unit-Vergleich (`<`/`>` auf Strings, nie `localeCompare`), bei Gleichstand nach Primärschlüssel `id`. Das ist die dokumentierte IDB-Reihenfolge für nicht-eindeutige Indizes. `[CITED: w3c.github.io/IndexedDB, Index-Records sortieren nach Key, dann Primärschlüssel]`

### Pattern 2: Ein Aufruf = ein readwrite-Tx, Auflösung auf `oncomplete`
**What:** Jede Schreibmethode liest, prüft und schreibt in einem einzigen Tx. Das Promise löst erst bei `tx.oncomplete` auf; Fehler in `fn` brechen das Tx ab und reichen den **ursprünglichen** Fehler weiter (nicht `tx.error`, das ist dann `null`).
**Warum:** (a) Quota-Fehler treten oft beim Commit auf; (b) `ConflictError` ist nur dann tab-übergreifend atomar, wenn Version lesen und Schreiben im selben Tx liegen, weil readwrite-Txn auf überlappenden Stores serialisiert werden.

### Pattern 3: Migrationen als Array, Version = Länge
`const VERSION = MIGRATIONS.length;` Beim Öffnen `onupgradeneeded`: `for (let v = e.oldVersion; v < VERSION; v++) MIGRATIONS[v](db, tx, e.oldVersion)`. Der Öffner nimmt `migrations` als Parameter (Standard: `MIGRATIONS`), damit der Test ein "v2" injizieren kann, ohne dass Produktionscode eine Fake-Version enthält. Datentransformationen laufen mit Cursor und `cursor.update()` auf dem von `e.target.transaction` gelieferten Tx, **ohne** `await` auf Nicht-IDB-Dinge.

### Pattern 4: `persist()` als Fire-and-forget mit Marker vorab
Bei der ersten erfolgreichen Schreiboperation: `meta.persist` lesen; wenn nicht vorhanden, `{requested: true, at}` schreiben, danach `navigator.storage.persisted()` prüfen und nur bei `false` `persist()` aufrufen, ohne zu awaiten. Das Ergebnis aktualisiert `meta.persist.granted` im Hintergrund. Firefox zeigt einen Nutzerdialog, Chromium/Safari entscheiden automatisch nach Interaktionsgeschichte. `[CITED: developer.mozilla.org/.../Storage_quotas_and_eviction_criteria]`

### Pattern 5: Ereignisse erst nach Commit
`change`-Ereignis und `BroadcastChannel.postMessage` erst im `then` hinter `oncomplete`. Nachricht klein halten: `{entity, op, id, by: instanceId}`. Ein `BroadcastChannel`-Objekt empfängt seine eigenen Nachrichten nicht, andere Objekte desselben Namens im selben Kontext aber schon; mit `by` filtern, falls nötig.

### Pattern 6: Datenmodell (Vorschlag, Details sind Discretion)
- Alle Entitäten: `id` (UUID), `version` (Start 1), `createdAt`, `updatedAt` (ISO-String).
- `tasks`: `title`, `description`, `columnId`, `order`, `priority` (`'urgent'|'medium'|'low'`), `dueDate` (`'YYYY-MM-DD'` als reiner String, vermeidet Zeitzonenfehler), `labelIds[]`, `assigneeIds[]`, `subtasks[{id,title,done}]`, `archived` (boolean, siehe Pitfall 13). Index `byColumn` auf `['columnId','order']`.
- `columns`: `title`, `order`, `isDone`, `wipLimit?`. Index `byOrder` auf `order`.
- `labels`: `name`, `color` (Palettenschlüssel). `contacts`: `name`, `email`, `phone`.
- `attachments`: `taskId`, `name`, `type`, `size`, `blob`. Index `byTask` auf `taskId`. Blob im selben Datensatz (Listen holen nur Blob-Handles, keine Bytes; bei Bedarf später Metadaten und Blob trennen).
- `meta`: `keyPath: 'key'`; Einträge `persist`, `seeded`, später Einstellungen.
- Kaskaden im selben Tx (REST-Semantik, atomar): Task löschen entfernt seine Anhänge; Kontakt löschen entfernt die ID aus `tasks.assigneeIds` (CON-04, Phase 3 nutzt es); Label löschen entfernt aus `tasks.labelIds`; Spalte löschen nur mit `{moveTasksTo}` oder bei leerer Spalte, sonst `ConflictError` (CUS-01). Betroffene Tasks bekommen `version+1` und `updatedAt`.
- Update-Vertrag: `update(id, patch)` mit **Pflichtfeld `patch.version`** (entspricht `If-Match`); fehlt es, `ValidationError`; stimmt es nicht, `ConflictError` mit aktueller Version. `id`, `createdAt`, `order` sind nicht patchbar (`order` nur über `move*`). Unbekannte Felder werden abgelehnt (fängt Tippfehler und `__proto__`-Spielereien, siehe Security).
- `moveTask(id, {columnId, beforeId?, afterId?, version?})`: bumpt immer `version`; `version` optional (Verschieben ist Absicht, keine Konfliktquelle).

### Anti-Patterns to Avoid
- **`await fetch/setTimeout/crypto.subtle` innerhalb eines Tx:** Tx committet vorher, nächster Request wirft `TransactionInactiveError`.
- **Auflösen auf `request.onsuccess` bei Schreibvorgängen:** Daten sind noch nicht dauerhaft, Quota-Fehler kommt danach.
- **Read im einen, Write im anderen Tx für Versionsprüfung:** Race zwischen Tabs.
- **`localeCompare` oder `Intl.Collator` für `order`:** weicht von IDB ab, zerstört Ordnung.
- **Booleans oder `null` als Index-Schlüssel:** Booleans sind keine gültigen Schlüssel; Datensätze mit fehlendem Schlüsselpfad fehlen stillschweigend im Index.
- **`File` aus `<input>` direkt speichern:** Phase 4 re-encodiert ohnehin per Canvas zu einem Blob; Repository akzeptiert `Blob` (auch `File` ist ein Blob) und prüft nur Typ und Größe.
- **Repository-Logik doppelt (Memory und IDB):** siehe Alternatives.

## Don't Hand-Roll

| Problem | Nicht bauen | Stattdessen | Warum |
|---------|-------------|-------------|-------|
| Reihenfolge-Schlüssel | Eigene Mittelwertlogik, Float-`order`, Neu-Nummerierung aller Karten | Port des Greenspan/rocicorp-Algorithmus (unten, geprüft) | Float-Mittelwerte laufen nach ca. 50 Halbierungen aus; Neu-Nummerierung erzeugt Schreibstürme und Konflikte. Der Algorithmus hat bekannte Randfälle (Köpfe, Übertrag, führende Nullen) |
| Kopieren in der MemoryEngine | Eigene Deep-Copy | `structuredClone` | Gleiche Klonregeln wie IDB (inkl. `Blob`) |
| UUIDs | Eigene Zufallsstring-Logik | `crypto.randomUUID()` mit `getRandomValues`-Fallback | Kryptografisch zufällig; nur ein 6-Zeilen-Fallback für unsichere Kontexte |
| Quota-Schätzung | Eigene Zähler | `navigator.storage.estimate()` | Browser kennt die Wahrheit; Wert ist nur Näherung |
| Tab-Kommunikation | `localStorage`-`storage`-Event oder Polling | `BroadcastChannel` | Direkt, kein Speicher, kein Polling |
| Löschen eines Kontos | Store-für-Store leeren | `indexedDB.deleteDatabase('join-<id>')` (Phase 7), nach `repo.close()` | Vollständig, DSGVO-tauglich |

**Key insight:** Die Komplexität liegt in den Rändern (Commit-Zeitpunkt, Quota beim Commit, Index-Sortierung, Versionswechsel zwischen Tabs), nicht im CRUD. Diese Ränder einmal im Engine-Layer lösen, dann sind Repository und Tests simpel.

## Common Pitfalls

### Pitfall 1: Auto-Commit bei Warten auf Nicht-IDB-Promises
**What goes wrong:** `TransactionInactiveError`, halb geschriebene Kaskade (nein: Abort, aber Nutzerdaten fehlen).
**Why:** Tx ist nur aktiv, solange Request-Callbacks/Microtasks direkt aus IDB-Events laufen.
**How to avoid:** In `fn` nur `await stores.x.get(...)` o. Ä. Alles Asynchrone (UUID, Validierung, `Date`) **vor** `engine.tx` berechnen. `validate()` ist synchron. Blob-Bytes nicht in `fn` lesen (`blob.arrayBuffer()` vorher).
**Warning signs:** Fehler nur in einzelnen Engines oder bei Tests mit künstlicher Verzögerung.

### Pitfall 2: Quota-Fehler am Commit statt am Request
**What goes wrong:** `put()` meldet Erfolg, der Tx bricht danach mit `QuotaExceededError` ab; wer nur `request.onerror` beachtet, verliert Daten ohne Meldung.
**How to avoid:** `tx.onabort` und `tx.onerror` behandeln, Fehler aus `tx.error` bzw. dem Request-Fehler lesen, `mapError` prüft `e.name === 'QuotaExceededError'` (alle drei Engines nennen ihn so für IDB, `e.code === 22` als Altfallback). `[CITED: MDN Storage quotas: IndexedDB-Schreibvorgänge über Quota -> QuotaExceededError]`
**Test:** `mapError` mit synthetischer `DOMException('x','QuotaExceededError')` per Unit-Test; echter Quota-Test nur optional in Chromium per CDP (`Storage.overrideQuotaForOrigin`) `[ASSUMED]`.

### Pitfall 3: Blobs in WebKit
**What goes wrong:** Dokumentierte WebKit-Fehler: "Error preparing Blob/File data to be stored" im privaten Modus (Safari 17.x, iOS), wiedergespeicherte/gerenderte Blobs nicht lesbar (Bug 240216), Netzwerkprozess-Abbruch beim Lesen unter iOS 18.4 (Bug 292142). `[CITED: bugs.webkit.org 268037, 198278, 240216, 292142, 286561]`
**How to avoid:** (a) Blob-Put-Fehler mit `name === 'UnknownError'` oder Nachricht "preparing Blob" als `StorageUnavailableError` mit `reason: 'blob-unsupported'` mappen, damit das UI sagen kann "Anhänge sind in diesem Modus nicht verfügbar"; (b) im Contract-Test Byte-Roundtrip (`blob.arrayBuffer()` vergleichen), nicht nur `instanceof Blob`; (c) nie einen gelesenen Blob unverändert direkt wieder speichern, wenn nicht nötig (Update eines Tasks fasst den Anhang-Datensatz nicht an); (d) Blob nur im Anhang-Store, nie eingebettet in Tasks.
**Confidence:** MEDIUM; Playwright-WebKit (Windows-Port) ist nicht Safari und kann die Fehler nicht zuverlässig reproduzieren. Echte Safari-Prüfung bleibt manuell (Phase 7).

### Pitfall 4: `versionchange` und `blocked`
**What goes wrong:** Ein alter Tab hält die DB offen; Upgrade/`deleteDatabase` hängt (`blocked`).
**How to avoid:** `db.onversionchange = () => { db.close(); markClosed(); }`; danach werfen alle Repository-Aufrufe `StorageUnavailableError({reason:'closed'})`, das UI fordert zum Neuladen auf. `open.onblocked` meldet über Option `onBlocked`, das Promise bleibt offen, bis der andere Tab schließt. `db.onclose` (abnormal, z. B. "Websitedaten löschen") genauso behandeln. `[CITED: MDN versionchange_event, plus Spec]`
**Test:** Zwei Seiten im selben Context; Seite B öffnet mit höherer Version, Seite A erhält `closed`.

### Pitfall 5: Downgrade und fehlschlagende Migration
`indexedDB.open(name, kleinereVersion)` liefert `VersionError` (etwa alter Cache-Stand, neuere DB). Mapping auf `StorageUnavailableError({reason:'version-downgrade'})`. Wirft ein Migrationsschritt, `tx.abort()` aufrufen (Open-Request scheitert mit `AbortError`); die DB bleibt auf der alten Version, Daten unversehrt. Migrationsschritte müssen idempotent gegenüber `oldVersion` sein (nur `createObjectStore`, wenn nicht vorhanden).

### Pitfall 6: Fractional-Index-Ordnung
Vergleich nach Code-Unit; Memory-Engine sortiert wie IDB (Index-Key, dann Primärschlüssel). Zwei Tabs, die an derselben Stelle einfügen, erzeugen **identische** Schlüssel; erlaubt (nicht eindeutiger Index), Tie-Break per `id`. Jitter ist (wie angekündigt) nicht nötig. Schlüssel wachsen bei wiederholtem Einfügen an derselben Stelle (gemessen: 200 Einfügungen "zwischen a0 und Nachbar" ergeben 36 Zeichen, d. h. ca. 1 Zeichen je 6 Einfügungen). Empfohlene Absicherung: überschreitet ein neuer Schlüssel 48 Zeichen, die betroffene Spalte im selben Tx mit `keysBetween(null, null, n)` neu nummerieren.

### Pitfall 7: `moveTask` innerhalb derselben Spalte
Nachbarn müssen **ohne die bewegte Karte** bestimmt werden, sonst wird zwischen sich selbst eingefügt. Definition festlegen und testen: `afterId` = direkt hinter diese Karte, `beforeId` = direkt vor diese Karte, keines von beiden = ans Ende, beide gesetzt = `ValidationError` bzw. `afterId` bevorzugen (eine Regel wählen und dokumentieren). Verweist ein Nachbar nicht auf eine Karte der Zielspalte (veraltetes UI): `ConflictError` (nicht still ans Ende), fehlt die Karte komplett: `NotFoundError`. Zielspalte muss existieren, sonst `NotFoundError`.

### Pitfall 8: `crypto.randomUUID` nur im Secure Context
`localhost` und `127.0.0.1` zählen als sicher; ein Betrieb über `http://192.168.x.x` nicht (dann undefiniert, auch `navigator.storage`). Fallback implementieren und `navigator.storage` defensiv behandeln. `[CITED: MDN randomUUID, [SecureContext]]` (Wissensstand, dem Projektstack bekannt; Test: Fall mit `uuid`-Injektion).

### Pitfall 9: `persist()` blockiert oder liefert `false`
Firefox: Dialog, Promise bleibt bis zur Antwort offen. Chromium/Edge: in Playwright praktisch immer `false`. Nie im Schreibpfad awaiten, nie `true` in Tests erwarten. Marker vorher schreiben, sonst erscheint der Dialog bei jedem Start erneut, falls der Tab vor der Antwort geschlossen wird.

### Pitfall 10: Safari-Eviction und Speicher nicht testbar
Safari löscht skriptbeschreibbaren Speicher nach 7 Tagen ohne Interaktion (nur bei Tracking-Prevention, nicht bei installierter Web-App). `persist()` ist die einzige API-Gegenmaßnahme, deren Annahme nicht kontrollierbar ist. `[CITED: MDN Eviction criteria]` Phase 2 liefert `storageStatus()`; Export (Phase 7) bleibt das Sicherheitsnetz. In `STATE.md` ist das bereits als Blocker vermerkt.

### Pitfall 11: BroadcastChannel hält den Node-Prozess am Leben
Ein offener Channel verhindert das Ende von `node --test`. Memory-Repository bekommt standardmäßig **keinen** Channel (Option `channel` injizierbar); Tests, die ihn nutzen, rufen `repo.close()` (schließt Channel und DB). Auch `IdbRepository.close()` muss `db.close()` und `channel.close()` tun (nötig für `deleteDatabase` in Phase 7).

### Pitfall 12: `indexedDB` fehlt oder wirft
Sandboxed iframe, Firefox "Verlauf nie anlegen", blockierte Cookies: Zugriff auf `indexedDB` kann `SecurityError` werfen oder `undefined` sein. `openRepository` fängt ab und wirft `StorageUnavailableError({reason:'unavailable'})`. Privater Modus: aktuelle Engines erlauben IDB mit flüchtigem Speicher; Safari-Blob-Problem siehe Pitfall 3. `[ASSUMED]` für Firefox ≥ 115 und Safari-Private-Details.

### Pitfall 13: Nicht indexierbare Felder
Booleans (`archived`, `isDone`) können keine Indexschlüssel sein, `null`/`undefined` im Schlüsselpfad lassen den Datensatz aus dem Index fallen. Bei 200 Tasks reicht `getAll()` und Filtern im Speicher; `columnId` und `order` sind Pflichtfelder (Validierung), damit `byColumn` vollständig ist.

### Pitfall 14: Migrationen mit `await`
Im `onupgradeneeded` ist das Tx "versionchange"; `await` auf IDB-Requests geht in aktuellen Engines, ist aber die Stelle, an der Altverhalten Fehler macht. Migrationen deshalb mit `onsuccess`-Callbacks und Cursor schreiben, nicht mit dem Promise-Helfer. `[ASSUMED]` (Vorsichtsregel, kein Spezifikationsverbot).

## Code Examples

### Fractional Index (geprüft: Referenzwerte der Originalbibliothek und Zufallstest)
Lokal verifiziert (Node 26): `keyBetween(null,null)='a0'`, `(null,'a0')='Zz'`, `('a0',null)='a1'`, `('a0','a1')='a0V'`, `('a0V','a1')='a0l'`, `('Zz','a0')='ZzV'`, `('az',null)='b00'`, `('Zz',null)='a0'`; `keysBetween('a0','a2',2)=['a0V','a1']`; 5000 zufällige Einfügungen bleiben streng sortiert und eindeutig (max. 7 Zeichen); 200 Anhänge/Voranstellungen bleiben kurz. `[VERIFIED: lokaler Lauf; Referenzwerte aus rocicorp/fractional-indexing]`

```js
// @ts-check
// src/data/fractional-index.js
// Fractional Index, Base62. Algorithmus nach David Greenspan / rocicorp/fractional-indexing (CC0).
const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const SMALLEST = 'A' + '0'.repeat(26);

/** @param {string} head */
function intLength(head) {
  if (head >= 'a' && head <= 'z') return head.charCodeAt(0) - 97 + 2;
  if (head >= 'A' && head <= 'Z') return 90 - head.charCodeAt(0) + 2;
  throw new Error('invalid order key head: ' + head);
}
/** @param {string} key */
function intPart(key) {
  const n = intLength(key[0]);
  if (n > key.length) throw new Error('invalid order key: ' + key);
  return key.slice(0, n);
}
/** @param {string} key */
function validate(key) {
  if (key === SMALLEST) throw new Error('invalid order key: ' + key);
  const i = intPart(key);
  if (key.slice(i.length).endsWith('0')) throw new Error('invalid order key: ' + key);
}
/** @param {string} a @param {string | null} b @returns {string} */
function midpoint(a, b) {
  if (b !== null && a >= b) throw new Error(`${a} >= ${b}`);
  if (a.endsWith('0') || (b && b.endsWith('0'))) throw new Error('trailing zero');
  if (b) {
    let n = 0;
    while ((a[n] || '0') === b[n]) n++;
    if (n > 0) return b.slice(0, n) + midpoint(a.slice(n), b.slice(n));
  }
  const da = a ? DIGITS.indexOf(a[0]) : 0;
  const db = b !== null ? DIGITS.indexOf(b[0]) : DIGITS.length;
  if (db - da > 1) return DIGITS[Math.round(0.5 * (da + db))];
  if (b && b.length > 1) return b.slice(0, 1);
  return DIGITS[da] + midpoint(a.slice(1), null);
}
/** @param {string} x @returns {string | null} */
function increment(x) {
  const head = x[0];
  const digs = x.slice(1).split('');
  let carry = true;
  for (let i = digs.length - 1; carry && i >= 0; i--) {
    const d = DIGITS.indexOf(digs[i]) + 1;
    if (d === DIGITS.length) digs[i] = '0';
    else { digs[i] = DIGITS[d]; carry = false; }
  }
  if (carry) {
    if (head === 'z') return null;
    const h = head === 'Z' ? 'a' : String.fromCharCode(head.charCodeAt(0) + 1);
    const dl = intLength(h) - intLength(head);
    if (dl > 0) digs.push('0'); else if (dl < 0) digs.pop();
    return h + digs.join('');
  }
  return head + digs.join('');
}
/** @param {string} x @returns {string | null} */
function decrement(x) {
  const head = x[0];
  const digs = x.slice(1).split('');
  let borrow = true;
  for (let i = digs.length - 1; borrow && i >= 0; i--) {
    const d = DIGITS.indexOf(digs[i]) - 1;
    if (d === -1) digs[i] = DIGITS[DIGITS.length - 1];
    else { digs[i] = DIGITS[d]; borrow = false; }
  }
  if (borrow) {
    if (head === 'A') return null;
    const h = head === 'a' ? 'Z' : String.fromCharCode(head.charCodeAt(0) - 1);
    const dl = intLength(h) - intLength(head);
    if (dl > 0) digs.push('z'); else if (dl < 0) digs.pop();
    return h + digs.join('');
  }
  return head + digs.join('');
}

/** Schlüssel strikt zwischen a und b (null = Anfang/Ende). @param {string | null} a @param {string | null} b @returns {string} */
export function keyBetween(a, b) {
  if (a !== null) validate(a);
  if (b !== null) validate(b);
  if (a !== null && b !== null && a >= b) throw new Error(`${a} >= ${b}`);
  if (a === null) {
    if (b === null) return 'a0';
    const ib = intPart(b);
    const fb = b.slice(ib.length);
    if (ib === SMALLEST) return ib + midpoint('', fb);
    if (ib < b) return ib;
    const res = decrement(ib);
    if (res === null) throw new Error('cannot decrement any more');
    return res;
  }
  if (b === null) {
    const ia = intPart(a);
    const i = increment(ia);
    return i === null ? ia + midpoint(a.slice(ia.length), null) : i;
  }
  const ia = intPart(a);
  const ib = intPart(b);
  if (ia === ib) return ia + midpoint(a.slice(ia.length), b.slice(ib.length));
  const i = increment(ia);
  if (i === null) throw new Error('cannot increment any more');
  return i < b ? i : ia + midpoint(a.slice(ia.length), null);
}

/** n Schlüssel zwischen a und b, aufsteigend sortiert (für Neu-Nummerierung/Seed). @param {string | null} a @param {string | null} b @param {number} n @returns {string[]} */
export function keysBetween(a, b, n) {
  if (n <= 0) return [];
  if (n === 1) return [keyBetween(a, b)];
  if (b === null) {
    let c = keyBetween(a, b);
    const out = [c];
    for (let i = 1; i < n; i++) out.push((c = keyBetween(c, b)));
    return out;
  }
  if (a === null) {
    let c = keyBetween(a, b);
    const out = [c];
    for (let i = 1; i < n; i++) out.push((c = keyBetween(a, c)));
    return out.reverse();
  }
  const mid = Math.floor(n / 2);
  const c = keyBetween(a, b);
  return [...keysBetween(a, c, mid), c, ...keysBetween(c, b, n - mid - 1)];
}
```

Unit-Tests: die obigen Referenzwerte, Zufalls-Einfügetest (Seed-basiert, 5000 Einfügungen, `sorted === list`, `new Set(list).size === list.length`), Randfälle `keyBetween('a1','a0')` wirft, Schlüssel mit Endnull wirft, 200-fach Anhängen/Voranstellen terminiert.

### Engine: Tx-Helfer und Fehlerabbildung (IDB)
```js
// @ts-check  src/data/idb-engine.js (Auszug)
/** @param {any} e */
export function mapError(e) {
  if (e instanceof RepositoryError) return e;               // eigene Fehler unverändert
  const name = e?.name;
  if (name === 'QuotaExceededError' || e?.code === 22) return new QuotaError({ cause: e });
  if (name === 'ConstraintError') return new ConflictError('constraint', { cause: e });
  if (name === 'VersionError') return new StorageUnavailableError('version-downgrade', { cause: e });
  if (name === 'SecurityError' || name === 'InvalidStateError' || name === 'UnknownError' || name === 'AbortError')
    return new StorageUnavailableError('unavailable', { cause: e });
  return e;                                                  // Programmierfehler nicht verschleiern
}

/** Promise um einen IDBRequest (nur für Reads/Writes INNERHALB eines Tx). @template T @param {IDBRequest<T>} r */
const req = (r) => new Promise((ok, fail) => { r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });

/**
 * Ein Tx: fn darf NUR auf req()-Promises warten. Auflösung erst bei complete.
 * @template T
 * @param {IDBDatabase} db @param {string[]} stores @param {IDBTransactionMode} mode
 * @param {(tx: IDBTransaction) => Promise<T>} fn @returns {Promise<T>}
 */
export function runTx(db, stores, mode, fn) {
  return new Promise((resolve, reject) => {
    let tx; let result; let failure;
    try { tx = db.transaction(stores, mode); } catch (e) { reject(mapError(e)); return; } // InvalidStateError: DB schließt
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(mapError(failure ?? tx.error));
    fn(tx).then((r) => { result = r; }, (e) => {
      failure = e;
      try { tx.abort(); } catch { /* bereits beendet */ }
    });
  });
}
```
Hinweis: Request-Fehler (`r.onerror`) bubbeln zum Tx und lösen `onabort` aus, wenn nicht `preventDefault()` aufgerufen wird; der `fn`-Fehler wird zusätzlich als `failure` gemerkt, damit bei `abort()` die ursprüngliche Ursache (z. B. `ConflictError`) und nicht `tx.error === null` gemeldet wird.

### Engine: Öffnen mit Migrationen, `versionchange`, `blocked`
```js
export function openIdb(name, { migrations = MIGRATIONS, onBlocked, onClosed } = {}) {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) { reject(new StorageUnavailableError('unavailable')); return; }
    let open;
    try { open = indexedDB.open(name, migrations.length); } catch (e) { reject(mapError(e)); return; }
    open.onupgradeneeded = (ev) => {
      const tx = /** @type {IDBTransaction} */ (open.transaction);
      try {
        for (let v = ev.oldVersion; v < migrations.length; v++) migrations[v](open.result, tx);
      } catch (e) { tx.abort(); reject(mapError(e)); }
    };
    open.onblocked = () => onBlocked?.();
    open.onerror = () => reject(mapError(open.error));
    open.onsuccess = () => {
      const db = open.result;
      db.onversionchange = () => { db.close(); onClosed?.('versionchange'); };
      db.onclose = () => onClosed?.('close');
      resolve(db);
    };
  });
}
```
`MIGRATIONS[0]` (v1) legt alle sechs Stores samt Indizes an. Test-Migration v2 (nur im Test injiziert): z. B. neues Feld mit Default per Cursor ergänzen.

### Engine: MemoryEngine-Transaktion (Rollback und Serialisierung)
```js
export class MemoryEngine {
  #data = new Map();      // storeName -> Map(id -> record)
  #queue = Promise.resolve();
  tx(storeNames, mode, fn) {
    const run = async () => {
      const work = mode === 'readwrite' ? structuredClone(this.#data) : this.#data; // Klon = Rollback-Puffer
      const result = await fn(makeStores(work, mode));   // wirft fn -> work wird verworfen
      if (mode === 'readwrite') this.#data = work;       // Commit
      return result;
    };
    const p = this.#queue.then(run, run);
    this.#queue = p.catch(() => {});                      // Kette bleibt nach Fehler intakt
    return p;
  }
}
```
`makeStores` klont bei `get/getAll` (`structuredClone`), sortiert Index-Abfragen mit `<`/`>` auf Code-Units, bei Gleichstand nach `id`. Für Memory-Fehler gilt dieselbe Abbildung: nur typisierte Fehler fliegen aus `fn`.

### `moveTask` (Logik im Repository, in einem Tx)
```js
async moveTask(id, { columnId, beforeId, afterId, version }) {
  return this.#write(['tasks', 'columns'], async (s) => {
    const task = await s.tasks.get(id);                 if (!task) throw new NotFoundError('tasks', id);
    if (version !== undefined && version !== task.version) throw new ConflictError('tasks', id, task.version);
    if (!(await s.columns.get(columnId))) throw new NotFoundError('columns', columnId);
    const col = (await s.tasks.getAllByIndex('byColumn', colRange(columnId))).filter((t) => t.id !== id); // ohne sich selbst
    let lo = null, hi = null;
    const refId = afterId ?? beforeId;
    if (refId !== undefined) {
      const i = col.findIndex((t) => t.id === refId);
      if (i < 0) throw new ConflictError('tasks', refId);  // Nachbar nicht (mehr) in Zielspalte
      if (afterId !== undefined) { lo = col[i].order; hi = col[i + 1]?.order ?? null; }
      else { lo = col[i - 1]?.order ?? null; hi = col[i].order; }
    } else lo = col.at(-1)?.order ?? null;               // Ende der Spalte
    const next = { ...task, columnId, order: keyBetween(lo, hi), version: task.version + 1, updatedAt: this.#now() };
    await s.tasks.put(next);
    return next;
  }, (r) => ({ entity: 'tasks', op: 'move', id: r.id }));
}
```
Randfall: Grenzschlüssel gleich (`lo === hi`, z. B. nach Parallel-Einfügung in zwei Tabs): `keyBetween` wirft `a >= b`. Dann Spalte im selben Tx mit `keysBetween(null, null, col.length + 1)` neu vergeben und erneut einfügen (Rebalancing-Pfad, auch für Schlüssel > 48 Zeichen).

### Contract-Suite teilen: importfreie Fälle
```js
// test/contract/cases.mjs  — KEINE Imports (läuft in Node und im Browser)
export const cases = [
  { name: 'update mit veralteter version -> ConflictError', async run({ create, assert }) {
      const repo = await create();
      const t = await repo.tasks.create({ title: 'a', columnId: (await repo.columns.create({ title: 'To do' })).id });
      await repo.tasks.update(t.id, { title: 'b', version: t.version });
      await assert.rejectsCode(() => repo.tasks.update(t.id, { title: 'c', version: t.version }), 'CONFLICT');
  } },
  // ... Entitäten, Blob-Byte-Roundtrip, UUID-Format, Index-Ordnung, NotFound, Validation, Kaskaden
];
```
Der Fall bekommt `ctx = { create, assert }`. `create()` liefert ein frisches, isoliertes Repository (Node: neue `MemoryEngine`; Browser: neue DB mit eindeutigem Namen `join-test-<uuid>`). Fehler werden über `err.code` geprüft, nie über `instanceof` (verschiedene Modul-Instanzen/Kontexte). Node (`test/unit/repository-memory.test.mjs`):
```js
import { test } from 'node:test'; import nodeAssert from 'node:assert/strict';
import { cases } from '../contract/cases.mjs';
import { createMemoryRepository } from '../../src/data/index.js';
const assert = { ...nodeAssert, rejectsCode: async (fn, code) => nodeAssert.rejects(fn, (e) => e.code === code) };
for (const c of cases) test(c.name, () => c.run({ create: async () => createMemoryRepository(), assert }));
```
Playwright (`test/e2e/repository-idb.spec.js`): Fälle in Node enumerieren, im Browser ausführen:
```js
import { test, expect } from '@playwright/test';
import { cases } from '../contract/cases.mjs';
import { join } from 'node:path';
const DIR = join(import.meta.dirname, '../contract');
test.beforeEach(async ({ page }) => {
  await page.route('**/__contract/**', (route) => route.fulfill({
    path: join(DIR, new URL(route.request().url()).pathname.replace('/__contract/', '')),
    contentType: 'text/javascript; charset=utf-8',
  }));
  await page.goto('/styleguide');             // beliebige Same-Origin-Seite, CSP bleibt aktiv
});
for (const c of cases) {
  test(`IDB contract: ${c.name}`, async ({ page }) => {
    const res = await page.evaluate(async (name) => {
      const { runCase } = await import('/__contract/browser-runner.mjs');
      return runCase(name);                   // { ok, message }
    }, c.name);
    expect(res.message ?? '').toBe('');
  });
}
```
`browser-runner.mjs` importiert `/src/data/index.js` und `/__contract/cases.mjs` und `./assert.mjs`. `page.evaluate` unterliegt nicht der CSP, `import()` von derselben Origin ist durch `script-src 'self'` erlaubt. `[ASSUMED]`: dass `route.fulfill({path})` für Module in Firefox/WebKit identisch funktioniert, muss im ersten Lauf geprüft werden (Fallback: `body: await readFile(...)`).

### Quota-Meldung (UI-Bindeglied)
```js
// src/app/storage-notice.js
import { toast } from '../ui/toast.js';
import { t } from './i18n.js';
export function reportStorageError(err) {
  if (err?.code === 'QUOTA') { toast(t('storage.quota.message')); return true; }
  if (err?.code === 'STORAGE_UNAVAILABLE') { toast(t(`storage.unavailable.${err.reason ?? 'unavailable'}`)); return true; }
  return false;                              // Rest: aufrufender Code entscheidet
}
```
Neue i18n-Schlüssel (de/en paarweise, Test existiert): `storage.quota.message` (was passiert: Speicher voll, Änderung nicht gespeichert; was tun: Anhänge löschen, später Daten exportieren), `storage.unavailable.unavailable`, `.closed` (Seite neu laden), `.version-downgrade`, `.blob-unsupported`. Hinweis: Der Toast mit Aktion schließt nie automatisch; für Quota eine Aktion "Neu laden"/keine Aktion wählen, je nach Text. Keine HTML-Auszeichnung in Wörterbüchern (Test).

### `storageStatus()` und `persist()`
```js
export async function storageStatus() {
  const s = globalThis.navigator?.storage;
  if (!s) return { supported: false, persisted: false, usage: null, quota: null };
  const [persisted, est] = await Promise.all([s.persisted?.().catch(() => false), s.estimate?.().catch(() => null)]);
  return { supported: true, persisted: !!persisted, usage: est?.usage ?? null, quota: est?.quota ?? null };
}
```

## State of the Art

| Alt | Aktuell | Seit | Auswirkung |
|-----|---------|------|-----------|
| Float- oder Integer-`position` mit Neu-Nummerierung | Fractional Index (String-Schlüssel) | Stand der Technik bei Kanban/Local-First | Ein Schreibvorgang pro Verschiebung, keine Massen-Updates, ideal für späteres Backend-Sync |
| Blobs als base64 in LocalStorage | Blob direkt in IndexedDB | Safari ≥ 10 (Blob-Support 2016) | -33 % Größe, kein Main-Thread-Block |
| `idb`/Dexie | Eigener Mini-Wrapper | Projektentscheidung | Keine Runtime-Abhängigkeit |
| `localStorage`-Event für Mehr-Tab | `BroadcastChannel` | Baseline | Direkt, kein Speicher |

**Deprecated/outdated:** IDB-Versionsnummern als Float, `webkitIndexedDB`-Präfixe, `IDBTransaction.oncomplete` ohne Fehlerbehandlung.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `Storage.overrideQuotaForOrigin` (CDP) lässt sich in Edge/Chromium über `context.newCDPSession` nutzen, um Quota-Fehler zu provozieren | Pitfall 2, Validation | Optionaler E2E-Test entfällt; `mapError`-Unit-Test bleibt |
| A2 | Alle drei Engines melden IDB-Quota als `DOMException` mit `name === 'QuotaExceededError'` | Pitfall 2 | `mapError` verpasst Quota in einer Engine; Absicherung über `code === 22` und Nachrichtenprüfung. Per Unit-Test nicht verifizierbar, nur über manuelle Safari/Firefox-Prüfung |
| A3 | `route.fulfill({path})` liefert ES-Module in Firefox/WebKit korrekt aus | Code Examples | Fallback `body` mit gelesener Datei |
| A4 | Firefox ≥ 115 und aktuelles Safari erlauben IDB im privaten Modus (flüchtig); Safari-Private-Mode-Blob-Fehler sind aktuell | Pitfall 3, 12 | `StorageUnavailableError`-Pfade könnten andere Auslöser haben |
| A5 | Migrationsschritte per Cursor/Callback sind robuster als `await` im versionchange-Tx | Pitfall 14 | Kein Funktionsrisiko, nur Stilvorgabe |
| A6 | Validierungslimits (Titel 1-120, Beschreibung ≤ 2000, ≤ 50 Subtasks, Anhang ≤ 5 MiB) sind sinnvoll | Datenmodell | Produktentscheidung; Planer/Nutzer sollte Werte bestätigen (TSK-02 definiert das Anhangslimit in Phase 4) |
| A7 | `update` verlangt Pflichtfeld `version` im Patch (statt separatem Parameter) | Datenmodell | API-Form; später `HttpRepository` mappt auf `If-Match`. Bestätigen vor Phase 4 |
| A8 | Playwright-WebKit unter Windows spiegelt Safari-IDB-Verhalten nur grob wider | Pitfall 3 | Echte Safari-Tests bleiben manuell (Phase 7) |

## Open Questions (RESOLVED)

> RESOLVED (Orchestrator, 2026-12-22): create mit id + restore() → Plan 02-02; update verlangt version → 02-02; seedDefaultColumns idempotent, Aufruf in Phase 3 → 02-05; nur dbName (Registry in Phase 3) → 02-04; echtes Safari manuell → MORNING-CHECKS.md.

1. **Undo für Löschen (TSK-05, Phase 4)**
   - Bekannt: Repository-`delete` ist endgültig; Undo-Toast kommt erst in Phase 4.
   - Unklar: Soll Phase 2 schon `create` mit vorgegebener `id` (Wiederherstellung, Import in Phase 7, Seed) oder eine `restore(snapshot)`-Methode anbieten?
   - Empfehlung: Interne, in den Contract-Tests abgedeckte Methode `restore(entity)`/`create` mit optionaler `id` jetzt einbauen (billig); UI-Strategie (verzögertes Löschen vs. Restore) in Phase 4 entscheiden. Anhänge müssten dann mitgesichert werden.
2. **Standardspalten-Seed**
   - Bekannt: Titel kommen per i18n beim Seed, nicht aus der DB-Migration (v1-Upgrade ist synchron, ohne `t`).
   - Empfehlung: `seedDefaultColumns(repo, titles)` in `defaults.js`, idempotent über `meta.seeded`; Aufruf in Phase 3 (Registrierung/Gast). Phase 2 testet nur die Funktion.
3. **Konto-Registry (`join-accounts`)**
   - Bekannt: Phase 3 liefert sie; hier "darf vorbereitet werden".
   - Empfehlung: Nur Namensfunktion `dbName(accountId)` mit Validierung (`/^[a-z0-9-]{1,64}$/`) und `openRepository(accountId)`; Registry-DB nicht bauen.
4. **Safari-Realtest**
   - Playwright-WebKit ist kein Safari; Blob-/Quota-/Eviction-Verhalten bleibt unbelegt bis zur manuellen Prüfung auf einem Mac/iOS-Gerät (nicht verfügbar im aktuellen Setup).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | `node:test`, Memory-Contract | ✓ | 26.1.0 (`engines >=24`) | — |
| Microsoft Edge (Playwright `channel: 'msedge'`) | IDB-Contract in Chromium | ✓ | `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` vorhanden | — |
| Playwright Firefox | D-13 (drei Engines) | ✗ nicht installiert | Dry-Run: 162.0.1 | `npx playwright install firefox` |
| Playwright WebKit | D-13 (drei Engines) | ✗ nicht installiert | Dry-Run: 27.2 | `npx playwright install webkit` |
| `BroadcastChannel`, `structuredClone`, `crypto.randomUUID`, `Blob`, `CustomEvent` in Node | MemoryRepository | ✓ | Node 26 (alle global) | — |

**Missing dependencies with no fallback:** none (aber ohne Installation von Firefox/WebKit kann D-13 "drei Engines" nicht erfüllt werden).
**Missing dependencies with fallback:** Firefox, WebKit: ein Plan-Task (z. B. Wave 0 oder Abschluss-Gate) führt `npx playwright install firefox webkit` aus und startet `ALL_BROWSERS=1 npx playwright test test/e2e/repository-idb.spec.js`. Die Standardkonfiguration (nur Edge) bleibt unverändert, damit `npm test` schnell bleibt.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` (Node 26.1.0) + `@playwright/test` 1.66.1 (Edge default, Firefox/WebKit mit `ALL_BROWSERS=1`) |
| Config file | `playwright.config.js` (vorhanden); Unit-Tests: Glob in `package.json` (`test/unit/**/*.test.mjs`) |
| Quick run command | `node --test test/unit/fractional-index.test.mjs test/unit/schema.test.mjs test/unit/repository-memory.test.mjs test/unit/errors-map.test.mjs` |
| Full suite command | `npm test` (Lint, Kontrast, Deps, Unit, E2E); Matrix: `ALL_BROWSERS=1 npx playwright test test/e2e/repository-idb.spec.js` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| DAT-01 | CRUD je Entität, UUID-Format, `version` Start 1 und Inkrement, `createdAt/updatedAt` | contract (Node + Browser) | `node --test test/unit/repository-memory.test.mjs` / `npx playwright test test/e2e/repository-idb.spec.js` | ❌ Wave 0 |
| DAT-01 | `ConflictError` bei veralteter Version, `NotFoundError`, `ValidationError` mit Feldern | contract | wie oben | ❌ Wave 0 |
| DAT-01 | Fractional Index: Referenzwerte, Zufallstest, `moveTask`/`moveColumn` (innerhalb/zwischen Spalten, Ende, Tie-Break, Rebalancing) | unit + contract | `node --test test/unit/fractional-index.test.mjs` + contract | ❌ Wave 0 |
| DAT-01 | Blob-Anhang Byte-Roundtrip, Kaskade Task löschen -> Anhänge, Kontakt/Label löschen -> Zuweisungen | contract | wie oben | ❌ Wave 0 |
| DAT-01 | Kein `instanceof`-Abhängigkeit, Fehler tragen `code`; `change`-Event nach Commit | contract | wie oben | ❌ Wave 0 |
| DAT-01 | Memory- und IDB-Verhalten identisch (gleiche Fälle in beiden Läufen) | contract | beide Läufe grün | ❌ Wave 0 |
| DAT-05 | Daten nach `page.reload()` vorhanden | e2e (IDB) | `npx playwright test test/e2e/repository-idb.spec.js -g reload` | ❌ Wave 0 |
| DAT-05 | `persist()` angefragt: Marker in `meta`, `storageStatus()` liefert Form `{supported, persisted:boolean, usage, quota}`, Schreibpfad blockiert nicht | e2e | `... -g persist` | ❌ Wave 0 |
| DAT-05 | `QuotaExceededError` -> `QuotaError` (synthetisch) und -> Toast mit i18n-Text | unit (`mapError`) + e2e (Toast sichtbar bei injiziertem Fehler) | `node --test test/unit/errors-map.test.mjs` | ❌ Wave 0 |
| Roadmap 4 | Migration v1 -> v2 ohne Datenverlust (v1-Daten per Hand-DB mit `[m1]` anlegen, schließen, mit `[m1,m2]` öffnen) | e2e (IDB) | `... -g migration` | ❌ Wave 0 |
| D-05/D-06 | `openRepository('a')` und `('b')` isoliert; Zwei-Tab `change` über BroadcastChannel; `versionchange` schließt Verbindung | e2e (zwei Seiten im selben Context) | `... -g "tab\|isolation\|versionchange"` | ❌ Wave 0 |
| i18n | Neue `storage.*`-Schlüssel de/en gleich | unit | `node --test test/unit/i18n.test.mjs` | ✅ vorhanden |
| QLT-03 | Keine Runtime-Abhängigkeit, nur relative Imports in `src/data` | unit/lint | `npm run deps` | ✅ vorhanden |
| QLT-04 | Kein `innerHTML` | lint | `npm run lint` | ✅ vorhanden |

### Sampling Rate
- **Per task commit:** Quick-Run (Node-Unit, Memory-Contract) plus `npm run lint`.
- **Per wave merge:** `npm run test:fast` plus `npx playwright test test/e2e/repository-idb.spec.js` (Edge).
- **Phase gate:** `npm test` grün und `ALL_BROWSERS=1 npx playwright test test/e2e/repository-idb.spec.js` auf Edge, Firefox und WebKit grün, vor `/gsd:verify-work`.

### Wave 0 Gaps
- [ ] `test/contract/cases.mjs`, `assert.mjs`, `browser-runner.mjs` — gemeinsame Suite (DAT-01)
- [ ] `test/unit/fractional-index.test.mjs`, `schema.test.mjs`, `repository-memory.test.mjs`, `errors-map.test.mjs`
- [ ] `test/e2e/repository-idb.spec.js` — IDB-Contract, Reload, Migration, Zwei-Tab, persist, Quota-Toast
- [ ] `npx playwright install firefox webkit` — Browsermatrix (D-13)
- [ ] Alle Tests brauchen frische DB-Namen (`join-test-<uuid>`); jeder Playwright-Test hat ohnehin einen eigenen Browser-Context, also isolierten Speicher

## Security Domain

`security_enforcement` ist in `.planning/config.json` nicht deaktiviert, daher enthalten.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | nein (Phase 3) | — |
| V3 Session Management | nein (Phase 3) | — |
| V4 Access Control | teilweise | Konto-Isolation durch getrennte DB pro Konto (`join-<accountId>`); `accountId` strikt validiert |
| V5 Input Validation | ja | Eigene Schema-Validierung im Repository (Typen, Längen, Enums, Feld-Whitelist), `ValidationError` mit Feldern |
| V6 Cryptography | nein (nur UUID) | `crypto.randomUUID()`/`getRandomValues`, keine eigene Krypto |
| V8 Data Protection | ja | Keine Klartext-Geheimnisse im Repository; DB-Löschung per `deleteDatabase` (DSGVO Art. 17, Phase 7); keine Drittanfragen |

### Known Threat Patterns for Vanilla JS + IndexedDB

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Prototype Pollution über Patch-Objekte (`__proto__`, `constructor`) | Tampering | Feld-Whitelist, `Object.hasOwn`, unbekannte Felder ablehnen, nie rekursives `Object.assign` auf Fremddaten |
| Stored XSS über Task-Titel/Beschreibung | Tampering / Elevation | Repository speichert Rohtext; Rendering ausschließlich über `textContent` (Lint-Regel `innerHTML`, QLT-04) |
| Gefährliche Anhang-Typen (SVG mit Script, HTML) | Tampering | Typ-Whitelist (`image/png`, `image/jpeg`, `image/webp`, `image/gif`), `size`-Limit, keine SVG (Phase 4 vertieft, CSP `img-src blob:` erst dort) |
| DB-Name-Injektion über `accountId` | Tampering | Regex `^[a-z0-9-]{1,64}$`, sonst `ValidationError` |
| Daten eines Kontos in anderem Konto lesbar | Information Disclosure | Eigene DB pro Konto; keine geteilten Stores |
| Datenverlust still durch Quota | Denial of Service | Tx-Abort + `QuotaError` + Toast (D-11) |
| Cross-Tab-Nachricht manipuliert | Spoofing | Gleiche Origin; Nachricht löst nur Neuladen aus dem Repository aus, trägt keine Daten |

## Sources

### Primary (HIGH confidence)
- https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria - Quoten je Browser, `persist()`-Verhalten (Firefox Dialog, Safari/Chromium automatisch), Eviction inkl. Safari-7-Tage, Quota-Fehler
- https://developer.mozilla.org/en-US/docs/Web/API/IDBDatabase/versionchange_event - `versionchange`, Schließen der Verbindung, `blocked`
- https://raw.githubusercontent.com/rocicorp/fractional-indexing/main/src/index.js - Referenz-Algorithmus (CC0), Basis des lokalen Ports
- Lokale Verifikation (Node 26.1.0): Referenzwerte, Zufalls- und Wachstumstest des Fractional-Index-Ports
- Projektdateien: `scripts/serve.mjs` (Allowlist `/src/`), `tools/check-deps.mjs` (Allowlist, relative Imports), `playwright.config.js`, `eslint.config.js`, `package.json`, `src/ui/toast.js`, `tools/csp.mjs`

### Secondary (MEDIUM confidence)
- WebKit Bugzilla 268037, 198278, 240216, 292142, 286561, 143193 (Blob-in-IDB-Fehler, privater Modus, Lesefehler) via Websuche; Endzustände der Bugs nicht bestätigt

### Tertiary (LOW confidence)
- IDB-Spezifikationswissen (Indexreihenfolge, Commit-Verhalten, `TransactionInactiveError`, `VersionError`) aus Trainingswissen; Verhalten in Firefox/WebKit private modes (A4)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, keine neuen Pakete, alles Plattform
- Architecture: HIGH für Engine/Repository-Trennung und Teststrategie, MEDIUM für Memory-Engine-Details (Fidelity gegenüber IDB wird erst durch die geteilte Suite bewiesen)
- Fractional Index: HIGH (lokal gegen Referenz geprüft)
- Pitfalls: MEDIUM (WebKit/Quota-Engineverhalten nur teilweise belegt)

**Research date:** 2026-12-22
**Valid until:** 2027-01-21 (30 Tage; Plattform-APIs stabil, WebKit-Bugs können sich ändern)
