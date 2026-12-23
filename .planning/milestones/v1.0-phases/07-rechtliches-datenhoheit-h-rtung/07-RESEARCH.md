# Phase 7: Rechtliches, Datenhoheit & Härtung - Research

**Researched:** 2026-12-23
**Domain:** Statische Rechtsseiten (DE/EN), Export/Import/Löschung auf IndexedDB, Sicherheits- und Performance-Härtung, Cross-Browser, Flake-Härtung
**Confidence:** MEDIUM-HIGH (Code, Lighthouse-Spike und Playwright-Fakten verifiziert; Rechtstexte bleiben Vorlage und brauchen juristische Prüfung)

**Phase requirement IDs (aus ROADMAP.md Phase 7):** LEG-01, LEG-02, LEG-03, LEG-04, DAT-02, DAT-03, DAT-04, QLT-01, QLT-02

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Eigene statische HTML-Seiten pro Sprache (z. B. `imprint.de.html`/`imprint.en.html`, `privacy.de.html`/`privacy.en.html`, ggf. `accessibility.*`), erreichbar über saubere URLs. Verlinkt aus Footer, Login und Registrierung.
- **D-02:** Betreiberdaten als klar markierte Platzhalter (`[NAME]`, `[ADRESSE]`, `[E-MAIL]` …). Ein sichtbarer Hinweis im Quelltext und in der Morgen-Checkliste: Daten ausfüllen und juristisch prüfen lassen.
- **D-03:** Die Datenschutzerklärung beschreibt die tatsächliche Verarbeitung: alles lokal (IndexedDB, localStorage für Prefs, sessionStorage für die Session), keine Cookies, keine Drittanbieter, selbst gehostete Fonts.
- **D-04:** Export als eine JSON-Datei (`join-export-<datum>.json`) mit Schema-Version, allen Entitäten und Anhängen als Base64 (Data-URL) eingebettet. Download per Blob-URL.
- **D-05:** Import ersetzt nach Bestätigungsdialog die vorhandenen Daten des aktuellen Kontos. Geprüft werden Schema-Version (ältere migrieren, neuere ablehnen) und Struktur, mit verständlicher Fehlermeldung. Atomar: bei einem Fehler bleibt der alte Stand erhalten.
- **D-06:** „Alle Daten löschen“ (Inhalte leeren, Konto bleibt) und „Konto löschen“ (`deleteDatabase` plus Registry-Eintrag plus Session) in `/settings`, jeweils mit Bestätigung (Eingabe bzw. explizite Bestätigung).
- **D-07:** Automatisiert: axe (WCAG 2.2 AA-Tags) auf allen Seiten, beiden Themes, beiden Sprachen und bei offenen Dialogen; Lighthouse (lokal per Chrome, falls ohne neue Abhängigkeit möglich, sonst Messskript und Checkliste); INP- und Performance-Test mit 200 Tasks auf dem Board (Playwright, Zeitmessung der Interaktionen < 200 ms).
- **D-08:** Manuell, auf der Morgen-Checkliste: NVDA plus Firefox, VoiceOver plus Safari, 200 % Zoom und Reflow bei 320 px, Tastaturdurchlauf.
- **D-09:** CSP und Sicherheits-Header in `serve.mjs` prüfen und dokumentieren (Vorlage für Produktions-Hosting).

### Claude's Discretion
Struktur des Export-JSON (Feldnamen, Versionierung), Formulierung der Rechtstexte als Vorlage, Lighthouse-Integration.

### Deferred Ideas (OUT OF SCOPE)
- ZIP-Export: nicht in v1.
- Import mit Zusammenführen: nicht in v1.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| LEG-01 | Impressum, Datenschutz, Barrierefreiheitserklärung als statische, ohne JS lesbare Seiten | Abschnitt „Rechtsseiten“: Dateischema `<name>.<lang>.html`, Sprachauswahl `/imprint` per Accept-Language, `theme-init.js`-Falle, `legal.css` |
| LEG-02 | Barrierefreiheitserklärung mit Feedback-Kontakt und Schlichtungsstelle, beruht auf echter Prüfung | Pflichtgliederung (BITV 2.0 § 7, BGG § 12b, EU 2018/1523), Audit-Ergebnisse aus axe/Lighthouse/manuell fließen ein |
| LEG-03 | Hilfe-Seite zur Bedienung | Hilfe als öffentliche statische Seite je Sprache (Entscheidung R2), `<details name>` |
| LEG-04 | Alle Views bestehen axe ohne Verstöße plus manueller Tastatur-/Screenreader-Test | Erweiterung `a11y.spec.js` (Seitenliste, Dialoge), Lighthouse-a11y 100 im Spike belegt, manuelle Punkte in MORNING-CHECKS |
| DAT-02 | Export aller Daten als JSON | Format `join-export` v1, konsistenter Lese-Tx, FileReader-Data-URL, Blob-Download |
| DAT-03 | Alle Daten bzw. Konto vollständig löschen | `clearAll`-Tx + Re-Seed, `deleteAccount` mit Reihenfolge DB -> Registry -> Session |
| DAT-04 | Export wieder importieren | `parseExport`/`migrate`/`replaceAll`, atomar über Tx, Graph-Validierung, 50-MB-Limit |
| QLT-01 | Lighthouse Performance >= 95, Accessibility 100 auf allen Views | Lighthouse 13.9.1 per Playwright-Persistent-Context verifiziert (Spike), Risiko `/board` LCP, CSS-`@import`-Kette, optionaler esbuild-Release |
| QLT-02 | Interaktionen bei 200 Tasks < 200 ms INP | Event-Timing-Messung in eigenem Perf-Projekt (seriell), Seeding per Import statt 200 Einzel-Creates |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- Stack: Vanilla HTML, natives CSS, Vanilla ES-Module, **keine Laufzeit-Abhängigkeiten**; Build-Tooling nur wenn unvermeidbar (esbuild erst einführen, wenn Lighthouse oder ein Wasserfall es belegt).
- A11y: WCAG 2.2 AA / BITV 2.0, Zielgrößen >= 24 px, Fokus nicht verdeckt, `prefers-reduced-motion`, Tastatur-Alternative.
- DSGVO: nur selbst gehostete Assets, keine Drittanbieter-Requests, keine Cookies ohne Notwendigkeit.
- i18n: DE/EN, eigene Lösung; **statische Rechtstexte als separate HTML-Seiten pro Sprache**, nicht über Key-Tabellen.
- Tests: `node:test`, Playwright, `@axe-core/playwright`; Logik DOM-frei halten.
- Alle Ausgaben an den Nutzer ausschließlich auf Deutsch; im autonomen Lauf nicht fragen, MORNING-CHECKS sammeln, nie pushen (Memory).
- Änderungen nur über GSD-Workflow.

## Summary

Phase 7 hat drei weitgehend unabhängige Stränge. (1) **Statische Inhalte:** sechs Rechtsseiten plus zwei Hilfeseiten als reine HTML-Dateien (`<name>.<lang>.html`), ohne App-Shell und ohne JS-Pflicht, mit eigener `legal.css`. Der Server liefert `/imprint` etc. per Accept-Language aus, die App-Links werden per kleinem Helfer auf `/<name>.<locale>` gesetzt. Wichtigste Falle: `src/boot/theme-init.js` setzt `html.lang` aus localStorage und würde die feste Sprache einer statischen Seite überschreiben (WCAG 3.1.1). (2) **Datenhoheit:** ein DOM-freies Modul `src/data/export.js` (`buildExport`, `parseExport`, `migrate`) plus zwei neue atomare Repository-Methoden (`replaceAll`, `clearAll`) und `LocalAuthGateway.deleteAccount`. Das Repository hat die dafür nötige Eigenschaft bereits: ein `readwrite`-Tx über beliebig viele Stores, in der `MemoryEngine` mit Snapshot-Rollback testbar. CSP-Falle: `fetch('data:...')` ist durch `default-src 'self'` blockiert, Data-URLs müssen per `FileReader` erzeugt und per `atob` dekodiert werden. (3) **Härtung:** Lighthouse 13.9.1 läuft lokal gegen die Seiten, auch gegen geschützte Seiten, wenn Edge per Playwright als Persistent-Context mit `--remote-debugging-port` gestartet wird (Spike: Accessibility 100 auf login, dashboard, board, settings, help; Performance 0.97 bis 0.99, aber `/board` fiel in einem Lauf auf 0.80 wegen LCP 5,3 s). Das ist das größte Risiko für QLT-01: 26 serielle CSS-`@import`s, ~376 KB ungebündeltes JS (~100 KB gzip) und eine tiefe Modulkette. Empfohlen: Messen auf dem Dev-Server (Median aus 3), bei < 95 den optionalen esbuild-Release-Build (`dist/`) einführen und dort messen.

Der Bestand an Tests ist groß (449+ E2E, 382 Unit). Bekannte Flakes sind Lastprobleme beim Gesamtlauf (parallel, 22-s-Seeding von 200 Tasks gegen 30-s-Timeout). Die Lösung ist strukturell: Perf-Specs in ein eigenes serielles Playwright-Projekt, Seeding per Bulk-Import, `failOnFlakyTests` mit `retries: 1` als Netz.

**Primary recommendation:** Zuerst das DOM-freie Datenmodul (`export.js`, `replaceAll`, `clearAll`, `deleteAccount`) mit `node:test` bauen, weil Seeding der Perf-Tests und UI davon abhängen; parallel statische Seiten per Vorlage erzeugen; Lighthouse-Skript früh einführen, um die `/board`-Messung vor dem Rest der Phase zu kennen.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Rechtsseiten, Hilfe (statisch) | CDN / Static | Frontend-Server (`serve.mjs`: Sprachwahl) | Reines HTML/CSS, kein JS nötig, Sprachwahl per Accept-Language beim Server bzw. nginx |
| Link-Sprachwahl in der App | Browser / Client | — | `data-legal`-Links an `getLocale()` anpassen (localStorage-Wahl ist dem Server unbekannt) |
| Export aufbauen, Import parsen/validieren/migrieren | Browser / Client (DOM-freies Modul) | — | Daten liegen nur lokal; später gleiche Logik als Server-Import-Validierung wiederverwendbar |
| Atomares Ersetzen / Leeren | Database / Storage (IDB-Tx via Repository) | Browser | Atomarität nur im Tx, nicht im Aufrufer |
| Konto löschen (DB, Registry, Session) | Browser / Client (`LocalAuthGateway`) | Database / Storage | Heute lokale Auth-Simulation; in v2 ersetzt `HttpGateway` die Methode |
| CSP / Sicherheits-Header | Frontend-Server (`serve.mjs`) | CDN / Static (Vorlage für Hosting) | Header gehören an den Auslieferer; Meta-CSP bleibt Fallback |
| Lighthouse / INP-Messung | Test-Tooling (Node + Playwright) | — | Kein Laufzeitcode |
| Release-Build (optional) | Build-Tooling (esbuild, dev-only) | — | Nur Minify/Bundle, Quelle bleibt unverändert |

