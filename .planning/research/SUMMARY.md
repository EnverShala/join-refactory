# Project Research Summary

**Project:** Join (Refactoring 2026)
**Domain:** Barrierefreies, DSGVO-konformes Kanban-Board für kleine Teams (Vanilla HTML/CSS/JS, null Laufzeit-Dependencies, Frontend-first)
**Researched:** 2026-12-22
**Confidence:** MEDIUM (Paketversionen per `npm view` geprüft, alles andere Fachwissen ohne Live-Abruf; siehe Confidence Assessment)

## Executive Summary

Join ist ein Kanban-Task-Manager mit einem gemeinsamen Board. Der Stand der Technik für diese Produktklasse (Trello, Linear, Plane) ist: schnelle Karten-Interaktion, Tastatur-first (Command Palette, Kürzel), Undo statt Bestätigungsdialoge, Filter-Chips, Dark Mode. Für Join kommt als Differenzierung die verpflichtende Barrierefreiheit (WCAG 2.2 AA / BITV) hinzu. Die meisten Boards erfüllen 2.5.7 (Drag-Alternative) und Screenreader-Ansagen nicht. Wer das sauber löst, hebt sich real ab. Das Produkt lässt sich ohne Framework und ohne Build bauen, weil native Plattform-Features (`<dialog>`, Popover, `@layer`, Container Queries, `light-dark()`, IndexedDB, `Intl`) fast alles abdecken, was sonst Bibliotheken liefern.

Empfohlener Ansatz: eine schichtweise Vanilla-ES-Module-Architektur (Domain, Daten, Application, UI) mit einem **asynchronen Repository-Interface** als Naht zur späteren REST-API. Die lokale Implementierung nutzt IndexedDB (Entitäten und Bild-Blobs), UUIDs, Fractional-Index-Positionen und einen Move-Intent. Damit wird der v2-Wechsel auf Node + PostgreSQL und der v3-MCP-Server zum Austausch eines Adapters statt zum UI-Umbau. Die `domain/`-Schicht ist DOM-frei und später im Backend wiederverwendbar. Rendering läuft über `<template>`-Cloning und `textContent` mit keyed Reconciling, nie über `innerHTML` mit Daten.

Die größten Risiken sind (1) Drag & Drop ohne vollwertige Alternative und ohne Fokus-/Ansage-Konzept, (2) ein späterer Umbau der Datenschicht, weil sie nicht von Anfang an async und API-förmig war, (3) Kontrastverstöße durch Nutzerfarben und Dark Mode, (4) XSS durch `innerHTML`, (5) versehentliche Drittanfragen (Fonts, CDNs) und falsche Einwilligungsannahmen. Prävention: Fundament-Phase mit Tokens, CSP, Lint-Regeln, i18n-Kern und Basis-Komponenten, bevor Features entstehen. Ein zentraler `moveTask`-Intent mit drei Eingabewegen (Pointer, Tastatur, Menü). Eine kuratierte Label-Palette statt freier Farbwahl. axe plus manuelle Screenreader-Tests als feste Qualitätsschranke pro Phase.

## Konflikte zwischen den Recherche-Dateien und Entscheidungen

