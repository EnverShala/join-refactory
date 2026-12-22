# Architecture Research

**Domain:** Kanban-Task-Manager, Vanilla-JS-Frontend (zero runtime deps), späterer Austausch der Datenschicht durch REST (Node + PostgreSQL) und MCP-Server
**Researched:** 2026-12-22
**Confidence:** MEDIUM (Architekturmuster und Browser-Plattform-Features aus gesicherter Praxis/Training; Browser-Support-Details einzelner neuer APIs, v. a. Trusted Types und Import Attributes, nicht live verifiziert und unten markiert)

Hinweis: Dieser Bericht beruht auf Fachwissen zu stabilen Web-Plattform-Features (Baseline), nicht auf Context7-Abfragen. Aussagen zu Browser-Support vor der Umsetzung auf caniuse/MDN gegenprüfen (Phasen-Flag).

---

## Kernentscheidungen (Kurzfassung)

| Frage | Entscheidung | Kurzbegründung |
|-------|--------------|----------------|
| MPA vs SPA | **Hybrid:** eine SPA-Shell (`index.html`, Hash-Routing) für App-Views, **statische eigenständige HTML-Seiten** für Impressum/Datenschutz/Barrierefreiheit/Hilfe | Persistenter Zustand + Command Palette + schnelle Navigation ohne IndexedDB-Reopen; Rechtstexte brauchen kein JS und bleiben auch bei JS-Fehler lesbar |
| Routing | Hash-Router hinter eigenem `router`-Interface; History-API später austauschbar | Läuft auf jedem statischen Host und `file://`-freien Dev-Server ohne Rewrite-Regeln; mit eigenem Server (v2) wechselbar |
| State | Normalisierter Store (`Map` je Entität) + `subscribe(selector)` mit Microtask-Batching; **separater** `EventTarget`-Bus für Ereignisse (Toasts, Announcer) | Klein (~80 Zeilen), testbar, keine Magie |
| Rendering | `<template>`-Cloning + `textContent`/`setAttribute` über kleinen `h()`-Helper; **kein** `innerHTML` mit Daten | XSS-sicher by construction, schnellste Variante, keine Escape-Kontextfehler |
| Komponenten | Custom Elements **ohne Shadow DOM** nur für zustandsbehaftete Widgets; native `<dialog>`, `popover`, `<details>` bevorzugt | Globales CSS/Tokens, ARIA-ID-Referenzen funktionieren, Formulare funktionieren |
| Datenschicht | Asynchrones Repository-Interface (Ports), Adapter `local` (IndexedDB) und `http`; Services/Use-Cases dazwischen | Austausch ohne UI-Änderung; Contract-Tests gegen beide Adapter |
| Persistenz lokal | **IndexedDB** für Entitäten und Anhänge (Blobs); LocalStorage nur für Präferenzen (Theme, Sprache) | Blobs/Bilder sprengen LocalStorage-Quota (~5 MB), LocalStorage ist synchron und blockiert |
| Reihenfolge | Fractional Index als `position` (String, Base62), Move per Intent (`afterId`/`beforeId`) | Ein Move = ein Write; mappt auf `text COLLATE "C"` in Postgres und auf MCP-Tool `move_task` |
| IDs/Zeit | UUID (`crypto.randomUUID()`, clientseitig vergeben), ISO-8601-UTC-Strings, `version` für Optimistic Concurrency | Offline-/Optimistic-fähig, 1:1 auf `uuid`, `timestamptz`, `int` |
| CSS | `@layer` + zweistufige Tokens (primitiv → semantisch) + `light-dark()`/`color-scheme` + Container Queries | Kein Build nötig, Specificity-Kriege ausgeschlossen |
| i18n | JSON je Sprache, `t(key, params)`, `data-i18n` für statisches HTML, `Intl.*` für Plural/Datum | Keine Bibliothek, ~60 Zeilen |

---

