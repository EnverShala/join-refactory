# Phase 1: Fundament & Designsystem Tiefsee - Research

**Researched:** 2026-12-22
**Domain:** Zero-Dependency-Frontend-Fundament (natives CSS-Designsystem, Theme/i18n, CSP, a11y-Testinfrastruktur)
**Confidence:** HIGH (Browser-Baseline live per webstatus.dev-API verifiziert; Kontrast-, CSP-, ESLint-, Playwright-Bausteine in einem lokalen Prototyp auf diesem Rechner lauffähig getestet)

## Summary

Die Phase ist machbar ohne Build und ohne Runtime-Dependency. Alle benötigten CSS-Features (`light-dark()`, Nesting, `@layer`, `oklch()`/`color-mix()`, `<dialog>`, `inert`, `:has()`, Container Queries, `forced-colors`) sind laut webstatus.dev (Stand 2026-12-22) **Baseline Widely**. Nur `popover` (Newly, 2025-01), `backdrop-filter` (Newly), `@starting-style` (Newly) und `view-transitions` (Newly) sind jünger, Anchor Positioning ist erst seit 2026-12-08 Newly und darf nicht vorausgesetzt werden. Die Zielmatrix lässt sich daher klar festlegen (siehe unten).

Drei Befunde sind für die Planung kritisch und stehen so nicht in der Projektrecherche. **(1) Die Skizze `c-tiefsee.html` verletzt AA an mehreren Stellen:** weißer Text auf dem Primär-Verlauf hat nur 2,62:1 (Startfarbe `#29abe2`) bzw. 4,17:1 (Endfarbe `#5b6cff`), Cyan `#0e7fb5` als Text im Hell-Theme hat 3,98:1 auf `--bg`, die `--line`-Rahmen haben ca. 1,2:1 (für Eingabefelder nötig: 3:1) und die Tint-Chips im Dunkel-Theme fallen mit 16 % Tint unter 4,5:1. Die Tokens müssen also gegenüber der Skizze nachjustiert werden; ein geprüfter Satz steht unten. **(2) axe-core ist auf Glas-Flächen blind:** ein Testtext mit 3,79:1 auf `rgb(22 36 58 / .7)` + `backdrop-filter` wurde von axe weder als Verstoß noch als "incomplete" gemeldet. Das eigene Kontrast-Skript ist daher das alleinige Gate für Glas, axe deckt nur den Rest. **(3) Playwrights `page.route` sieht CSP-geblockte Requests nicht.** Der Fremd-Origin-Test braucht deshalb zwei Mechanismen: Request-Abfang plus `securitypolicyviolation`/Console-Auswertung.

**Primary recommendation:** Tokens als einzeilige OKLCH-/`light-dark()`-Deklarationen in `styles/10-tokens.css` führen, daraus ein Node-Skript (`tools/contrast.mjs`, ca. 120 Zeilen, ohne Dependency) die AA-Prüfung inklusive Alpha-Compositing der Glas-Stapel fahren lassen, `serve.mjs` sendet die CSP als Header und jede HTML-Seite trägt dieselbe Policy zusätzlich als `<meta>`; Schrift: Manrope Variable (OFL, 24,5 kB Latin-WOFF2) selbst gehostet.

## Project Constraints (from CLAUDE.md)

- Stack: Vanilla HTML, natives CSS (Custom Properties, Nesting, Container Queries, `:has()`), Vanilla JS (ES-Module). Keine Laufzeit-Abhängigkeiten, Build nur wenn unvermeidbar.
- Performance: minimales JS/CSS, Lighthouse ~100, INP < 200 ms.
- Barrierefreiheit WCAG 2.2 AA / BITV 2.0: Kontraste, Fokus sichtbar und nicht verdeckt, Zielgrößen >= 24 px, `prefers-reduced-motion`.
- Datenschutz: Fonts und Assets selbst gehostet, keine Drittanbieter-Requests, keine Cookies ohne Notwendigkeit.
- i18n: DE Standard, EN, schlanke eigene Lösung ohne Bibliothek.
- GSD-Workflow: Dateiänderungen nur über GSD-Befehle (`/gsd-execute-phase` etc.).
- Konventionen/Architektur-Abschnitte in CLAUDE.md sind noch leer; ARCHITECTURE.md und STATE.md sind maßgeblich.

<user_constraints>
## User Constraints

**Keine `CONTEXT.md` vorhanden** (Phasenordner war leer, `/gsd:discuss-phase` wurde nicht ausgeführt). Verbindlich sind daher die Entscheidungen aus `STATE.md`, `REQUIREMENTS.md`, dem Skizzen-MANIFEST und `PROJECT.md`. Alles andere ist Claude's Discretion und hier als Empfehlung ausgewiesen.

### Locked Decisions (aus STATE.md / MANIFEST.md)
- Designrichtung C "Tiefsee" (Dark-first, Glas, Verlaufs-Logo "J + Verlaufskachel"). Glas braucht Kontrast- und forced-colors-Fallbacks.
- Hybrid-Routing: SPA-Shell mit Hash-Router, statische Legal-Seiten (die STACK.md-Empfehlung "MPA" ist damit überholt).
- i18n als ES-Module mit dynamischem `import()`, Deep-Links als Hash-Query.
- Theme-Init als externes Script (CSP), Persistenz erst nach aktiver Nutzerwahl.
- Tokens in OKLCH, `@layer`, Navy/Cyan, Glas-Flächen (FND-01).
- Keine Frameworks, kein Tailwind, keine CDNs/Google Fonts/Tracking (Out of Scope).

### Claude's Discretion
- Zielbrowser-Matrix, Schriftwahl, Kontrast-Skript-Ansatz, CSP-Auslieferung, i18n-Modulform, ESLint-Regelform, Test-Setup, Icon-Erzeugung, Ordnerstruktur im Detail.

### Deferred Ideas (OUT OF SCOPE)
- Router, Shell, Auth, Board, Kontakte (Phasen 3 bis 5), Command Palette, Filter, Rechtstexte (Phase 7), Lighthouse-/INP-Abnahme (Phase 7), Service Worker/PWA (v3), Anchor Positioning als Pflicht.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| FND-01 | Konsistentes Designsystem (OKLCH-Tokens, `@layer`, Navy/Cyan, Glas) | Token-Satz (geprüft), Layer-Reihenfolge, Komponenten-Patterns, Styleguide-Seite |
| FND-02 | Neues Logo als SVG, Favicon, App-Icon | Logo-Varianten, Icon-Skript (PNG via Edge, ICO per 15 Zeilen), Manifest |
| FND-03 | Dunkel/Hell/System, Persistenz nur nach aktiver Wahl | `theme-init.js`, `prefs.js`, Radio-Gruppe, Persistenz-Tests |
| FND-04 | AA-Kontrast aller Token-Kombinationen in beiden Themes inkl. Glas, `forced-colors` | `tools/contrast.mjs` (verifiziert), Glas-Stapel, forced-colors-Muster und -Tests |
| FND-05 | Keine Fremd-Origins, CSP `default-src 'self'` | CSP-Policy, Header + Meta, Doppel-Mechanismus-Test, selbst gehostete Schrift/Icons |
| FND-06 | Sprache DE/EN, `lang` und Formate passen sich an | i18n-Modulform, `Intl`, Key-Paritäts-Test |
| FND-07 | Animationen respektieren `prefers-reduced-motion` | `--dur`-Token-Muster, Test per `emulateMedia` |
| FND-08 | Nutzbar ab 320 px, Zielgrößen >= 24 px | Reflow-/Target-Size-Tests, Layout-Regeln |
| QLT-03 | Keine Laufzeit-Abhängigkeiten, Dev-Dependencies nur Test/Lint | `check-deps`-Test, Dev-Dependency-Liste |
| QLT-04 | Kein `innerHTML` für Nutzerdaten, Lint-Regel | ESLint-Flat-Config (verifiziert) |
</phase_requirements>

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Tokens, Theming, Glas, Komponenten-Look | Browser (CSS) | CDN/Static (Auslieferung) | Reines natives CSS, kein Server nötig |
| Theme vor erstem Paint | Browser (blockierendes externes Script im `<head>`) | — | Muss vor Rendering laufen, CSP verbietet Inline |
| Theme-/Sprach-Persistenz | Browser (`localStorage`) | — | Nur funktionale Präferenz, keine Cookies |
| i18n (Laden, `t()`, `lang`) | Browser (ES-Module) | — | Zwei Sprachen, `Intl` nativ |
| CSP-Durchsetzung | CDN/Static bzw. Dev-Server (HTTP-Header) | Browser (`<meta>`-Fallback) | `frame-ancestors` nur per Header, `<meta>` für statische Hosts |
| Kontrast-Gate | Build/CI (Node-Skript) | Browser (Playwright-Gegenprobe) | Statische Token-Analyse, Browser prüft Drift |
| Dialog/Menü/Toast-Verhalten | Browser (natives `<dialog>`, `popover`) | — | Fokusfalle/Esc/inert nativ |
| Icon-/Favicon-Erzeugung | Dev-Tooling (Node + Headless-Edge) | — | Einmalig, Artefakte werden eingecheckt |

## Zielbrowser-Matrix (Entscheidung)

Live-Daten aus `https://api.webstatus.dev/v1/features/<id>` am 2026-12-22 `[VERIFIED: api.webstatus.dev]`:

| Feature | Baseline | Chrome/Edge | Firefox | Safari |
|---|---|---|---|---|
| `light-dark()` | **Widely** (seit 2026-11-13) | 123 | 120 | 17.5 |
| CSS Nesting | Widely (2026-06-11) | 120 | 117 | 17.2 |
| Cascade Layers | Widely | 99 | 97 | 15.4 |
| `color-mix()`, `oklab/lab/oklch`, `color()` | Widely (2025-11-09) | 111 | 113 | 16.2 |
| `:has()` | Widely (2026-06-19) | 105 | 121 | 15.4 |
| Container Queries | Widely | 105 | 110 | 16 |
| `<dialog>` | Widely | 37 | 98 | 15.4 |
| `inert` | Widely | 102 | 112 | 15.5 |
| `forced-colors`, `prefers-contrast` | Widely | 89 / 96 | 89 / 101 | 16 / 14.1 |
| `text-wrap: balance` | Widely (2026-11-13) | 114 | 121 | 17.5 |
| **Popover API** | **Newly** (2025-01-27) | 116 | 125 | 17 (iOS 18.3) |
| `backdrop-filter` | Newly (2024-09-16) | 76 | 103 | 18 (davor nur `-webkit-`) |
| `@starting-style` | Newly | 117 | 129 | 17.5 |
| View Transitions (same-doc) | Newly | 111 | 144 | 18 |
| Invoker Commands (`command`/`commandfor`) | Newly (2025-12-12) | 135 | 144 | 26.2 |
| Anchor Positioning | **Newly erst seit 2026-12-08** | 157 | 162 | 27 |
| `dialog closedby` | Newly (2026-12-14) | 134 | 141 | 27.3 |