| Thema | STACK | ARCHITECTURE / PITFALLS | **Entscheidung** |
|---|---|---|---|
| Routing | Reine MPA, Hash-SPA abgelehnt | Hybrid: SPA-Shell mit Hash-Router für App-Views, statische Seiten für Rechtliches | **Hybrid (SPA-Shell + Hash-Router + statische Legal-Seiten), siehe Begründung unten** |
| i18n-Format | ES-Module (`i18n/de.js`) per `import()` | JSON (`public/locales/*.json`) per `fetch` | **ES-Module mit dynamischem `import()`**: kein zusätzlicher Fetch-Roundtrip, `modulepreload` möglich, kein JSON-Import-Attribut nötig (Support unsicher), Key-Check-Skript funktioniert gleich |
| Deep-Links | Query-Parameter (`board.html?task=42`) | Hash (`#/board?label=...`) | **Hash-Query** (`#/board?task=42&label=x`), im Router-Interface gekapselt, wechselbar auf History-API in v2 |
| Datenschicht | Eigener IDB-Wrapper ca. 60 Zeilen | Wrapper ca. 100 Zeilen plus Contract-Tests, Blobs, BroadcastChannel | Gleiche Linie, **Architektur-Fassung gilt** (Contract-Tests, BroadcastChannel, Intent-Methoden) |
| Ordnerstruktur | n/a (MPA-Seiten) | `src/{domain,data,app,ui,views}`, `legal/`, `styles/` mit Layer-Dateien | **ARCHITECTURE-Struktur gilt** |
| Theme-Persistenz | LocalStorage für Prefs, Inline-Script im `<head>` | Externes Blocking-Script wegen CSP `script-src 'self'` | **Externes `theme-init.js`** (kein Inline-Script). Persistiert wird nur nach aktiver Nutzerwahl (PITFALLS P20) |
| Positionsmodell | UUIDs, Repository, Move nicht ausgeführt | Fractional Index (`position`) plus `moveTask`-Intent | **Fractional Index plus Intent**, selbst geschrieben (ca. 60 Zeilen, mit Referenz-Tests) |

### Begründung für Hybrid statt reine MPA

Das Argument für MPA in STACK ist, dass der Browser Fokus, Titel und Zurück-Taste gratis verwaltet. Das gilt, aber für Join überwiegt der Hybrid aus fünf Gründen:

1. **Performance:** Die App-Shell (Navigation, Store, i18n, IndexedDB-Verbindung, Command Palette) wird einmal geladen. Bei einer MPA würde bei jeder Navigation IndexedDB neu geöffnet, der Store neu hydriert und die Palette neu initialisiert. Das kostet INP und Navigationsgefühl, und Same-Document View Transitions (Baseline) ersetzen die unsichere Cross-Document-Variante.
2. **Globale Features:** Command Palette, Tastaturkürzel, Live-Region/Announcer, Undo-Stack und Toasts sind seitenübergreifender Zustand. In einer MPA gehen laufende Undo-Fenster und Toasts beim Seitenwechsel verloren.
3. **A11y-Fokus:** Der Nachteil (Fokus und Titel selbst verwalten) wird durch einen **verbindlichen Router-Vertrag** gelöst: `document.title` setzen, Fokus auf `<h1 tabindex="-1">`, keine doppelte Ansage. Das ist ca. 70 Zeilen, einmal gebaut, und wird per Playwright-Test abgesichert. Rechtstexte bleiben statische Seiten und sind auch bei JS-Fehler lesbar und direkt verlinkbar.
4. **Capacitor-Wrapping (v3+):** Eine einzelne `index.html` mit Hash-Routing läuft in Capacitor (`capacitor://`/`file`-ähnliche Origin) ohne Rewrite-Regeln und ohne Server-Fallback. Mehrseitige Navigation per Dateipfaden ist dort fehleranfälliger. Dazu passt: relative Pfade, Safe-Area-Insets, Repository-Schicht.
5. **Hosting:** Hash-Router braucht keine Rewrite-Regeln auf dem statischen Host und in v2 keinen Server-Fallback.

Bedingungen, damit der Hybrid funktioniert: Skip-Link darf nicht per `href="#main"` auf den Router wirken (Router ignoriert Hashes ohne führendes `#/`, Skip-Link per JS-Handler oder `#/`-fremdes Muster). Der Router steckt hinter einem `getPath()`/`navigate()`-Interface. Views haben `mount/unmount` mit `AbortSignal`.

## Key Findings

### Recommended Stack

Null Laufzeit-Dependencies. Alles Ausgelieferte ist handgeschriebenes HTML, natives CSS und ES-Module. `devDependencies` nur für Tests und Lint. Zielbrowser: aktuelles Chrome, Edge, Firefox, Safari mit "Baseline Widely plus Newly mit Feature-Detect". Kein Build in der Entwicklung, optional esbuild nur für den Release (Minify, Hashing), erst wenn Lighthouse oder Wasserfall es belegt.

