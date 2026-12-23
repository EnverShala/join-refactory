---
phase: 02-domain-datenschicht
verified: 2026-12-22T23:00:00Z
status: human_needed
score: 4/4 must-haves verified
overrides_applied: 0
human_verification:
  - test: "Echtes Safari (macOS/iOS): Blob-Speicherung, Quota-Verhalten und Eviction prüfen (steht schon in .planning/MORNING-CHECKS.md)"
    expected: "Anhänge werden als Blob gespeichert, bei voller Quota erscheint der verständliche Toast, persist() wird angefragt"
    why_human: "WebKit in Playwright ist nicht das echte Safari. Eviction nach 7 Tagen und echte Quota lassen sich nicht automatisiert prüfen."
  - test: "Design der API für Phase 4 bestätigen: delete() liefert DeleteSnapshot, restoreDeleted(), unbekannte Label-/Kontakt-IDs ergeben NOT_FOUND (WR-03/WR-04)"
    expected: "Die Form passt zur geplanten Undo-Schicht"
    why_human: "Designentscheidung, die der Review-Fix selbst als prüfbedürftig markiert"
---

# Phase 2: Domain & Datenschicht – Verifikationsbericht

**Ziel:** Async, intent-basierte Repository-Schicht über IndexedDB.
**Status:** human_needed (alle automatisierten Prüfungen bestanden, nur manuelle Restpunkte)
**Re-Verifikation:** Nein, Erstverifikation

## Beobachtbare Wahrheiten (ROADMAP-Erfolgskriterien)

| # | Wahrheit | Status | Evidenz |
|---|----------|--------|---------|
| 1 | Contract-Tests gegen den IDB-Adapter belegen Entitäten, Blobs, UUIDs, Fractional Index, Versionen, typisierte Fehler | VERIFIZIERT | `test/contract/cases.mjs` (64 Fälle) läuft in Node (MemoryEngine, Teil der 220 Unit-Tests) und im Browser per `repository-idb.spec.js` gegen IndexedDB. Selbst ausgeführt: Edge 57/57 grün, Firefox und WebKit 107 bestanden, 0 fehlgeschlagen. |
| 2 | Daten überleben ein Neuladen | VERIFIZIERT | E2E `reload: Daten überleben Neuladen` grün in Edge, Firefox, WebKit. |
| 3 | Persistenter Speicher wird angefragt, volle Quota ergibt verständliche Meldung | VERIFIZIERT | `src/data/storage.js` (`requestPersistence`, einmalig über `meta.persist`, nie awaited, hängt am ersten lokalen Schreiben via `attachPersistence` in `openRepository`). `QuotaError` aus `QuotaExceededError` in `idb-engine.js`. `src/app/storage-notice.js` ist in `src/main.js` verdrahtet, i18n-Schlüssel `storage.quota.message` DE/EN vorhanden. E2E: `persist`, `quota: Toast bei QuotaError`, `echter Quota-Fehler (Chromium, CDP)`, Toast-Entdopplung grün. |
| 4 | Schema-Migration ohne Datenverlust | VERIFIZIERT | `src/data/migrations.js` (eingefrorenes `V1_STORES`, Array von Schritten). E2E `migration: v1 zu v2 ohne Datenverlust` und `fehlschlagender Schritt lässt v1 intakt` grün. |

**Score:** 4/4

## Anforderungsabdeckung

| ID | Plan(s) | Status | Evidenz |
|----|---------|--------|---------|
| DAT-01 | 02-01, 02-02, 02-03, 02-04, 02-06 | ERFÜLLT | Async Repository (`src/data/repository.js`), IDB-Engine, UUIDs, Fractional Index, `version`. In REQUIREMENTS.md abgehakt, Traceability „Complete“. |
| DAT-05 | 02-04, 02-05, 02-06 | ERFÜLLT | Reload-Persistenz und `persist()`-Anfrage per E2E belegt. |

Verwaiste Anforderungen: keine. REQUIREMENTS.md ordnet Phase 2 nur DAT-01 und DAT-05 zu, beide stehen in PLAN-Frontmattern. DAT-02..04 gehören zu Phase 7.