**Empfohlene Zielmatrix (Eintrag in PROJECT.md bzw. README):** aktuelle und vorletzte Hauptversion von Chrome/Edge (mindestens 123), Firefox (mindestens 125, wegen `popover`), Safari macOS und iOS (mindestens 18.3, wegen `popover` auf iOS und unprefixed `backdrop-filter`). Das deckt Baseline Widely plus Popover ab.

Folgerungen für den Code:
- **Nicht** voraussetzen: Anchor Positioning, `closedby`, Invoker Commands, `popover=hint`. Menü-Positionierung in Phase 1 per kleinem JS (`getBoundingClientRect`, Werte per `style.setProperty` auf das Popover; CSSOM ist CSP-konform, siehe CSP-Abschnitt).
- **Progressive Enhancement erlaubt:** `@starting-style`/`transition-behavior: allow-discrete` für Dialog- und Popover-Animation (ohne Animation bleibt alles funktional), `text-wrap: balance`.
- **Glas braucht Fallback:** `@supports not (backdrop-filter: blur(1px))` und `@media (forced-colors: active)` setzen opake Flächen. Der Kontrast wird ohnehin unabhängig von Blur auf Basis der Alpha-Komposition geprüft (Blur ändert die Hintergrundfarbe nicht systematisch, siehe Pitfall 2).
- **Quelle der Matrix-Daten:** Die Status-API ist dieselbe Datenbasis wie web.dev/baseline. `oklch` selbst liefert keine eigene Feature-ID, die Gruppe `oklab`/`lab`/`color-function` ist Widely seit 2025-11-09.

## Standard Stack

### Core (ausgeliefert, null Dependencies)
| Baustein | Version | Zweck | Warum |
|---|---|---|---|
| Natives CSS (`@layer`, Nesting, `light-dark()`, OKLCH) | Baseline Widely | Tokens, Komponenten, Theming | Projektentscheidung, Matrix oben |
| ES-Module, JSDoc `// @ts-check` | ES2024 | Theme/i18n/UI-Logik | Kein Build |
| Manrope Variable (WOFF2, Subset `latin`) | Fontsource 5.3.2, OFL 1.1 | Schrift | siehe Fonts |
| SVG-Sprite (`<symbol>`, `currentColor`) | n/a | Icons und Logo | Themebar, gecacht |

### Dev-only (Test und Lint)
| Library | Version (npm, 2026-12-22 geprüft) | Zweck |
|---|---|---|
| `@playwright/test` | 1.66.1 | E2E, Emulation (`forcedColors`, `reducedMotion`, `colorScheme`), Icon-Rendering |
| `@axe-core/playwright` | 4.14.1 | a11y-Regeln (außer Glas-Kontrast, siehe Pitfall 2) |
| `eslint` | 10.17.0 | Flat Config, Verbot HTML-Sinks |
| `@eslint/js` | 10.0.1 | `recommended` |
| `globals` | 17.15.1 | Browser-Globals für `no-undef` (ESLint 10 braucht sie, sonst muss man sie von Hand listen) |

Nicht in Phase 1 nötig (bewusst weggelassen): `stylelint` (kein Requirement, zusätzliche Dependency-Last; später optional), `typescript` (JSDoc-Check optional, kein Requirement), `culori` (die OKLCH-Umrechnung braucht nur 25 Zeilen, siehe `tools/color.mjs`), esbuild, Prettier.

### Alternatives Considered
| Statt | Alternative | Abwägung |
|---|---|---|
| Manrope | Plus Jakarta Sans (27,3 kB), Inter (48,4 kB) | Alle OFL, alle mit `tnum` und deutschem Zeichensatz; Manrope ist am kleinsten und geometrisch, passt zum J-Logo |
| Manrope | `system-ui` (Skizze) | Null Bytes, schnellster Weg. FND-05 verlangt nur "selbst gehostet", nicht "Webfont". Wenn Lighthouse später jedes Byte zählt, ist `system-ui` der Rückfall (Token `--font-sans` tauschen, 1 Zeile) |
| Eigenes Kontrast-Skript | `culori` + Skript | Eine zusätzliche Dev-Dependency ohne Mehrwert |

**Installation:**
```bash
npm init -y
npm pkg set type=module private=true engines.node=">=24"
npm i -D @playwright/test@1.66.1 @axe-core/playwright@4.14.1 eslint@10.17.0 @eslint/js@10.0.1 globals@17.15.1
# Kein "playwright install" nötig, solange nur Edge genutzt wird (channel: 'msedge').
# Firefox/WebKit optional: npx playwright install firefox webkit
```
Versionen am 2026-12-22 per `npm view <pkg> version` bestätigt `[VERIFIED: npm registry]`. In einem Prototyp ließ sich genau dieser Satz ohne Fehler installieren (0 vulnerabilities, kein `postinstall`-Skript in Playwright, axe, eslint, stylelint).

## Package Legitimacy Audit

| Package | Registry | Source Repo | slopcheck | Disposition |
|---------|----------|-------------|-----------|-------------|
| @playwright/test | npm | microsoft/playwright | [OK] | Approved |
| @axe-core/playwright | npm | dequelabs/axe-core-npm | [OK] | Approved |
| eslint | npm | eslint/eslint | [OK] | Approved |
| @eslint/js | npm | eslint/eslint | [OK] | Approved |
| globals | npm | sindresorhus/globals | geprüft per `slopcheck scan globals`, keine Meldung (kein SUS/SLOP) | Approved |
| @fontsource-variable/manrope | npm | fontsource/font-files | nicht als Dependency installieren, nur einmalig `npm pack` zum Entnehmen der WOFF2-Datei | Quelle für Einmal-Download; Alternative: googlefonts/manrope direkt |

