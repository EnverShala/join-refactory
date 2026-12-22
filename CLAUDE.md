<!-- GSD:project-start source:PROJECT.md -->
## Project

**Join (Refactoring 2026)**

Join ist ein Kanban-basierter Task-Manager für kleine Teams: Aufgaben anlegen, priorisieren, Kontakten zuweisen und auf einem Board visuell durch die Spalten bewegen. Dieses Projekt ist ein vollständiges Refactoring des ursprünglichen Join (Developer Akademie, IHK-Zertifikat). Die Inhalte und Funktionen bleiben, das Design (inklusive Logo) wird komplett neu und modern gestaltet und um zeitgemäße Kanban-Features erweitert. Leichtgewichtig, barrierefrei, DSGVO-konform.

**Core Value:** Ein extrem schnelles, barrierefreies Kanban-Board (WCAG 2.2 AA / BITV), auf dem ein Team Aufgaben zuverlässig anlegen, verschieben und verfolgen kann, ohne Framework-Ballast.

### Constraints

- **Tech-Stack**: Vanilla HTML, modernes natives CSS (Custom Properties, Nesting, Container Queries, `:has()`), Vanilla JS (ES-Module). Keine Laufzeit-Abhängigkeiten, Build-Tooling nur wenn unvermeidbar. Grund: maximale Performance und Effizienz.
- **Performance**: minimales JS/CSS-Gewicht, kein Framework, Lighthouse-Performance ~100, schnelle Interaktionen (INP < 200 ms).
- **Barrierefreiheit**: WCAG 2.2 AA bzw. BITV 2.0 verpflichtend: Kontraste, Fokus sichtbar und nicht verdeckt, Tastaturbedienung inklusive Drag-Alternative (2.5.7), Zielgrößen ≥ 24 px (2.5.8), Screenreader-Ansagen, `prefers-reduced-motion`.
- **Datenschutz**: DSGVO. Fonts und Assets selbst gehostet, keine Drittanbieter-Requests, keine Cookies ohne Notwendigkeit, Datensparsamkeit, später Hosting in der EU/DE.
- **Hosting**: später selbst gehostet auf einem EU/DE-Server (z. B. Hetzner, netcup).
- **i18n**: DE (Standard) und EN, schlanke eigene Lösung ohne Bibliothek.
<!-- GSD:project-end -->

<!-- GSD:stack-start source:research/STACK.md -->
## Technology Stack

