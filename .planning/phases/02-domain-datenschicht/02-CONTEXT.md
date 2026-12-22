# Phase 2: Domain & Datenschicht – Context

**Gathered:** 2026-12-22 (Smart Discuss, alle Empfehlungen angenommen)
**Status:** Ready for planning
**UI-SPEC:** Übersprungen (Nutzerentscheidung). Die Phase ist fast reine Datenschicht. Das UI-Gate schlug nur an, weil „Requirements“ die Zeichenfolge „ui“ enthält. Die Quota-Meldung nutzt den vorhandenen Toast aus Phase 1 (`src/ui/toast.js`).

<domain>
## Phase Boundary

Eine async, intent-basierte Repository-Schicht über IndexedDB (eigener Mini-Wrapper, keine Abhängigkeit), die später 1:1 gegen ein `HttpRepository` tauschbar ist. Sie umfasst Entitäten, Blob-Anhänge, UUIDs, Fractional Index, Versionen, typisierte Fehler, Schema-Migration, die Anfrage nach persistentem Speicher und eine Quota-Meldung.
Nicht Teil dieser Phase: Views, Auth-UI, Seed-Daten (Phase 3), Export/Import (Phase 7).
Anforderungen: DAT-01, DAT-05.
</domain>

<decisions>
## Implementation Decisions

### Datenmodell und Stores
- **D-01:** Subtasks liegen eingebettet im Task (`subtasks: [{id, title, done}]`). Anhänge stehen als Blob in einem eigenen Store `attachments` (Metadaten im Task: `attachmentIds`, oder Index über `taskId`).
- **D-02:** Stores: `tasks`, `columns`, `labels`, `contacts`, `attachments`, `meta` (Schema-Version, Einstellungen pro Konto). Konten und Session liegen in einer separaten Konto-DB (siehe D-05).
- **D-03:** IDs per `crypto.randomUUID()`. Reihenfolge per Fractional Index (eigene Implementierung, ca. 50 Zeilen, String-Schlüssel, Base62), mit Feld `order` an Tasks und Spalten.
- **D-04:** Jeder Datensatz trägt `version` (Integer, beginnend bei 1) sowie `createdAt` und `updatedAt` (ISO). Ein Update mit veralteter `version` wirft `ConflictError`. Das bereitet die optimistische Nebenläufigkeit für v2 vor.

### Isolation und Mehr-Tab-Betrieb
- **D-05:** Jedes Konto hat eine eigene IndexedDB (`join-<accountId>`), auch der Gast (`join-guest`). Eine kleine Konto-Registry-DB (`join-accounts`) hält die Konten. Das ermöglicht sauberes Löschen nach DSGVO per `deleteDatabase`. Phase 2 liefert die Fabrik `openRepository(accountId)`. Die Konto-Registry folgt in Phase 3, darf hier aber vorbereitet werden.
- **D-06:** Änderungsereignisse: Das Repository ist ein `EventTarget` und feuert `change` mit `{entity, op, id}`. Über `BroadcastChannel('join-<accountId>')` werden die Ereignisse an andere Tabs weitergegeben (andere Tabs laden betroffene Daten neu).

### API
- **D-07:** CRUD pro Entität (`list`, `get`, `create`, `update`, `delete`) plus Absicht-Methoden, mindestens `moveTask(id, {columnId, beforeId?, afterId?})` und `moveColumn(id, {beforeId?, afterId?})`. Den Fractional Index berechnet das Repository, nicht das UI.
- **D-08:** Validierung im Repository (Pflichtfelder, Längen, Enums wie Priorität). Fehler werfen `ValidationError` mit Feldangaben.

### Fehler
- **D-09:** Typisierte Fehlerklassen (`extends Error`, Feld `code`): `NotFoundError`, `ConflictError`, `ValidationError`, `QuotaError`, `StorageUnavailableError` (z. B. privater Modus oder blockierte IDB).

### Speicher
- **D-10:** `navigator.storage.persist()` wird beim ersten Schreibvorgang angefragt, einmalig pro Konto (Merker in `meta`). Ergebnis und `estimate()` gibt eine kleine API `storageStatus()` aus.
- **D-11:** Bei `QuotaExceededError` wirft das Repository einen `QuotaError`. Das UI-Bindeglied zeigt einen Toast mit verständlicher Erklärung (i18n DE/EN): was passiert ist, was man tun kann (Anhänge löschen, ab Phase 7 exportieren).

### Migration
- **D-12:** Eine Versionsnummer in `indexedDB.open(name, VERSION)`. In `onupgradeneeded` laufen die Migrationsschritte von `oldVersion` bis `VERSION` nacheinander (Array von Funktionen). Ein Test migriert v1 → v2 mit Daten ohne Verlust (Test-Migration oder echte zweite Version).

### Tests
- **D-13:** Eine Contract-Suite, zweimal ausgeführt: in Node (`node:test`) gegen einen `MemoryRepository` mit identischer Semantik (Versionen, Fehler, Index) und im Browser (Playwright, drei Engines) gegen `IdbRepository`. Keine neue Abhängigkeit (kein `fake-indexeddb`).
- **D-14:** Reload-Persistenz und Migration ohne Datenverlust werden per Playwright geprüft.

### Claude's Discretion
- Exakte Dateistruktur unter `src/data/` (z. B. `idb.js`, `repository.js`, `memory-repository.js`, `errors.js`, `fractional-index.js`, `migrations.js`).
- Index-Felder in den Stores, Form der JSDoc-Typen, Batch- und Transaktionshelfer.
- Wie die Contract-Suite für Browser und Node geteilt wird (gemeinsames ES-Modul mit injizierter Fabrik).
</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/ui/toast.js` – Toast mit optionaler Aktion (ein Toast mit Aktion schließt nie automatisch). Für die Quota-Meldung.
- `src/app/i18n.js` mit `src/i18n/de.js` und `en.js` – neue Schlüssel für Fehlermeldungen; der Test auf gleiche Schlüsselmengen existiert.
- `src/app/prefs.js` – localStorage nur für UI-Prefs. Nicht für Daten verwenden.

### Established Patterns
- ES-Module ohne Build, JSDoc plus `// @ts-check`, DOM-freie Logik für `node:test`.
- `tools/check-deps.mjs` erzwingt null Laufzeit-Abhängigkeiten.
- CSP-Tests (`test/unit/csp.test.mjs`): keine Inline-Skripte.

### Integration Points
- Phase 3 nutzt `openRepository(accountId)` sowie die Konto-Registry für Auth und Gast-Seed.
- Phase 4/5 nutzen `moveTask` und Änderungsereignisse; Phase 7 Export/Import nutzt `list` und Blobs.
</code_context>

<specifics>
## Specific Ideas
- Die Repository-Methoden sollen die späteren REST-Ressourcen spiegeln (`/tasks`, `/columns`, `/labels`, `/contacts`, `/attachments`).
- Standardspalten beim Anlegen einer neuen DB: To do, In Arbeit, Warten auf Feedback, Erledigt (die Erledigt-Spalte ist als `isDone` markiert). Die Namen über i18n-Schlüssel beim Seed setzen, nicht hart in der DB.
</specifics>

<deferred>
## Deferred Ideas
- `HttpRepository` und Sync gehören zu Milestone v2.
- Export/Import und das Löschen aller Daten kommen in Phase 7.
</deferred>