**Packages removed due to slopcheck [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none
Methode: `slopcheck 0.6.1` (`slopcheck scan <Verzeichnis mit package.json>`), zusätzlich `npm view <pkg> scripts.postinstall` (leer). Die Paketnamen stammen aus der Projektrecherche (`STACK.md`, dort per `npm view` bestätigt) und aus der offiziellen Playwright-Doku-Praxis; `globals` ist der von ESLint selbst für Flat Configs dokumentierte Begleiter.

## Architecture Patterns

### System Architecture Diagram

```
 Browser lädt Seite (index.html | styleguide.html)
        │
        │  HTTP-Header: Content-Security-Policy (serve.mjs / später Hosting)
        │  + <meta http-equiv=CSP> (gleiche Policy, Fallback für statische Hosts)
        ▼
 <head>
   1. <script src=theme-init.js>   (klassisch, blockierend, ~10 Zeilen)
        │  liest localStorage 'join.theme' / 'join.lang' (try/catch)
        │  setzt data-theme / <html lang> ──► ohne Eintrag: nichts setzen = System
        ▼
   2. <link stylesheet styles/index.css>   @layer reset, tokens, base, layout, components, utilities
        │   10-tokens.css:  --x: light-dark(oklch(..), oklch(..))   color-scheme: light dark
        │   :root[data-theme=dark|light] überschreibt nur color-scheme
        ▼
 <body> (statisches DE-HTML, lesbar ohne JS)
        │  <script type=module src=src/main.js>  (defer)
        ▼
 main.js ──► prefs.js (Theme/Sprache setzen, NUR auf Nutzer-Event schreiben)
        │──► i18n.js  ──import()──► i18n/de.js | en.js ──► data-i18n* anwenden, <html lang> setzen
        │──► ui/dialog.js, ui/menu.js, ui/toast.js (nur DOM-API: createElement/textContent)
        ▼
 Rendering: Glas-Flächen (rgba + backdrop-filter) ─► Fallbacks: @supports not / forced-colors

 Qualitäts-Gates (außerhalb der Laufzeit)
  tools/contrast.mjs ◄── liest styles/10-tokens.css (Regex auf Einzeiler) + Paar-Manifest
  eslint  ◄── src/**  (no-restricted-properties: innerHTML & Co.)
  playwright ◄── scripts/serve.mjs (eigener Port) ──► Netzwerk-/CSP-/Reflow-/Theme-/i18n-/forced-colors-Tests
```

### Recommended Project Structure
(abgeleitet aus ARCHITECTURE.md, auf Phase 1 reduziert)
```
/
├── index.html                 # Phase-1-Stub der Shell (nur Head-Boilerplate + Link zum Styleguide); wird in Phase 3 zur App-Shell
├── styleguide.html            # alle Basiskomponenten, Theme-/Sprach-Schalter, noindex
├── favicon.ico                # Edge/Crawler-Anfrage /favicon.ico (sonst 404 in der Konsole)
├── manifest.webmanifest       # nur name + icons (Android-App-Icon), kein Service Worker
├── public/
│   ├── fonts/manrope-latin-wght.woff2  + OFL.txt
│   └── icons/ icons.svg (Sprite: logo + UI-Icons) | favicon.svg | apple-touch-icon.png | icon-192.png | icon-512.png | logo.svg
├── src/
│   ├── boot/theme-init.js     # klassisch, blockierend
│   ├── main.js                # Einstieg Styleguide/Stub (initPrefs, applyI18n)
│   ├── app/prefs.js           # Theme/Sprache lesen/schreiben (nur nach Nutzerwahl)
│   ├── app/i18n.js            # t(), setLocale(), applyI18n(), Intl-Helfer
│   ├── i18n/de.js, en.js      # export default { 'key': 'Text' }
│   └── ui/ dom.js, announcer.js, dialog.js, menu.js, toast.js
├── styles/
│   ├── index.css              # @layer-Reihenfolge ZUERST, dann @import url(...) layer(...)
│   ├── 00-reset.css  10-tokens.css  20-base.css  30-layout.css
│   ├── components/ button.css field.css chip.css avatar.css dialog.css toast.css menu.css
│   └── 90-utilities.css
├── scripts/ serve.mjs, build-icons.mjs
├── tools/  color.mjs, contrast.mjs, contrast-pairs.mjs, csp.mjs, check-i18n.mjs, check-deps.mjs
├── test/
│   ├── unit/    *.test.mjs   (node:test)
│   └── e2e/     *.spec.js    (Playwright)
├── eslint.config.js, playwright.config.js, package.json
└── assets/ logo-source.svg   # Quelle für build-icons.mjs
```
Hinweise: Der Dev-Server liefert **nicht** das ganze Repo aus (Pitfall 7), sondern nur eine Allowlist (`index.html`, `styleguide.html`, `favicon.ico`, `manifest.webmanifest`, `public/`, `src/`, `styles/`, `legal/`). `index.css` mit `@import` erzeugt einen Wasserfall; für Phase 1 akzeptabel (Messung in Phase 7), alternativ mehrere `<link>`-Tags. Pfade root-absolut (`/styles/...`); das passt zu Capacitor (liefert ebenfalls am Wurzelpfad) und zu Hosting an der Domain-Wurzel.

### Pattern 1: Tokens zweistufig mit `light-dark()` und Systemfolge
```css
/* styles/index.css, Layer-Reihenfolge einmalig und zuerst */
@layer reset, tokens, base, layout, components, utilities;

/* styles/10-tokens.css: JEDE Deklaration einzeilig (das Kontrast-Skript parst per Regex) */
@layer tokens {
  :root { color-scheme: light dark; }                 /* ohne Wahl: System */
  :root[data-theme="dark"]  { color-scheme: dark; }
  :root[data-theme="light"] { color-scheme: light; }
  :root {
    --bg: light-dark(oklch(0.962 0.009 248), oklch(0.182 0.031 261));
    /* ... vollständiger, geprüfter Satz im Abschnitt "Geprüfter Token-Satz" */
  }
}
/* Seitenleiste bleibt in beiden Themes dunkel: Teilbaum erzwingen, Tokens lösen dort dunkel auf */
@layer components { .side { color-scheme: dark; } }
```
`[VERIFIED: lokaler Test in Edge]`: (a) `data-theme` setzt `color-scheme` und überschreibt `prefers-color-scheme`; (b) `light-dark()` in Custom Properties wird erst am Verwendungsort aufgelöst, ein Kind mit `color-scheme: dark` bekommt also die Dunkel-Variante auch bei Hell-System. Damit entfällt ein eigener `--side-*`-Tokensatz (nur Flächenfarbe `--side` bleibt konstant).

### Pattern 2: Theme-Init ohne FOUC und ohne Persistenz-Verstoß
```js
// src/boot/theme-init.js  (klassisch, NICHT type=module, ohne defer/async, als erstes Script im <head>)
(() => {
  const root = document.documentElement;
  try {
    const t = localStorage.getItem('join.theme');           // 'dark' | 'light' | 'system' | null
    if (t === 'dark' || t === 'light') root.dataset.theme = t;
    const l = localStorage.getItem('join.lang');
    if (l === 'de' || l === 'en') root.lang = l;
  } catch { /* Storage gesperrt: Systemvorgabe, kein Fehler */ }
})();
```
Regeln: Schreibzugriffe passieren **ausschließlich** in `prefs.js` im `change`-Handler der Radio-Gruppen (Test: nach Laden ist `localStorage.length === 0`). "System" wählen speichert `'system'` und entfernt `data-theme`; kein Eintrag bedeutet "nie gewählt". Fehlender Eintrag erzeugt nie Schreibzugriffe, auch nicht für die erkannte Systemsprache. Der Speicherzugriff steckt in `try/catch` (Safari Private, gesperrter Storage).

### Pattern 3: i18n-Modulform
```js
// src/i18n/de.js   (flaches Objekt, Namespaces per Punkt; Plural per .one/.other)
export default {
  'app.name': 'Join',
  'theme.legend': 'Farbschema', 'theme.dark': 'Dunkel', 'theme.light': 'Hell', 'theme.system': 'System',
  'lang.legend': 'Sprache',
  'toast.undo': 'Rückgängig',
  'count.tasks.one': '{n} Aufgabe', 'count.tasks.other': '{n} Aufgaben',
};
// src/app/i18n.js (Skizze)
let dict = {}, locale = 'de';
export async function setLocale(l, { persist = false } = {}) {
  dict = (await import(`../i18n/${l}.js`)).default;     // dynamischer Import, nur aktive Sprache
  locale = l; document.documentElement.lang = l;
  applyI18n(document);
  if (persist) localStorage.setItem('join.lang', l);    // nur bei Nutzerwahl
  document.dispatchEvent(new CustomEvent('localechange', { detail: l }));
}
export const t = (key, p = {}) => (dict[key] ?? (console.warn('i18n missing', key), key)).replace(/\{(\w+)\}/g, (_, k) => p[k] ?? '');
export function plural(key, n) { return t(`${key}.${new Intl.PluralRules(locale).select(n)}`, { n: fmtNumber(n) }); }
export const fmtDate = (d, o) => new Intl.DateTimeFormat(locale, o).format(d);
export const fmtNumber = (n, o) => new Intl.NumberFormat(locale, o).format(n);
export function applyI18n(root) {
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-attr]'))     // "aria-label:key; title:key2"
    for (const pair of el.dataset.i18nAttr.split(';')) { const [a, k] = pair.split(':').map((s) => s.trim()); el.setAttribute(a, t(k)); }
}
```
Entscheidungen: Standardsprache ist **DE ohne `navigator.language`-Sniffing** (FND-06 sagt "Deutsch (Standard)", das statische HTML ist DE, kein Flackern für den Normalfall). Sprachwechsel setzt `<html lang>` (WCAG 3.1.1), formatiert über `Intl`, und meldet per `announcer` kurz "Sprache: English". Um das Flackern bei gespeichertem EN zu mindern, kann `theme-init.js` ein `<link rel="modulepreload" href="/src/i18n/en.js">` per `createElement` einfügen (CSP-konform). Das ist optional. Mehrsprachige Rechtstexte (Phase 7) bleiben getrennte HTML-Dateien.
Test: `node:test` vergleicht Key-Mengen `de.js` vs `en.js` und prüft, dass jedes `data-i18n`/`data-i18n-attr`-Key im HTML in `de.js` existiert. Ersetzungs-Platzhalter dürfen **kein HTML** enthalten (`textContent` only).

### Pattern 4: Basiskomponenten (nativ vor Eigenbau)
| Komponente | Umsetzung | A11y-Kern |
|---|---|---|
| Button | `<button class="btn" data-variant="primary\|secondary\|ghost\|danger">`, `min-block-size: var(--target)` (>= 24 px, Standard 40 bis 44 px) | Fokusring aus Token, Primär = Verlauf + `--on-grad` (dunkler Text!) |
| Field | `<div class="field"><label for>…</label><input aria-describedby="hint err"><p id=hint><p id=err>`; Fehlerzustand `[aria-invalid="true"]` + Text + Icon (nicht nur Farbe, 1.4.1) | Rahmen `--border-control` (3:1, 1.4.11); Label immer sichtbar |
| Chip | `<span class="chip" data-tone="urgent\|medium\|low\|accent\|neutral">` mit Text; Prioritäts-Chips mit Icon aus dem Sprite | Text + Form, nicht nur Farbe |
| Avatar | Initialen in `<span class="avatar" data-hue="1..6" aria-hidden="true">` + sichtbarer/versteckter Name daneben; `--on-avatar` weiß auf 6 geprüften Hintergründen | Stapel nicht interaktiv (24-px-Regel) |
| Dialog | `<dialog aria-labelledby>` + `showModal()`, Schließen-Button mit Label, `closedby` NICHT verwenden; Fokus-Rückgabe zusätzlich per gemerktem Auslöser; `:has(dialog[open]) { overflow: clip }` | Fokusfalle, Esc, inert nativ |
| Toast | **Dauerhaft vorhandener** Container `role="status"` (leer ins HTML), Toasts per `createElement` einfügen; Schließen-Button; Aktion (Undo) per Tastatur erreichbar; Timer pausiert bei Hover/Fokus; Mindestdauer 8 s, bei Aktion nicht automatisch weg | 4.1.3, 2.2.1; Container wird nie neu erzeugt |
| Menü | Disclosure-Muster: `<button popovertarget>` + `<div popover id>` mit Liste aus `<button>`; **keine** `role=menu` in Phase 1 (verlangt volle APG-Pfeiltastenlogik); Esc/Light-Dismiss nativ; Position per JS | Fokus-Rückgabe nativ beim Schließen; Phase 5 kann auf APG-Menü erweitern |
| Theme-/Sprachschalter | `<fieldset><legend>` + Radios, als Segmented Control gestylt (`:has(:checked)`/`:checked + label`) | Natives Pfeiltasten-/Gruppenverhalten, `:focus-visible` auf dem Label |

Animation nur über Token `--dur` (Pattern 6), Dialog/Popover-Ein-/Ausblenden mit `@starting-style` als Enhancement.

### Pattern 5: Glas mit Garantien
```css
@layer components {
  .glass {
    background: var(--surface);                       /* rgba, geprüft im Alpha-Stapel */
    border: 1px solid var(--line);                    /* dekorativ, 1.4.11 nicht gefordert */
    -webkit-backdrop-filter: blur(12px) saturate(1.2);   /* nur falls Safari < 18 zugelassen würde; bei Matrix >= 18.3 entbehrlich */
    backdrop-filter: blur(12px) saturate(1.2);
  }
  @supports not (backdrop-filter: blur(1px)) { .glass { background: color-mix(in oklch, var(--surface) 100%, var(--bg)); } }
  @media (forced-colors: active) {
    .glass { background: Canvas; border: 1px solid CanvasText; backdrop-filter: none; }
  }
}
```
Kontrast wird nie "über Blur" garantiert, sondern über die **Alpha-Komposition gegen die beiden Extremhintergründe** (`--bg` und `--bg-glow`) und gestapelte Flächen (Karte in Spalte). Siehe `contrast-pairs`. Interaktive Elemente brauchen einen echten Rahmen (`--border-control`), `--line` ist nur Deko.

### Pattern 6: Reduced Motion über Token statt `!important`
```css
@layer tokens { :root { --dur: 150ms; --dur-slow: 250ms; } }
@media (prefers-reduced-motion: reduce) { @layer tokens { :root { --dur: 0s; --dur-slow: 0s; } } }
@layer base { @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } } }
/* Komponenten: transition: transform var(--dur), border-color var(--dur); Animationen NUR mit animation-duration: var(--dur-slow) */
```
Test: `emulateMedia({ reducedMotion: 'reduce' })`, dann `getComputedStyle(el).transitionDuration === '0s'` an Button/Dialog/Toast `[VERIFIED: Emulation liefert matchMedia=true in Edge]`.

### Pattern 7: forced-colors
```css
@media (forced-colors: active) {
  .btn, .field input, .chip, .avatar { border: 1px solid ButtonText; }
  .btn[data-variant="primary"] { background: ButtonFace; color: ButtonText; }     /* Verlauf entfällt */
  :focus-visible { outline: 2px solid Highlight; outline-offset: 2px; }
  .chip[data-tone] { forced-color-adjust: none; ... }  /* NUR wenn nötig; Standard: system colors lassen */
}
```
Regeln: Bedeutung nie nur über Hintergrundfarbe (Rahmen/Icon/Text ergänzen), Schatten/Verlauf/Blur sind dort wirkungslos, `forced-color-adjust: none` nur punktuell. Test: `emulateMedia({ forcedColors: 'active' })`, prüfen `getComputedStyle(glass).backdropFilter === 'none'` und Border-Breite > 0 an Button/Feld/Glas `[VERIFIED: Emulation liefert matchMedia=true]`.

### Anti-Patterns to Avoid
- **Weißer Text auf dem Cyan-Verlauf** (2,62:1). Nutze `--on-grad` (fast Navy).
- **Cyan `#0e7fb5` als Text im Hell-Theme** (3,98:1). Nutze das abgedunkelte `--accent` (L 0.48).
- **Fokus-Cyan auf der dunklen Sidebar im Hell-Theme** nutzt die helle Variante (`--focus-side` bzw. `color-scheme: dark` am Teilbaum).
- **Inline-`style=""`** in HTML/DOM-Strings (CSP blockiert). Dynamische Werte per `el.style.setProperty` oder `data-*`-gesteuerte Klassen.
- **`color-mix()` in Tokens, die im Kontrast-Skript stehen** (Skript parst nur Literale). `color-mix` bleibt für Komponenten-Hover erlaubt, dort aber mit literalen Basisfarben, die schon geprüft sind.
- **`localStorage.setItem` beim Laden** (verletzt FND-03).
- **`reuseExistingServer: true` + Standardport**: ein anderer Server (z. B. der Skizzen-`python -m http.server` auf 5173) wird stillschweigend wiederverwendet; im Prototyp lieferte er 404 für alle App-Dateien, die Tests liefen trotzdem "grün" an falscher Stelle. Eigener Port (4173) und `reuseExistingServer: false`.

## Don't Hand-Roll

| Problem | Nicht bauen | Stattdessen | Warum |
|---|---|---|---|
| Modal-Fokusfalle, Esc, inerter Hintergrund | JS-Fokusfalle | `<dialog>` + `showModal()` | Alles nativ, Baseline Widely |
| Menü-/Overlay-Layering, Light-Dismiss | z-index-Management, Klick-außerhalb-Listener | `popover` | Top Layer, Esc, Fokus-Rückgabe nativ |
| Sprachformate (Datum, Zahl, Plural, Sortierung) | eigene Formatierer | `Intl.*` | Korrekt für DE/EN |
| Theme-Gruppensemantik/Pfeiltasten | Button-Gruppe mit eigenem Key-Handling | Radio-Gruppe in `<fieldset>` | Tastatur/SR frei Haus |
| Systemfarben im High-Contrast-Modus | eigene Kontrastmodus-Paletten | CSS-Systemfarben (`Canvas`, `ButtonText`, `Highlight`) | Nutzer-Einstellung hat Vorrang |
| Kontrastformel | Schätzung/Tabellen | `tools/color.mjs` (WCAG-2.x-Formel, sRGB-Linearisierung) | 25 Zeilen, gegen Browser verifiziert |
| ICO-Datei | Fremd-Tool | 22-Byte-Header + PNG (`scripts/ico`-Muster unten) | ICO darf PNG einbetten, im Edge geladen verifiziert |
| Dev-Server | `npx serve` o. Ä. | `scripts/serve.mjs` (`node:http`) | Reproduzierbar, sendet CSP-Header, Allowlist |

**Key insight:** Alles, was dieses Fundament "kann", ist Plattform-Standard. Eigenbau lohnt nur bei den drei Gates (Kontrast-Skript, CSP-/Netzwerk-Test, Lint-Regel), und genau die sind unten als fertig getestete Bausteine hinterlegt.

## Geprüfter Token-Satz (Ausgangspunkt für `10-tokens.css`)

Hex-Werte der Skizze nach OKLCH umgerechnet und dort angepasst, wo AA fehlschlug. Der folgende Satz besteht `tools/contrast.mjs` in beiden Themes für alle Paare im Skript (13 Paare/Flächen-Kombinationen, inkl. Glas auf `--bg`, `--bg-glow` und gestapelt in einer Spalte) `[VERIFIED: lokaler Lauf, Ausgabe "alle Paare AA"]`. Anpassungen gegenüber der Skizze sind kommentiert.

```css
@layer tokens {
  :root {
    color-scheme: light dark;
    --bg:          light-dark(oklch(0.962 0.009 248), oklch(0.182 0.031 261));
    --bg-glow:     light-dark(oklch(0.932 0.029 237), oklch(0.279 0.058 250));
    --surface:     light-dark(oklch(1 0 0 / 0.85),     oklch(0.260 0.046 259 / 0.7));
    --surface-col: light-dark(oklch(1 0 0 / 0.5),      oklch(0.260 0.046 259 / 0.35));
    --side:        oklch(0.220 0.042 256);
    --text:        light-dark(oklch(0.220 0.042 256),  oklch(0.954 0.017 251));
    --muted:       light-dark(oklch(0.465 0.040 254),  oklch(0.750 0.039 253));
    --side-text:   oklch(0.788 0.039 253);
    --accent:      light-dark(oklch(0.480 0.125 238),  oklch(0.769 0.124 228));   /* Skizze Hell: 0.566 -> 3,98:1 FAIL */
    --grad-a:      oklch(0.698 0.133 232);
    --grad-b:      oklch(0.640 0.190 273);                                         /* Skizze: 0.602 */
    --on-grad:     oklch(0.150 0.030 261);                                         /* Skizze: Weiß -> 2,62:1 FAIL */
    --border-control: light-dark(oklch(0.560 0.030 254), oklch(0.640 0.035 254));  /* NEU: Felder/Buttons 3:1 */
    --focus:       light-dark(oklch(0.480 0.125 238),  oklch(0.769 0.124 228));
    --focus-side:  oklch(0.769 0.124 228);
    --urgent:      light-dark(oklch(0.500 0.182 30),   oklch(0.810 0.120 26));
    --medium:      light-dark(oklch(0.494 0.109 67),   oklch(0.870 0.120 77));
    --low:         light-dark(oklch(0.511 0.110 158),  oklch(0.850 0.130 159));
    --tint-urgent: light-dark(oklch(0.500 0.182 30 / 0.14),  oklch(0.810 0.120 26 / 0.10));  /* Dunkel: 16% -> 3,6:1 FAIL */
    --tint-medium: light-dark(oklch(0.494 0.109 67 / 0.14),  oklch(0.870 0.120 77 / 0.10));
    --tint-low:    light-dark(oklch(0.511 0.110 158 / 0.14), oklch(0.850 0.130 159 / 0.10));
    --tint-accent: light-dark(oklch(0.480 0.125 238 / 0.12), oklch(0.769 0.124 228 / 0.10));
    --danger-fill: light-dark(oklch(0.500 0.182 30),   oklch(0.540 0.190 28));
    --on-danger:   oklch(1 0 0);
    --line:        light-dark(oklch(0.220 0.042 256 / 0.10), oklch(1 0 0 / 0.08));        /* nur Deko, nicht in Paaren */
  }
}
```
Ergänzen im Plan: Avatar-Palette (6 Hintergründe, `--on-avatar` weiß, Sketch-Werte `#b45309 #4338ca #0f766e #7e22ce #be185d #1d4ed8` ergaben 5,0 bis 6,0:1, nach OKLCH übernehmen und ins Manifest aufnehmen), Text auf `--danger-fill`, Toast-Fläche, deaktivierte Zustände (ausgenommen von 1.4.3, Platzhaltertext aber nicht), Fokusring auf Primärbutton. Nach jeder Token-Änderung das Skript laufen lassen. Das Skript warnt bewusst nicht vor Out-of-Gamut; Tokens im sRGB-Gamut halten (Browser clampt je Kanal, der Konverter ebenfalls, Abgleich gegen Canvas-Pixel bis auf 0 Einheiten identisch für sechs Stichproben).

## Kontrast-Skript (verifizierte Bausteine)

**Ansatz:** Node-Skript parst `styles/10-tokens.css` (nur Einzeiler `--name: light-dark(oklch(..), oklch(..));` oder `--name: oklch(..);`), rechnet OKLCH nach linearem sRGB (Ottosson-Matrizen), composited Alpha-Flächen schichtweise über eine **opake Basis** (`--bg` bzw. `--bg-glow`) und prüft WCAG-2.x-Kontrastverhältnisse für ein Paar-Manifest. Exit-Code 1 bei Verstoß. Zusätzlich ein Playwright-Test als Gegenprobe gegen Drift zwischen Skript und echtem Rendering (Canvas-Pixel eines Tokens je Theme).

```js
// tools/color.mjs  [VERIFIED: gegen Edge-Canvas-Pixel, Abweichung 0]
export function parseOklch(s) {
  const m = s.trim().match(/^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(?:deg)?(?:\s*\/\s*([\d.]+)(%?))?\s*\)$/i);
  if (!m) throw new Error(`Kein oklch(): ${s}`);
  return { L: m[2] ? +m[1] / 100 : +m[1], C: +m[3], h: +m[4], a: m[5] === undefined ? 1 : m[6] ? +m[5] / 100 : +m[5] };
}
export function oklchToLinearSrgb({ L, C, h }) {
  const hr = (h * Math.PI) / 180, a = C * Math.cos(hr), b = C * Math.sin(hr);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
          -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
          -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
}
const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const toLinear = (c) => oklchToLinearSrgb(c).map(clamp01);
export const composite = (fg, alpha, bg) => fg.map((v, i) => v * alpha + bg[i] * (1 - alpha));
export const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
export const contrast = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export const toSrgb8 = (lin) => lin.map((c) => Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)));
```
```js
// tools/contrast.mjs (Kern; Paar-Manifest gehört in tools/contrast-pairs.mjs)
// 1) Tokens: for (const m of css.matchAll(/--([\w-]+):\s*(?:light-dark\(\s*(oklch\([^)]*\))\s*,\s*(oklch\([^)]*\))\s*\)|(oklch\([^)]*\)))\s*;/g)) ...
// 2) Flächen als Stapel: 'glass' = ['bg','surface'], 'glass-glow' = ['bg-glow','surface'],
//    'glass-in-col' = ['bg','surface-col','surface'], 'glass-in-col-glow' = ['bg-glow','surface-col','surface'], 'side' = ['side']
// 3) Paare: [fg, [Flächen], Mindestwert, optionales Tint-Token als oberste Schicht]
//    text/muted >= 4.5 auf allen Flächen | accent >= 4.5 | focus, border-control >= 3 | tone-Text (urgent/medium/low/accent) >= 4.5 auf Fläche+Tint
//    on-grad >= 4.5 auf grad-a UND grad-b (zusätzlich Mittelpunkt) | on-danger auf danger-fill | Sidebar-Paare nur mit theme 'dark'
// 4) Je Theme (light/dark) auflösen: Stapel schichtweise compositen, fg über Fläche compositen (falls fg Alpha), Ratio >= Min
// 5) Ausgabe nur Verstöße (VERBOSE=1: alles), Exit 1 bei Fehlern
```
Wichtige Modellierungsentscheidungen: Hintergrund hinter Glas ist ein Radialverlauf `--bg-glow` -> `--bg`, daher werden **beide Extreme** geprüft (Zwischenwerte liegen dazwischen). Text auf Verlaufsbuttons wird an beiden Stopps (und Mittelpunkt) geprüft. Disabled-Zustände sind von 1.4.3 ausgenommen. Nicht-Text-Kontrast (3:1): Fokusring, Rahmen von Feldern und Buttons mit Rahmen als einziger Abgrenzung, Checkbox/Radio-Rahmen, Icons mit Bedeutung. Der Fokusring muss zusätzlich 3:1 gegen die **Nachbarfarbe** am Element haben (Primärbutton: Ring in `--text` mit `outline-offset`).

## Fonts (Entscheidung: Manrope Variable)

- **Datei:** `manrope-latin-wght-normal.woff2`, 24 532 Byte, Achse `wght` 200 bis 800, enthält `äöüÄÖÜß „ “ ” ’ – … € ×` und das Feature `tnum` `[VERIFIED: fontTools-Analyse der Datei aus @fontsource-variable/manrope 5.3.2]`. Lizenz SIL OFL 1.1 `[VERIFIED: LICENSE im Paket]`, Lizenztext als `public/fonts/OFL.txt` mitliefern.
- **Beschaffung ohne Tooling:** einmalig `npm pack @fontsource-variable/manrope` in einem Wegwerfordner, `package/files/manrope-latin-wght-normal.woff2` und `package/LICENSE` kopieren (Fontsource liefert bereits Unicode-Range-Subsets; `latin` deckt Deutsch und Englisch ab, `latin-ext` ist nicht nötig). Kein eigenes `pyftsubset` erforderlich; falls doch gewünscht, sind `fonttools` 4.63 und `brotli` 1.2 hier installiert.
- **CSS:**
```css
@font-face {
  font-family: "Manrope";
  font-weight: 200 800; font-style: normal; font-display: swap;
  src: url("/public/fonts/manrope-latin-wght.woff2") format("woff2");
  unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD;
}
/* metrisch angepasster Fallback gegen CLS (aus Metriken berechnet: Manrope Ø-Breite 0.4409 em vs Arial 0.4421 em, Ascent 1.066, Descent 0.300) */
@font-face { font-family: "Manrope Fallback"; src: local("Arial"); size-adjust: 99.7%; ascent-override: 106.9%; descent-override: 30.1%; line-gap-override: 0%; }
:root { --font-sans: "Manrope", "Manrope Fallback", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
```
Preload nur diese eine Datei: `<link rel="preload" href="/public/fonts/manrope-latin-wght.woff2" as="font" type="font/woff2" crossorigin>` (`crossorigin` ist auch bei gleicher Origin nötig). Die Fallback-Werte sind aus Metriken gerechnet, nicht visuell abgenommen; im Plan ein Task "CLS am Styleguide messen (Playwright `PerformanceObserver` layout-shift)" einplanen. `font-feature-settings: "tnum"` nur für Zahlen/Kennzahlen.
- Falls nur `system-ui` gewünscht: `--font-sans` ersetzen, `@font-face`/Preload entfernen, Test "keine Font-Requests" bleibt grün.

## CSP-Auslieferung

**Policy (Phase 1):**
```
default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'
```
- **Header** über `scripts/serve.mjs` (plus `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`) und später Hosting-Konfiguration.
- **`<meta http-equiv="Content-Security-Policy">`** in jeder HTML-Datei als Fallback für statische Hosts, **ohne** `frame-ancestors` (in `<meta>` wirkungslos, ebenso `report-uri`, `report-to`, `sandbox`) `[CITED: developer.mozilla.org Content-Security-Policy, CSP-Spezifikation]`. Mehrere Policies (Header + Meta) addieren sich nur restriktiv, doppelte Auslieferung ist also unkritisch `[VERIFIED: Prototyp, kein Konflikt]`.
- **Single Source:** `tools/csp.mjs` exportiert die Policy-Zeile; `serve.mjs` importiert sie; ein Unit-Test prüft, dass das `content`-Attribut des Meta-Tags in jeder HTML-Datei der Meta-Variante (Policy ohne `frame-ancestors`) entspricht.
- **Folgen von `style-src 'self'`** (im Prototyp bestätigt): `style="..."` in Markup und `setAttribute('style', ...)` werden blockiert (Konsole: "Applying inline style violates ..."), `el.style.setProperty(...)`/`el.style.color = ...` (CSSOM) nicht `[VERIFIED: lokaler Test, 0 Verstöße durch CSSOM]`. Folglich: dynamische Werte (Avatar-Farbe, Fortschrittsbreite) per CSSOM oder `data-*` + Klassen. Keine Inline-`<style>`, keine `data:`-URLs in CSS (`img-src 'self'` blockiert sie), keine Inline-Event-Handler.
- **Ausblick Phase 4:** Bildanhänge benötigen `img-src 'self' blob:`. Policy dann bewusst erweitern, nicht jetzt.
- Trusted Types (`require-trusted-types-for 'script'`) bleibt Härtungsphase.

## Netzwerk-, CSP-, Layout-Tests (Playwright)

**Konfiguration** (verifiziert lauffähig mit Edge, ohne Browser-Download):
```js
// playwright.config.js
import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: 'test/e2e',
  webServer: { command: 'node scripts/serve.mjs', url: 'http://127.0.0.1:4173/', reuseExistingServer: false },
  use: { baseURL: 'http://127.0.0.1:4173' },
  projects: [
    { name: 'edge', use: { ...devices['Desktop Chrome'], channel: 'msedge' } },
    // optional per ALL_BROWSERS=1: firefox, webkit (npx playwright install firefox webkit)
  ],
});
```
**Fremd-Origin-Test braucht beide Mechanismen** `[VERIFIED: Prototyp]`: ein per `page.route(/^https?:\/\/(?!127\.0\.0\.1:4173)/, ...)` abgefangener Request kam bei einem absichtlich eingeschleusten `<img src="https://example.com/x.png">` **nicht** an (CSP blockt davor); die Verletzung erschien nur als Konsolenmeldung. Daher:
```js
test('keine Fremd-Origins, keine CSP-Verletzungen', async ({ page }) => {
  const foreign = [], violations = [];
  await page.addInitScript(() => addEventListener('securitypolicyviolation', (e) => (window.__csp ??= []).push(`${e.violatedDirective} ${e.blockedURI}`)));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:4173)/, (r) => { foreign.push(r.request().url()); return r.abort(); });
  page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1:4173') && !r.url().startsWith('data:')) foreign.push(r.url()); });
  page.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) violations.push(m.text()); });
  page.on('pageerror', (e) => violations.push(String(e)));
  for (const url of ['/', '/styleguide.html']) { await page.goto(url); await page.waitForLoadState('networkidle'); }
  violations.push(...(await page.evaluate(() => window.__csp ?? [])));
  expect(foreign).toEqual([]); expect(violations).toEqual([]);
});
```
Selbsttest des Tests: ein Unit-/E2E-Fall mit `?bad`-Query (nur in einem Test-HTML, nicht in der App) beweist, dass der Test fehlschlägt, wenn ein Fremd-Request auftaucht. Außerdem `HAR`-freie Zusatzprüfung: `performance.getEntriesByType('resource')` enthält nur `location.origin`.

**Weitere Tests:**
| Test | Umsetzung |
|---|---|
| 320 px Reflow (FND-08) | `setViewportSize({width:320,height:640})`, `document.documentElement.scrollWidth <= 320` für beide Seiten **und** je mit geöffnetem Dialog/Menü; zusätzlich 200 % Zoom/Text-Spacing optional |
| Zielgröße 24 px | alle `button, a[href]:not(p a), input, select, summary, [role=button]` auf Styleguide: `boundingBox.width/height >= 24` (Inline-Links im Fließtext ausnehmen) |
| axe | `AxeBuilder(...).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa'])` auf Styleguide in {dark, light} x {de, en}, mit geöffnetem Dialog und Menü; `color-contrast` hier **nicht** als Glas-Gate verstehen (Pitfall 2) |
| Theme | `emulateMedia({colorScheme})`: ohne Wahl folgt `body`-Hintergrund dem System; Klick "Hell" -> `data-theme=light`, `localStorage['join.theme']==='light'`, Reload bleibt; "System" -> Attribut weg; **frischer Kontext: `localStorage.length === 0` nach Laden und nach Systemwechsel** |
| Sprache | Klick "English" -> `<html lang="en">`, Textbeispiel und Datumsformat ändern sich (`22.12.2026` vs `12/22/2026`), `join.lang==='en'`; frischer Kontext schreibt nichts |
| forced-colors / reduced-motion | siehe Pattern 6 und 7 |
| Token-Gegenprobe | je Theme Token auf Testelement setzen, Canvas-Pixel lesen, mit `toSrgb8(toLinear(parseOklch(..)))` vergleichen (Toleranz 2) |
| Tastatur/Dialog | Tab-Schleife im Dialog, Esc schließt, Fokus kehrt zum Auslöser zurück; Menü per Tastatur öffnen/schließen; Toast-Aktion erreichbar |
| Konsole sauber | Favicon und Manifest vorhanden (sonst 404 als Konsolenfehler) |

## Lint (QLT-04) und Abhängigkeiten (QLT-03)

**ESLint-Flat-Config** `[VERIFIED: ESLint 10.17.0, alle Fälle im Prototyp gemeldet: innerHTML, ['innerHTML'], outerHTML, insertAdjacentHTML, Destructuring, document.write, DOMParser, createContextualFragment]`:
```js
// eslint.config.js
import js from '@eslint/js';
import globals from 'globals';
const HTML_SINKS = ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'setHTMLUnsafe', 'createContextualFragment', 'srcdoc'];
export default [
  { ignores: ['node_modules/**', 'test-results/**', 'playwright-report/**'] },
  js.configs.recommended,
  {
    files: ['src/**/*.js'],
    languageOptions: { sourceType: 'module', globals: { ...globals.browser } },
    rules: {
      'no-restricted-properties': ['error',
        ...HTML_SINKS.map((property) => ({ property, message: `${property} ist verboten (XSS). textContent/createElement/<template> nutzen.` })),
        { object: 'document', property: 'write', message: 'document.write ist verboten.' },
        { object: 'document', property: 'writeln', message: 'document.writeln ist verboten.' },
      ],
      'no-restricted-syntax': ['error',
        { selector: "MemberExpression[computed=true][property.type='Literal'][property.value=/^(innerHTML|outerHTML|insertAdjacentHTML)$/]", message: 'Computed Zugriff auf HTML-Sinks verboten.' },
        { selector: "Property[key.name=/^(innerHTML|outerHTML)$/]", message: 'Destructuring/Objekt-Key innerHTML verboten.' },
        { selector: "CallExpression[callee.property.name='parseFromString']", message: 'DOMParser nicht ohne Review verwenden.' },
      ],
      'no-eval': 'error', 'no-implied-eval': 'error', 'no-new-func': 'error',
      eqeqeq: 'error', 'no-var': 'error',
    },
  },
  { files: ['scripts/**', 'tools/**', 'test/**', '*.config.js'], languageOptions: { globals: { ...globals.node } } },
];
```
Das `files`-Glob muss `src/**` abdecken; HTML wird von ESLint nicht geprüft, daher ergänzt ein Unit-Test (`test/unit/html-rules.test.mjs`) die HTML-Seite: kein `on*=`-Attribut, kein `style=`-Attribut, kein Inline-`<script>` ohne `src`, kein `<style>`, keine `http(s)://`-URL außerhalb von `<a href>` zu Rechts-/Doku-Zwecken (in Phase 1 keine), erstes Script im `<head>` ist `theme-init.js`. Hinweis: Eine Ausnahme-Datei für HTML-Sinks (z. B. `sanitized-html.js`) gibt es in v1 bewusst nicht.

**QLT-03 Test (`tools/check-deps.mjs`, in `npm test`):** `package.json` hat keine nicht-leeren `dependencies`, `optionalDependencies`, `peerDependencies`, `bundledDependencies`; alle Importe in `src/**` sind relativ oder root-absolut (`from '/...'`, `from './...'`), nie bare specifier und nie `http(s):`; `index.html`/`styleguide.html` referenzieren nur `/`-Pfade.

## Icons und Logo (FND-02)

Logo-Quelle aus der Skizze (Verlaufskachel `#29abe2`->`#5b6cff` plus J-Strich `#e8f1fb`). **Befund:** das J ist off-white und auf hellen Flächen unsichtbar. Daher drei Varianten:
1. **UI-Logo im Sprite** (`<symbol id="logo">`): J mit `stroke="currentColor"`, Kachel mit Verlauf. In Header/Sidebar per `<svg><use href="/public/icons/icons.svg#logo"/></svg>`. Farbe kommt aus `color` (dunkel im Hell-Theme, hell auf Navy-Sidebar).
2. **Standalone `logo.svg`/`favicon.svg` mit eigener Navy-Platte** (abgerundetes Quadrat `#0a1220`, Verlaufskachel, off-white J). Funktioniert in jeder Browser-Tab-Farbe. Per `<img>` kann `currentColor` nicht erben, deshalb die Platte.
3. **PNG-App-Icons** (180 apple-touch, 192, 512 maskable, 32 für `.ico`) mit Platte und Sicherheitsrand (Marke max. ca. 64 % der Kantenlänge, Maskable-Safe-Zone 80 % Kreis).

**Erzeugung ohne Dependency** `[VERIFIED: Edge headless, 4 PNG-Größen erzeugt; ICO im Edge geladen: 32x32]`:
```js
// scripts/build-icons.mjs  (nutzt @playwright/test, also nur Dev-Dependency)
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage();
for (const [name, size, pad] of [['icon-32', 32, 0], ['apple-touch-icon', 180, 0.18], ['icon-192', 192, 0.18], ['icon-512', 512, 0.18]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0;display:grid;place-items:center;width:${size}px;height:${size}px;background:#0a1220">${svgMarkWithSize(Math.round(size * (1 - pad * 2)))}</body>`);
  await writeFile(`public/icons/${name}.png`, await page.screenshot());
}
// favicon.ico: ICONDIR (6 Byte: 0,0, type=1, count=1) + Eintrag (16 Byte: w,h,0,0, planes=1, bpp=32, size, offset=22) + PNG-Bytes
```
`setContent` auf `about:blank` unterliegt keiner CSP, das Skript läuft nur im Dev. Die erzeugten Dateien werden **eingecheckt** (kein Build-Schritt für Nutzer). Head-Einträge je Seite:
```html
<link rel="icon" href="/public/icons/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="apple-touch-icon" href="/public/icons/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
```
`manifest.webmanifest` nur mit `name`, `short_name`, `icons` (192/512, `purpose: "any maskable"` separat anlegen), `theme_color`, `background_color` (`#0a1220`); kein `start_url`-Offline-Anspruch (PWA ist v3). `serve.mjs` muss `.webmanifest` als `application/manifest+json` liefern.
UI-Icons: nur die in Phase 1 benötigten (ca. 10: plus, schließen, Menü/Mehr, Haken, Pfeile für Priorität, Sonne/Mond/Monitor, Info, Warnung, Papierkorb) aus Lucide (ISC) oder Tabler (MIT) einzeln ins Sprite kopieren, Lizenzhinweis in `public/icons/LICENSE.txt`. Dekorativ `aria-hidden="true" focusable="false"`.