**Core technologies:**
- **Semantisches HTML mit nativen Widgets** (`<dialog>`, `popover`, `<details>`): Fokusfalle, Esc und `inert` kostenlos, größter Hebel für WCAG 2.2 AA
- **Natives CSS** (`@layer`, Nesting, Container Queries, `:has()`, `oklch()`/`color-mix()`, `light-dark()`): Designsystem ohne Preprocessor, Kontrastberechnung in OKLCH erleichtert AA
- **Vanilla ES-Module plus JSDoc/`@ts-check`**: Typsicherheit ohne Build, Typen später mit Backend und MCP teilbar
- **IndexedDB (eigener Mini-Wrapper) für Daten und Blob-Anhänge**, LocalStorage nur für kleine UI-Prefs: kein base64, kein 5-MB-Limit, nicht-blockierend
- **Selbst gehostete WOFF2-Variable-Fonts (Subset) und SVG-Sprite-Icons**: DSGVO-konform (LG München), cachebar, themebar
- **Eigene i18n (ES-Module pro Sprache) plus `Intl.*`**: zwei Sprachen brauchen keine Bibliothek
- **Eigenes `scripts/serve.mjs` (node:http)**: Dev-Server ohne Dependency, auch Playwright-`webServer`
- **Qualität:** `node:test`, `@playwright/test` 1.66.1 (Chromium, Firefox, WebKit), `@axe-core/playwright` 4.14.1, ESLint 10.17.0, Stylelint 18.2.0 (`stylelint-plugin-use-baseline`), `typescript` nur als Checker; Node >= 24 LTS
- **Vorwärtskompatibilität:** v2 Hono plus `postgres.js`, Sessions per HttpOnly-Cookie; v3 offizielles MCP-SDK gegen die REST-API; Native App über **Capacitor** (passt zum Vanilla-Frontend) oder PWA als Zwischenschritt

Kritische Hinweise: Anchor Positioning und Cross-Document View Transitions nicht als Funktionsvoraussetzung nutzen (nur Enhancement, vorher auf MDN prüfen). TypeScript 7 als Checker bei Problemen auf 5.x/6.x zurückfallen. Vite, Tailwind, Dexie, SortableJS und Test-Frameworks wie Jest/Vitest bewusst nicht verwenden.

### Expected Features

**Must have (table stakes):**
- Board mit 4 Standardspalten, Karten, Spaltenzähler, Task-CRUD mit Subtasks und Bildanhängen
- Drag & Drop per Maus und Touch (eigene Pointer-Events-Implementierung) **plus** Tastatur-Verschieben und Menü "Verschieben nach..." (WCAG 2.5.7, Pflicht)
- Task-Detail als `<dialog>` mit Lightbox, Prioritäts-/Fälligkeits-/Subtask-Anzeige mit Icon und Text (nie nur Farbe)
- Kontakte CRUD (alphabetisch, Initialen-Avatare, `Intl.Collator`), Summary-Dashboard, Auth-UI (lokal simuliert, ehrlich gekennzeichnet), Gast mit Demo-Daten
- Light/Dark (System-Standard, manuell umschaltbar), DE/EN, responsiv (Mobile bis Desktop)
- Filter und Volltextsuche mit Live-Ansage der Ergebniszahl
- Rechtstexte (Impressum, Datenschutz, Barrierefreiheitserklärung, Hilfe), Datenexport (JSON) und "Alle Daten löschen" (DSGVO Art. 15, 17, 20)
- Persistenz mit Schema-Version und Migration

**Should have (gewählte Erweiterungen und Differenzierung):**
- Command Palette (Ctrl/Cmd+K, ARIA-Combobox) und Tastaturkürzel (abschaltbar, WCAG 2.1.4) über eine gemeinsame Command Registry
- Eigene Spalten (Flag `isDone`, nie Namensvergleich) und eigene Labels aus kuratierter Kontrast-Palette
- Undo-Toast statt Bestätigungsdialogen, Quick-Add am Spaltenende, Leerzustände
- Filter-Chips mit teilbarem URL-Zustand, Live-Ansagen mit Positionsangabe beim Verschieben
- `prefers-reduced-motion`, `forced-colors`, `prefers-contrast`