## Standard Stack

### Core (nichts Neues zur Laufzeit)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Vanilla ES-Module, IndexedDB-Wrapper (Bestand) | — | Export/Import/Löschung | `Repository` + Engines tragen alles; keine Runtime-Abhängigkeit [VERIFIED: Codebase] |
| `node:test` / `node:assert` | Node 24+ (lokal 26.1.0) | Unit-Tests der DOM-freien Module | Bestand [VERIFIED: package.json] |
| `@playwright/test` | 1.66.1 | E2E, Perf-Projekt, Cross-Browser | Bestand, `failOnFlakyTests` vorhanden [VERIFIED: node_modules/playwright/types/test.d.ts] |
| `@axe-core/playwright` | 4.14.1 | a11y-Gate | Bestand; Lighthouse 13.9.1 bündelt dasselbe axe-core 4.14.1 [VERIFIED: npm view lighthouse@13.9.1 dependencies] |

### Supporting (neue devDependencies)
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `lighthouse` | 13.9.1 (exakt pinnen) | QLT-01-Messung (Performance, Accessibility) | `npm run lighthouse`, nicht Teil von `npm test` (Scoring ist rauschbehaftet) |
| `esbuild` | 0.28.2 (exakt pinnen) | **Optionaler** Release-Build (Minify, CSS-Bündel, ESM-Splitting) | Nur wenn die Lighthouse-Messung auf dem Dev-Server `/board` < 95 (Median aus 3) zeigt |

`tools/check-deps.mjs` hat eine `DEV_ALLOW`-Liste: beide Namen dort ergänzen (Test `check-deps.test.mjs` anpassen). `lighthouse` bringt ca. 62 Pakete (nur dev, `puppeteer-core` inklusive) [VERIFIED: Spike-Installation, 73 Pakete installiert].

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `lighthouse` devDependency | Eigenes CDP-Messskript (LCP/CLS/Longtask/Transfer) | Keine neue Abhängigkeit, liefert aber nicht die geforderte Lighthouse-Zahl. Nur Fallback, falls die Installation scheitert (D-07 „sonst Messskript“). |
| Lighthouse-CLI | Node-API aus Playwright-Persistent-Context | CLI erreicht geschützte Seiten nicht (Session liegt im Browser-Profil); die API-Variante ist im Spike verifiziert |
| esbuild | kein Build | Kein Gewicht, aber `@import`-Wasserfall und Modulkette bleiben (siehe Pitfall 6) |
| ZIP-Export | JSON mit Base64 | ZIP ist deferred (CONTEXT) |

**Installation:**
```bash
npm install --save-dev --save-exact lighthouse@13.9.1
# optional, nur nach Messbefund:
npm install --save-dev --save-exact esbuild@0.28.2
```

**Version verification:** `npm view lighthouse version` -> 13.9.1 (modified 2026-12-23), Repo `github.com/GoogleChrome/lighthouse`; `npm view esbuild version` -> 0.28.2, Repo `github.com/evanw/esbuild`, `scripts.postinstall = node install.js` (lädt das plattformspezifische Binary aus dem npm-Paket `@esbuild/*`; Standardverhalten, dennoch vor dem Einsatz in `package-lock.json` auf die `@esbuild/win32-x64`-Optional-Dependency prüfen).

## Package Legitimacy Audit

| Package | Registry | Age | Downloads | Source Repo | slopcheck | Disposition |
|---------|----------|-----|-----------|-------------|-----------|-------------|
| lighthouse | npm | 14 yrs (created 2012) | sehr hoch (nicht abgefragt) | github.com/GoogleChrome/lighthouse | [OK] | Approved |
| esbuild | npm | 9 yrs (created 2017) | sehr hoch (nicht abgefragt) | github.com/evanw/esbuild | [OK] | Approved (postinstall `node install.js` ist Standard, siehe oben) |