## Dev-Server (`scripts/serve.mjs`)

Geprüft lauffähig. Muss: Root auflösen, Pfad-Traversal verhindern (`startsWith(ROOT + sep)`), **Allowlist** statt Repo-Root ausliefern (Pitfall 7), MIME für `.html .js .mjs .css .svg .woff2 .json .png .ico .webmanifest`, Header laut CSP-Abschnitt, Port 4173 per `PORT` überschreibbar, `/` -> `index.html`. Optional später SSE-Livereload (nicht Phase 1). Playwright startet ihn als `webServer`.

## Common Pitfalls

### Pitfall 1: Primär-Button mit weißem Text auf dem Cyan-Verlauf
**Was schiefgeht:** Skizzen-Look (`#fff` auf `#29abe2`->`#5b6cff`) hat 2,62:1 bzw. 4,17:1.
**Vermeiden:** dunkler Text `--on-grad` (7,2:1 auf Startfarbe, im Token-Satz geprüft) oder deutlich dunklerer Verlauf. Verlaufs-Stopps als Tokens im Manifest führen.
**Warnzeichen:** Kontrast-Skript meldet `on-grad`, Lighthouse zeigt Button.

### Pitfall 2: axe-core erkennt schlechten Kontrast auf Glas nicht
**Was schiefgeht:** Teams verlassen sich auf axe und glauben, "Glas ist AA". Im Prototyp meldete axe für Text mit 3,79:1 auf `rgb(22 36 58 / .7)` + `backdrop-filter` + Radialverlauf **keinen** Verstoß `[VERIFIED: lokaler Test, axe-core 4.14.1]`.
**Vermeiden:** eigenes Skript als Gate (Alpha-Stapel gegen beide Extremhintergründe), axe für Struktur/ARIA/Namen nutzen. Im Testbericht den Unterschied dokumentieren.