**Defer (nach v1 oder später):**
- WIP-Limits (weich), Kartendichte, Archiv, Aktivitätsprotokoll-UI (Datenmodell-Hook jetzt, UI später)
- CSV/Markdown-Export, JSON-Re-Import (Nice-to-have, Re-Import nützt aber als Backup), PWA/Offline
- Anti-Features, nicht bauen: mehrere Boards/Rollen, Echtzeit, Swimlanes/Gantt/Kalender, harte WIP-Limits, Tracking, Cookie-Banner, Captcha, Passwort-Sicherheitsversprechen in v1

### Architecture Approach

Vier Schichten mit einseitiger Abhängigkeit: **Presentation** (Shell, Views, Light-DOM-Custom-Elements, DnD-Controller, Palette) -> **Application** (Store mit Selektoren, Services/Use-Cases, EventTarget-Bus, i18n, Router, Command Registry) -> **Domain** (pur, isomorph: Typen, Validatoren, Fractional Index, Query, Summary) -> **Data Access** (Repository-Port, Adapter `local`/IndexedDB und später `http`). Verdrahtung nur im Composition Root. Das Repository ist intent-basiert (`move(id, {columnId, afterId, beforeId})`), liefert immer die vollständige serverseitig angereicherte Entität und hat einen typisierten Fehlervertrag. Eine **Contract-Test-Suite** läuft gegen beide Adapter und ist die eigentliche Garantie für "1:1 austauschbar".

**Major components:**
1. **Composition Root / Router** — Adapterwahl, Services bauen, Hash-Router mit A11y-Vertrag (Titel, Fokus auf h1)
2. **Store plus Services** — normalisierte Collections, `subscribe(selector)` mit Microtask-Batching, Optimistic Update mit Rollback, Einwegfluss (Views lesen, Services schreiben)
3. **Repository plus Local-Adapter** — IndexedDB, Blobs, Seed, Migrationen, BroadcastChannel für Multi-Tab
4. **Domain-Modell** — UUIDs, Fractional-Index-`position`, `version` für Optimistic Locking, `is_done` an der Spalte, Seed-Spalten mit `key` (i18n), Labels n:m mit Palette-Key, Contact getrennt von User, Fälligkeit als `YYYY-MM-DD`
5. **DnD-Controller** — Pointer, Tastatur und Menü erzeugen denselben Move-Intent; Live-Ansagen über zentralen Announcer; Fokus bleibt durch Element-Verschiebung statt Neuaufbau
6. **Command Registry** — eine Quelle für Palette, Shortcuts, Hilfe-Overlay und Menüs
7. **CSS-Architektur** — `@layer reset, tokens, base, layout, components, views, utilities`, zweistufige Tokens (primitiv -> semantisch), Container Queries, globaler Fokus-Ring plus `scroll-padding`

Sicherheits-Konventionen von Tag 1: CSP `default-src 'self'` (kein Inline-Script, dynamische Werte per CSSOM/Klassen), Lint/grep-Verbot für `innerHTML`/`insertAdjacentHTML`/`outerHTML`, Anhänge nur als `blob:`, MIME per Magic Bytes, kein SVG.

### Critical Pitfalls