## Standard Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│ PRESENTATION  (nur hier wird DOM angefasst)                         │
│  ┌────────┐ ┌─────────┐ ┌──────────┐ ┌─────────┐ ┌───────────────┐  │
│  │ Shell  │ │ Views   │ │ Widgets  │ │ DnD     │ │ Command       │  │
│  │ (Nav,  │ │ summary │ │ <j-card> │ │ Controller│ │ Palette      │  │
│  │ Header,│ │ board   │ │ <j-dialog>│ (Pointer + │ │ + Shortcuts  │  │
│  │ Router │ │ contacts│ │ <j-menu> │ │ Tastatur) │ │ (Registry)   │  │
│  │ Outlet)│ │ add-task│ │ Toast    │ │         │ │               │  │
│  └───┬────┘ └────┬────┘ └────┬─────┘ └────┬────┘ └──────┬────────┘  │
│      │ liest Selektoren (subscribe)       │ ruft Commands│          │
├──────┴───────────┴───────────┴────────────┴──────────────┴──────────┤
│ APPLICATION  (kein DOM)                                             │
│  ┌──────────────┐  ┌─────────────────────────────────────────────┐  │
│  │ Store        │◄─│ Services / Use-Cases                        │  │
│  │ (Entities,   │  │ taskService, columnService, labelService,   │  │
│  │ UI-State,    │  │ contactService, authService, filterService  │  │
│  │ Selektoren)  │  │ → validieren, optimistic update, rollback   │  │
│  └──────────────┘  └───────────────────┬─────────────────────────┘  │
│  ┌──────────────┐  ┌─────────────┐     │                            │
│  │ Event-Bus    │  │ i18n / Prefs│     │                            │
│  │ (EventTarget)│  │ (theme,lang)│     │                            │
│  └──────────────┘  └─────────────┘     │                            │
├────────────────────────────────────────┼────────────────────────────┤
│ DOMAIN  (pure ES-Module, isomorph – später im Backend/MCP wiederverwendbar)
│  Typen (JSDoc), Konstanten (Priority…), Validatoren, fractional-index,
│  Filter-/Such-Prädikate, Summary-Berechnung                          │
├────────────────────────────────────────┼────────────────────────────┤
│ DATA ACCESS  (Ports & Adapter)         ▼                            │
│  ┌──────────────────────────────────────────────┐                   │
│  │ Repository-Interface (JSDoc-Typedefs, Promises)                  │
│  └──────────┬─────────────────────────┬─────────┘                   │
│  ┌──────────▼───────────┐   ┌─────────▼────────────┐                │
│  │ adapters/local       │   │ adapters/http (v2)   │                │
│  │ IndexedDB + Blobs    │   │ fetch → REST API     │                │
│  │ BroadcastChannel     │   │ (gleiche Fehlerklassen)│               │
│  └──────────────────────┘   └──────────────────────┘                │
│  AuthGateway (lokal simuliert ⇄ später Cookie-Session)               │
└─────────────────────────────────────────────────────────────────────┘
```

Abhängigkeitsrichtung: Presentation → Application → Domain; Application → Ports (Interface); Adapter implementieren Ports. **Domain importiert nichts.** Presentation importiert niemals Adapter direkt, nur Services/Store. Verdrahtung ausschließlich in `app/composition.js` (Composition Root).

### Component Responsibilities

| Component | Responsibility | Typical Implementation |
|-----------|----------------|------------------------|
| Composition Root | Wählt Adapter (`local`/`http`) per Config, baut Services, startet Router | `app/main.js`, ein `createApp({ repo, auth })` |
| Router | Hash → View-Modul (dynamic `import()`), Guards (Auth), Fokus-/Titel-/Announce-Handling | ~70 Zeilen, `hashchange`, Routentabelle |
| Store | Single Source of Truth für Entitäten + UI-State, Selektoren, Batching | `Map`-basierte Collections, `subscribe(selectorFn, cb)` |
| Services | Use-Cases: validieren, Repo aufrufen, Store optimistic updaten, Events emittieren | Plain async Funktionen/Objekt mit injiziertem `repo` |
| Repository (Port) | Persistenzvertrag, keine UI-/Store-Kenntnis | JSDoc `@typedef`, Contract-Test-Suite |
| Local Adapter | IndexedDB-Implementierung inkl. Blob-Store, Seed, Migrationen (`onupgradeneeded`) | Dünner Promise-Wrapper um `IDBRequest` (~100 Zeilen) |
| HTTP Adapter | REST-Implementierung, Mapping HTTP-Status → Fehlerklassen | `fetch`, `credentials: 'include'` |
| AuthGateway | Registrierung/Login/Gast/Logout; getrennt vom Repository | Lokal: WebCrypto PBKDF2 (nur Simulation), Session in `sessionStorage` |
| DnD Controller | Pointer-/Touch-/Tastatur-Drag, erzeugt nur „Move-Intent“ | Pointer Events, Live-Region-Ansagen |
| Command Registry | Zentrale Aktionen (Palette, Shortcuts, Menüs nutzen dieselben Commands) | `registerCommand({id, titleKey, keys, when, run})` |
| i18n | Locale laden, `t()`, DOM-Anwendung, `<html lang>` | `fetch('/locales/de.json')`, Fallback-Kette |
| Theme/Prefs | Theme, Sprache, Filterzustand lokal persistieren | `localStorage` (sync, klein), Early-Boot-Script |

---

## Recommended Project Structure

```
/
├── index.html                  # App-Shell (Skip-Link, Nav, <main id="outlet">, Live-Regions)
├── legal/                      # Statische MPA-Seiten (kein App-JS nötig)
│   ├── impressum.html
│   ├── datenschutz.html
│   ├── barrierefreiheit.html
│   └── hilfe.html
├── public/                     # Selbst gehostete Assets
│   ├── fonts/                  # woff2, font-display: swap, preload für die 1-2 kritischen
│   ├── icons/                  # SVG-Sprite oder einzelne SVGs, Logo
│   └── locales/
│       ├── de.json
│       └── en.json
├── src/
│   ├── boot/
│   │   ├── theme-init.js       # klassisch (nicht module), blockierend im <head>: data-theme setzen, kein FOUC
│   │   └── main.js             # Composition Root
│   ├── domain/                 # PURE, isomorph, kein DOM, kein Storage
│   │   ├── types.js            # JSDoc typedefs: Task, Column, Label, Contact, Subtask, Attachment, User
│   │   ├── constants.js        # PRIORITIES, LABEL_COLORS, LIMITS
│   │   ├── validate.js         # validateTask(), … → { ok, errors:[{path,code}] } (Codes, keine Texte)
│   │   ├── fractional-index.js # keyBetween(a, b), keysBetween(a, b, n)
│   │   ├── query.js            # Filter-/Such-Prädikate, Sortierung
│   │   └── summary.js          # Kennzahlen (open/urgent/done/nextDeadline)
│   ├── data/
│   │   ├── repository.js       # Typedefs + Fehlerklassen (NotFound, Conflict, Validation, Unauthorized, Network)
│   │   ├── contract-tests/     # wiederverwendbare Suite für JEDEN Adapter
│   │   └── adapters/
│   │       ├── local/          # idb.js (Promise-Wrapper), local-repository.js, seed.js, migrations.js
│   │       └── http/           # http-repository.js (v2), mapper.js
│   ├── auth/
│   │   ├── auth-gateway.js     # Interface
│   │   └── local-auth.js
│   ├── app/                    # Application Layer
│   │   ├── store.js            # createStore, Selektoren
│   │   ├── events.js           # EventTarget-Bus
│   │   ├── services/           # task.js, column.js, label.js, contact.js, auth.js
│   │   ├── commands.js         # Command-Registry
│   │   ├── router.js
│   │   ├── i18n.js
│   │   └── prefs.js
│   ├── ui/
│   │   ├── dom.js              # h(), cloneTemplate(), $(), on() mit AbortSignal
│   │   ├── announcer.js        # aria-live Wrapper (polite/assertive)
│   │   ├── focus.js            # Fokus-Trap-Helfer, Fokus-Restore
│   │   ├── components/         # <j-dialog>, <j-menu>, <j-toast>, <j-avatar>, <j-field> …
│   │   ├── dnd/                # pointer-drag.js, keyboard-drag.js, move-menu.js
│   │   └── palette/            # command-palette.js
│   └── views/                  # je View: <name>.js (mount/unmount) + <name>.html-Template-Datei optional
│       ├── login/ signup/ summary/ board/ contacts/ task-form/ task-detail/
│       └── …
├── styles/
│   ├── index.css               # @layer-Reihenfolge + @imports (oder via <link>)
│   ├── 00-reset.css            # @layer reset
│   ├── 10-tokens.css           # @layer tokens   (primitiv + semantisch + Dark)
│   ├── 20-base.css             # @layer base     (Typografie, Formularelemente, :focus-visible)
│   ├── 30-layout.css           # @layer layout   (Shell, Grid, Sidebar → Bottom-Nav)
│   ├── components/*.css        # @layer components (card, button, dialog, chip, …)
│   ├── views/*.css             # @layer views
│   └── 90-utilities.css        # @layer utilities (.visually-hidden, .stack …)
├── tools/                      # optionale Zero-Dep-Node-Skripte (i18n-Key-Check, CSS-Concat, Dev-Server)
└── test/                       # node:test für domain/, local adapter (fake-indexeddb-frei: Browser-Test) + Playwright (Dev-Dep)
```

### Structure Rationale

- **`domain/` getrennt und DOM-frei:** Wird in v2 unverändert vom Node-Backend und MCP-Server importiert (gleiche Validierung, gleiche Fractional-Index-Funktion, gleiche Enums). Das ist der größte Hebel für „REST dropt rein“. Unit-Tests laufen mit `node --test` ohne Browser.
- **`data/` vs `app/services/`:** Repository kennt nur Persistenz; Services kennen Store und Regeln (z. B. „Task in Done-Spalte → `completedAt`“). Dadurch bleibt der HTTP-Adapter dumm (1 Methode = 1 Endpoint).
- **`ui/` vs `views/`:** Wiederverwendbare Widgets getrennt von routenspezifischen Views, damit Lazy-Loading je View greift.
- **`legal/` als echte HTML-Seiten:** Sprachvarianten per `lang`-Abschnitten oder je Sprache eigene Datei (`impressum.de.html`/`.en.html`) – rechtlich relevante Texte nicht über JSON-Strings pflegen.
- **Ordnerstruktur nach Schicht, nicht nach Feature:** Für ~10 Views reicht Schicht-Struktur; Feature-Ordner (`views/board/`) bündeln nur View-spezifisches.

---

## Architectural Patterns

### Pattern 1: Hybrid SPA/MPA + Hash-Router mit A11y-Vertrag

**What:** Die App ist eine SPA unter `index.html#/board`. Legal/Hilfe sind separate Dokumente (Link im Footer, `target` normal). Der Router erledigt bei jeder Navigation: (1) alte View `unmount()` (AbortController abbrechen), (2) neue View mounten, (3) `document.title` setzen (`Board – Join`), (4) Fokus auf `<h1 tabindex="-1">` der neuen View, (5) Ansage via `role="status"`-Region nur wenn der Fokus-Move allein nicht reicht (Titel + Fokus auf h1 wird von Screenreadern bereits gelesen; **nicht doppelt ansagen**).
**When to use:** Immer für die App-Views; v1 und v2 identisch.
**Trade-offs:**

| Aspekt | MPA (je Seite HTML) | SPA Hash | SPA History |
|--------|---------------------|----------|-------------|
| A11y Fokus/Titel | gratis vom Browser | muss manuell (siehe oben) | muss manuell |
| Zustand | geht bei Navigation verloren, IndexedDB bei jeder Seite neu öffnen und Store neu hydrieren | bleibt im Speicher | bleibt |
| Perf. erste Ladung | minimal je Seite | eine Shell, Views lazy | wie Hash |
| Hosting | trivial | trivial, keine Rewrites | benötigt Server-Fallback (v2 möglich) |
| Command Palette/Shortcuts global | pro Seite neu initialisieren | einmal | einmal |
| Cross-Document View Transitions | möglich (Chromium) | Same-Document-Variante | gleiche |

Entscheidung: Hash jetzt, Router so schreiben, dass nur `getPath()`/`navigate()` getauscht werden müssten. Hash-Fallstricke: Hash-Links mit `#` für Skip-Links kollidieren → Skip-Link per `href="#main"` bricht den Router; Skip-Link per JS-Handler (`main.focus()`) oder Router ignoriert Hashes ohne führendes `#/`.

```js
// router.js (Skizze)
const routes = { '/board': () => import('../views/board/board.js'), /* … */ };
async function render() {
  const path = location.hash.slice(1) || '/summary';
  current?.unmount(); abort.abort(); abort = new AbortController();
  const mod = await (routes[path] ?? routes['/404'])();
  current = mod.mount(outlet, { signal: abort.signal, ...deps });
  document.title = `${t(current.titleKey)} – Join`;
  outlet.querySelector('h1')?.focus();         // h1[tabindex=-1]
}
addEventListener('hashchange', render);
```

### Pattern 2: Minimaler Store + Selektoren, getrennter Event-Bus

**What:** Store hält normalisierte Collections (`tasks: Map<id,Task>` etc.) plus UI-State (Filter, offene Dialoge). `subscribe(selector, cb)` ruft `cb` nur, wenn sich das selektierte Ergebnis (`Object.is`/shallow) ändert; Benachrichtigungen werden per `queueMicrotask` gebündelt (ein Move = ein Render). Ein getrennter `EventTarget`-Bus transportiert *Ereignisse* (`task:moved`, `error`) für Announcer/Toasts – nicht Zustand.
**When to use:** Immer. Signals-Variante (`signal/computed/effect`) ist elegant, aber mehr Magie (automatisches Dependency-Tracking, Cleanup-Fehler); das TC39-Signals-Proposal ist nicht ausgeliefert (LOW, prüfen). Bei ~6 Views reicht Selektor-Subscription.
**Trade-offs:** Handarbeit bei Selektoren/Memoization; dafür transparent, debuggbar, kein Leak-Risiko, wenn Subscriptions an `AbortSignal` hängen.

```js
export function createStore(initial) {
  let state = initial; const subs = new Set(); let queued = false;
  const flush = () => { queued = false; for (const s of subs) s.run(); };
  return {
    get: () => state,
    set(patch) { state = { ...state, ...patch }; if (!queued) { queued = true; queueMicrotask(flush); } },
    subscribe(select, cb, { signal } = {}) {
      let prev = select(state); cb(prev);
      const s = { run() { const n = select(state); if (!Object.is(n, prev)) { prev = n; cb(n); } } };
      subs.add(s); signal?.addEventListener('abort', () => subs.delete(s));
      return () => subs.delete(s);
    },
  };
}
```

Wichtig: Collections **immutabel ersetzen** (neue `Map`/neues Objekt je geändertem Eintrag), sonst greift der `Object.is`-Vergleich nicht.

### Pattern 3: Rendering – `<template>`-Cloning + `h()` statt `innerHTML`

**What:** Statische Struktur kommt aus `<template>`-Elementen (im HTML oder einmal pro Modul erzeugt), dynamische Werte werden ausschließlich über `textContent`, `setAttribute`, `dataset`, `.value` gesetzt. Für Listen ein keyed Reconciler (Map `id → Element`), der vorhandene Elemente **verschiebt statt neu erzeugt** (erhält Fokus und laufende Drag-Zustände).
**Vergleich:**

| Ansatz | XSS-Risiko | Perf | Ergonomie | Urteil |
|--------|-----------|------|-----------|--------|
| Template-Literal + `innerHTML` mit Escape-Funktion | Mittel: Kontextfehler (Attribut, URL, `javascript:`), vergessene Escapes | gut, aber verwirft DOM (Fokusverlust) | gut | Nur wenn über getaggtes `html`-Template, das per Default escaped; nicht empfohlen als Standard |
| `<template>` clone + textContent | Minimal (by construction) | sehr gut | mittel | **Standard** |
| `h('div', {class}, children)` mit createElement | Minimal | gut | gut | **Ergänzung** für dynamische Bäume |
| Shadow-DOM-Templates | Minimal | gut | CSS/ARIA-Probleme | Nicht verwenden |

Regeln (per Review/Grep in CI erzwingen): `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write` verboten (Ausnahme: ein einziges `sanitized-html.js` falls je nötig – für v1 nicht nötig, Beschreibungen sind Plaintext). Nutzer-URLs nie in `href`/`src` ohne Schema-Whitelist (`http:`, `https:`, `mailto:`, `tel:`). Anhänge nur als `blob:`-URL, `URL.revokeObjectURL` bei Unmount.

**Härtung:** CSP per `<meta http-equiv>` (später als Header): `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; object-src 'none'; base-uri 'none'; form-action 'self'`. Kein Inline-Script (deshalb `theme-init.js` als externe Datei). `style-src 'self'` verbietet `style="…"`-Attribute – dynamische Werte (Label-Farbe) über Klassen/`data-color`-Attribute + CSS-Tokens lösen, oder per CSSOM (`el.style.setProperty`, ist CSP-konform). Trusted Types (`require-trusted-types-for 'script'`) als Defense-in-Depth erwägen: Browser-Support noch nicht verifiziert (LOW) – Entscheidung in der Hardening-Phase.
Anhänge: Whitelist `image/png|jpeg|webp|gif` (**kein SVG**), Größenlimit, optionales Downscaling via Canvas/`createImageBitmap`, MIME per Magic-Bytes prüfen statt Dateiendung. Download via `<a download>` mit Objekt-URL.

### Pattern 4: Custom Elements ohne Shadow DOM (sparsam)

**What:** Autonome Custom Elements (`<j-dialog>`, `<j-board-column>`, `<j-task-card>`, `<j-menu>`) im Light DOM kapseln Lifecycle (Subscription auf `connectedCallback`, Abbruch via `AbortController` in `disconnectedCallback`). Kein Shadow DOM, weil: globale Tokens/Layer gelten ohne Duplikat, `aria-labelledby`/`aria-controls` über Komponentengrenzen funktionieren (ID-Referenzen enden an Shadow-Roots), Formularelemente nehmen am umgebenden `<form>` teil, Browser-Autofill/Übersetzung/Find-in-Page verhalten sich normal.
**When to use:** Für Widgets mit eigenem Lebenszyklus. Für zustandslose Teile genügt eine Funktion `renderChip(label) → Element`. Native Elemente zuerst: `<dialog>` + `showModal()` (Fokus-Trap, Esc, `inert` Hintergrund gratis), `popover` für Menüs/Dropdowns, `<details>`, `<input type=date>`.
**Trade-offs:** Kein Style-Scoping (durch `@layer` + BEM-artige Klassen/`@scope` kompensiert); Slots nicht verfügbar → Kinder per Template einsetzen.
**Regeln:** Constructor leer lassen (kein DOM/Attribute lesen); Arbeit in `connectedCallback`; `customElements.define` zentral in `ui/components/index.js`; Daten per Property/Methode setzen, nicht serialisiert in Attribute; Elemente müssen `connectedCallback` mehrfach überleben (Verschieben im DOM löst disconnect/connect aus – idempotent halten, deshalb AbortController neu anlegen).

### Pattern 5: Repository als Port mit Intent-Methoden

**What:** Interface ist so geschnitten, dass es 1:1 auf REST-Ressourcen und MCP-Tools abbildbar ist. Keine generischen `save(entity)`-Methoden, sondern explizite Operationen; `move` ist ein Intent, keine Positionsberechnung im Client.

```js
/** @typedef {Object} Repository
 * getBoard(): Promise<{columns:Column[], tasks:Task[], labels:Label[], contacts:Contact[]}>  // 1 Request beim Start
 * tasks:    list(query?) / get(id) / create(input) / update(id, patch, {ifVersion}) / delete(id)
 *           move(id, { columnId, afterId?, beforeId? })      // Server/Adapter berechnet position
 * subtasks: add(taskId, input) / update(taskId, id, patch) / remove(taskId, id) / reorder(...)
 * attachments: add(taskId, File) → Attachment / remove(id) / contentUrl(id) → string (blob: lokal, /api/... remote)
 * columns:  list/create/update/delete(id, {moveTasksTo})/move(id,{afterId,beforeId})
 * labels, contacts: list/create/update/delete
 */