### Pitfall 3: Kontrast-Skript und echtes CSS driften auseinander
**Vermeiden:** Token-Einzeiler-Konvention erzwingen (Skript wirft bei unparsbaren `--*`-Deklarationen in `10-tokens.css`), Playwright-Gegenprobe (Canvas-Pixel) und `color-mix` nicht in geprüften Tokens.

### Pitfall 4: Ungeprüfte Zustände
**Was schiefgeht:** Hover/Active/Disabled/Fokus/Auswahl/Toast/Menü-Hover nutzen Zwischenfarben, die nie ins Manifest kamen.
**Vermeiden:** jeder Zustand ist ein eigenes Token (oder geprüfter Stapel), das Manifest enthält Hover von Menüeinträgen (Highlight-Fläche vs. Text) und `aria-pressed`/`:checked`-Zustände der Segmented Controls.

### Pitfall 5: Theme-Flackern oder Schreiben beim Laden
**Vermeiden:** externes, blockierendes Script (kein `defer`, kein `type=module`), Reihenfolge im `<head>`: `theme-init.js` vor dem Stylesheet-Link; Test auf `localStorage.length === 0`. `localStorage` ist funktionale, vom Nutzer ausgelöste Speicherung; die DSGVO-/TDDDG-Einordnung gehört in die Datenschutzerklärung (Phase 7, juristisch prüfen) `[ASSUMED]`.

