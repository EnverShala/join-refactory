---
phase: 07-rechtliches-datenhoheit-h-rtung
fixed_at: 2026-12-23T10:25:00Z
review_path: .planning/phases/07-rechtliches-datenhoheit-h-rtung/07-REVIEW.md
iteration: 1
findings_in_scope: 11
fixed: 11
skipped: 0
status: all_fixed
---

# Phase 07: Bericht zu den Review-Korrekturen

**Korrigiert am:** 2026-12-23
**Quelle:** .planning/phases/07-rechtliches-datenhoheit-h-rtung/07-REVIEW.md
**Iteration:** 1

**Zusammenfassung:**
- Befunde im Umfang (Critical + Warning): 11
- Behoben: 11
- Übersprungen: 0
- Info-Befunde IN-01 bis IN-04 lagen außerhalb des Umfangs und sind offen.

**Verifikation:** `npm test` ist grün: Lint, Kontrast, Deps, 495 Unit-Tests und 536 E2E-Tests (davon 1 flaky: `attachments.spec.js` „size error“, im Retry grün). `test:perf` lief separat grün (INP-P30 32/32/48 ms). `npm run build` bricht mit 42 offenen Platzhaltern ab. `node tools/build.mjs --allow-placeholders` erzeugt `dist/`, und die neue Referenzprüfung findet keine fehlenden Dateien.

## Behobene Befunde

### CR-01: nginx-Vorlage verliert CSP und alle Sicherheits-Header auf HTML-Seiten

**Geänderte Dateien:** `docs/hosting-headers.md`, `test/unit/csp.test.mjs`
**Commit:** 063a4f2
**Korrektur:** Die Sicherheits-Header stehen jetzt im Snippet `snippets/join-security.conf`. Es wird auf Server-Ebene und in jedem `location` mit eigenem `add_header` eingebunden. Neue Tests prüfen, dass das Snippet die CSP aus `tools/csp.mjs` inklusive `frame-ancestors` und allen Headern enthält und dass jede `location` mit `add_header` das `include` hat.

### WR-01: Release-Build ohne `/src/main.js` und `/src/i18n/en.js`

**Geänderte Dateien:** `tools/build.mjs`
**Commit:** 776d850
**Korrektur:** `src/main.js` und `src/i18n/*.js` sind jetzt ESM-Entries ohne Hash. Damit liegt `/src/i18n/en.js` in `dist/`, und der dynamische Import zeigt auf dieselbe Datei wie der Modulepreload. Nach dem Build wird jede lokale `src=`/`href=`-Referenz der HTML-Seiten in `dist/` geprüft. Fehlt eine Datei, endet der Build mit Exit 1.

### WR-02: Konto löschen: Timeout macht die Löschung nicht rückgängig

**Geänderte Dateien:** `src/app/auth/local-gateway.js`, `src/app/data-settings.js`, `src/i18n/de.js`, `src/i18n/en.js`, `test/unit/auth-gateway.test.mjs`
**Commit:** db14532
**Korrektur:** `deleteDatabaseWait` bricht bei einem Timeout nicht mehr ab. Bei `onblocked` oder nach 5 s ruft es einmal `onWaiting` auf und wartet weiter auf `onsuccess`/`onerror`. Die UI zeigt dazu den Toast `data.delete.waiting`. Schlägt die Löschung fehl, setzt die UI das Flash `data.delete.error` und lädt die Seite neu, damit das Repo nicht geschlossen stehen bleibt. Der Kommentar ist korrigiert.
**Status:** behoben, menschliche Prüfung nötig (Zustandslogik)

### WR-03: Paralleler Tab kann nach dem Konto-Löschen eine verwaiste DB neu anlegen

**Geänderte Dateien:** `src/app/auth/registry.js`, `src/app/auth/local-gateway.js`, `test/unit/auth-gateway.test.mjs`
**Commit:** c2ea496
**Korrektur:** Vor `deleteDatabase` setzt `Registry#setDeleting` einen Tombstone. `currentAccount` behandelt ein markiertes Konto als nicht vorhanden. Ein Fehler in der DB-Löschung nimmt den Tombstone zurück. Bleibt ein Tombstone liegen (Abbruch), schließen `logIn` und `signUp` mit derselben E-Mail die Löschung ab (erst DB, dann Registry).
**Status:** behoben, menschliche Prüfung nötig (Zustandslogik)