1. **Drag & Drop ohne Single-Pointer-Alternative und ohne Fokus-/Ansage-Konzept (P1, P2)** — Ein zentraler `moveTask`-Intent; Pointer Events (kein HTML5-DnD), `touch-action: none` nur am Handle; sichtbare Alternative "Verschieben nach..."; dauerhafte Live-Region; Karten keyed verschieben statt neu rendern, damit Fokus bleibt. Test mit NVDA und VoiceOver.
2. **Datenschicht nicht von Anfang an async, API-förmig und versioniert (P7, P8)** — Promise-Repository, UUIDs, `version`, `schemaVersion`, Fractional Index, IndexedDB-Blobs, `QuotaExceeded`-Behandlung, `storage.persist()`, JSON-Export als Sicherheitsnetz (Safari-Eviction), `localStorage` nie außerhalb der Prefs.
3. **Kontrast bei Nutzerfarben und im Dark Mode (P5)** — Kuratierte Palette mit vorgeprüften Token-Paaren (Light/Dark), Farbe nie alleiniger Träger, automatisiertes Kontrast-Skript über alle Token-Kombinationen, `forced-colors` testen, Theme-Init vor dem ersten Paint.
4. **XSS und fehlende CSP (P6)** — `<template>`/`textContent`, Lint-Regel, URL-Schema-Whitelist, Suchtreffer per `<mark>`-Knoten, CSP von Tag 1. Wird mit Backend und MCP (KI-Inhalte) akut.
5. **Drittanfragen und falsche DSGVO-Annahmen (P19, P20, P21)** — Alles selbst hosten, Playwright-Test bricht bei fremder Origin; kein Cookie-Banner, solange nur erforderliche Speicherung (§25 Abs. 2 TDDDG), aber Schlüsselinventar in der Datenschutzerklärung; Sprache/Theme erst nach aktiver Wahl persistieren; EXIF per Canvas-Re-Encode entfernen; Rechtstexte juristisch prüfen lassen.
6. **Automatisierte Tests geben falsche Sicherheit (P18)** — axe findet nur 30 bis 40 %. Pro Phase Checkliste: Tastatur-only, 200/400 % Zoom, 320 px, NVDA, VoiceOver, Kontrastmodus. Die Barrierefreiheitserklärung erst aus echtem Audit ableiten.

## Implications for Roadmap

Die Phasenfolge folgt der Abhängigkeitskette (Fundament -> Daten -> Kern-Services -> Widgets -> Features -> Härtung) und isoliert den komplexesten Teil (DnD) in eine eigene Phase.

**Design-Gate vor Phase 1:** Der Nutzer wählt eine der drei Designrichtungen aus `.planning/sketches/001-design-directions/` (A "Fokus": Linear-artig, Indigo; B "Papier": warm-editorial, neo-brutalistisch, Coral; C "Tiefsee": Evolution des alten Navy/Cyan-Brands, dark-first mit Glas-Effekten). Die Wahl bestimmt Tokens, Schrift, Logo und Dark-Strategie. Risiko-Hinweise je Richtung für die Entscheidung: C (Glas/Transparenz, dark-first) birgt die größten Kontrast- und `forced-colors`-Risiken und braucht Fallbacks für `backdrop-filter`; B (starke Ränder, Schatten) ist von Natur aus kontrastfreundlich und `forced-colors`-robust; A ist der pragmatischste Weg zu AA-Kontrast und hoher Dichte. Unabhängig von der Wahl gilt: Light **und** Dark Mode müssen beide AA erfüllen, und die Schrift muss als selbst gehosteter Variable Font (OFL) verfügbar sein.

### Phase 1: Fundament und Designsystem
**Rationale:** Alles hängt an Tokens, Konventionen, Shell und Basiskomponenten. Nachträgliche Änderungen an Tokens, CSP, i18n-Gerüst und Dateistruktur sind teuer.
**Delivers:** Ordnerstruktur, `index.html`-Shell (Skip-Link, Landmarks, Live-Regions, h1-Fokusziel), `@layer`-Reihenfolge, Tokens der **gewählten Designrichtung** (OKLCH, Light/Dark, Zielgröße 24/44 px, Fokus-Ring), Theme-Init, neues Logo, selbst gehostete Fonts und SVG-Sprite, Basis-Komponenten (Button, Feld, Chip, Avatar, `<dialog>`-Wrapper, Toast, Menü/Popover), `dom.js`/`h()`, Announcer, CSP, Lint-Regeln (`innerHTML`-Verbot, Baseline), Kontrast-Skript, Netzwerk-Test gegen Drittanfragen, i18n-Kern (`t()`, `Intl`, Key-Check), `serve.mjs`, axe-CI.
**Addresses:** Light/Dark, Zielgrößen, Fokus, Reduced Motion, i18n-Gerüst.
**Avoids:** P5, P6, P9, P11, P14, P15, P19, P25, P26.