**Packages removed due to slopcheck [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none
Beide Namen stehen zusätzlich in CLAUDE.md bzw. sind offizielle Projekte; `slopcheck scan` auf ein Test-`package.json` meldete `2 OK`. [VERIFIED: slopcheck + npm view]

## Architecture Patterns

### System Architecture Diagram

```
                       Einstellungen (/settings, geschützt)
                     ┌──────────────────────────────────────────┐
 Klick "Export" ───► │ dynamic import('../data/export.js')      │
                     │  repo.exportSnapshot()  (EIN readonly-Tx │
                     │   über 6 Stores, konsistent)             │
                     │  Blobs ─FileReader─► data:-URL (CSP-frei)│
                     │  Blob(parts) ► <a download> ► Datei      │──► join-export-YYYY-MM-DD.json
                     └──────────────────────────────────────────┘     localStorage join.lastExport

 Datei wählen ─► size<=50MB? ─► file.text() ─► JSON.parse ─► parseExport(text)
                                   │ Fehler 'too-large'/'read'  │ format? schemaVersion?
                                   ▼                            ▼
                              Fehlerbox (role=alert)    version > CURRENT ► Fehler 'version-newer'
                                                        version < CURRENT ► migrate(doc) (Kette)
                                                        validateRecord je Datensatz (strikt)
                                                        data:-URL ► atob ► Blob (Typ+Größe+Magic)
                                                        Graph prüfen (Spalten, Labels, Kontakte, Tasks)
                                                              │ ok
                                         Zusammenfassung ◄────┘
                                              │ "Daten ersetzen" (destruktiv)
                                              ▼
                     repo.replaceAll(parsed)  ── EIN readwrite-Tx ──► clear 5 Stores, put alle, meta-Allowlist
                                              │ Fehler/Quota ► Tx abort ► alter Stand bleibt
                                              ▼
                                   Events (op 'restore', id '*') + Reload der Seite

 "Alle Daten löschen" ► Checkbox ► repo.clearAll() (Tx) ► seedDefaultColumns + Self-Kontakt (Konto) ► Reload
 "Konto löschen"      ► Eingabe E-Mail/LÖSCHEN ► alle Handles schließen ► deleteDatabase(join-<id>)
                         ► registry.remove(id) ► clearSession + lastExport entfernen ► Flash ► /login

 Rechtsseiten:  Browser ─GET /imprint─► serve.mjs ─Accept-Language─► imprint.de.html | imprint.en.html
                (Vary: Accept-Language; direkte URLs /imprint.de /imprint.en; hreflang-Alternativen)
                App-Footer-Links ─JS─► /imprint.<locale> (Locale aus localStorage)
```

### Recommended Project Structure
```
imprint.de.html  imprint.en.html          # statisch, kein App-JS
privacy.de.html  privacy.en.html
accessibility.de.html  accessibility.en.html
help.de.html     help.en.html             # öffentlich, statisch (Entscheidung R2)
styles/legal.css                          # nur diese Seiten (importiert reset/tokens/base/layout selektiv)
src/data/export.js                        # buildExport, parseExport, migrate, exportFileName, EXPORT_LIMITS
src/data/export-migrations.js             # { 1: identity-Schritt-Tabelle } (angehängt, nie verändert)
src/app/legal-links.js                    # setzt href der [data-legal]-Links nach Locale
src/app/data-settings.js                  # UI-Bindung Export/Import/Löschen (nur per import() bei Klick)
tools/check-placeholders.mjs              # listet verbliebene [..]-Platzhalter (Release-Gate, nicht in npm test)
tools/lighthouse-audit.mjs                # Playwright-Persistent-Context + lighthouse-API
tools/build.mjs                           # optional (esbuild), erst nach Messbefund
docs/hosting-headers.md                   # CSP/Header-Vorlage (nginx/Caddy), D-09
test/unit/export.test.mjs  test/unit/replace-all.test.mjs  test/unit/legal-pages.test.mjs
test/e2e/data.spec.js  legal.spec.js  perf-inp.spec.js(Projekt perf)
```

### Pattern 1: Export-/Importformat `join-export` v1 (Discretion D-04, aufgelöst)
**What:** Eine JSON-Datei, Datensätze 1:1 wie gespeichert (dann passt `validateRecord(…, 'record')` ohne Mapping), Anhänge mit `data` (Data-URL) statt `blob`.
```json
{
  "format": "join-export",
  "schemaVersion": 1,
  "exportedAt": "2026-12-23T10:00:00.000Z",
  "data": {
    "columns": [{ "id": "…", "version": 1, "createdAt": "…", "updatedAt": "…", "order": "a0", "title": "…", "isDone": false, "wipLimit": null }],
    "labels": [], "contacts": [], "tasks": [],
    "attachments": [{ "id": "…", "taskId": "…", "name": "bild.webp", "type": "image/webp", "size": 12345, "version": 1, "createdAt": "…", "updatedAt": "…", "data": "data:image/webp;base64,AAAA…" }],
    "meta": { "selfContactId": "…", "labelsSeeded": true, "seeded": { "at": "…" }, "demoSeeded": true }
  }
}
```
Regeln: `schemaVersion` ist die Version des **Datenmodells** (nicht der IDB-Version; beide sind heute 1, ein Unit-Test koppelt „Änderung von `CURRENT_SCHEMA_VERSION` braucht einen Eintrag in der Migrationstabelle“). **Kein** Konto-Name, keine E-Mail, kein Hash, keine Session, kein `persist`-Meta im Export (Datensparsamkeit; die Identität des Zielkontos bleibt beim Import unberührt). Meta-Allowlist: `selfContactId`, `labelsSeeded`, `seeded`, `demoSeeded` (verhindert doppeltes Seeding und hält den Self-Kontakt konsistent). Dateiname per reiner Funktion `exportFileName(date)` mit lokalem Datum: `join-export-YYYY-MM-DD.json`.

**Versionierung/Migration:** `CURRENT_SCHEMA_VERSION = 1`. `migrate(doc, steps = STEPS)` läuft `while (doc.schemaVersion < CURRENT) doc = steps[doc.schemaVersion](doc)`; heute ist die Tabelle leer außer dem Dokument, getestet wird die Kette mit einer injizierten Schrittetabelle (synthetisches v0 -> v1). Neuere Version: `ImportError('version-newer')`. Ungültige Version (nicht ganzzahlig, < 1): `'format'`.

### Pattern 2: Atomar ersetzen (Discretion, DAT-04, D-05)
**What:** Neue Repository-Methoden, **ein** `#write`-Tx über `['tasks','columns','labels','contacts','attachments','meta']`.
- Engine-Schnittstelle um `clear()` erweitern (`StoreApi`), in beiden Engines; MemoryEngine: `map.clear()` im Arbeitskopie-Tx (Rollback automatisch), IDB: `store.clear()`.
- `replaceAll(parsed)`: Datensätze sind **bereits** per `validateRecord` geprüft (Import-Modul). Reihenfolge im Tx: clear aller fünf Stores, put `columns`, `labels`, `contacts`, `tasks`, `attachments`; Meta: nur Allowlist-Schlüssel setzen, `persist` bleibt unangetastet, die übrigen Meta-Schlüssel (außer `persist`) werden gelöscht. Wirft ein `put` (Quota), bricht der Tx ab: alter Stand bleibt (IDB: `tx.abort()`, Memory: Klon wird verworfen).
- Events: ein `change`-Event pro Entity `{ entity, op: 'restore', id: '*', remote: false }` plus Channel-Nachricht; andere Tabs laden neu (Handler dürfen `id: '*'` nicht als echte ID nachschlagen, siehe Pitfall 9). Die Import-UI lädt die Seite zusätzlich neu.
- `clearAll()`: gleicher Tx, aber ohne Put; danach (Konto) `seedDefaultColumns` und Self-Kontakt neu anlegen, `labelsSeeded` zurücksetzen, damit ein frisches Konto-Verhalten entsteht. Gast: `demoSeeded` bleibt gesetzt, damit nach dem Löschen **nicht** erneut die Demo erscheint.

### Pattern 3: Konto löschen (D-06, DAT-03)
Reihenfolge ist sicherheitsrelevant: **DB -> Registry -> Session**. Scheitert das Löschen der DB, bleibt das Konto samt Daten erhalten (Retry möglich). Scheitert die Registry-Entfernung nach erfolgreichem DB-Löschen, existiert ein leeres Konto (unkritisch, wiederholbar). Umgekehrt entstünde eine verwaiste DB mit Personendaten ohne Konto. Schritte: (1) alle Handles der eigenen Seite schließen (Seiten-Repo, Palette-Repo etc.; `openIdb` schließt bei `versionchange` automatisch, auch in anderen Tabs), (2) `indexedDB.deleteDatabase(dbName(id))`, `onblocked` **nicht** als Fehler werten, sondern auf `onsuccess` warten (Timeout 5 s, dann Fehlermeldung „Löschen fehlgeschlagen“); der bestehende `deleteDb` in `createAuthGateway` lehnt bei `onblocked` sofort ab und ist dafür zu strikt, (3) `registry.remove(id)` (löscht E-Mail, Name, Hash), (4) `clearSession`, `join.lastExport`/`join.exportReminder` entfernen (Theme/Sprache sind keine Kontodaten und bleiben), (5) Flash `auth.accountDeleted` setzen, `location.replace('/login')`. Gast: Schritt 3 entfällt (kein Registry-Eintrag), Gast-Login seedet danach erneut die Demo.

### Pattern 4: Rechtsseiten-Template
Alle sechs Rechtsseiten und beide Hilfeseiten teilen ein Gerüst (Kopfleiste Logo-Link / „Zur App“ / Sprachlink, `h1`, Stand, Platzhalterbox, Inhaltsübersicht bei Datenschutz/Barrierefreiheit, Abschnitte, Footer-Nav „Rechtliches“). Da kein Build existiert, entstehen die acht Dateien einmalig aus einer Vorlage und werden danach von Hand gepflegt; ein Unit-Test (`legal-pages.test.mjs`) hält die Struktur synchron (siehe Validation Architecture).
Pflicht je Seite: `<html lang="de|en" data-lang-fixed>`, eindeutiger `<title>`, Meta-CSP (`CSP_META`), `<meta name="color-scheme" content="dark light">`, `<link rel="alternate" hreflang>` auf die andere Fassung, `theme-init.js` als erstes Script (für Dark/Hell-Wahl), **kein** `public.js`/`i18n`, `legal.css`.
Sprachwahl in `serve.mjs`: reine Funktion `pickLang(acceptLanguage)` (q-Werte, Default `de`); `/imprint` liefert 200 mit `Vary: Accept-Language` und `Content-Language`; `/imprint.de`/`/imprint.en` sind die kanonischen, direkt verlinkbaren URLs. Die `ALLOW`-Regex in `serve.mjs` muss die neuen Namen kennen (`^/(imprint|privacy|accessibility|help)\.(de|en)\.html$`), und die Clean-URL-Logik behandelt `extname('/imprint.en') === '.en'` als „keine Dateiendung“ (Sonderfall, sonst 404). Für Produktion: nginx `map $http_accept_language $join_lang { default de; ~^en en; }` plus `try_files /$name.$join_lang.html`.

### Anti-Patterns to Avoid
- **`fetch(dataURL)` zum Dekodieren:** durch `default-src 'self'` (connect-src-Fallback) blockiert. Stattdessen `atob` + `Uint8Array`.
- **`innerHTML` mit Importinhalten** (Lint verbietet es ohnehin): Dateiname, Titel und Fehlertexte nur per `textContent`.
- **Import über `repo.tasks.create` in Schleife:** nicht atomar, 200 Tasks dauern ~22 s. Immer `replaceAll`.
- **Export aus mehreren `list()`-Aufrufen:** nicht konsistent. Ein `exportSnapshot()`-Tx.
- **Registry zuerst löschen:** verwaiste Daten (siehe Pattern 3).
- **Blanket-`retries` zur Flake-Verdeckung:** nur mit `failOnFlakyTests`, sonst werden echte Wackler unsichtbar.
- **Lighthouse im Gesamtlauf `npm test`:** Scoring schwankt (0.80 bis 0.99 für dieselbe Seite im Spike).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Datensatz-Validierung beim Import | eigene Feldprüfung | `validateRecord(entity, rec)` (Modus `record`) | Strikt (unbekannte Felder abgelehnt), enthält UUID-, ISO-, Order-Key-, Enum-, Limit-Regeln; Importdatei ist feindliche Eingabe |
| Base64 -> Bytes | eigene Dekodierung | `atob` + `Uint8Array.from(bin, c => c.charCodeAt(0))` (chunked) | `fetch(data:)` ist per CSP gesperrt; `Uint8Array.fromBase64` ist noch nicht überall verfügbar [ASSUMED] |
| Bytes -> Data-URL | manuelles `btoa` über große Strings | `FileReader.readAsDataURL(blob)` | Kein Stack-/Speicherproblem, CSP-unabhängig |
| Atomarität | Rollback-Logik im Aufrufer | IDB-Transaktion (`#write`) | Tx-Abbruch ist die einzige zuverlässige Atomarität |
| Datei-Download | Server-Roundtrip | `Blob` + `URL.createObjectURL` + `<a download>` (`object-url-scope.js` existiert) | Kein Netzwerk, DSGVO-freundlich |
| Sprachaushandlung | Cookie/IP | `Accept-Language` plus explizite URLs | Projektregel: nie per IP, keine Cookies |
| Performance-Zahl „Lighthouse“ | eigene Score-Formel | `lighthouse` API | Offizielle Gewichtung (LCP/TBT/CLS) |
| a11y-Score | eigene Heuristik | `@axe-core/playwright` (Bestand) | Lighthouse-a11y ist ein axe-Teilsatz |
| Minify/Bundle (falls nötig) | eigenes Skript | `esbuild` | Nur wenn Messbefund es verlangt |

**Key insight:** Alles, was „atomar“, „validiert“ oder „kodiert“ heißt, steht bereits im Bestand (Tx, `validateRecord`, FileReader). Neu ist nur der Rahmen (Format, Graph-Prüfung, Reihenfolge).

## Runtime State Inventory

Phase ist kein Rename/Refactor; ein Teilaspekt (Konto löschen) berührt aber Laufzeitzustand. Inventar der Daten, die „Konto löschen“ und „Alle Daten löschen“ erfassen müssen:

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | IndexedDB `join-<accountId>` (tasks, columns, labels, contacts, attachments, meta), `join-accounts` (E-Mail, Name, Salt, Hash), Gast: `join-guest` | `deleteDatabase(join-<id>)` + `registry.remove(id)` (Datenmigration/Löschung, kein Code-Rename) |
| Live service config | None — verified: keine externen Dienste (Grep auf `fetch`/`http` in `src`, Netzwerktest `network.spec.js`) | — |
| OS-registered state | None — verified: reine Webanwendung, kein Service Worker (`grep serviceWorker src` ohne Treffer) | — |
| Secrets/env vars | None — Passwort-Hash lebt in der Registry-DB (wird mit dem Konto gelöscht) | — |
| Build artifacts | `localStorage`: `join.session` (bei „Angemeldet bleiben“), `join.theme`, `join.lang`, `join.density`, `join.shortcuts`, neu `join.lastExport`; `sessionStorage`: `join.session`, `join.nav`, `join.flash` [VERIFIED: grep `src`] | Kontobezogen: `join.session`, `join.lastExport`, Erinnerungs-Merker entfernen. Prefs (`theme`, `lang`, `density`, `shortcuts`) sind Geräteeinstellungen und bleiben; in der Datenschutzerklärung aufführen |

Beim Auto-Seed ist `localStorage` nicht kontoscharf (Schlüssel ohne Konto-ID). `join.lastExport` daher mit Konto-ID im Wert (`{ "<accountId>": "<iso>" }`) oder Schlüssel `join.lastExport.<accountId>` speichern; Entscheidung R6.

## Common Pitfalls

### Pitfall 1: `theme-init.js` überschreibt `lang` der statischen Seiten
**What goes wrong:** `theme-init.js` setzt `root.lang` aus `localStorage['join.lang']`. Auf `imprint.en.html` mit gespeichertem „de“ würde `lang="de"` entstehen (WCAG 3.1.1 Verstoß, axe `html-lang-valid` bzw. falsche Sprechersprache), und es lädt `en.js` per `modulepreload` unnötig.
**How to avoid:** `theme-init.js` überspringt Sprache, wenn `<html data-lang-fixed>` gesetzt ist; Unit-Test in `theme-init.test.mjs` ergänzen. `html-rules.test.mjs` verlangt heute `<html lang="de">` für **alle** Root-HTMLs: Regel auf „lang passend zum Dateisuffix `.en.html`/sonst `de`“ umstellen und `id="announcer"` für statische Seiten ausnehmen.
**Warning signs:** axe-Fehler `html-lang-valid` auf EN-Seiten nur bei gesetztem `join.lang`.

### Pitfall 2: CSP blockiert `fetch(data:)` und große Blob-Operationen
**What goes wrong:** Import dekodiert Anhänge mit `fetch(dataUrl).then(r => r.blob())` und scheitert still mit CSP-Verletzung (`connect-src` fällt auf `default-src 'self'`).
**How to avoid:** `atob`; Regex `^data:(image/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]*={0,2})$`, Länge prüfen (<= 4/3 * 5 MiB), dekodierte Größe == `size`, Magic-Bytes passend zum Typ (PNG `89 50 4E 47`, JPEG `FF D8 FF`, GIF `47 49 46 38`, WebP `RIFF....WEBP`). Der Download-Link (`blob:` + `download`) braucht **keine** CSP-Änderung [ASSUMED, per E2E-Download-Test abzusichern]; `img-src blob:` existiert bereits für Anhänge. UI-SPEC-Aussage „CSP erlaubt blob: nur für Download-Links“ bedeutet: **keine** Lockerung ergänzen.

### Pitfall 3: Referenzen im Import zeigen ins Leere
**What goes wrong:** Datei enthält Task mit `columnId`, die es nicht gibt, oder Anhang ohne Task. `validateRecord` prüft nur Form, nicht den Graphen; `replaceAll` im Tx umgeht `#prepare` (Referenzprüfung), das Board würde beim Rendern brechen.
**How to avoid:** Reine Funktion `validateGraph(data)` vor dem Tx: `task.columnId ∈ columns`, `labelIds ⊂ labels`, `assigneeIds ⊂ contacts`, `attachment.taskId ∈ tasks`, <= 1 Spalte `isDone` (Erledigt-Invariante WR-04), IDs je Entität eindeutig, `meta.selfContactId` ∈ contacts oder entfernt, Anzahl Anhänge je Task <= 10 (`MAX_IMAGES`), Gesamtzahlen gedeckelt (z. B. je Entität 20 000).

### Pitfall 4: `deleteDatabase` hängt (blocked)
**What goes wrong:** Offene Verbindungen (zweiter Tab, Palette-/Dashboard-Repository) blockieren; `onblocked` feuert, danach passiert nichts.
**How to avoid:** Eigene Handles zuerst schließen; `openIdb` schließt andere Tabs über `onversionchange`; auf `onsuccess` warten, `onblocked` nur protokollieren, harter Timeout. Test mit zwei Tabs (E2E).

### Pitfall 5: Safari/WebKit-Eigenheiten bei Blobs
**What goes wrong:** Playwright-WebKit (Windows) kann keine Blobs in IndexedDB speichern (`blob-unsupported`); ein Export-Round-Trip mit Anhang scheitert dort, nicht der Code. Echtes Safari verhält sich anders (MORNING-CHECKS Phase 2).
**How to avoid:** E2E-Tests mit Anhängen per Capability-Probe überspringen (wie Phase 2/4), Round-Trip in echtem Safari auf die Morgen-Checkliste. Unit-Tests (MemoryEngine) decken die Logik browserunabhängig ab.

### Pitfall 6: Lighthouse `/board` schwankt stark (LCP bis 5,3 s)
**What goes wrong:** Im Spike: `/board` Performance 0.99 im ersten, 0.80 im zweiten Lauf (LCP 5,3 s, `interactive` 5,3 s, TBT 10 ms, CLS 0,001). Gleichzeitig scheiterten die Audits `unminified-javascript` (0), `network-dependency-tree`, `render-blocking`. Ursachen im Code: `styles/index.css` hat 26 `@import url(...)` (serielle Kette: Dokument -> index.css -> 26 Teile), ~376 KB JS ungebündelt (~100 KB gzip), tiefe ESM-Kette (boot-page -> i18n -> Gateway -> Registry -> Repository -> Controller -> ...), Dev-Server mit `Cache-Control: no-store`.
**How to avoid:** (a) Messen mit Median aus 3 Läufen auf einem ruhigen Rechner, (b) Die Messung erfolgt bewusst unter Lighthouse-Standarddrosselung (simuliert Slow 4G, 4x CPU), (c) Bei < 95: Release-Build (esbuild: ein CSS-Bündel, ein JS-Bündel pro Seite mit Splitting, Minify) in `dist/`, ausgeliefert mit `serve.mjs --root dist` (`createAppServer({ root })` existiert) und gemessen. Ohne Build zuerst billige Maßnahmen: `<link rel="modulepreload">` für die Kernkette, `fetchpriority`, Board-Skelett im HTML. Der Messlauf nutzt Port ≠ 4173, damit er nicht mit Playwright-`webServer` kollidiert.
**Warning signs:** LCP-Element ist ein spät gerenderter Karten-/Überschriftenknoten, `--board[aria-busy]`.

### Pitfall 7: INP-Test flakt unter Last
**What goes wrong:** `perf-filter.spec.js` seedet 200 Tasks per Einzel-`create` (~22 s, Gesamtlauf-Timeout 30 s) und misst bei parallelen Workern Lastrauschen (350 bis 530 ms auf Basis-Commit, 88 ms an ruhigem Abend).
**How to avoid:** (1) Seeding per `replaceAll` mit generiertem Export-Dokument (Millisekunden), (2) eigenes Playwright-Projekt `perf` (`testMatch: /perf-.*\.spec\.js/`, `workers: 1`, Chromium/Edge, `dependencies` oder separater Aufruf **nach** dem parallelen Lauf), die Haupt-Projekte `testIgnore` es, (3) Messung = Median von 3 Wiederholungen je Interaktion, (4) harte Grenze `< 200 ms` (Event-Timing-`duration` mit `interactionId > 0`), `test.setTimeout(120_000)`, (5) optional CPU-Drosselung 4x per CDP `Emulation.setCPUThrottlingRate` als **weiche** Zusatzprüfung.

### Pitfall 8: `perf`-Messung ohne `interactionId`
**What goes wrong:** Die bestehende Probe nimmt `max(duration)` aller Event-Einträge (inkl. `pointermove`/`mouseover` ohne Interaktionsbezug). INP zählt nur Einträge mit `interactionId > 0` (Klick, Tasten, Tap), nimmt pro Interaktion die längste Dauer und über die Seite das ca. 98. Perzentil. Event-Timing ist in Firefox nicht vorhanden und in WebKit eingeschränkt [ASSUMED], daher ist `perf` ein Chromium-Projekt.
**How to avoid:** Observer mit `type: 'event', durationThreshold: 16, buffered: true`, nach `interactionId` gruppieren, je Interaktion `max(duration)`, Gesamtwert = Maximum (bei < 50 Interaktionen entspricht INP dem Maximum).

### Pitfall 9: Mehrfach-Event `id: '*'` trifft Handler, die IDs nachschlagen
**What goes wrong:** Board-/Kontakt-Controller reagieren auf `change` mit `detail.id` (z. B. Task-Map, Undo). `'*'` kann `NOT_FOUND` oder tote Referenzen erzeugen.
**How to avoid:** Vor dem Einführen von `op:'restore', id:'*'` die Handler prüfen (`grep "addEventListener('change'" src`); einfachste Lösung: nach Import/Löschen **Seite neu laden** (UI-SPEC sieht das ohnehin vor) und andere Tabs per Channel `closed`-/`reload`-Pfad („Daten wurden in einem anderen Tab aktualisiert“, bereits übersetzt: `storage.unavailable.closed`) bedienen. Kein neues Event nötig, wenn `replaceAll` den Channel nicht bespielt und Tabs durch `versionchange` nicht betroffen sind: dann Channel-Nachricht `{entity:'*', op:'restore', id:'*'}` nur senden und im Empfänger auf Reload mappen (R4).

### Pitfall 10: Barrierefreiheitserklärung behauptet mehr als geprüft
**What goes wrong:** „Vollständig vereinbar“ ohne manuellen Screenreader-Test ist eine unbelegte Rechtsaussage.
**How to avoid:** Status ehrlich als „teilweise vereinbar“ formulieren, solange NVDA/VoiceOver/200%-Zoom nicht abgehakt sind; Platzhalter `[ERGEBNIS DES MANUELLEN TESTS]` und `[DATUM DER PRÜFUNG]`; Auto-Ergebnisse (axe 0 Verstöße, Lighthouse a11y 100) mit Datum und Werkzeugversion eintragen.

### Pitfall 11: Playwright-Konfiguration im Gesamtlauf
**What goes wrong:** `ALL_BROWSERS=1` verdreifacht die Laufzeit (904 Tests in Firefox plus WebKit), Port 4173 ist exklusiv (`reuseExistingServer: false`), parallele Läufe kollidieren.
**How to avoid:** Cross-Browser-Lauf getrennt und mit `--workers=3`; nie parallel zu einem zweiten `playwright test`; Lighthouse/Perf auf anderem Port (`PORT=4199`).

## Code Examples

### Data-URL erzeugen und dekodieren (CSP-sicher)
```js
// Quelle: Eigenentwurf nach MDN (FileReader.readAsDataURL, atob); CSP-Hintergrund: default-src 'self' deckt connect-src
/** @param {Blob} blob @returns {Promise<string>} */
export function blobToDataUrl(blob) {
  return new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(/** @type {string} */ (r.result));
    r.onerror = () => fail(r.error);
    r.readAsDataURL(blob);
  });
}
const DATA_RE = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/;
/** @param {string} url @returns {Blob | null} */
export function dataUrlToBlob(url) {
  const m = DATA_RE.exec(url);
  if (!m) return null;
  const bin = atob(m[2]); // wirft bei ungültigem Base64
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: m[1] });
}
```
Hinweis: `DATA_RE` über sehr lange Strings ist linear (keine verschachtelten Quantoren), aber vorher die Länge deckeln (`url.length <= 4/3 * LIMITS.attachmentBytes + 64`).

### Download per Blob-URL
```js
// Quelle: MDN URL.createObjectURL; Aufräumen verzögert, damit Safari den Download startet
const blob = new Blob(parts, { type: 'application/json' });
const url = URL.createObjectURL(blob);
const a = document.createElement('a');
a.href = url; a.download = exportFileName(new Date());
document.body.append(a); a.click(); a.remove();
setTimeout(() => URL.revokeObjectURL(url), 10_000);
```

### Atomarer Ersatz (Skizze)
```js
// Repository (Ergänzung); Engine bekommt clear() im StoreApi
replaceAll(parsed) {
  return this.#write(['tasks','columns','labels','contacts','attachments','meta'], async (s) => {
    for (const n of ['tasks','columns','labels','contacts','attachments']) await s[n].clear();
    for (const n of ['columns','labels','contacts','tasks','attachments']) for (const r of parsed[n]) await s[n].put(r);
    const keep = await s.meta.get('persist');
    await s.meta.clear(); if (keep) await s.meta.put(keep);
    for (const [key, value] of Object.entries(parsed.meta)) await s.meta.put({ key, value });
    return null;
  }, () => []);
}
```

### Lighthouse gegen geschützte Seiten (im Spike verifiziert)
```js
// Quelle: Spike 2026-12-23 (Windows, Edge, lighthouse 13.9.1)
import { chromium } from '@playwright/test';
import lighthouse from 'lighthouse';
const ctx = await chromium.launchPersistentContext(profileDir, { channel: 'msedge', args: ['--remote-debugging-port=9333'] });
const page = await ctx.newPage();
await page.goto(`${base}/login`);
await page.getByRole('button', { name: /Gast|guest/i }).click();      // seedet join-guest
await page.waitForURL(/dashboard/);
await page.evaluate(() => localStorage.setItem('join.session', JSON.stringify({ accountId: 'guest' }))); // Session überlebt Navigation
const r = await lighthouse(`${base}/board`, { port: 9333, output: 'json', onlyCategories: ['performance','accessibility'], disableStorageReset: true, logLevel: 'error' });
```
Pflicht: **Persistent**-Context (ein normaler `browser.newPage()` liegt in einem anderen Browser-Kontext als das Ziel von Lighthouse, die Session fehlt dann und die Seite leitet auf `/login` um, im Spike so beobachtet) und `disableStorageReset: true`. Ergebnis prüfen über `r.lhr.finalDisplayedUrl` (muss die Zielseite sein, sonst Skript mit Fehler beenden).

### Event-Timing-INP (Playwright, Chromium)
```js
await page.evaluate(() => {
  window.__inp = new Map();
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) if (e.interactionId) window.__inp.set(e.interactionId, Math.max(window.__inp.get(e.interactionId) ?? 0, e.duration));
  }).observe({ type: 'event', durationThreshold: 16, buffered: true });
});
// ... Interaktion ausführen, dann
const worst = await page.evaluate(() => Math.max(0, ...window.__inp.values()));
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Barrierefreiheitserklärung nur für öffentliche Stellen (BITV 2.0) | zusätzlich BFSG für bestimmte private Dienstleistungen/Produkte seit 28.06.2025; Kleinstunternehmen bei Dienstleistungen ausgenommen | 2025 | Join (Lern-/Portfolioprojekt) ist voraussichtlich nicht verpflichtet, die Erklärung ist freiwillig und Projektziel (LEG-02); Verpflichtung bei späterem kommerziellem Betrieb prüfen [CITED: IHK-Seiten, siehe Sources] |
| Impressum nach TMG § 5 | Digitale-Dienste-Gesetz (DDG) § 5 | 14.05.2024 | Beide Fassungen zitieren „§ 5 DDG“ [ASSUMED] |
| Cookie-Recht TTDSG § 25 | TDDDG § 25 (Zugriff auf Endeinrichtung) | 2024 | gilt auch für localStorage/IndexedDB; Prefs nach aktiver Nutzerwahl und Sitzung sind „unbedingt erforderlich“, in der Datenschutzerklärung begründen und juristisch prüfen lassen [ASSUMED] |
| FID | INP | März 2024 | Kern-Metrik für QLT-02 |
| Lighthouse Standalone/Chrome-only | Lighthouse 13 mit Insights-Audits (`network-dependency-tree-insight`, `render-blocking-insight`, `document-latency-insight`) | 2025/2026 | Neue Audit-IDs im Report [VERIFIED: Spike-Ausgabe] |

**Deprecated/outdated:** `X-XSS-Protection` (entfällt), `Expect-CT`; `Feature-Policy` (ersetzt durch `Permissions-Policy`) [ASSUMED].

## Hardening: CSP und Sicherheits-Header (D-09)

Ist-Stand in `scripts/serve.mjs`/`tools/csp.mjs` [VERIFIED: Codebase]: CSP `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob:; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`; Meta-CSP in jedem HTML (ohne `frame-ancestors`); Tests `csp.test.mjs`, `serve.test.mjs`, `network.spec.js`.

**Review-Ergebnis (zu dokumentieren in `docs/hosting-headers.md`):**
- CSP ist streng und bleibt unverändert; **keine** Lockerung für Export/Import nötig (`blob:` nur in `img-src`, Download-Links sind keine CSP-Ressource [ASSUMED, E2E-Download-Test sichert ab], keine `data:`-Quelle, `atob` statt `fetch`).
- Produktions-Ergänzungen (nur im Server-Header, nicht im Dev-Server erzwingen, die Tests bleiben stabil): `Strict-Transport-Security: max-age=31536000; includeSubDomains` (erst nach HTTPS-Prüfung, kein `preload` ohne Entscheidung), `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, `X-Frame-Options` entfällt (CSP `frame-ancestors 'none'` deckt moderne Browser ab; für sehr alte Browser optional `DENY`).
- Caching: Entwicklung `no-store` bleibt. Produktion: HTML `no-cache`, `public/fonts|icons` und gehashte Assets (`dist/`) `public, max-age=31536000, immutable`. `Content-Language`/`Vary: Accept-Language` für Rechtsseiten.
- `Server`-Header unterdrücken, keine Verzeichnislisting, Allowlist im Server (existiert) als Vorlage für nginx `location`-Whitelist.
- SRI: nicht nötig, alle Ressourcen same-origin, kein CDN [CITED: CLAUDE.md-Datenschutzregeln].
- Zwei neue Tests: (1) `serve.test.mjs` prüft, dass `/imprint` mit `Accept-Language: en` die EN-Seite liefert, `Vary` gesetzt ist, und dass die neuen Seiten die Standard-Header tragen; (2) ein Dokumentationstest, der die CSP-Zeile in `docs/hosting-headers.md` mit `tools/csp.mjs` vergleicht (verhindert Drift).

## Cross-Browser (ALL_BROWSERS)

Konfiguration: `ALL_BROWSERS=1` fügt `firefox` und `webkit` hinzu (Playwright-Builds `firefox-1589`, `webkit-2413` sind installiert). WebKit ist Playwright-WebKit unter Windows, **kein echtes Safari**. Vorgehen für Phase 7: (1) Neue Specs der Phase (`legal`, `data`, `settings`-Erweiterung) so schreiben, dass sie in allen drei Engines laufen; (2) Blob-/Anhang-Round-Trip-Fälle per Capability-Probe überspringen (`blob-unsupported`); (3) `<details name>` und `<dialog>` sind in aktuellen Firefox/WebKit vorhanden [ASSUMED, Baseline-Einstufung vor Einsatz gegen MDN prüfen]; (4) Event-Timing-Perf-Test nur in Chromium; (5) Download-Test: Firefox/WebKit liefern `download`-Event ebenfalls; falls WebKit Windows scheitert, dort überspringen und in MORNING-CHECKS aufführen; (6) Basislauf-Ergebnis siehe Abschnitt „Cross-Browser-Basislauf“ unten.

## Flake-Härtung

| Flake (MORNING-CHECKS) | Wahrscheinliche Ursache | Maßnahme |
|------------------------|------------------------|----------|
| `perf-filter.spec.js` Timeout beim Seeden | 200 Einzel-`create` ~22 s, Limit 30 s, parallele Last | Seeding per Bulk (`replaceAll`), `test.setTimeout(120_000)`, Projekt `perf` seriell |
| `perf-filter` 350–530 ms statt ~88 ms | Rechnerlast, Messung über alle Events | Projekt `perf`, nur `interactionId`, Median von 3 |
| `auth.spec.js` WR-05 | Kontowechsel/Reload-Timing unter Last | auf `expect.poll`/`waitForURL` statt fester Wartezeit prüfen; `failOnFlakyTests` macht Wiederholungen sichtbar [ASSUMED, Ursache nicht reproduziert] |
| `keyboard.spec.js:99` (Toast-Timing) | Toast-Auto-Dismiss gegen Test-Takt | Toast-Dauer nicht annehmen, `expect.poll` auf Zustand |
| `contrast-browser.spec.js` „Chip-Kontrast (light)“ | vermutlich laufende Farb-Transition beim Messen [ASSUMED] | `page.emulateMedia({ reducedMotion: 'reduce' })` bzw. Animationen vor dem Messen beenden (`document.getAnimations().forEach(a => a.finish())`, wie `a11y.spec.js` bereits tut) |
| `filter.spec.js`/`labels.spec.js` einzelne Wackler | Fokus/Popover-Timing | auf Zustands-Assertions umstellen (`toBeFocused`, `toHaveAttribute`) |

Querschnitt in `playwright.config.js`: `retries: 1` und `failOnFlakyTests: true` (Flaky-Test = roter Lauf, aber der Bericht nennt ihn), Worker-Obergrenze `workers: '50%'` (explizit, damit die Last planbar ist), Projekt `perf` getrennt. Neue Skripte: `test:e2e` (ohne perf), `test:perf` (nur perf, seriell), `lighthouse`, `test` führt `test:fast`, `test:e2e`, `test:perf` hintereinander aus.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Download per `blob:`-`<a download>` braucht keine CSP-Anpassung | Pitfall 2, Hardening | Download-Test schlägt fehl; dann `blob:` nur dort zulassen, wo nötig |
| A2 | `Uint8Array.fromBase64` ist noch nicht überall verfügbar | Don't Hand-Roll | harmlos (atob funktioniert überall) |
| A3 | Event-Timing in Firefox nicht vorhanden, WebKit eingeschränkt | Pitfall 8 | Perf-Projekt dürfte in mehr Engines laufen |
| A4 | `§ 5 DDG` ersetzt `§ 5 TMG`; TDDDG § 25 erfasst localStorage/IndexedDB; Prefs nach Nutzerwahl „unbedingt erforderlich“ | State of the Art, Rechtstexte | Rechtstext-Vorlage fehlerhaft; juristische Prüfung (D-02) fängt es |
| A5 | `<details name>`/`<dialog>` in aktuellen Firefox/WebKit vorhanden | Cross-Browser | Akkordeon öffnet mehrere Gruppen (laut UI-SPEC akzeptiert) |
| A6 | `contrast-browser` Flake durch laufende Transition | Flake-Härtung | Ursache anders; `failOnFlakyTests` zeigt es weiter |
| A7 | Schlichtungsstelle nach § 16 BGG beim Beauftragten der Bundesregierung (nur als Platzhalter-Hinweis, kein Eintragen echter Adressdaten) | Rechtsseiten | Erklärung nennt falsche Stelle; Platzhalter `[SCHLICHTUNGSSTELLE]` bleibt |
| A8 | Standard-Pflichtgliederung der Erklärung (Stand der Vereinbarkeit, nicht barrierefreie Inhalte, Erstellung, Feedback, Durchsetzungsverfahren) nach EU-DB 2018/1523 | Rechtsseiten | Gliederung unvollständig; juristische Prüfung |
| A9 | Safari ITP/7-Tage-Eviction (aus CLAUDE.md übernommen) | Export-Erinnerung | Erinnerungstext zu stark |

## Open Questions (RESOLVED)

1. **Wie bekommt `/imprint` die Sprache (Server vs. Client)?**
   - RESOLVED (R1): Kanonische URLs `/imprint.de`, `/imprint.en` (Datei `<name>.<lang>.html`); `/imprint` wählt per `Accept-Language` (Default `de`, `Vary`, `Content-Language`); App-Footer-Links setzt ein 15-Zeilen-Helfer (`legal-links.js`) auf `/<name>.<locale>`, weil localStorage dem Server unbekannt ist. Kein Cookie, nie IP.
2. **Ist die Hilfe eine geschützte Shell-Seite oder statisch?**
   - RESOLVED (R2): Öffentliche statische Seiten `help.de.html`/`help.en.html` mit Rechtsseiten-Template, damit sie ohne Login (Footer auf Login/Registrierung) und ohne JS lesbar sind. Die Sidebar-/Menü-Links „Hilfe“ der App zeigen auf `/help.<locale>`; „Alle Kürzel anzeigen“ wird zur statischen Tabelle. Konsequenz: `help.html` entfällt, `a11y.spec.js` führt `/help` künftig unter den öffentlichen Seiten, `shell-markup.test.mjs`/`html-rules.test.mjs` anpassen.
3. **Export-Format: Data-URL vollständig oder nur Base64?**
   - RESOLVED (R3): Vollständige Data-URL (`data:<mime>;base64,…`, D-04), Import erlaubt nur die vier Bildtypen aus `ATTACHMENT_TYPES`.
4. **Wie erfahren andere Tabs vom Ersetzen/Löschen?**
   - RESOLVED (R4): `replaceAll`/`clearAll` senden eine Channel-Nachricht `{ entity: '*', op: 'restore', id: '*' }`, der Board-/Kontakt-Controller behandelt sie als „neu laden“ (Test); eigener Tab lädt nach Erfolg `location.reload()`. Falls ein Handler `id: '*'` nachschlägt, ist das ein Bug zum Beheben (Pitfall 9).
5. **Was bedeutet „Alle Daten löschen“ für Spalten?**
   - RESOLVED (R5): Alle fünf Entitäts-Stores werden geleert, danach Standardspalten neu gesät (4 Spalten) und beim Konto der Self-Kontakt neu angelegt (Zustand = frisches Konto). Beim Gast kein Demo-Re-Seed. Die UI-Texte („Aufgaben, Kontakte, Labels, Anhänge“) bleiben richtig, Spalten werden auf Standard zurückgesetzt (im Dialogtext zusätzlich „Spalten werden zurückgesetzt“).
6. **Wo liegt `lastExport`?**
   - RESOLVED (R6): localStorage `join.lastExport.<accountId>` (ISO), Erinnerungs-Merker `join.exportReminder.<accountId>` (Datum bis wann ausgeblendet). Beides wird bei „Konto löschen“ entfernt. Nur lokale Prefs, keine Daten im Repository (Export enthält sie nicht).
7. **Lighthouse ohne neue Abhängigkeit möglich?**
   - RESOLVED (R7): Nein; `lighthouse` 13.9.1 als exakt gepinnte devDependency (Spike belegt Funktion unter Windows mit Edge). Fallback bei Installationsproblem: Messskript nur mit CDP (LCP, CLS, Longtasks, Bytes) plus Eintrag in MORNING-CHECKS.
8. **Esbuild-Release-Build einführen?**
   - RESOLVED (R8): Entscheidungsgate statt Vorabentscheid: Plan enthält einen Messtask (Median aus 3, alle Views). Ist jede View >= 95, kein Build. Sonst Build-Task (`tools/build.mjs`, `dist/`, Resolve-Plugin für `/`-Pfade, `external: ['/public/*']`, HTML-Umschreiber), danach erneut messen. Dev-Betrieb bleibt build-frei. Wegen des Spikes (0.80 auf `/board`, `@import`-Kette) ist ein Build wahrscheinlich nötig; der Planer soll ihn als eingeplanten, aber bedingten Task führen.
9. **Wann entsteht der Text der Barrierefreiheitserklärung?**
   - RESOLVED (R9): Gerüst und Platzhalter früh, Auditzahlen (axe, Lighthouse, Datum, Versionen) im letzten Plan eintragen; manuelle Tests bleiben Platzhalter und Morgen-Checkliste. Status „teilweise vereinbar“, bis ein Mensch NVDA/VoiceOver abgehakt hat.
10. **Muss der Export Konto-Identität enthalten (Art. 20 DSGVO)?**
    - RESOLVED (R10): Nein im Dateikopf; die eigenen Kontaktdaten stehen als Kontakt `selfContactId` im Export. Passwort-Hash, Session und `persist`-Meta sind ausgeschlossen. Dokumentiert in Hilfe und Datenschutzerklärung.
11. **Wie werden Platzhalter nicht versehentlich veröffentlicht?**
    - RESOLVED (R11): `tools/check-placeholders.mjs` listet `<mark class="placeholder">` und `[…]`-Muster, Exit 0 im Dev (Info), Exit 1 mit `--release`; eintragen in MORNING-CHECKS. Kein Gate in `npm test` (sonst dauerhaft rot).
12. **Wie groß darf die Importdatei sein, und wie wird bei Überschreitung reagiert?**
    - RESOLVED (R12): 50 MB (UI-SPEC), geprüft über `file.size` **vor** dem Lesen; zusätzlich Zeichen-/Anzahlgrenzen je Entität (20 000) und je Anhang 5 MiB dekodiert. Fehlercode `too-large`.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | alle Tools/Tests | ✓ | 26.1.0 (engines >= 24) | — |
| Microsoft Edge (Playwright-Kanal `msedge`, `CHROME_PATH` für Lighthouse) | E2E, Lighthouse, Perf | ✓ | `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` | — |
| Playwright Firefox / WebKit | `ALL_BROWSERS=1` | ✓ | firefox-1589, webkit-2413 | — |
| `lighthouse` | QLT-01 | ✗ (noch nicht im Projekt) | 13.9.1 (Spike in Scratchpad lief) | CDP-Messskript |
| `esbuild` | optionaler Release-Build | ✗ | 0.28.2 | kein Build |
| echtes Safari / NVDA / VoiceOver | LEG-04 manuell | ✗ (nicht im Lauf) | — | MORNING-CHECKS |
| `pip`/`slopcheck` | Paketprüfung | ✓ | slopcheck installiert | — |

**Missing dependencies with no fallback:** echtes Safari/NVDA/VoiceOver (nur Mensch) -> bleibt auf der Morgen-Checkliste (D-08).
**Missing dependencies with fallback:** `lighthouse` (CDP-Skript), `esbuild` (kein Build).

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` (Unit, Node >= 24), `@playwright/test` 1.66.1 (E2E, Projekt `edge`, optional `firefox`/`webkit`), `@axe-core/playwright` 4.14.1, neu `lighthouse` 13.9.1 (Skript, kein Testrunner) |
| Config file | `playwright.config.js` (testDir `test/e2e`, webServer `scripts/serve.mjs` Port 4173); Unit-Glob `test/unit/**/*.test.mjs` |
| Quick run command | `node --test test/unit/export.test.mjs test/unit/replace-all.test.mjs test/unit/legal-pages.test.mjs` bzw. `npm run test:fast` |
| Full suite command | `npm test` (Lint, Kontrast, Deps, Unit, E2E, danach `test:perf`) |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| LEG-01 | Sechs Rechtsseiten + zwei Hilfeseiten existieren, `lang` passt, ein `h1`, CSP-Meta, kein `<script>` außer `theme-init.js`, keine Inline-Ressourcen, ohne JS lesbar | unit | `node --test test/unit/legal-pages.test.mjs` | ❌ Wave 0 |
| LEG-01 | Seiten per `javaScriptEnabled: false` erreichbar und mit Inhalt (`h1`, `main`) | e2e | `npx playwright test test/e2e/legal.spec.js` | ❌ Wave 0 |
| LEG-01 | `/imprint` wählt Sprache per Accept-Language, `Vary` gesetzt, `ALLOW`-Regex | unit | `node --test test/unit/serve.test.mjs` | ✅ (erweitern) |
| LEG-01 | `theme-init.js` überschreibt `lang` bei `data-lang-fixed` nicht | unit | `node --test test/unit/theme-init.test.mjs` | ✅ (erweitern) |
| LEG-02 | Erklärung enthält Abschnitte Feedback und Schlichtung, Platzhalter vorhanden, Audit-Abschnitt | unit | `node --test test/unit/legal-pages.test.mjs` | ❌ Wave 0 |
| LEG-03 | Hilfe deckt alle neun Themen ab (Überschriften-Liste je Sprache), `<details name="help">` | unit | `node --test test/unit/legal-pages.test.mjs` | ❌ Wave 0 |
| LEG-04 | axe (WCAG-2.2-AA-Tags) auf allen Seiten, Themes, Sprachen, 320/1280 px, mit offenen Dialogen (Import, Alle löschen, Konto löschen) | e2e | `npx playwright test test/e2e/a11y.spec.js` | ✅ (Seitenliste erweitern) |
| LEG-04 | Kontrast neuer Paare (Platzhalter, Footer, Hinweisbox, Fehlerbox, Fließtext-Link) | unit | `npm run contrast` | ✅ (`tools/contrast-pairs.mjs` erweitern) |
| DAT-02 | `buildExport` liefert Format/Version/alle Entitäten/Anhänge als Data-URL, ohne Konto-/Hash-/Session-Daten; `exportFileName` | unit | `node --test test/unit/export.test.mjs` | ❌ Wave 0 |
| DAT-02 | Klick „Export herunterladen“ löst Download `join-export-*.json` aus, Toast/Announcer, `lastExport` | e2e | `npx playwright test test/e2e/data.spec.js -g "Export"` | ❌ Wave 0 |
| DAT-04 | `parseExport`: gültig; falsches Format; neuere Version abgelehnt; ältere über injizierte Kette migriert; kaputtes JSON; unbekannte Felder; Referenzfehler; doppelte IDs; Data-URL ungültig/zu groß/Typ falsch/Magic falsch; > 1 Erledigt-Spalte; Größenlimit | unit | `node --test test/unit/export.test.mjs` | ❌ Wave 0 |
| DAT-04 | `replaceAll` atomar: Fehler im letzten `put` lässt alten Stand unverändert (MemoryEngine mit injiziertem Fehler); `persist`-Meta bleibt | unit | `node --test test/unit/replace-all.test.mjs` | ❌ Wave 0 |
| DAT-04 | Round-Trip Export -> Alle löschen -> Import ergibt identische Daten (IDs, Reihenfolge, Zuweisungen) | e2e | `npx playwright test test/e2e/data.spec.js -g "Round-Trip"` | ❌ Wave 0 |
| DAT-04 | Import-Dialog: Fehlerbox `role=alert`, Bestätigung destruktiv, Fokus-Regeln | e2e | `npx playwright test test/e2e/data.spec.js -g "Import"` | ❌ Wave 0 |
| DAT-03 | `clearAll` leert, seedet Standardspalten + Self-Kontakt, Gast ohne Demo-Re-Seed | unit | `node --test test/unit/replace-all.test.mjs` | ❌ Wave 0 |
| DAT-03 | `deleteAccount`: Reihenfolge DB -> Registry -> Session, Teilfehler lassen konsistenten Zustand (Fake-`deleteDb`) | unit | `node --test test/unit/auth-gateway.test.mjs` | ✅ (erweitern) |
| DAT-03 | Konto löschen E2E: Eingabe E-Mail, danach `/login` mit Hinweis, `indexedDB.databases()` ohne `join-<id>`, erneute Anmeldung scheitert; zweiter Tab blockiert nicht | e2e | `npx playwright test test/e2e/data.spec.js -g "Konto"` | ❌ Wave 0 |
| QLT-01 | Lighthouse Performance >= 95 und Accessibility = 100 je View (Median von 3) | script | `npm run lighthouse` (Exit 1 bei Unterschreitung) | ❌ Wave 0 |
| QLT-01 | JS-/CSS-Budget (gzip) pro Seite wird nicht überschritten (Regression-Wächter) | unit | `node --test test/unit/budget.test.mjs` | ❌ Wave 0 |
| QLT-02 | Verschieben, Dialog öffnen, Filtern bei 200 Tasks < 200 ms (`interactionId`, Median von 3) | e2e (Projekt `perf`) | `npx playwright test --project=perf` | ❌ Wave 0 (`perf-filter.spec.js` migrieren) |
| (Querschnitt) | CSP-/Header-Drift, Netzwerk ohne Fremd-Origins auf allen neuen Seiten | unit/e2e | `node --test test/unit/csp.test.mjs test/unit/serve.test.mjs`; `npx playwright test test/e2e/network.spec.js` | ✅ (erweitern) |
| (Querschnitt) | i18n-Schlüsselparität neuer Strings | unit | `node --test test/unit/i18n.test.mjs` | ✅ |
| (Querschnitt) | Cross-Browser der Phase-7-Specs | e2e | `ALL_BROWSERS=1 npx playwright test test/e2e/legal.spec.js test/e2e/data.spec.js test/e2e/settings.spec.js --workers=3` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `node --test test/unit/<geändertes Modul>.test.mjs` und `npm run lint`
- **Per wave merge:** `npm run test:fast` plus betroffene E2E-Specs (`npx playwright test test/e2e/<spec>`)
- **Phase gate:** `npm test` vollständig grün, `npm run lighthouse` >= Zielwerte, danach einmal `ALL_BROWSERS=1` auf den Phase-7-Specs; vor `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `test/unit/export.test.mjs` — DAT-02, DAT-04 (Format, Migration, Fehlerfälle)
- [ ] `test/unit/replace-all.test.mjs` — DAT-03, DAT-04 (Atomarität, `clearAll`)
- [ ] `test/unit/legal-pages.test.mjs` — LEG-01..03 (Struktur der acht Seiten, Paritäts-Check DE/EN: gleiche Überschriften-Anzahl und gleiche Anker-IDs)
- [ ] `test/unit/budget.test.mjs` — QLT-01 (Byte-Budget)
- [ ] `test/e2e/legal.spec.js`, `test/e2e/data.spec.js`, `test/e2e/perf-inp.spec.js` (Projekt `perf`)
- [ ] `tools/lighthouse-audit.mjs`, `npm`-Skripte (`lighthouse`, `test:perf`), `playwright.config.js` (Projekt `perf`, `retries`, `failOnFlakyTests`)
- [ ] Generator für großes Export-Dokument (200 Tasks) als Test-Helfer `test/fixtures/make-export.mjs` (genutzt von Unit, Import-E2E und Perf-Seeding)
- [ ] Anpassung `html-rules.test.mjs`, `shell-markup.test.mjs`, `serve.test.mjs`, `theme-init.test.mjs`, `check-deps.test.mjs`

## Security Domain

### Applicable ASVS Categories (Level 1)

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | begrenzt | Konto löschen verlangt Bestätigungseingabe (kein Schutz gegen lokalen Angreifer, nur Fehlbedienung); Passwort-Hash bleibt PBKDF2 (Phase 3), Export enthält keinen Hash |
| V3 Session Management | ja | Konto löschen beendet Session in `sessionStorage`/`localStorage`; `storage`-Event beendet andere Tabs (`shell.js`) |
| V4 Access Control | begrenzt | Import wirkt nur auf das Repository des **aktuellen** Kontos; keine Konto-ID aus der Datei übernehmen |
| V5 Input Validation | ja | Importdatei = nicht vertrauenswürdig: Größenlimit, `JSON.parse` in try, `validateRecord` strikt (unbekannte Felder abgelehnt), Graph-Prüfung, Typ-/Größen-/Magic-Byte-Prüfung der Anhänge, nur `textContent` |
| V6 Cryptography | nein | Keine neue Krypto; keine Verschlüsselung des Exports in v1 (in Hilfe/Datenschutz warnen: Datei ist unverschlüsselt) |
| V7 Error Handling/Logging | ja | Fehlermeldungen ohne Stacktrace/Dateiinhalt; Importfehler nennen Feldpfad (`tasks[12].title`) höchstens als Hilfstext, nie den Wert |
| V8 Data Protection | ja | Datensparsamkeit (kein Hash/Session im Export), Löschung vollständig (DB + Registry + Session + Merker), Download ohne Netzwerk |
| V12 Files and Resources | ja | Upload-Datei nur `.json`, Größenlimit, kein Ausführen/Rendern; Bilder nur als `blob:`-URL in `<img>` (CSP `img-src`) |
| V14 Configuration | ja | CSP/Header-Review, Produktions-Header-Vorlage, keine Lockerung |

### Known Threat Patterns for Vanilla-JS-App mit lokalem IndexedDB

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Manipulierte Importdatei mit Script/HTML in Titeln (Stored XSS) | Tampering / Elevation | Nur `textContent`; ESLint verbietet HTML-Sinks (Phase 1); CSP `script-src 'self'` |
| Importdatei mit riesigen Strings/Arrays (Speicher-DoS) | Denial of Service | `file.size`-Limit vor dem Lesen, Anzahl- und Längenlimits je Entität, Anhang <= 5 MiB, Abbruch beim ersten Fehler |
| `__proto__`/Prototype Pollution aus JSON | Tampering | `JSON.parse` erzeugt `__proto__` nur als eigene Eigenschaft; `validateRecord` lehnt unbekannte Felder ab (`isPlainObject`, `unknown_field`); nie `Object.assign` auf Importdaten |
| Als Bild getarnte aktive Inhalte (SVG/HTML) als Anhang | Tampering / Information Disclosure | Allowlist `ATTACHMENT_TYPES` (png/jpeg/webp/gif), Magic-Byte-Prüfung, Anzeige nur per `<img>` |
| Teilimport lässt inkonsistente Daten zurück | Tampering | Ein Tx, Rollback bei Fehler; Graph-Validierung vorher |
| Verwaiste Personendaten nach Kontolöschung | Information Disclosure | Reihenfolge DB -> Registry -> Session, Wiederholbarkeit, Test |
| Versehentliches Löschen | Tampering | Checkbox bzw. Eingabe, destruktiver Button erst nach Bestätigung, Fokus initial auf „behalten“ |
| Export-Datei enthält Klartext-Personendaten | Information Disclosure | Hinweis im Dialog/Hilfe, kein Hash/Session; Verschlüsselung deferred |
| CSV-/Formel-Injektion | — | nicht anwendbar (JSON) |
| Open Redirect nach Löschen | Spoofing | feste Ziel-URL `/login`, `safeNext` unverändert |

## Rechtstexte: Inhalte als Vorlage (D-02, D-03)

Alle Betreiberangaben sind Platzhalter: `[NAME]`, `[ADRESSE]`, `[E-MAIL]`, `[TELEFON]`, `[VERANTWORTLICHER]`, `[FRIST]`, `[SCHLICHTUNGSSTELLE]`, `[AUFSICHTSBEHÖRDE]`, `[HOSTER]`, `[DATUM]`, `[ERGEBNIS DES AUDITS]`. **Nie** echte Personen-/Firmendaten erfinden. Sichtbare Hinweisbox plus HTML-Kommentar `<!-- PLATZHALTER: vor Veröffentlichung ausfüllen und juristisch prüfen lassen -->` in jeder Datei; Eintrag in MORNING-CHECKS.

- **Impressum:** Angaben nach § 5 DDG [ASSUMED] (Name, Anschrift, Kontakt E-Mail/Telefon), Verantwortlich für Inhalte, Hinweis „Join ist ein Lern- und Portfolioprojekt.“ Gliederung ohne Inhaltsübersicht.
- **Datenschutz (tatsächliche Verarbeitung, D-03):** Verantwortlicher; Überblick „Deine Daten bleiben in deinem Browser“; Welche Daten (Konto: Name, E-Mail, Passwort-Hash lokal; Aufgaben, Kontakte, Labels, Anhänge; Einstellungen); Wo gespeichert: IndexedDB `join-<Kontokennung>` und `join-accounts`; localStorage `join.theme`, `join.lang`, `join.density`, `join.shortcuts`, `join.lastExport.*`, bei „Angemeldet bleiben“ `join.session`; sessionStorage `join.session`, `join.nav`, `join.flash`; Zweck und Rechtsgrundlage (Art. 6 Abs. 1 lit. b bzw. f DSGVO, § 25 Abs. 2 TDDDG [ASSUMED]); **keine Cookies**, **keine Drittanbieter**, Schriften selbst gehostet; Server-Logdateien beim späteren Hosting als Abschnitt `[HOSTER]` (Platzhalter, der noch nicht zutrifft); Speicherdauer (bis zum Löschen durch Nutzer; Browser kann Daten löschen, Safari nach Inaktivität); Rechte Art. 15–21 (Export, Löschung direkt in Einstellungen), Beschwerderecht bei `[AUFSICHTSBEHÖRDE]`; Sicherheit (lokal, unverschlüsselt, Export unverschlüsselt). Link „Daten exportieren oder löschen“ -> `/settings#daten`.
- **Barrierefreiheit:** Geltungsbereich; Stand der Vereinbarkeit (teilweise vereinbar bis Test abgeschlossen; WCAG 2.2 AA, BITV 2.0 / EN 301 549); nicht barrierefreie Inhalte (Liste: Screenreader-Realtests ausstehend; Drag-Alternative per Tastatur/Menü vorhanden; Anhang-Bilder ohne automatische Alternativtexte, Nutzer vergibt Namen); Erstellung der Erklärung (Datum, Methode: Selbstbewertung mit axe 4.14.1, Lighthouse 13.9.1, manuell); **Feedback-Mechanismus** („Barriere gefunden? Schreib uns an [E-MAIL]. Wir antworten innerhalb von [FRIST].“); **Durchsetzungsverfahren/Schlichtung** (Hinweis auf Schlichtungsverfahren nach § 16 BGG, `[SCHLICHTUNGSSTELLE]` als geprüfter Platzhalter-Link) [CITED: BGG § 12b; BITV 2.0 § 7].
- **Hilfe (neun Themen):** Aufgaben anlegen/bearbeiten, Verschieben (Maus, Touch, Tastatur), Spalten und Labels, Filtern und Suchen, Befehle/Kürzel (statische Tabelle), Kontakte, Datensicherung (Export/Import/Löschen), Barrierefreiheit (Tastatur, Screenreader, Kontrast, Zoom), Datenschutz kurz. Du-Form, `<details name="help">`, Summary >= 48 px.

## Sources

### Primary (HIGH confidence)
- Codebase (gelesen): `scripts/serve.mjs`, `tools/csp.mjs`, `src/data/{repository,schema,idb-engine,memory-engine,index,migrations,storage,defaults}.js`, `src/app/{boot-page,prefs,shell,storage-notice,i18n}.js`, `src/app/auth/{local-gateway,registry,session}.js`, `src/pages/settings.js`, `settings.html`, `help.html`, `imprint.html`, `privacy.html`, `src/boot/{theme-init,guard}.js`, `playwright.config.js`, `package.json`, Tests `perf-filter`, `a11y`, `network`, `csp`, `html-rules`, `serve`
- Spike 2026-12-23 (Windows, Edge, lighthouse 13.9.1, lokaler `serve.mjs`): Performance/Accessibility je View, Persistent-Context-Verfahren, `/board` 0.99 und 0.80 (LCP 5,3 s)
- `npm view lighthouse|esbuild` (Version, Repo, Zeitstempel, Dependencies), `slopcheck scan` (2 OK)
- `node_modules/playwright/types/test.d.ts` (`failOnFlakyTests`, `workers`)
- `.planning/phases/07-*/07-CONTEXT.md`, `07-UI-SPEC.md`, `06-VERIFICATION.md`, `.planning/MORNING-CHECKS.md`, `.planning/REQUIREMENTS.md`, `.planning/ROADMAP.md`, `CLAUDE.md`

### Secondary (MEDIUM confidence)
- [BITV 2.0 § 7](https://www.gesetze-im-internet.de/bitv_2_0/__7.html) und [BGG § 12b](https://www.gesetze-im-internet.de/bgg/__12b.html): Pflichtangaben und Hinweis auf Schlichtungsverfahren nach § 16 BGG (über Websuche bestätigt)
- Länder-/Bundesmuster zur Erklärung (z. B. Berlin, Hamburg, BFIT-Bund, siehe Suchergebnis) als Gliederungsquelle
- IHK-Informationen zum BFSG (Kleinstunternehmen-Ausnahme bei Dienstleistungen, § 3 Abs. 3 BFSG): [IHK Dresden](https://www.ihk.de/dresden/hauptnavigation/recht-steuern/barrierefreiheitsstaerkungsgesetz/bfsg-pflichten-fuer-unternehmen-6397872), [IHK Köln](https://www.ihk.de/koeln/hauptnavigation/recht-steuern/barrierefreiheit-von-dienstleistungen-und-produkten-5921172)

### Tertiary (LOW confidence)
- Trainingswissen (als `[ASSUMED]` markiert): DDG/TDDDG-Paragraphen, Event-Timing-Unterstützung, `details name`-Support, Header-Empfehlungen (HSTS, Permissions-Policy, COOP/CORP)

## Cross-Browser-Basislauf

Gestartet: `ALL_BROWSERS=1 npx playwright test --project=firefox --project=webkit --workers=3` (904 Tests = 452 je Engine). Nach ca. 25 Minuten Wartezeit waren 216 Firefox-Tests gelaufen, **0 Fehlschläge**, danach wurde der Lauf abgebrochen (WebKit nicht erreicht). Folgerung: Der Gesamtlauf über beide Zusatz-Engines braucht deutlich über eine Stunde und ist für den Phasen-Gate ungeeignet. Plan: Cross-Browser nur auf den Phase-7-Specs (`legal`, `data`, `settings`, `a11y` für die neuen Seiten) mit `--workers=3`; den vollständigen Lauf optional im Hintergrund über Nacht, Ergebnis in MORNING-CHECKS. WebKit-Basis bleibt unbekannt [ASSUMED: wie Phase 2/4 nur Blob-Fälle betroffen].

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — keine neuen Laufzeitpakete; Lighthouse im Spike lauffähig, Versionen per `npm view` geprüft
- Architecture (Export/Import/Löschen): HIGH — baut auf gelesenem Repository/Engine-Code auf; Skizzen noch nicht kompiliert
- Rechtstexte: MEDIUM-LOW — Gliederung belegt, Paragraphenangaben teils `[ASSUMED]`, juristische Prüfung Pflicht
- Performance (QLT-01): MEDIUM — Spike zeigt Schwankung 0.80–0.99 auf `/board`, Ursache plausibel, Messung unter Last
- Pitfalls: HIGH für CSP/`theme-init`/Tx-Reihenfolge (aus Code abgeleitet), MEDIUM für Flake-Ursachen

**Research date:** 2026-12-23
**Valid until:** 2027-01-22 (30 Tage; Lighthouse-/Playwright-Versionen bei Planung erneut mit `npm view` prüfen)