### WR-04: Ungültiges `exportedAt` lässt einen gültigen Import scheitern

**Geänderte Dateien:** `src/data/export.js`, `test/unit/export.test.mjs`
**Commit:** 8ca4f57
**Korrektur:** Ist `exportedAt` kein parsebares Datum, wird es zu `null`. Die Vorschau zeigt dann „-“, und der Import bleibt möglich.

### WR-05: Python-Artefakt `<built-in function input>` im Label des Lösch-Dialogs

**Geänderte Dateien:** `settings.html`, `test/unit/html-rules.test.mjs`
**Commit:** ee1d801
**Korrektur:** Das Label lautet statisch „Gib zur Bestätigung den angezeigten Text ein“. Das `data-i18n` ist entfernt, weil `paintDeleteLabel()` den Text beim Öffnen und beim Sprachwechsel setzt. Eine neue HTML-Regel verbietet `<built-in` und `{platzhalter}`-Reste im statischen Markup.

### WR-06: Import übernimmt `selfContactId` aus fremdem Kontext

**Geänderte Dateien:** `src/data/repository.js`, `src/app/data-settings.js`, `test/unit/replace-all.test.mjs`
**Commit:** d13bf21
**Korrektur:** `replaceAll(parsed, { self })` sucht beim Konto den eigenen Kontakt per E-Mail (getrimmt, ohne Groß-/Kleinschreibung). Ohne Treffer legt es ihn im selben Tx neu an und setzt `selfContactId`. Beim Gast (`self: null`) wird `selfContactId` entfernt und `demoSeeded: true` erzwungen. Ohne Option bleibt das Verhalten wie bisher.
**Status:** behoben, menschliche Prüfung nötig (Zustandslogik)

### WR-07: nginx-Vorlage liefert das ganze Webroot ohne Allowlist aus

**Geänderte Dateien:** `docs/hosting-headers.md`, `test/unit/csp.test.mjs`
**Commit:** 668903e
**Korrektur:** nginx und Caddy setzen jetzt `root /srv/join/dist`. Dazu kommen Deny- bzw. 404-Regeln für Dotfiles, `tools/`, `test/`, `docs/`, `scripts/`, `node_modules/`, `.planning/`, `package*.json`, `*.md`, `*.mjs` und `*.map`. Der Immutable-Cache gilt jetzt für `/src/chunks/` statt für das nicht existierende `/dist/assets/`. Ein Test sichert das ab.

### WR-08: `check-deps` prüft CSS nicht auf externe Ressourcen

**Geänderte Dateien:** `tools/check-deps.mjs`, `test/unit/check-deps.test.mjs`
**Commit:** 2386497
**Korrektur:** `styles/**/*.css` wird jetzt auf `url(//…)`, `url(http…)` und `@import "//…"` geprüft. `IMPORT_RE` erkennt Template-Literal-Imports. Das reale Projekt besteht die Prüfung weiterhin.

### WR-09: Release-Build prüft keine Platzhalter

**Geänderte Dateien:** `tools/check-placeholders.mjs`, `tools/build.mjs`, `package.json`, `test/unit/placeholders.test.mjs` (neu)
**Commit:** bb1be2d
**Korrektur:** `npm run build` bricht ab, solange Platzhalter offen sind (`findPlaceholders()` wird jetzt exportiert). Für lokale Messungen gibt es `npm run build:dev` (`--allow-placeholders`, mit Warnung), und `lighthouse:dist` nutzt `build:dev`. `npm test` ist davon nicht betroffen.

### WR-10: „Alle Daten löschen“ ist nicht atomar mit dem Neu-Seeding

**Geänderte Dateien:** `src/data/repository.js`, `src/data/defaults.js`, `src/data/index.js`, `src/app/data-actions.js`, `test/unit/data-actions.test.mjs`
**Commit:** abd017a
**Korrektur:** `clearAll({ columns, selfContact })` leert die Daten, legt die Standardspalten an (inklusive `meta.seeded`) und erstellt den Self-Kontakt mit `selfContactId`, alles in einem readwrite-Tx. `resetAccountData` nutzt das. Neu ist `defaultColumnSpecs(titles)` (Validierung). Ein Test zeigt, dass ein Fehler beim Kontakt-Put den alten Stand unverändert lässt.
**Status:** behoben, menschliche Prüfung nötig (Zustandslogik)

---

_Korrigiert: 2026-12-23_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