### Phase 2: Domain und Datenschicht
**Rationale:** Blockiert alle Features und ist später die Vorlage für den HTTP-Adapter. Muss async und API-förmig sein, bevor UI entsteht.
**Delivers:** `domain/` (Typen, Validatoren, Fractional Index, Query, Summary) mit `node:test`; Repository-Interface und Fehlerklassen; Local-Adapter (IndexedDB, Blobs, Seed, Migrationen, BroadcastChannel); Contract-Tests; `exportAll()`/`deleteAll()`; Schlüsselinventar für Speicher.
**Uses:** IndexedDB-Wrapper, `crypto.randomUUID()`, `node:test`.
**Avoids:** P7, P8, Datums-Zeitzonenfehler.

### Phase 3: Application-Kern, Router und Auth/Kontakte
**Rationale:** Store, Services und Router tragen alle Views. Kontakte sind die einfachste CRUD-Ansicht und validieren die Kette Service -> Repo -> Widgets früh, Auth-UI hängt am gleichen Fundament.
**Delivers:** Store, Event-Bus, Services, Prefs, Router mit A11y-Vertrag (Titel, Fokus, Skip-Link-Kompatibilität), Composition Root, Auth-UI (Login, Signup, Gast mit Demo-Daten, Logout; als Simulation gekennzeichnet, PBKDF2), Kontaktliste mit Detail, `Intl.Collator`, Formularmuster mit Fehlerzusammenfassung.
**Addresses:** Auth-UI, Kontakte, Formular-A11y (3.3.x).
**Avoids:** P10, P16, P21, Klartext-Passwörter.

### Phase 4: Board, Task-Formular und Task-Detail
**Rationale:** Kernwert des Produkts. Stabile, keyed Render-Logik der Karten ist Voraussetzung für DnD.
**Delivers:** Spalten und Karten (Priorität, Fälligkeit, Subtask-Fortschritt, Avatare), Task-Formular und -Detail als Dialog, Subtasks, Zuweisung, Bildanhänge (Whitelist, Downscale, EXIF-Strip, Alt-Text, Lightbox), Undo-Toast, Quick-Add, Leerzustände, responsive Spaltenlayout.
**Addresses:** Table-Stakes-Kern, Altbestand.
**Avoids:** P3, P4, P8 (Blob), P13, P22, P23, P24.

### Phase 5: Drag & Drop und Tastatur-Verschieben
**Rationale:** Eigene Phase wegen Komplexität (Touch-Scroll, iOS Safari, Screenreader). Pflicht für AA, daher nicht zurückstellbar.
**Delivers:** Pointer-Controller (Handle, Auto-Scroll, Drop-Indikator mit Form und Text), Tastatur-Zustandsautomat (greifen, bewegen, ablegen, abbrechen), Menü "Verschieben nach...", Live-Ansagen mit Positionsangabe, Optimistic Update mit Rollback, Fokus-Erhalt.
**Avoids:** P1, P2, P23, Touch-Scroll-Konflikte.

### Phase 6: Summary und Erweiterungen
**Rationale:** Baut auf vorhandenen Daten und Services auf. Reihenfolge innerhalb: Summary (reine Selektoren), eigene Spalten/Labels, Filter/Suche, Command Palette/Kürzel.
**Delivers:** Dashboard mit Deep-Links ins gefilterte Board, eigene Spalten (Löschkaskade, `isDone`-Validierung) und Labels (kuratierte Palette), Filter-Chips mit URL-Zustand und Ergebnisansage, Command Palette (Combobox) plus abschaltbare Kürzel plus `?`-Overlay, optionale Leichtgewichte (Kartendichte, weiche WIP-Limits, Archiv).
**Avoids:** P3 (Palette), P5 (Labels), P12, 2.1.4.