## Leitprinzip
## Recommended Stack
### Frontend-Laufzeit (ausgeliefert)
| Technologie | Version | Zweck | Warum | Confidence |
|---|---|---|---|---|
| HTML5, semantisch | Living Standard | Markup, native Widgets (`<dialog>`, `popover`, `<details>`) | Native Elemente liefern Fokus, Tastatur und ARIA-Semantik kostenlos. Das ist der größte Hebel für WCAG 2.2 AA. | HIGH |
| Natives CSS (siehe Feature-Tabelle) | n/a | Design-System, Layout, Theming | Kein Preprocessor und kein Tailwind nötig (Projektentscheidung). | HIGH |
| Vanilla ES-Module (`<script type="module">`) | ES2024+ | App-Logik | Ein nativer Import-Graph ist im Browser erledigt. HTTP/2 und HTTP/3 machen viele kleine Module unkritisch. | HIGH |
| JSDoc plus `// @ts-check` | n/a | Typsicherheit ohne Build | Typen kommen aus JSDoc, `tsc --noEmit --allowJs --checkJs` läuft nur als Check. Das passt zu den bisherigen JSDoc-Konventionen und erleichtert später das Teilen von Typen mit dem Backend und MCP. | HIGH |
| IndexedDB (nativ, eigener Mini-Wrapper, ca. 60 Zeilen) | n/a | Tasks, Kontakte und Anhänge | Siehe Abschnitt "Datenschicht". | HIGH |
| SVG-Sprite (`<symbol>` plus `<use href="icons.svg#x">`) | n/a | Icons | Eine Datei, gecacht, mit `currentColor` themebar, ohne Icon-Font. | HIGH |
| Self-hosted Variable Fonts (WOFF2) | n/a | Typografie | Siehe Abschnitt "Fonts". | HIGH |
### Native CSS-Features (Baseline-Status)
| Feature | Status (Einschätzung) | Einsatz in Join | Fallback nötig? |
|---|---|---|---|
| CSS Nesting | Widely Available | Komponenten-CSS ohne Preprocessor | Nein |
| Container Queries (`@container`, `cqi`) | Widely Available | Karten, Spalten und Dialoge responsiv nach Container statt Viewport | Nein |
| `:has()` | Widely Available | Elternzustand, z. B. `.card:has(:focus-visible)`, `form:has(:invalid)`, Spalte leer | Nein |
| `@layer` | Widely Available | Reihenfolge `reset, tokens, base, components, utilities` ohne Spezifitätskrieg | Nein |
| `color-mix()`, `oklch()` | Widely Available | Palette in OKLCH, Hover- und Tint-Varianten per `color-mix(in oklch, ...)`. Das erleichtert Kontrastberechnung für AA. | Nein |
| `light-dark()` | Newly bis Widely (Mai 2024, ab ca. Ende 2026 Widely) | Dark Mode mit `color-scheme: light dark`. Manueller Umschalter über `:root[data-theme]` setzt `color-scheme`. | Nein, aber `color-scheme` ist Pflicht |
| `<dialog>` (modal, `showModal()`) | Widely Available | Task-Dialoge, Lightbox, Bestätigungen. Fokusfalle, Esc und `inert` für den Hintergrund kommen nativ. | Nein |
| Popover API (`popover`, `popovertarget`) | Newly bis Widely | Menüs, Filter-Popovers, Tooltips, Toasts (Top Layer, Light Dismiss) | Nein |
| `@starting-style`, `transition-behavior: allow-discrete` | Newly | Ein- und Ausblenden von Dialog und Popover | Ja, progressive enhancement (ohne Animation funktioniert es trotzdem) |
| View Transitions, same-document (`document.startViewTransition`) | Newly (Baseline Okt 2025, alle Engines) | Karte zwischen Spalten verschieben, Ansichtswechsel | Per Feature-Detect, sonst direkter DOM-Update. Immer `prefers-reduced-motion` respektieren. |
| View Transitions, cross-document (`@view-transition`) | Nicht Baseline (Chromium und Safari ja, Firefox unsicher) | Seitenwechsel im MPA | Rein optional als Enhancement. Nie als Funktionsvoraussetzung. |
| Anchor Positioning (`anchor-name`, `position-anchor`, `position-area`) | Newly (ca. Ende 2025 bis 2026, Firefox zuletzt, MEDIUM-LOW) | Dropdowns und Popovers am Trigger | Vor Einsatz auf MDN prüfen. Fallback: feste Position unter dem Trigger per `position: absolute` im Container. Nur für nicht-kritische Overlays einsetzen. |
| `prefers-reduced-motion`, `prefers-contrast`, `forced-colors` | Widely | Pflicht für WCAG und BITV | Nein |
| `:focus-visible`, `scroll-padding`, `scroll-margin` | Widely | WCAG 2.4.11 (Fokus nicht verdeckt): `scroll-padding-block` gegen Sticky-Header | Nein |
| `text-wrap: balance`, `field-sizing`, `interpolate-size` | Newly, teils Chromium-first | Nur Enhancement | Ja |
### Routing
| Entscheidung | Empfehlung | Warum |
|---|---|---|
| **Hash-SPA oder MPA** | **MPA (mehrere HTML-Seiten) plus gemeinsame ES-Module** | Sie entspricht dem Altprojekt (login, summary, board, contacts, help, legal) und ist am robustesten. Jede Seite lädt nur ihr JS und CSS. Der Browser verwaltet Fokus, Titel und Zurück-Taste, was für Screenreader am zuverlässigsten ist (Seitentitel wird bei Navigation angesagt). Rechtstexte müssen als eigene URLs direkt verlinkbar sein, und das Static Hosting braucht keine Rewrite-Regeln. Mit Cross-document View Transitions als optionalem Zusatz wirkt es SPA-ähnlich. |
| Shell-Duplikation | Sidebar und Header als `<template>` oder per kleinem `renderShell()`-Modul in jede Seite einsetzen. Alternativ im Build-freien Weg das Gerüst pro Seite fest ins HTML schreiben (ca. 6 Seiten, vertretbar). | Ein SPA-Router ist unnötig, solange kein Zustand zwischen Seiten flüchtig sein muss. |
| Deep-Links auf Dialoge | Query-Parameter (`board.html?task=42`) statt Hash | Teilbar, später mit Backend-URLs kompatibel. |
### Datenschicht
| Technologie | Zweck | Warum |
|---|---|---|
| **IndexedDB für Daten und Anhänge** | Alle Entitäten (Tasks, Spalten, Labels, Kontakte) plus Bild-Blobs | Anhänge als `Blob` direkt speichern, ohne base64 (spart ca. 33 % Platz). Das Kontingent liegt bei Hunderten MB bis GB, und die Zugriffe sind asynchron und blockieren den Main Thread nicht. |
| **LocalStorage nur für kleine UI-Präferenzen** | Theme, Sprache, Sidebar-Zustand | Es ist synchron, auf ca. 5 MB begrenzt und speichert nur Strings. Es eignet sich für Prefs, die schon vor dem ersten Paint gelesen werden (Theme-Flash vermeiden, Inline-Script im `<head>`). Keine Bilder hinein. |
| `navigator.storage.persist()` | Schutz vor Eviction | Beim ersten Anlegen eines Anhangs anfragen und dem Nutzer erklären. Safari löscht Script-beschreibbaren Speicher nach ca. 7 Tagen Inaktivität, wenn die Seite nicht installiert ist (MEDIUM). Das ist ein starkes Argument für ein Backend in Milestone v2 und für einen Export-/Import-Button (JSON plus Blobs) schon in v1. |
| Repository-Interface | `TaskRepository`, `ContactRepository` usw. mit async Methoden (JSDoc-Typen) | Spiegelt die REST-Ressourcen 1:1. `IdbRepository` wird in v2 durch `HttpRepository` ersetzt. Die IDs sollten schon jetzt UUIDs per `crypto.randomUUID()` sein. |
| Optionale Library: **keine** (kein `idb`, kein Dexie) | | Der Wrapper aus ca. 60 Zeilen (Promise um `IDBRequest`) genügt. Wer eine Hilfe will, nimmt höchstens `idb` (ca. 1 kB), aber das ist nicht nötig. |
### i18n ohne Bibliothek
- Pro Sprache ein ES-Modul (`i18n/de.js`, `i18n/en.js`) mit flachem Objekt (`{ "board.title": "Board" }`). Beim Wechsel wird nur die aktive Sprache dynamisch per `import()` nachgeladen.
- HTML mit `data-i18n="key"` (Text), `data-i18n-attr="aria-label:key"` für Attribute. Eine Funktion `t(key, params)` mit `{name}`-Platzhaltern.
- Plural, Datum und Zahlen nutzen das native `Intl` (`Intl.PluralRules`, `Intl.DateTimeFormat`, `Intl.RelativeTimeFormat`, `Intl.ListFormat`, `Intl.Collator` für die alphabetische Kontaktliste mit deutscher Sortierung).
- `<html lang>` beim Wechsel setzen (WCAG 3.1.1). Für fremdsprachige Fragmente `lang` am Element setzen (3.1.2).
- Standardsprache ist DE. Die Sprache wird in LocalStorage gespeichert und sonst aus `navigator.language` abgeleitet. Nie per IP.
- Statische Rechtstexte werden als separate HTML-Seiten pro Sprache gepflegt (`privacy.de.html`, `privacy.en.html`), nicht über Key-Tabellen. Das ist juristisch sicherer.
- Eine Testregel (node:test) prüft, dass `de.js` und `en.js` identische Schlüsselmengen haben.
### Fonts (DSGVO)
- **Selbst hosten, nur WOFF2, Variable Font**, z. B. Inter, Roboto Flex, Figtree oder Manrope (alle OFL). Die Schrift hängt von der gewählten Designrichtung ab. Die Dateien werden **nicht** von fonts.googleapis.com geladen (LG München 2022: Weitergabe der IP an Google ohne Einwilligung ist abmahnfähig).
- Für den Download den Quell-Font (z. B. von GitHub oder Fontsource) einmalig herunterladen und per `pyftsubset`/`glyphhanger` auf Latin und Latin-Ext reduzieren. Ziel ist ca. 30 bis 60 kB pro Datei.
- `@font-face { font-display: swap; font-weight: 100 900; src: url(...) format("woff2-variations"); }`, plus `<link rel="preload" as="font" type="font/woff2" crossorigin>` für nur die eine kritische Datei.
- `size-adjust` und `ascent-override` für einen metrisch passenden System-Fallback setzen, um CLS zu vermeiden. Der System-Font-Stack (`system-ui`) ist die leichteste Alternative, falls die Designrichtung es zulässt.
- Lizenzdatei (OFL) im Repo ablegen.
### Icons
- Ein handgepflegtes `icons.svg` mit `<symbol id="...">`. Quellen mit passender Lizenz: Lucide (ISC), Phosphor (MIT), Tabler (MIT). Es werden nur die benötigten Symbole kopiert (ca. 30 bis 50), nicht das ganze Paket.
- Verwendung: `<svg aria-hidden="true" focusable="false"><use href="/icons.svg#plus"/></svg>`. Reine Dekoration trägt kein Label, und Icon-Buttons erhalten ein `aria-label` oder sichtbaren Text.
- Externe Sprites per `<use>` funktionieren nur same-origin, was hier der Fall ist. Der Browser cacht die Datei.
### Dev-Server (Zero-Dep)
| Option | Empfehlung |
|---|---|
| **Eigenes `scripts/serve.mjs` mit `node:http` plus `node:fs` (ca. 40 Zeilen)** | **Empfohlen.** Statische Dateien mit richtigen MIME-Typen (`.js`, `.mjs`, `.svg`, `.woff2`, `.webmanifest`), `Cache-Control: no-store` und optionaler Live-Reload über SSE. Ohne Abhängigkeit, und derselbe Server dient Playwright als `webServer`. |
| `npx serve` / `http-server` / `python -m http.server` | Als Notnagel nutzbar. `python` liefert bei Windows manchmal falsche MIME-Typen für `.js`, und `npx` lädt ein Paket nach (nicht reproduzierbar). |
| Vite | **Nicht verwenden.** Es bringt einen Build und viele Abhängigkeiten, die das Projektziel verletzen. |
### Build (optional, nur Minifizierung)
| Technologie | Version | Zweck | Warum |
|---|---|---|---|
| **Kein Build für v1-Entwicklung** | n/a | Dev läuft direkt auf den Quelldateien | Null Reibung, Debugging ohne Source Maps. |
| esbuild (optional, `devDependency`) | 0.28.2 | Nur für den Release: `--minify --bundle=false` bzw. Bündelung der Entry-Module, plus CSS-Minifizierung und Hashing | Eine einzelne Go-Binary und schnell, ohne Plugins. Bei HTTP/2 genügen ungebündelte Module, aber ein Bundle pro Seite spart Wasserfälle bei tiefen Import-Ketten. Erst einführen, wenn Lighthouse oder ein Wasserfall es belegt. |
### Tests und Qualität (devDependencies)
| Tool | Version | Zweck | Warum |
|---|---|---|---|
| `node:test` plus `node:assert` | in Node eingebaut (Node 24 LTS oder neuer) | Unit-Tests für Repository, Filter, Suche, i18n, Datumslogik, Spalten-Reihenfolge | Keine Abhängigkeit. Die Logik wird bewusst DOM-frei in Modulen gehalten, damit sie ohne jsdom testbar ist. Für IndexedDB-Tests entweder Logik hinter dem Interface mit einem In-Memory-Repository testen oder die IDB-Schicht im Browser über Playwright. |
| `@playwright/test` | 1.66.1 | E2E, Tastatur-Drag-and-Drop, Responsive-Viewports, Screenshots, Chromium plus Firefox plus WebKit | Mehrere Engines sind wegen Safari-Eigenheiten (IndexedDB, Fokus) wichtig. `webServer` startet `serve.mjs`. |
| `@axe-core/playwright` | 4.14.1 | Automatisierte a11y-Prüfung (WCAG 2.2 AA-Tags: `wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`) auf jeder Seite, in beiden Themes und Sprachen sowie bei geöffneten Dialogen | Das fängt ca. 30 bis 40 % der Probleme. Die manuelle Prüfung bleibt Pflicht: Screenreader (NVDA plus Firefox, VoiceOver), Tastaturdurchlauf, 200 % Zoom und Reflow bei 320 px. |
| ESLint | 10.17.0 | Linting von JS | Flat Config, nur `@eslint/js` recommended plus wenige Regeln (`no-unused-vars`, `eqeqeq`, `no-var`, Max-Zeilen pro Funktion optional als Warnung, passend zur alten 14-Zeilen-Richtlinie). Keine Plugin-Sammlung. |
| Stylelint | 18.2.0 | CSS-Lint | `stylelint-config-standard` plus ggf. `stylelint-plugin-use-baseline`. Es fängt Tippfehler, Duplikate und Nicht-Baseline-Features. |
| Prettier | 3.10.3 | Format | Optional. Alternativ nur `.editorconfig`. Wenn es Reibung gibt, weglassen. |
| `typescript` (nur Check) | 7.1.2 | `tsc --noEmit` über JSDoc | Nur als Typprüfer. Die Version 7 ist die native Go-Portierung, MEDIUM. Bei Problemen mit `checkJs` auf die letzte 5.x/6.x zurückfallen. |
| Lighthouse CI (`@lhci/cli`) | nicht geprüft | Performance-Budget (Ziel ca. 100) | Optional, später. Alternativ manuell in Chrome DevTools. |
## Forward-Compat-Notizen (nicht Teil von v1)
| Bereich | Empfehlung | Begründung | Confidence |
|---|---|---|---|
| Node-Version | Aktuelle LTS (24.x; lokal läuft 26.1.0) | Eingebautes `node:test`, `--watch`, `--env-file`, natives `fetch`. Für Produktion nur eine LTS verwenden. | MEDIUM |
| HTTP-Server | **Hono (5.0.5) plus `@hono/node-server`** als Start in v2, statt reinem `node:http` | `node:http` heißt Router, Body-Parsing, CORS, Fehlerbehandlung und Validierung selbst zu schreiben. Hono ist winzig, ohne Abhängigkeiten, nutzt Web-Standard-APIs (Request/Response) und läuft später auch auf anderen Runtimes. Das hält die "minimal"-Linie ein. Für reines `node:http` spricht nur eine strikte Null-Dep-Policy auch im Backend. Die Entscheidung bei Start von v2 mit Blick auf die Policy treffen. | MEDIUM |
| Validierung | Handgeschriebene Schemata oder Zod/Valibot (nur Backend) | Die Typen sollten zwischen REST und MCP geteilt werden. | MEDIUM |
| Postgres-Treiber | **postgres.js (`postgres` 4.3.0)** | Tagged-Template-Queries (SQL-Injection-sicher per Konstruktion), Pipelining, eingebauter Pool, ESM, ohne Abhängigkeiten. `pg` (8.23.1) ist der Standard mit dem größten Ökosystem und ist ebenfalls vertretbar. Beide sind fachlich in Ordnung, der Pool und die Template-API sprechen für postgres.js. Kein ORM, SQL-Migrationen als nummerierte `.sql`-Dateien. | MEDIUM |
| Auth | Passwort-Hashing mit `node:crypto` `scrypt` oder `argon2`, Session-Cookie (HttpOnly, SameSite=Lax, Secure) | Eigene Krypto-Primitive vermeiden. | MEDIUM |
| MCP-Server | `@modelcontextprotocol/sdk` (aktuell 1.32.3) in TypeScript oder JS, Transport stdio (lokal) und Streamable HTTP (remote). Die Tools rufen die **REST-API**, nicht die DB, damit Auth und Regeln zentral bleiben. | Die SDK ist die offizielle Implementierung. Die API ändert sich, daher beim Start von v3 die aktuelle Doku prüfen (Context7). | MEDIUM |
| Native App | **Capacitor (9.2.0), das gebaute Web-App-Bundle einpacken**: bester Fit zum Vanilla-Frontend, ein Code-Stand für iOS und Android, native Plugins für Kamera, Push, Dateien. Alternative: **PWA** (Manifest plus Service Worker) als Zwischenschritt für Installierbarkeit und Offline, ohne Store. Nicht empfohlen: React Native oder Flutter (Neuschreibung der UI, widerspricht dem Projektziel). Tauri Mobile wäre die schlankere Rust-Alternative, ist aber weniger reif. | Für den Capacitor-Pfad schon jetzt relevant: relative Pfade, kein Abhängen von `localStorage` als Wahrheit, Safe-Area-Insets (`env(safe-area-inset-*)`), Touch-Ziele und die Repository-Schicht. | MEDIUM |
## Alternatives Considered
| Kategorie | Empfohlen | Alternative | Warum nicht |
|---|---|---|---|
| Routing | MPA | Hash-SPA mit eigenem Router | Mehr Code, mehr a11y-Aufwand (Fokus und Titel selbst verwalten), kein Gewinn bei lokalen Daten. |
| Anhangsspeicher | IndexedDB (Blob) | LocalStorage base64 | 5-MB-Limit, +33 % Größe, synchron, blockiert den Main Thread. |
| IDB-Zugriff | Eigener Mini-Wrapper | Dexie | Eine Runtime-Abhängigkeit ohne Not (ca. 30 kB). |
| Dev-Server | Eigenes `serve.mjs` | Vite | Build-Tooling und Abhängigkeiten, die das Projektziel verletzen. |
| Bundling | Keins, später optional esbuild | Webpack, Rollup, Parcel | Überdimensioniert. |
| i18n | Eigene Module plus `Intl` | i18next, Lingui | Abhängigkeit und Gewicht für zwei Sprachen. |
| CSS | Natives CSS mit `@layer` | Tailwind, Sass, PostCSS | Projektentscheidung. Natives CSS deckt es ab. |
| Icons | SVG-Sprite | Icon-Font, Font Awesome vom CDN | DSGVO (CDN), Zugänglichkeit (Fonts bei Overrides), Gewicht. |
| Drag-and-Drop | Eigenes Pointer-Events-Modul plus Tastatur-Alternative | SortableJS, dnd-kit | Die Tastatur- und Screenreader-Bedienung (WCAG 2.5.7) muss sowieso selbst gebaut werden. Das HTML5-Drag-and-Drop-API ist auf Touch unzuverlässig, also Pointer Events nutzen. |
| E2E | Playwright | Cypress | Playwright testet WebKit und Firefox, hat integriertes Tracing und ist die Referenz für `axe`. |
| Unit | `node:test` | Jest, Vitest | Keine zusätzliche Abhängigkeit. |
## Installation
# Nur Dev-Abhängigkeiten, keine Runtime-Dependencies
# Browser für Playwright
# Optional, erst für Releases
## Roadmap-Hinweise
- **Früh festlegen:** Design-Tokens (OKLCH, `@layer`-Reihenfolge, `light-dark()`), Repository-Interface mit UUIDs, i18n-Gerüst und Dateistruktur (MPA). Nachträgliches Umbauen ist teuer.
- **A11y von Anfang an:** `axe` in CI pro Seite plus Tastaturtests für Drag-and-Drop, bevor viele Features entstehen.
- **Tiefere Recherche nötig:** (1) Tastatur- und Screenreader-Muster für das Kanban-Board (Live-Region, Verschieben per Menü und Pfeiltasten), (2) Anchor Positioning und Cross-document View Transitions (Baseline-Stand vor Einsatz prüfen), (3) Speicher-Eviction in Safari und Export/Import, (4) Auth-Simulation, die später sauber gegen echte Sessions tauscht.
## Sources
- npm Registry (`npm view <pkg> version`, 2026-12-22): HIGH für die Versionsangaben von Playwright, axe, esbuild, Hono, postgres, pg, MCP SDK, Capacitor, ESLint, Stylelint, Prettier, TypeScript.
- Baseline-Einstufungen der CSS-Features, Safari-Eviction-Regeln, LG-München-Urteil zu Google Fonts (Az. 3 O 17493/20, 2022): Trainingswissen, MEDIUM, vor Einsatz gegen MDN, web.dev/baseline und caniuse prüfen.
- Hono-vs-`node:http`-, postgres.js-vs-`pg`- und Capacitor-Empfehlungen: Einschätzung, MEDIUM. Beim Start von v2 und v3 in jeweils phasenspezifischer Recherche bestätigen.
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->
## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->
## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->
## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->
## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->



<!-- GSD:profile-start -->
## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