## CONTEXT-Entscheidungen D-01..D-14

| D | Status | Beleg |
|---|--------|-------|
| D-01/D-02 Stores, Subtasks eingebettet, Anhänge separat | eingehalten | `V1_STORES` mit tasks, columns, labels, contacts, attachments (Index `byTask`), meta |
| D-03 UUID, Fractional Index Base62 | eingehalten | `fractional-index.js` (149 Zeilen), `isValidKey` |
| D-04 version/createdAt/updatedAt, ConflictError | eingehalten | Contract-Fälle, `ConflictError` in `idb-engine.js`/`repository.js` |
| D-05 DB pro Konto, `openRepository(accountId)` | eingehalten | `dbName` ergibt `join-<id>`, E2E `isolation: Konten getrennt`. Registry-DB bewusst Phase 3. |
| D-06 EventTarget plus BroadcastChannel | eingehalten | `Repository extends EventTarget`, E2E `tab: change über BroadcastChannel` |
| D-07 CRUD plus moveTask/moveColumn | eingehalten | `repository.js` Zeilen 213 und 244 |
| D-08 Validierung | eingehalten | `schema.js`, `ValidationError` |
| D-09 Fehlerklassen | eingehalten | `errors.js` (NotFound, Conflict, Validation, Quota, StorageUnavailable) |
| D-10 persist einmalig, `storageStatus()` | eingehalten | `storage.js`, E2E `storageStatus: Form` |
| D-11 QuotaError und Toast i18n | eingehalten | siehe Wahrheit 3 |
| D-12 Migrationskette | eingehalten | `MIGRATIONS`, `VERSION = length` |
| D-13 Eine Contract-Suite, Node und Browser, ohne neue Abhängigkeit | eingehalten | Suite geteilt, `package.json` ohne Runtime-Abhängigkeiten, `npm run deps` grün |
| D-14 Reload und Migration per Playwright | eingehalten | siehe oben |

Hinweis: D-13 verlangt „drei Engines“. Die Standardkonfiguration läuft nur Edge, die zusätzlichen Engines nur mit `ALL_BROWSERS=1`. Ich habe sie selbst ausgeführt, alle grün.

## Review-Fixes (02-REVIEW-FIX.md)

Alle 10 (CR-01, WR-01..09) sind im Code nachweisbar: `seedColumns` (atomar), `assertId`, idempotentes `markClosed`, Referenzprüfung, `DeleteSnapshot`/`restoreDeleted`, eingefrorenes `V1_STORES`, `isValidKey`, `toastOnce`, Subtask-Duplikatprüfung, privates `#write` (Zeile 359 ff. und Git-Log zeigen die Commits). Die zugehörigen Tests laufen grün (220/220 Unit, 57/57 E2E).

## Ausgeführte Prüfungen

| Befehl | Ergebnis |
|--------|----------|
| `npm run test:fast` | 220 bestanden, 0 fehlgeschlagen (Lint, Kontrast, Deps, Unit) |
| `npx playwright test repository-idb.spec.js storage.spec.js` (Edge) | 57 bestanden |
| Dasselbe mit `ALL_BROWSERS=1`, Firefox und WebKit | 107 bestanden, 7 übersprungen (Chromium-only CDP-Test u. ä.), 0 fehlgeschlagen |

## Anti-Pattern

`TBD/FIXME/XXX` in `src/data`, `test/contract`, `src/app/storage-notice.js`: keine Treffer. Keine Stubs gefunden.

## Menschliche Prüfung

1. Echtes Safari (Blob, Quota, Eviction), bereits in MORNING-CHECKS.md. Blockiert nicht, weil WebKit-Automatisierung die Kriterien abdeckt.
2. API-Form von `delete`/`restoreDeleted` und die `NOT_FOUND`-Strategie für Referenzen vor Phase 4 bestätigen (vom Fixer selbst als prüfbedürftig markiert).

## Fazit

Das Phasenziel ist erreicht. Keine Lücken. Status `human_needed` nur wegen der zwei oben genannten manuellen Punkte.

---

_Verifiziert: 2026-12-22_
_Verifier: Claude (gsd-verifier)_