### Phase 7: Rechtliches, Härtung und Audit
**Rationale:** Rechtstexte können parallel ab Phase 1 als Entwurf laufen, die Fakten (Barrierefreiheitserklärung) entstehen erst aus echtem Audit.
**Delivers:** Impressum, Datenschutz (mit Schlüsselinventar und realem Datenfluss), Barrierefreiheitserklärung (aus Prüfung, mailto-Feedback, Schlichtungshinweis), Hilfe-Seite, je DE/EN als eigene Dateien; Daten-Export/-Löschung-UI; `forced-colors`, Reduced Motion, Zoom/Reflow, manuelle Screenreader-Tests (NVDA, VoiceOver, TalkBack), Lighthouse/INP, CSS-Auslieferung (Links vs. Concat), optional esbuild-Release, Trusted-Types-Entscheidung, Multi-Tab-Sync, juristische Prüfung.
**Avoids:** P17, P18, P20, P21.

### Phase Ordering Rationale

- Tokens, CSP, Lint-Regeln und i18n-Gerüst vor Features, weil sie nur zu Beginn billig sind.
- Datenschicht vor UI, weil Async-Form, Fractional Index und Versionierung später nur mit Umbau nachrüstbar sind.
- Kontakte vor Board, weil sie die Service- und Widget-Kette mit minimalem Risiko prüfen.
- Board-Rendering vor DnD, weil Keyed Reconciling Voraussetzung für Fokus-Erhalt ist.
- Erweiterungen (Spalten, Labels, Filter, Palette) nach DnD, weil sie das Spaltenmodell, die Karten und den Move-Intent voraussetzen. Palette konsumiert die Command Registry nach den Services.
- Legal parallel starten, Fakten zuletzt.

### Research Flags

Phasen, die `/gsd:plan-phase --research-phase <N>` brauchen:
- **Phase 1:** Browser-Support-Check (`light-dark()`, Popover, `content-visibility`, `@starting-style`) gegen MDN/Baseline; Entscheidung der Zielbrowser-Matrix; Font-Wahl nach Designrichtung; CSP per `<meta>` (Grenzen: `frame-ancestors` wirkungslos).
- **Phase 2:** Kurze Spezifikation des Fractional-Index-Algorithmus und Rebalancing; Safari-Eviction und `storage.persist()`; IndexedDB-Test-Strategie ohne Dependency.
- **Phase 5:** Pflicht-Recherche und Prototyp: Pointer-Events-Muster, Touch-Scroll, iOS Safari, Tastatur-Interaktionsmodell, Screenreader-Realtests (NVDA, VoiceOver); `aria-grabbed` ist deprecated, daher Live-Region-Lösung.
- **Phase 6:** ARIA-Combobox-Muster und Fokus-Rückgabe für die Palette; Kürzel-Kollisionen (2.1.4).
- **Phase 7:** Juristische Prüfung (Datenschutzerklärung, Impressum, Geltung von BITV/BFSG); Muster der Bundesfachstelle.

Phasen mit Standardmustern (Research-Phase überspringen):
- **Phase 3:** Store, Router, Formular-Validierung, Kontakte-Liste sind gut dokumentiert (nur A11y-Router-Vertrag testen).
- **Phase 4:** `<dialog>`-Muster, `<template>`-Rendering, Subtasks; Bild-Pipeline mit `createImageBitmap` ist dokumentiert.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | MEDIUM-HIGH | Versionen per `npm view` am 2026-12-22 geprüft. CSS-Baseline-Einstufungen aus Trainingswissen, vor Einsatz gegen MDN prüfen. TypeScript 7 als Checker und Hono/Capacitor-Empfehlungen MEDIUM |
| Features | MEDIUM | WCAG-2.2- und DSGVO-Zuordnungen HIGH. Produktfeatures von Trello, Linear, Jira, Plane nicht live verifiziert, aber seit Jahren etabliert |
| Architecture | MEDIUM | Muster (Ports/Adapter, Store, Fractional Index, Layer) gesichert. Support einzelner APIs (Trusted Types, Import Attributes) nicht verifiziert |
| Pitfalls | MEDIUM | WCAG- und `<dialog>`-Semantik HIGH. Rechtliche Aussagen (TDDDG §25, BFSG/BITV-Geltung) ohne Primärquellenabruf, juristisch prüfen |