### Pitfall 6: CSP verbietet Gewohntes
**Was schiefgeht:** `style=""`-Attribute (auch in generierten Strings), Inline-Scripts, `data:`-Bilder, SVG mit `<style>` im HTML-Dokument.
**Vermeiden:** siehe CSP-Abschnitt; Konsolen-/`securitypolicyviolation`-Test auf jeder Seite.

### Pitfall 7: Dev-Server liefert das Repo aus
**Was schiefgeht:** `package.json`, `.planning`, `node_modules` und Tests sind per URL erreichbar, und ein späteres "git-checkout als Webroot" wiederholt das.
**Vermeiden:** Allowlist im Server und perspektivisch ein `dist`/Webroot-Konzept in Phase 7.

### Pitfall 8: Port-/Server-Wiederverwendung in Playwright
**Was schiefgeht:** siehe Anti-Patterns (Prototyp verglich gegen den Skizzen-Server auf 5173).
**Vermeiden:** eigener Port, `reuseExistingServer: false`, Test-Setup prüft `GET /styleguide.html` auf eine erwartete Kennung (`<meta name="app" content="join">`).

### Pitfall 9: `node --test` entdeckt Playwright-Specs
**Was schiefgeht:** ohne Argument führt `node --test` alle Dateien in Verzeichnissen namens `test` aus, also auch `test/e2e/*.spec.js`.
**Vermeiden:** immer explizit `node --test "test/unit/**/*.test.mjs"` bzw. npm-Skripte `test:unit` und `test:e2e` getrennt.