```

Fehlervertrag (identisch in beiden Adaptern): `NotFoundError`, `ConflictError` (Version-Mismatch → HTTP 409/412), `ValidationError` (mit Feld-Codes, HTTP 422), `UnauthorizedError` (401), `NetworkError`. Die UI übersetzt Codes über i18n, nie Serverstrings.
Weitere Regeln: Rückgabe immer vollständige, serverseitig angereicherte Entität (inkl. `position`, `version`, `updatedAt`), damit der Store sie 1:1 übernimmt. Löschen einer Spalte mit Tasks erfordert explizites Ziel (`moveTasksTo`) – sonst `ValidationError`. **Contract-Test-Suite** (`data/contract-tests/`) läuft gegen Local-Adapter jetzt und gegen HTTP-Adapter + echte API in v2: sie ist die eigentliche Garantie für „1:1 austauschbar“.
Mehr-Tab-Konsistenz lokal: `BroadcastChannel('join')` im Local-Adapter sendet `{type:'changed', entity, id}`; Services laden betroffene Entität nach. Optionaler Port `onChange(cb)`; HTTP-Adapter implementiert ihn später per Polling/SSE oder als No-op.
Auth separat: `AuthGateway { register, login, guest, logout, currentUser }`. Gast = eigener Datenbankname (`join-guest`) mit Demo-Seed, wird bei Logout verworfen. Lokal simulierte Passwörter nie im Klartext (PBKDF2 über WebCrypto) und klar als Simulation kennzeichnen; in v2 entfällt der Adapter komplett (httpOnly-Cookie-Session, kein Token in JS-erreichbarem Storage).

### Pattern 6: Optimistic Update mit Rollback

**What:** Service wendet Änderung sofort im Store an, ruft Repo, ersetzt bei Erfolg mit der Server-Antwort, bei Fehler Rollback auf Snapshot + Fehler-Event (Toast + `assertive` Announce). Lokal faktisch instantan, aber gleiche Codepfade wie später mit Netzwerklatenz – verhindert, dass v2 UI-Umbau braucht.

### Pattern 7: Command Registry

**What:** Eine Liste von Commands (`id`, `titleKey`, optional `keys`, `when()`, `run()`). Command Palette, Tastaturkürzel und Kontextmenüs konsumieren dieselbe Registry. Palette = `<dialog>` mit WAI-ARIA Combobox/Listbox-Muster (`role=combobox`, `aria-activedescendant`, `aria-expanded`, Ergebnisanzahl via Live-Region). Fuzzy-Suche mit eigenem Scorer (~30 Zeilen), diakritik-insensitiv (`normalize('NFD')`).
**A11y-Pflicht (WCAG 2.1.4):** Einzelzeichen-Shortcuts nur aktiv, wenn Fokus im entsprechenden Widget liegt, oder abschaltbar; globale nur mit Modifier (`Ctrl/Cmd+K`). Nicht mit Screenreader-/Browser-Shortcuts kollidieren.

### Pattern 8: Drag & Drop als eigener Controller (Pointer + Tastatur + Menü)

**What:** HTML5-DnD ist auf Touch und per Tastatur unbrauchbar → eigener Controller mit **Pointer Events** (`setPointerCapture`, `touch-action` gezielt, Long-Press/Drag-Handle für Touch, damit Scrollen funktioniert), Autoscroll am Rand. Tastatur: Karte fokussieren → `Space` greift, Pfeile ↑↓ innerhalb, ←→ Spaltenwechsel, `Space/Enter` ablegen, `Esc` abbrechen; jede Phase per Live-Region ansagen („Task X aufgenommen, Position 2 von 5 in In progress“). Zusätzlich **nicht-ziehende Alternative** (WCAG 2.5.7): Menü-Button „Verschieben nach…“ an jeder Karte (+ Command „Move task to…“ in der Palette). Alle drei Eingabewege erzeugen denselben Intent → `taskService.moveTask(id, {columnId, afterId, beforeId})`. Nach dem Move Fokus auf demselben Karten-Element halten (Element wird verschoben, nicht neu erzeugt).

---

## Domain Model (PostgreSQL-/REST-/MCP-tauglich)

Prinzipien: UUID-Primärschlüssel clientseitig erzeugt (`crypto.randomUUID()`; v7 wäre für Index-Lokalität schöner, ist aber nicht nativ → in Postgres/Backend später serverseitig optional, LOW Relevanz bei Teamgröße); `snake_case` in DB, `camelCase` in JSON (Mapper im HTTP-Adapter, Konvention früh festlegen); Zeitstempel ISO-8601 UTC (`timestamptz`); Fälligkeit als reines Datum `YYYY-MM-DD` (`date`, keine Zeitzonenfalle); `version` (int, +1 je Update) für Optimistic Locking; Enums als String-Konstanten (Postgres `text` + `CHECK`); alle Texte Plaintext.

```
Column     (id uuid PK, key text NULL UNIQUE,       -- 'todo'|'in-progress'|'await-feedback'|'done' für Seed
            name text NULL,                         -- NULL ⇒ Anzeige via i18n(key); gesetzt ⇒ Nutzername
            position text NOT NULL COLLATE "C", is_done bool NOT NULL DEFAULT false,
            created_at, updated_at, version)