**Overall confidence:** MEDIUM. Die Richtung ist belastbar und die Quellen stimmen weitgehend überein. Die offenen Punkte sind Verifikationsaufgaben je Phase, keine Richtungsfragen.

### Gaps to Address

- **Designrichtung:** Nutzerwahl A/B/C steht aus. Blockiert Token-, Schrift- und Logo-Arbeit in Phase 1. Vor Phase 1 treffen.
- **Browser-Zielmatrix:** Nicht festgelegt. In Phase 1 festschreiben und Stylelint-Baseline-Regel daran koppeln.
- **Rechtsstatus (BITV/BFSG) und Rechtstexte:** Geltungsbereich für ein privates Team-Kanban unklar. Juristische Prüfung vor Veröffentlichung, Betreiberdaten für das Impressum nötig.
- **Safari-Verhalten:** IndexedDB-Eviction, `<dialog>`, Popover und `inert` real auf iOS/macOS testen. Fallback: Export/Import-Button in v1 vorsehen.
- **Screenreader-Verhalten beim Verschieben:** nur durch Realtests mit NVDA/VoiceOver klärbar (Phase 5).
- **Auth-Simulation:** Muss so geschnitten sein, dass sie in v2 ohne UI-Umbau gegen echte Sessions getauscht wird. Klartext-Passwörter ausgeschlossen, klare Kennzeichnung als Demo.
- **CSS-Auslieferung:** `@import`-Wasserfall vs. mehrere `<link>`s vs. Concat-Skript. Erst nach Lighthouse-Messung in Phase 7 entscheiden.
- **Mehr-Label-Modell:** Datenmodell n:m, UI in v1 evtl. auf ein Label begrenzen (Alt-Verhalten "eine Kategorie"). Entscheidung in der Requirements-Phase.
- **Aktivitätsprotokoll:** Ereignis-Hook in der Datenschicht jetzt vorsehen, UI später (nachträglich teuer).

## Sources

### Primary (HIGH)
- npm Registry (`npm view`, 2026-12-22): Versionen von Playwright, axe, esbuild, Hono, postgres, pg, MCP SDK, Capacitor, ESLint, Stylelint, Prettier, TypeScript
- W3C WCAG 2.2 (1.4.x, 2.1.1, 2.1.4, 2.2.1, 2.4.11, 2.5.7, 2.5.8, 3.2.6, 3.3.7, 3.3.8, 4.1.3): https://www.w3.org/TR/WCAG22/
- Projektkontext: `D:\Projekte\join-refactory\.planning\PROJECT.md`; Altprojekt `D:\Developer Akademie\IHK Zertifikat\Join`

### Secondary (MEDIUM)
- MDN und web.dev/baseline (CSS-Features, `<dialog>`, Popover, IndexedDB, Pointer Events, `createImageBitmap`); vor Einsatz erneut prüfen
- WAI-ARIA Authoring Practices (Dialog, Combobox, Live Regions): https://www.w3.org/WAI/ARIA/apg/
- "Implementing Fractional Indexing" (Greenspan) und `fractional-indexing` als Algorithmus-Referenz
- TDDDG §25, DSK-Orientierungshilfe Telemedien, BITV 2.0/Bundesfachstelle Barrierefreiheit (keine Rechtsberatung)
- LG München I, 20.01.2022, 3 O 17493/20 (Google Fonts)

### Tertiary (LOW)
- Marktüberblick Trello, Linear, Jira, GitHub Projects, Plane, Vikunja (Trainingswissen, Muster etabliert, Details nicht live geprüft)
- Trusted-Types- und Anchor-Positioning-Support, Hono-vs-`node:http`- und Capacitor-Empfehlung: bei Start von v2/v3 phasenspezifisch bestätigen

---
*Research completed: 2026-12-22*
*Ready for roadmap: yes (nach Wahl der Designrichtung)*