### Pitfall 10: Light-Theme-Sidebar/Logo
**Vermeiden:** `color-scheme: dark` am Sidebar-Teilbaum (Pattern 1), Logo über `currentColor`, J nicht fest off-white.

### Pitfall 11: Glas ohne Rand in forced-colors
**Vermeiden:** `@media (forced-colors: active)` setzt `Canvas` + `CanvasText`-Rand, `backdrop-filter: none`, Verlauf entfällt, Fokus `Highlight`. Test siehe oben.

### Pitfall 12: Fokus verdeckt (2.4.11) in Dialog/Toast
**Vermeiden:** Toast-Container unten mit `scroll-padding-block-end` auf `html` in Höhe des Toast-Stapels, Dialog-Footer sticky mit `scroll-padding`; Toast nie über interaktivem Inhalt, der den Fokus braucht, ohne Tastaturweg zum Schließen.

## Code Examples

### Dev-Server-Kern (verifiziert lauffähig)
```js
// scripts/serve.mjs  (Auszug)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { CSP } from '../tools/csp.mjs';
const ROOT = resolve('.'), PORT = Number(process.env.PORT ?? 4173);
const ALLOW = [/^\/(index|styleguide)\.html$/, /^\/(favicon\.ico|manifest\.webmanifest)$/, /^\/(public|src|styles|legal)\//];
createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p === '/') p = '/index.html';
    if (!ALLOW.some((re) => re.test(p))) throw new Error('nf');
    const file = normalize(join(ROOT, p));
    if (!file.startsWith(ROOT + sep) || !(await stat(file)).isFile()) throw new Error('nf');
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'content-security-policy': CSP,
      'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cache-control': 'no-store' });
    res.end(await readFile(file));
  } catch { res.writeHead(404, { 'content-type': 'text/plain' }).end('404'); }
}).listen(PORT, '127.0.0.1');
```

### Prefs-Muster (Schreiben nur auf Nutzerwahl)
```js
// src/app/prefs.js
const KEY = { theme: 'join.theme', lang: 'join.lang' };
export function initPrefs(root = document) {
  const themeGroup = root.querySelector('[data-pref="theme"]'), langGroup = root.querySelector('[data-pref="lang"]');
  // Zustand der Radios aus data-theme / lang spiegeln, KEIN Schreiben
  themeGroup?.addEventListener('change', (e) => { setTheme(e.target.value); });
  langGroup?.addEventListener('change', (e) => { setLocale(e.target.value, { persist: true }); });
}
export function setTheme(v) {            // v: 'dark' | 'light' | 'system', nur aus change-Handler aufrufen
  if (v === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = v;
  try { localStorage.setItem(KEY.theme, v); } catch { /* ignorieren */ }
}
```

### Toast-Muster (Live-Region bleibt bestehen)
```js
// src/ui/toast.js: #toasts existiert im HTML als <div id="toasts" role="status" aria-live="polite"></div>
export function toast(message, { actionLabel, onAction, duration = 8000 } = {}) {
  const el = document.createElement('div'); el.className = 'toast glass';
  const p = document.createElement('p'); p.textContent = message; el.append(p);
  // Aktion/Schließen-Buttons per createElement; Timer pausiert bei pointerenter/focusin, bei Aktion kein Auto-Close
  document.getElementById('toasts').append(el);
}
```

## State of the Art

| Alt | Neu | Seit | Auswirkung |
|---|---|---|---|
| Manueller Dark-Mode über doppelte Variablensätze | `color-scheme` + `light-dark()` | Baseline Widely 2026-11 | ein Tokensatz, Teilbaum-Themes per `color-scheme` |
| Fokusfallen-Skripte | `<dialog>.showModal()` + `inert` | Widely | kein Eigenbau |
| `aria-grabbed`/Eigenbau-Overlays | `popover` | Newly 2025-01 | Top Layer ohne z-index |
| JS-Positionierung von Menüs | Anchor Positioning | Newly erst 2026-12-08 | in Phase 1 noch nicht voraussetzen |
| `command`/`commandfor` | Invoker Commands | Newly 2025-12 | Safari 26.2 Minimum, hier nicht nutzen |

**Veraltet:** Google-Fonts-Einbindung (DSGVO), Icon-Fonts, Inline-Theme-Skripte (CSP), `@import`-Ketten für Produktion (Messung in Phase 7).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `localStorage` für nutzergewählte Theme-/Spracheinstellung ist ohne Einwilligung zulässig (funktional, vom Nutzer ausgelöst) | Pitfall 5 | Rechtlich: Hinweis in der Datenschutzerklärung nötig; juristisch prüfen (STATE.md führt das bereits als Blocker) |
| A2 | Fallback-Metriken (`size-adjust 99.7 %`, `ascent-override 106.9 %`, `descent-override 30.1 %`) vermeiden CLS ausreichend | Fonts | Leichter Layout-Shift beim Font-Swap; im Plan per Messung abnehmen |
| A3 | Zielmatrix "Safari/iOS >= 18.3" wird vom Nutzer akzeptiert (Zahl stammt aus der Popover-Angabe der webstatus-API für iOS) | Zielbrowser-Matrix | Wenn ältere Safari-Versionen gewünscht: `-webkit-backdrop-filter` ergänzen und Popover-Fallback prüfen |
| A4 | Default-Sprache DE ohne `navigator.language`-Ableitung (STACK.md hatte Ableitung vorgeschlagen, FND-06 sagt "Deutsch (Standard)") | i18n | Englischsprachige Erstbesucher sehen zuerst Deutsch; Wechsel bleibt per Schalter möglich |
| A5 | Fontsource-Paket `@fontsource-variable/manrope` liefert die unveränderte Manrope-OFL-Datei (Paket-Metadaten und LICENSE passen, Herkunft nicht gegen googlefonts/manrope Byte-genau verglichen) | Fonts | Gering; bei Bedenken Datei von GitHub `googlefonts/manrope` beziehen und mit `fonttools` auf `latin` subsetten |
| A6 | Disclosure-Menü (ohne `role=menu`) reicht für Phase 1 und lässt sich in Phase 5 auf APG-Menü heben | Pattern 4 | Mehraufwand in Phase 5 |
| A7 | Toast-Mindestdauer 8 s und Pause bei Hover/Fokus genügen für 2.2.1 | Pattern 4 | Bei Nutzerprüfung (Phase 7) ggf. verlängern |

## Open Questions (RESOLVED)

1. **Zielbrowser-Matrix freigeben?**
   - Bekannt: Datenlage oben. Offen: ob Safari < 18.3 unterstützt werden soll.
   - Empfehlung: Matrix wie vorgeschlagen in PROJECT.md festhalten (STATE.md führt "Browser-Zielmatrix in Phase 1 festlegen" als Blocker).
   - RESOLVED: Chrome/Edge ≥ 123, Firefox ≥ 125, Safari/iOS ≥ 18.3. Wird in Plan 01-01 in PROJECT.md festgehalten.
2. **Webfont (Manrope) oder `system-ui` wie in der Skizze?**
   - Empfehlung: Manrope (24,5 kB, ein Request, Preload), Rückfall per Token-Tausch jederzeit möglich.
   - RESOLVED: Manrope Variable, selbst gehostet (Plan 01-03).
3. **Styleguide im Produktivbetrieb ausliefern?**
   - Empfehlung: ja als `/styleguide.html` mit `noindex`, nicht in der Navigation; wird in Phase 7 entschieden.
   - RESOLVED: `/styleguide.html` mit `noindex`, nicht verlinkt. Endgültige Entscheidung in Phase 7.
4. **Brauchen Firefox/WebKit in Phase 1 schon CI?**
   - Empfehlung: Edge (lokal ohne Download) als Pflicht-Projekt, Firefox/WebKit als optionale Projekte (`ALL_BROWSERS=1`), Pflicht ab Phase 5 (DnD/Touch).
   - RESOLVED: Edge als Pflicht, Firefox/WebKit optional über `ALL_BROWSERS=1`, verpflichtend ab Phase 5 (Plan 01-05).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | alles | ✓ | 26.1.0 | — (engines `>=24`) |
| npm | Dev-Dependencies | ✓ | 11.13.0 | — |
| Microsoft Edge (Headless, `channel: 'msedge'`) | Playwright, Icon-Erzeugung | ✓ | installiert unter `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe` | Playwright-Chromium per `npx playwright install chromium` |
| Playwright-Browser-Cache (`ms-playwright`) | Firefox/WebKit | ✗ | — | `npx playwright install firefox webkit` (Download, optional) |
| Python 3.14 + fonttools 4.63 + brotli 1.2 | optionales Font-Subsetting | ✓ | 3.14.5 | Fontsource-Subset direkt verwenden |
| slopcheck | Paket-Audit | ✓ | 0.6.1 | — |
| git | Commit | ✓ | 2.54.0 | — |
| Port 4173 | Testserver | ✓ (frei) | — | `PORT`-Variable; Port 5173 ist durch den Skizzen-Server belegt, nicht verwenden |

**Missing dependencies with no fallback:** keine.
**Missing dependencies with fallback:** Firefox/WebKit-Binaries (optional, Download nötig).
Hinweis Windows/Git-Bash: `node --test` mit Glob in Anführungszeichen aufrufen; Pfade mit Leerzeichen im Benutzerverzeichnis beachten (npm-Skripte nutzen relative Pfade).