Task       (id uuid PK, column_id uuid FK→Column, position text COLLATE "C" NOT NULL,
            title text NOT NULL (≤120), description text NOT NULL DEFAULT '' (≤5000),
            priority text CHECK IN ('urgent','medium','low') DEFAULT 'medium',
            due_date date NULL, completed_at timestamptz NULL,
            created_by uuid NULL FK→User, created_at, updated_at, version)
Label      (id uuid PK, name text NOT NULL, color text NOT NULL,   -- Palette-Key ('blue'), nicht Hex → Kontrast kontrollierbar
            created_at, updated_at, version)
TaskLabel  (task_id FK, label_id FK, PK(task_id,label_id))         -- n:m, ersetzt altes „genau eine Kategorie“; UI v1 darf auf 1 begrenzen
Contact    (id uuid PK, name text NOT NULL, email text NOT NULL, phone text NULL,
            color text NOT NULL, user_id uuid NULL FK→User,        -- Brücke: Account ↔ Adressbucheintrag
            created_at, updated_at, version)
TaskAssignee(task_id FK, contact_id FK, PK(task_id,contact_id))
Subtask    (id uuid PK, task_id FK ON DELETE CASCADE, title text NOT NULL, done bool NOT NULL DEFAULT false,
            position text COLLATE "C", created_at, updated_at)