## Validation Architecture

> `workflow.nyquist_validation` ist `true` (Standard).

### Test Framework
| Property | Value |
|----------|-------|
| Unit | `node:test` + `node:assert` (Node 26, keine Dependency) |
| E2E/a11y | `@playwright/test` 1.66.1 + `@axe-core/playwright` 4.14.1, Projekt `edge` (`channel: 'msedge'`) |
| Lint | ESLint 10.17.0 (Flat Config) |
| Config files | `playwright.config.js`, `eslint.config.js`, kein Unit-Config nötig, Wave 0 legt sie an |
| Quick run command | `npm run test:fast` = `eslint . && node tools/contrast.mjs && node --test "test/unit/**/*.test.mjs"` |
| Full suite command | `npm test` = `test:fast` + `playwright test` |

`package.json`-Skripte (Vorschlag): `lint`, `contrast`, `test:unit`, `test:e2e`, `test:fast`, `test`, `serve`, `icons`.

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| FND-01 | Styleguide zeigt alle 7 Basiskomponenten, nutzt nur `@layer`, Tokens ohne Hex-Literale außerhalb `10-tokens.css` | e2e + unit (CSS-Scan) | `npx playwright test test/e2e/styleguide.spec.js` ; `node --test test/unit/css-rules.test.mjs` | ❌ Wave 0 |
| FND-02 | Logo-SVG, Favicon (`.svg`, `.ico`), Apple/192/512-PNG vorhanden, laden ohne 404, Maße korrekt | e2e + unit | `npx playwright test test/e2e/icons.spec.js` | ❌ Wave 0 |
| FND-03 | Systemfolge ohne Wahl, Umschalten, Persistenz nur nach Wahl (`localStorage.length===0` beim Laden), Reload behält Wahl | e2e | `npx playwright test test/e2e/theme.spec.js` | ❌ Wave 0 |
| FND-04 | Kontrast-Skript AA beide Themes inkl. Glas-Stapel; Canvas-Gegenprobe; forced-colors: kein `backdrop-filter`, Rahmen vorhanden | unit/script + e2e | `node tools/contrast.mjs` ; `npx playwright test test/e2e/contrast-probe.spec.js test/e2e/forced-colors.spec.js` | ❌ Wave 0 |
| FND-05 | Keine Fremd-Origins (Route + Resource-Timing), keine CSP-Verletzungen, Header und Meta identisch, `default-src 'self'` | e2e + unit | `npx playwright test test/e2e/network.spec.js` ; `node --test test/unit/csp.test.mjs` | ❌ Wave 0 |
| FND-06 | Sprachwechsel ändert Text, `<html lang>`, Datums-/Zahlenformat; Key-Parität DE/EN; HTML-Keys vorhanden | unit + e2e | `node --test test/unit/i18n.test.mjs` ; `npx playwright test test/e2e/i18n.spec.js` | ❌ Wave 0 |
| FND-07 | `reducedMotion: reduce` -> `transition-duration` 0s an Komponenten; View-Transition/Smooth-Scroll aus | e2e | `npx playwright test test/e2e/reduced-motion.spec.js` | ❌ Wave 0 |
| FND-08 | 320 px: `scrollWidth <= 320` (auch mit Dialog/Menü); alle Interaktiven >= 24 px | e2e | `npx playwright test test/e2e/layout.spec.js` | ❌ Wave 0 |
| QLT-03 | keine Runtime-Dependencies, keine bare/Remote-Imports | unit/script | `node tools/check-deps.mjs` | ❌ Wave 0 |
| QLT-04 | ESLint meldet `innerHTML`/`outerHTML`/`insertAdjacentHTML`/etc. in `src/`; HTML-Regeltest | lint + unit | `npx eslint .` ; `node --test test/unit/html-rules.test.mjs` ; Negativtest: `test/fixtures/bad-innerhtml.js` muss Fehler erzeugen (`eslint --no-ignore` auf Fixture, Exit != 0) | ❌ Wave 0 |
| (quer) | axe WCAG 2.2 AA auf Styleguide in 4 Kombinationen (Theme x Sprache), mit Dialog/Menü geöffnet | e2e | `npx playwright test test/e2e/a11y.spec.js` | ❌ Wave 0 |
| (quer) | Tastaturpfad Dialog/Menü/Toast/Schalter | e2e | `npx playwright test test/e2e/keyboard.spec.js` | ❌ Wave 0 |

### Sampling Rate
- **Pro Task-Commit:** `npm run test:fast` (unter 15 s: Lint, Kontrast-Skript, Unit-Tests).
- **Pro Wave-Merge:** `npm test` (inkl. Playwright auf Edge, ca. 30 bis 60 s).
- **Phase-Gate:** vollständige Suite grün, zusätzlich manueller Check: Tastaturdurchlauf, Windows-Kontrastmodus (echtes High Contrast) und 200 % Zoom am Styleguide, bevor `/gsd:verify-work`.

### Wave 0 Gaps
- [ ] `package.json`, `eslint.config.js`, `playwright.config.js` und die Skripte
- [ ] `scripts/serve.mjs`, `tools/csp.mjs`, `tools/color.mjs`, `tools/contrast.mjs`, `tools/contrast-pairs.mjs`, `tools/check-deps.mjs`
- [ ] `test/unit/*.test.mjs` (csp, i18n, html-rules, css-rules, contrast-Hilfsfunktionen) und `test/fixtures/bad-innerhtml.js`
- [ ] `test/e2e/*.spec.js` laut Tabelle, gemeinsame Helfer (`test/e2e/helpers.js`: `collectNetwork(page)`, `setTheme(page, ...)`)
- [ ] Framework-Install: `npm i -D @playwright/test@1.66.1 @axe-core/playwright@4.14.1 eslint@10.17.0 @eslint/js@10.0.1 globals@17.15.1`

## Security Domain

> `security_enforcement` ist nicht deaktiviert, Abschnitt gilt.

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | nein (Phase 3) | — |
| V3 Session Management | nein | — |
| V4 Access Control | nein | — |
| V5 Input Validation / Output Encoding | ja | `textContent`/`createElement` statt `innerHTML`, ESLint-Verbot, CSP `script-src 'self'` |
| V6 Cryptography | nein | — |
| V14 Configuration (Header/CSP) | ja | CSP-Header + Meta, `nosniff`, `Referrer-Policy: no-referrer`, `frame-ancestors 'none'` per Header |

### Known Threat Patterns
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Gespeichertes/reflektiertes XSS über i18n-Platzhalter oder spätere Nutzerdaten | Tampering | `textContent`, kein HTML in Übersetzungen, Lint-Regel, CSP ohne `unsafe-inline` |
| Datenabfluss an Dritte (IP an Font-/CDN-Anbieter) | Information Disclosure | alles selbst gehostet, CSP `default-src 'self'`, Netzwerk-Test |
| Clickjacking | Spoofing | `frame-ancestors 'none'` (nur als Header wirksam) |
| Pfad-Traversal im Dev-Server | Information Disclosure | normalisierter Pfad + Root-Präfix-Prüfung + Allowlist |
| Manipulierter `localStorage`-Wert (`join.theme`/`join.lang`) | Tampering | Whitelist-Prüfung (`'dark'|'light'|'system'`, `'de'|'en'`), nie als Pfad/HTML verwenden (`import(`../i18n/${l}.js`)` nur nach Whitelist!) |
| Supply Chain (Dev-Dependencies) | Tampering | feste Versionen, slopcheck, keine Runtime-Dependencies, kein `postinstall` |

## Sources

### Primary (HIGH confidence)
- `https://api.webstatus.dev/v1/features/<id>` (abgefragt 2026-12-22): Baseline-Status und Mindestversionen für light-dark, nesting, cascade-layers, color-mix, oklab/lab, has, container-queries, dialog, inert, forced-colors, prefers-contrast, text-wrap-balance, popover, backdrop-filter, starting-style, view-transitions, invoker-commands, anchor-positioning, dialog-closedby, popover-hint.
- npm Registry (`npm view`): Versionsstände Playwright 1.66.1, axe 4.14.1, eslint 10.17.0, @eslint/js 10.0.1, globals 17.15.1, @fontsource-variable/manrope 5.3.2.
- Lokaler Prototyp (Windows, Node 26.1.0, Edge headless): ESLint-Regeln, serve.mjs mit CSP-Header, Doppel-Mechanismus-Netzwerktest, CSSOM-vs-Attribut unter `style-src 'self'`, `light-dark()` mit scoped `color-scheme`, `emulateMedia` für forcedColors/reducedMotion/colorScheme, OKLCH-Konverter gegen Canvas, Icon-PNG-Erzeugung, ICO-Laden, axe-Verhalten auf Glas, Kontrast-Skript mit Alpha-Stapeln.
- `https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy`: Inline-Style-Blockierung, Mehrfach-Policies; Meta-Einschränkungen (`frame-ancestors`, `report-uri`, `sandbox`) aus der CSP-Spezifikation.
- Fontsource-Paketinhalt (`npm pack`, lokal analysiert): Dateigrößen, Lizenz, Zeichenabdeckung, Achsen.

### Secondary (MEDIUM confidence)
- Projektrecherche `.planning/research/{STACK,ARCHITECTURE,PITFALLS,SUMMARY}.md` (aufgebaut, nicht wiederholt).
- WCAG-2.2-Kriterien (1.4.1, 1.4.3, 1.4.10, 1.4.11, 2.2.1, 2.4.11, 2.5.8, 3.1.1, 4.1.3) aus Fachwissen, vertraut.

### Tertiary (LOW confidence)
- Keine tragenden Aussagen nur aus WebSearch. Rechtliche Einordnung von `localStorage` (A1) ist `[ASSUMED]`.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, Versionen per Registry, Pakete per slopcheck, im Prototyp installiert und benutzt.
- Architecture: HIGH, Muster im Prototyp getestet; Komponenten-Verhalten (Dialog/Menü/Toast) ist Standard-Plattform, in Phase 1 noch nicht prototypisch gebaut (MEDIUM dafür).
- Pitfalls: HIGH für die verifizierten (1, 2, 6, 8, 9), MEDIUM für die übrigen.

**Research date:** 2026-12-22
**Valid until:** 2027-01-21 (Baseline-Stände ändern sich langsam; Anchor Positioning und Invoker Commands vor Nutzung erneut prüfen)