Attachment (id uuid PK, task_id FK ON DELETE CASCADE, filename text, mime_type text, size_bytes int,
            storage_key text,                                      -- lokal: Blob-Key in IndexedDB; v2: Dateipfad/Objekt-Key
            created_at)
User       (id uuid PK, email citext UNIQUE, display_name text, password_hash text,  -- nur Backend; im Frontend nie vorhanden
            locale text, created_at, updated_at)
```

Entscheidungen und Begründungen:
- **Contact ≠ User:** Zuweisung geht an Contacts (wie im Original); ein Contact kann optional einem User entsprechen (`user_id`). Hält v2-Auth entkoppelt und ermöglicht später „Assign to me“. `User` existiert im Frontend nur als `{id, displayName, isGuest}`-Session-Objekt.
- **`is_done` an der Spalte:** Summary („erledigt“) und `completedAt` dürfen nicht an Spaltennamen/-position hängen, sonst brechen umbenannte/umsortierte Spalten die Kennzahlen. Mindestens eine Spalte muss `is_done` behalten (Validierung).
- **Spaltennamen i18n:** Seed-Spalten haben `key` und `name = NULL`; Umbenennen setzt `name`. Sonst friert die Seed-Sprache fest oder Übersetzungen überschreiben Nutzereingaben.
- **Labels n:m + Farbe als Palette-Key:** Nutzerwählbare Hex-Farben gefährden Kontrast (WCAG 1.4.3) und CSP-freundliches Styling; feste Palette mit vorberechneten Text/Hintergrund-Paaren je Theme.
- **Subtasks/Anhänge als eigene Entitäten (nicht als Array im Task):** eigene IDs für Teil-Updates (`PATCH /tasks/:id/subtasks/:sid`, MCP „check_subtask“), Cascade-Delete, kein Lost-Update beim parallelen Abhaken. Im lokalen Adapter dürfen sie im selben Object-Store-Dokument liegen, aber das Interface exponiert sie getrennt.
- **Fractional Index:** `position` als Base62-String; `keyBetween(a|null, b|null)` liefert Schlüssel strikt dazwischen (Algorithmus nach „Implementing Fractional Indexing“ / `fractional-indexing`-Paket, ~60 Zeilen selbst schreiben statt Dependency; Referenz-Tests aus dem Original-Paket nachbauen). Index `(column_id, position)`. Sortierung in Postgres **mit `COLLATE "C"`**, sonst falsche Reihenfolge bei Locale-Kollation (klassischer Bug). Bei Gleichstand durch parallele Moves: Tie-Break `id`; gelegentliches Rebalancing (`keysBetween(null,null,n)`) als Wartungsfunktion, im lokalen Adapter beim Überschreiten einer Schlüssellänge (~> 30 Zeichen).
- **Move-Intent:** `PATCH /tasks/:id/move { columnId, afterId, beforeId }` → Server berechnet `position` in einer Transaktion; Gegenstück MCP-Tool `move_task`. Verhindert, dass KI-Clients Positionsstrings kennen müssen.
- **Soft Delete:** In v1 nicht. Falls Undo gewünscht: Undo im Client (Task-Snapshot + Re-Create mit gleicher ID) statt `deleted_at`.
- **Board-Scope:** Ein Board in v1 (Out of Scope: mehrere). Kein `board_id` im Frontend-Modell; in v2 ist Nachrüsten per Migration mit Default-Board möglich – bewusst YAGNI.
- **Preferences (Theme, Sprache, Filter):** bleiben client-lokal, kein Repository-Thema (Sprache optional später als `User.locale`).

REST-Mapping (Vorgabe für v2): `GET /api/board` (Aggregat), `POST/PATCH/DELETE /api/tasks[/:id]`, `POST /api/tasks/:id/move`, `/api/tasks/:id/subtasks`, `/api/tasks/:id/attachments` (multipart) + `GET /api/attachments/:id/content`, `/api/columns`, `/api/labels`, `/api/contacts`, `/api/auth/*`. Optimistic Locking via `If-Match: <version>` oder `version` im Body → 409/412 → `ConflictError`. Fehler als `application/problem+json` mit stabilen `code`-Feldern.

---

## Data Flow

### Request Flow (Beispiel: Task verschieben)

```
Pointer-/Tastatur-/Menü-Eingabe
    ↓
DnD Controller / Move-Menu / Command  (erzeugt Intent {id, columnId, afterId, beforeId})
    ↓
taskService.moveTask(intent)
    ├─ 1. domain: Intent validieren; keyBetween(prev.position, next.position) → optimistische position
    ├─ 2. store.set(...)  ──────────────► subscribe-Selektoren ──► Board rendert (Element verschoben, Fokus bleibt)
    ├─ 3. await repo.tasks.move(id, intent)
    │        local: IndexedDB-Transaktion (+ BroadcastChannel)   |  http: POST /tasks/:id/move
    ├─ 4a. Erfolg: store übernimmt autoritative Entität (position/version)
    │      events.emit('task:moved') ──► announcer ("Task X nach In progress verschoben")
    └─ 4b. Fehler: Rollback auf Snapshot, events.emit('error') ──► Toast + assertive Announce
```

### State Management

```
              ┌──────────────── Events (EventTarget): task:moved, error, auth:changed
              ▼
Repository ⇄ Services ──set──► Store ──subscribe(selector)──► Views / Widgets (nur lesen)
                 ▲                                                  │
                 └────────── Commands/Handler (Nutzeraktion) ◄──────┘
```

Einwegfluss: Views schreiben nie in den Store, sondern rufen Services. Abgeleitete Daten (gefilterte Tasks pro Spalte, Summary-Kennzahlen) als **Selektoren** (`domain/query.js`, `domain/summary.js`) – nicht als doppelt gehaltener State.

### Key Data Flows

1. **Start:** `theme-init.js` (sync, setzt `data-theme`/`color-scheme`) → `main.js`: Locale laden (parallel zum Modul-Parsing), Auth-Session prüfen, `repo.getBoard()` → Store hydrieren → Router mountet View. Kritischer Pfad klein halten: `<link rel=modulepreload>` für Shell-Module, View-Module lazy.
2. **Filter/Suche:** UI-State im Store (`filters`), Prädikate in `domain/query.js` laufen **clientseitig über den In-Memory-Store** (Team-Board = hunderte, nicht Millionen Tasks); Suchtext wird beim Hydrieren je Task einmal normalisiert gecacht (`searchKey`). Debounce 100–150 ms; Ergebnisanzahl per Live-Region. Filter in der URL (`#/board?label=…`) nur falls Teilen gewünscht – sonst in `sessionStorage`.
3. **Sprachwechsel:** `i18n.setLocale()` → JSON laden → `<html lang>` setzen → statisches HTML via `data-i18n*` neu anwenden → Store-Event `locale` → Views rendern textabhängige Teile neu → kurze Ansage. Seed-Spaltennamen kommen aus `key`, daher wechseln sie mit.
4. **Anhänge:** `<input type=file>` → Validierung (MIME/Größe) → optional Downscale → `repo.attachments.add(taskId, file)` → `contentUrl(id)` für Lightbox (`<dialog>` mit Fokus-Rückgabe).

---

## i18n-Details

- Dateien `public/locales/{de,en}.json`, flache Keys mit Namespaces (`board.column.add`), Platzhalter `{name}`, Plural über `Intl.PluralRules` mit Schlüsseln `key.one`/`key.other`. Daten/Zahlen über `Intl.DateTimeFormat/NumberFormat`, relative Fristen über `Intl.RelativeTimeFormat`.
- Laden per `fetch` (Standard-DE bevorzugt als `<link rel=preload as=fetch crossorigin>`), Cache über Service Worker erst später. `import ... with { type: 'json' }` würde einbetten, Support nicht verifiziert (LOW) und erzwingt Bundle aller Sprachen – nicht nehmen.
- Fallback-Kette: gewählte Sprache → `de` → Key (sichtbar im Dev, Konsole-Warnung). Sprache: gespeicherte Präferenz → `navigator.language` → `de`.
- Statisches HTML: `data-i18n="key"`, `data-i18n-attr="aria-label:key"`; dynamische Teile via `t()`. Keine HTML-Strings in Übersetzungen (Links per Platzhalter-Slots/Template) → kein XSS-/Escape-Problem.
- `tools/check-i18n.mjs`: vergleicht Key-Mengen DE/EN und findet unbenutzte/fehlende Keys (Zero-Dep, in CI/pre-commit).
- Validierungsfehler aus Domain/Repo sind **Codes**, UI mappt auf `t('error.title.required')`; so bleiben Backend und MCP sprachneutral.
- Legal-/Hilfe-Seiten: je Sprache eigener Inhalt (eigene Dateien), Sprachumschalter verlinkt Gegenstück; `lang`-Attribute für Passagen in anderer Sprache (WCAG 3.1.2).

## CSS Architecture

```css
/* styles/index.css */
@layer reset, tokens, base, layout, components, views, utilities;
```
- Reihenfolge der Layer **zuerst und einmal** deklarieren; unlayered Styles schlagen alle Layer – deshalb nichts außerhalb von Layern schreiben (Ausnahme: nichts).
- **Tokens zweistufig:** primitiv (`--blue-500`, `--space-4`) → semantisch (`--color-surface`, `--color-text`, `--color-accent`, `--color-focus-ring`). Komponenten nutzen nur semantische Tokens. Dark Mode über `color-scheme: light dark` + `light-dark(<hell>, <dunkel>)` (Baseline 2024, Support vor Einsatz prüfen) und manueller Override `:root[data-theme="dark"] { color-scheme: dark }` / `[data-theme="light"]`. Tokens für Typografie (`clamp()` fluid), Radius, Schatten, Motion (`--dur`), Z-Index-Skala, Zielgröße (`--target-min: 24px`, Standard-Controls 44px).
- **Komponenten-CSS** je Datei in `@layer components`, natives Nesting; **Container Queries** (`container-type: inline-size`) für Karten/Spalten statt Viewport-Breakpoints; Layout-Breakpoints nur in `layout`.
- `:focus-visible`-Ring global in `base` mit `outline-offset`, plus `scroll-padding`/`scroll-margin` gegen verdeckten Fokus durch sticky Header (WCAG 2.4.11).
- `@media (prefers-reduced-motion: reduce)` zentral: Transitions/Animationen auf ~0, View Transitions deaktivieren. `forced-colors`-Mediaquery testen (Windows-Kontrast-Modus).
- **Auslieferung ohne Build:** Entwicklung mit mehreren `<link rel=stylesheet>` oder `@import url() layer(x)`. `@import`-Ketten erzeugen Wasserfall → für Produktion entweder mehrere `<link>`s (HTTP/2) oder winziges Node-Concat-Skript (`tools/build-css.mjs`, keine Dependency). Entscheidung in der Performance-Phase mit Lighthouse messen.
- Kritisches CSS (Shell, Tokens) ggf. inline ist durch CSP `style-src 'self'` untersagt → stattdessen `<link rel=preload>` und kleine Hauptdatei.

---

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| Team-Board (≤ 500 Tasks, ≤ 20 Nutzer) | `getBoard()`-Aggregat, alles clientseitig filtern; kein Paging |
| ~5k Tasks | Done-Spalte paginieren/archivieren (`GET /tasks?column=…&limit`), Suche serverseitig (Postgres `tsvector`/`pg_trgm`), Virtualisierung nur falls Messung nötig |
| Mehr Nutzer/Realtime | SSE/WebSocket statt Polling; `onChange`-Port des Repositories ist der Einhängepunkt |

### Scaling Priorities

1. **Erster Engpass:** Render aller Karten bei Filteränderung → keyed Reconciler + `content-visibility: auto` für Spalten, `contain: content` auf Karten.
2. **Zweiter Engpass:** Anhänge im IndexedDB/Payload → Thumbnails separat speichern, Downscaling beim Upload, in v2 Dateispeicher + `Cache-Control`.

---

## Anti-Patterns

### Anti-Pattern 1: `innerHTML` mit Nutzerdaten
**What people do:** Karten per Template-Literal bauen und `innerHTML` setzen.
**Why it's wrong:** Task-Titel/Kontaktnamen/Labelnamen sind Nutzereingaben (und in v2/MCP auch KI-/Fremd-Eingaben) → gespeichertes XSS; zudem Fokusverlust bei jedem Re-Render.
**Do this instead:** `<template>`-Clone + `textContent`; Lint/Grep-Regel gegen `innerHTML`.

### Anti-Pattern 2: UI spricht direkt mit IndexedDB/fetch
**What people do:** Views rufen `localStorage`/`indexedDB` oder `fetch('/api/…')` auf.
**Why it's wrong:** Austausch gegen REST wird zum Umbau; Logik doppelt.
**Do this instead:** Nur Services → Repository-Interface; Composition Root als einziger Ort, der Adapter kennt.

### Anti-Pattern 3: Positionen als Integer-Index
**What people do:** `order: 0..n`, beim Move alle Geschwister neu nummerieren.
**Why it's wrong:** N Writes pro Move, Konflikte bei Mehrnutzer, nicht MCP-freundlich.
**Do this instead:** Fractional Index + Move-Intent (ein Write).

### Anti-Pattern 4: Logik an Anzeigenamen hängen
**What people do:** „Done“ = Spalte mit Namen `Done`; Priorität über übersetzten Text vergleichen.
**Why it's wrong:** Umbenennen/Sprachwechsel bricht Kennzahlen.
**Do this instead:** `is_done`, `key`, Enum-Konstanten; Übersetzung nur an der Anzeige.

### Anti-Pattern 5: Shadow DOM für alle Komponenten
**What people do:** Jede Komponente mit Shadow Root.
**Why it's wrong:** ARIA-ID-Referenzen, Formulare, globale Tokens/Layer, Tests werden erschwert.
**Do this instead:** Light-DOM-Custom-Elements, native Elemente bevorzugen.

### Anti-Pattern 6: Listen bei jedem Update neu aufbauen
**What people do:** Spalte leeren und alle Karten neu erzeugen.
**Why it's wrong:** Fokus geht verloren (Tastatur-DnD bricht), Screenreader verliert Kontext, Perf.
**Do this instead:** Keyed Reconcile; nach Move Fokus explizit auf Karte setzen.

### Anti-Pattern 7: Fokus/Titel bei Routenwechsel vergessen
**What people do:** Nur Inhalt austauschen.
**Why it's wrong:** Screenreader-Nutzer merken den Wechsel nicht, Fokus bleibt auf entferntem Link (WCAG 2.4.3, 4.1.3).
**Do this instead:** Router-A11y-Vertrag (Titel, Fokus auf h1, ggf. Status-Ansage).

### Anti-Pattern 8: Theme erst nach Laden des Moduls setzen
**What people do:** Theme im App-Modul lesen.
**Why it's wrong:** Flash of wrong theme.
**Do this instead:** Kleines externes Blocking-Script im `<head>` (CSP-konform), setzt `data-theme` aus `localStorage`/`matchMedia`.

---

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| REST-API (v2) | `adapters/http` hinter Repository-Interface, `credentials: 'include'` | Same-Origin-Hosting hinter Reverse Proxy → kein CORS, Cookie `HttpOnly; Secure; SameSite=Lax` |
| MCP-Server (v3) | Nutzt dieselbe REST-API (oder importiert `domain/`) | Tools: `list_tasks`, `create_task`, `move_task`, `update_task`, `check_subtask`; Intent-Moves + Validatoren aus `domain/` wiederverwenden |
| Drittanbieter (Fonts, CDN, Analytics) | **Keine** | DSGVO; CSP `default-src 'self'` erzwingt das technisch |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| Views ↔ Store | `subscribe(selector)` (lesen) | Nie schreiben |
| Views ↔ Services | direkter Funktionsaufruf (async) | Services werfen typisierte Fehler |
| Services ↔ Repository | Interface (Promises) | Einzige Stelle, die Persistenz kennt |
| Services ↔ UI-Feedback | `EventTarget`-Bus | Announcer/Toasts abonnieren, Services emittieren |
| Router ↔ Views | `mount(outlet, deps) → {unmount, titleKey}` | Lifecycle + AbortSignal |
| Palette/Shortcuts ↔ Features | Command Registry | Features registrieren Commands beim Mount |
| Domain ↔ alles | Import-only | Keine Rückabhängigkeit |

---

## Suggested Build Order

Abhängigkeiten bestimmen die Reihenfolge; jeder Schritt ist für sich lauffähig/testbar.

1. **Fundament:** Ordnerstruktur, `index.html`-Shell (Skip-Link, Live-Regions, Landmarks), CSS-Layer + Tokens + Theme-Init (Light/Dark), `dom.js`/`h()`, CSP-Meta. *Abhängigkeit für alles; Design-Richtungsauswahl (Tokens) hier festlegen.*
2. **Domain + Daten:** `domain/` (Typen, Validatoren, Fractional Index, Query/Summary) mit `node:test`; Repository-Interface + Fehlerklassen; Local-Adapter (IndexedDB, Seed, Migrationen) + Contract-Tests. *Blockiert alle Features; später 1:1 Vorlage für HTTP-Adapter.*
3. **Application-Kern:** Store, Event-Bus, Services, i18n (DE/EN-Loader, `t()`, Key-Check-Tool), Prefs, Announcer, Router mit A11y-Vertrag, Composition Root.
4. **Basis-Widgets:** `<dialog>`-Wrapper, Buttons/Felder/Chips/Avatare/Toast, Menü (`popover`), Fokus-Helfer. *Brauchen Board, Formulare, Kontakte.*
5. **Auth-UI (lokal) + Kontakte:** Login/Signup/Gast, Kontaktliste/-details (einfachste CRUD-Ansicht, validiert Services+Repo+Widgets früh).
6. **Board-Lesesicht + Task-Karten + Task-Formular/-Detail:** Spalten, Karten, Subtasks, Labels, Zuweisung, Anhänge (Upload-Validierung, Lightbox).
7. **Drag & Drop (Pointer → Tastatur → Move-Menü):** Controller, Live-Ansagen, Optimistic Update/Rollback. *Eigene Phase wegen A11y-Komplexität; nach stabiler Karten-Renderlogik.*
8. **Summary/Dashboard:** reine Selektoren auf vorhandenen Daten.
9. **Erweiterungen:** Custom-Spalten und -Labels (Verwaltungs-UI), Filter/Suche, Command Palette + Shortcuts (Registry konsumiert vorhandene Services).
10. **Statische Seiten:** Legal/Hilfe/BITV-Erklärung (DE/EN), Footer-Links; *kann parallel ab Schritt 1 laufen*.
11. **Härtung & Qualität:** Responsiveness-Feinschliff, `forced-colors`, Reduced-Motion, axe/Playwright-A11y-Tests, manuelle Screenreader-Tests (NVDA/VoiceOver), Lighthouse/INP-Messung, CSS-Auslieferung (Concat vs. Links), Trusted-Types-Entscheidung, Multi-Tab-Sync.
12. **(v2-Vorbereitung)** OpenAPI/JSON-Schema aus `domain/` ableiten, HTTP-Adapter gegen Contract-Tests.

---

## Research-Flags für Phasen

- **DnD (Schritt 7):** tiefere Recherche/Prototyp nötig (Touch-Scroll-Konflikte, iOS Safari, Screenreader-Verhalten bei `aria-grabbed`-Nachfolgern; ARIA-1.1 `aria-grabbed` ist deprecated → Live-Region-basierte Lösung).
- **Command Palette (Schritt 9):** ARIA-Combobox-Muster und Fokus-Rückgabe prüfen.
- **Browser-Support-Check vor Start:** `light-dark()`, `@scope` (nicht verwenden, falls Firefox-Lücke), Trusted Types, `popover`, `content-visibility` – Zielbrowser-Matrix in PROJECT.md festlegen.
- **IndexedDB-Quota/Persistenz:** `navigator.storage.persist()` und Safari-ITP-Löschung (7-Tage-Regel für Script-writable Storage bei Nicht-Nutzung) bewerten; Export/Import-Funktion (JSON) als Sicherheitsnetz (LOW, prüfen).
- Standard-Muster, kaum Recherche nötig: Store, Router, i18n, CSS-Layer, Repository-Contract.

## Sources

- Fachwissen/Training (Stand Mitte 2026), nicht per Context7 live verifiziert: MDN (Custom Elements, `<dialog>`, Popover API, CSS Cascade Layers, `light-dark()`, Pointer Events, IndexedDB, BroadcastChannel, Trusted Types), W3C WCAG 2.2 (2.1.4, 2.4.3, 2.4.11, 2.5.7, 2.5.8, 4.1.3), WAI-ARIA APG (Combobox, Dialog), „Implementing Fractional Indexing“ (David Greenspan) und `fractional-indexing`-Paket als Algorithmus-Referenz, PostgreSQL-Doku zu `COLLATE "C"`.
- Projektkontext: `D:\Projekte\join-refactory\.planning\PROJECT.md`.

---
*Architecture research for: Vanilla-JS Kanban-Frontend mit austauschbarer Datenschicht*
*Researched: 2026-12-22*
