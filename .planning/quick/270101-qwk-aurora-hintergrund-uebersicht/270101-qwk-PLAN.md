---
phase: quick-270101-qwk
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - styles/10-tokens.css
  - tools/contrast-pairs.mjs
  - dashboard.html
  - styles/components/stats.css
  - test/e2e/aurora.spec.js
  - test/unit/budget.test.mjs
  - .planning/MORNING-CHECKS.md
autonomous: true
requirements:
  - QUICK-270101-qwk-AURORA
must_haves:
  truths:
    - "Auf der Übersicht liegen hinter dem Inhalt 2–3 große, weiche Lichtflecken in den Markenfarben (hell und dunkel passend)"
    - "Die Aurora driftet höchstens 4 s lang sanft und steht danach still (eine Iteration, kein Loop, WCAG 2.2.2)"
    - "Bei prefers-reduced-motion: reduce gibt es keine Animation, der Verlauf steht statisch da"
    - "Bei forced-colors: active und bei prefers-contrast: more ist die Aurora aus"
    - "Im Board (und auf allen anderen Seiten) gibt es keine Aurora"
    - "Alle Texte, Kacheln und Fokusringe der Übersicht halten AA auch über der Aurora-Spitze (npm run contrast grün)"
    - "Kein horizontaler Überlauf bei 320 px, kein Layout-Sprung, Klicks gehen durch die Aurora hindurch"
  artifacts:
    - path: "styles/10-tokens.css"
      provides: "Farb-Tokens --aurora-a/--aurora-b (light-dark, oklch mit Alpha) und --dur-aurora"
      contains: "--aurora-a"
    - path: "tools/contrast-pairs.mjs"
      provides: "Worst-Case-Stapel aurora und glass-aurora in SURFACES, aurora-a/-b in UNDER"
      contains: "aurora"
    - path: "dashboard.html"
      provides: "Deko-Element <div class=\"aurora\" aria-hidden=\"true\"></div> direkt nach dem Skip-Link"
      contains: "class=\"aurora\""
    - path: "styles/components/stats.css"
      provides: ".aurora-Regel (fixed, z-index -1, pointer-events none, mehrere radial-gradients), @keyframes aurora nur mit transform/opacity, display:none im forced-colors-Block und bei prefers-contrast: more"
      contains: "@keyframes aurora"
    - path: "test/e2e/aurora.spec.js"
      provides: "E2E: vorhanden, aria-hidden, Animation endlich ≤ 5 s, reduced motion, forced-colors, contrast more, Board ohne Aurora, 320 px, axe hell/dunkel"
      min_lines: 60
  key_links:
    - from: "styles/components/stats.css"
      to: "styles/10-tokens.css"
      via: "var(--aurora-a), var(--aurora-b), var(--dur-aurora), var(--ease)"
      pattern: "var\\(--aurora-[ab]\\)"
    - from: "tools/contrast-pairs.mjs"
      to: "styles/10-tokens.css"
      via: "Token-Namen aurora-a/aurora-b in STACKS (sonst Verstoß 'ungeprüfter Farb-Token')"
      pattern: "aurora-a"
    - from: "dashboard.html"
      to: "styles/components/stats.css"
      via: "Klasse .aurora (nur in dashboard.html vorhanden, damit Board-frei ohne :has())"
      pattern: "class=\"aurora\""
---

<objective>
Aurora-Hintergrund nur auf der Übersicht (Dashboard): ein einziges, `aria-hidden` Deko-Element mit 2–3 weichen radialen Lichtflecken in Markenfarben (Tokens, `light-dark()`), das kurz (≤ 4 s) sanft driftet und dann stillsteht. Reines CSS, kein JS, kein Canvas, kein `filter: blur`.

Purpose: Die Übersicht wirkt lebendiger und harmoniert mit dem Milchglas-Header und der Bottom-Nav aus 270101-kiq, ohne AA-Kontrast, 320-px-Reflow, CLS, INP oder das CSS-Budget (Reserve 227 B gzip) zu gefährden.
Output: Tokens plus Kontrast-Gate, Markup plus CSS, neuer E2E-Spec, MORNING-CHECKS E-23 ff., Abnahme mit Zahlen im SUMMARY.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@CLAUDE.md
@.planning/quick/270101-kiq-design-paket-2-mobil-iphone-feeling-lebe/270101-kiq-02-SUMMARY.md

Ergebnisse der Planungsanalyse (Executor muss das nicht neu erkunden):

- **Gemeinsames CSS:** Alle App-Seiten (board, contacts, dashboard, index, login, settings, signup) laden dasselbe `/styles/index.css`, darin auch `components/stats.css`. Jedes Aurora-Byte zählt also auf allen Seiten. Scoping auf die Übersicht erfolgt über ein Element, das NUR in `dashboard.html` steht (kein `:has()` nötig, kürzester Selektor `.aurora`).
- **`<body>` darf keine Klasse bekommen:** `test/unit/html-rules.test.mjs:50` und `test/unit/shell-markup.test.mjs:60` verlangen wörtlich `<body>\s*<a class="skip" href="#main"`. Das Deko-Element kommt deshalb DIREKT NACH dem Skip-Link und VOR `<div class="app">` (dashboard.html, Zeile 28/29).
- **Seitenhintergrund heute** (`styles/20-base.css`, `html`): `--blob-a` unten links, `--blob-b` oben, `--bg-glow` oben rechts, alles `fixed`, auf `--bg`. Die Aurora liegt darüber (fixed, `z-index: -1` im Root-Stacking-Context, also über dem Canvas-Hintergrund und unter dem gesamten In-Flow-Inhalt; `.app`, `main` und `body` bilden keinen Stacking-Context).
- **Flächen auf der Übersicht:** `#greeting` (h1) und `.dashboard-subtitle` stehen DIREKT auf dem Seitenhintergrund (Text `--text` bzw. `--muted`). `.stat-tile`, `.next-up` und `.dash-progress` nutzen `--surface` (halbtransparent: hell 0.85, dunkel 0.7) mit `backdrop-filter`, sind also NICHT deckend. Die Aurora beeinflusst beides, deshalb kommen zwei Worst-Case-Stapel ins Kontrast-Gate (bare und glass), siehe Task 1. Die Fußzeilen-Links stehen direkt auf dem Seitengrund, das decken die SURFACES-Paare ab. Die Export-Erinnerung legt dagegen `--tint-neutral` als Overlay auf den Seitengrund. Das deckt KEIN SURFACES-Paar ab (die Tönungs-Paare nutzen nur tint-urgent/-medium/-low/-accent), daher bekommt sie in Task 1 eigene Paare über `aurora`.
- **Kontrast-Gate** (`tools/contrast.mjs` + `tools/contrast-pairs.mjs`): Jeder Farb-Token in `10-tokens.css` MUSS in einem Stapel/Paar oder in `DECORATIVE` vorkommen, sonst meldet es „ungeprüfter Farb-Token“. Stapel = Token-Liste von unten nach oben, unterste opak. `--bg-glow` ist in BEIDEN Themes der ungünstigste Untergrund (hell dunkler als `--bg`, dunkel heller als `--bg`). `test/unit/contrast.test.mjs:43` prüft, dass die Tönungs-Paare ALLE SURFACES abdecken (die Tönungs-Paare nutzen `on: SURFACES`, dadurch automatisch erfüllt).
- **CSS-Regeln** (`test/unit/css-rules.test.mjs`): Keine Farb-Literale außerhalb von `10-tokens.css`, kein `!important`, jede Datei genau ein `@layer`-Block, `animation:`/`transition:` MÜSSEN `var(--dur…)` enthalten → neuer Token `--dur-aurora`.
- **Budget** (`test/unit/budget.test.mjs`): CSS aller App-Seiten aktuell 29469 B gzip (CRLF) bei Budget 29696 (Reserve 227 B), settings 30472/30720 (Reserve 248 B). Dashboard-JS hat nur 15 B Reserve, deshalb kein JS anfassen. Messen mit `BUDGET_DUMP=1 node --test test/unit/budget.test.mjs`.
- **Zeilenenden:** `core.autocrlf=true`, alle betroffenen Dateien sind CRLF. Nur gezielte Edits, niemals ganze Dateien nach LF konvertieren. Nach jedem Edit mit `file <pfad>` prüfen, dass „with CRLF line terminators“ erhalten bleibt und nicht „mixed“ meldet. Die gzip-Messung hängt an CRLF.

<interfaces>
Vorhandene Tokens (styles/10-tokens.css, :root in @layer tokens):
  --blob-a: light-dark(oklch(0.698 0.133 232 / 0.12), oklch(0.698 0.133 232 / 0.14));
  --blob-b: light-dark(oklch(0.640 0.190 273 / 0.09), oklch(0.640 0.190 273 / 0.12));
  --grad-a: oklch(0.698 0.133 232);  --grad-b: oklch(0.640 0.190 273);
  Bewegung: --dur: 150ms; --dur-slow: 250ms; --dur-pulse: 600ms; --dur-skeleton: 1200ms; --ease: cubic-bezier(0.2, 0, 0, 1);
  @media (prefers-reduced-motion: reduce) { :root { --dur: 0s; --dur-slow: 0s; --dur-pulse: 0s; --dur-skeleton: 0s; } }

tools/contrast-pairs.mjs:
  export const STACKS = { bg: ['bg'], 'bg-glow': ['bg-glow'], glass: ['bg','surface'], 'bg-blob-a': ['bg','blob-a'], 'glass-blob-a': ['bg','blob-a','surface'], ... };
  const UNDER = ['bg','bg-glow','surface-solid','blob-a','blob-b', ...];  for (const t of UNDER) STACKS[`side-over-${t}`] = ['bg', t, 'side'];
  export const SURFACES = ['bg','bg-glow','glass', ..., 'bg-blob-a','bg-blob-b','glass-blob-a','glass-blob-b'];
  const GLASS = SURFACES.filter((s) => s !== 'bg' && s !== 'bg-glow');   // Achtung: neue bare-Stapel landen sonst in GLASS
  export const DECORATIVE = ['line','shadow-grad','side-edge','head-fade'];

test/e2e/helpers.js:
  export async function clearAll(page); export async function guestBoard(page); // Gast-Login, landet danach auf /board
  export async function gotoReady(page, path); export async function waitReady(page);
Muster Dashboard-Setup (test/e2e/dashboard.spec.js): beforeEach → setViewportSize, goto('/login'), clearAll, guestBoard; dann page.goto('/dashboard').
Emulation im Projekt: page.emulateMedia({ forcedColors: 'active' }) (mehrfach genutzt); Playwright 1.66 kennt zusätzlich { reducedMotion: 'reduce' }, { colorScheme }, { contrast: 'more' }.
</interfaces>
</context>

<tasks>

<task type="auto">
  <name>Task 1: Aurora-Tokens und Worst-Case-Stapel im Kontrast-Gate</name>
  <files>styles/10-tokens.css, tools/contrast-pairs.mjs</files>
  <read_first>styles/10-tokens.css (Zeilen 1–60 und 120–150), tools/contrast-pairs.mjs (komplett, 150 Zeilen)</read_first>
  <action>
In `styles/10-tokens.css` direkt unter `--blob-b` zwei Farb-Tokens ergänzen, gleiche Farbtöne wie `--grad-a`/`--grad-b` (Markenfarben, gzip findet die Wiederholung). Einstiegswerte: `--aurora-a: light-dark(oklch(0.698 0.133 232 / 0.20), oklch(0.698 0.133 232 / 0.22));` und `--aurora-b: light-dark(oklch(0.640 0.190 273 / 0.16), oklch(0.640 0.190 273 / 0.18));`. Kein Kommentar darüber (Budget). Im Block „Bewegung“ `--dur-aurora: 4s;` ergänzen (≤ 5 s wegen WCAG 2.2.2). NICHT in die reduced-motion-Zeile aufnehmen, denn die Animation wird in Task 2 per Media Query gar nicht erst gesetzt. Das spart Bytes, und `getAnimations()` bleibt eindeutig leer.

In `tools/contrast-pairs.mjs` konservative Worst-Case-Stapel ergänzen. Begründung: auf 320 px überdecken beide html-Blobs (36rem/32rem) den ganzen Viewport, und die Aurora-Flecken können sich in den Ausläufern überlappen. `--bg-glow` ist in beiden Themes der ungünstigste Grund.
- `aurora: ['bg-glow', 'blob-a', 'blob-b', 'aurora-a', 'aurora-b']` für Begrüßung, Untertitel und Fußzeile direkt auf dem Seitengrund (Grundfläche der Export-Erinnerung, siehe eigene Paare unten).
- `'glass-aurora': ['bg-glow', 'blob-a', 'blob-b', 'aurora-a', 'aurora-b', 'surface']` für Kacheln, Next-Up und Fortschritt (`--surface` ist halbtransparent).
- Beide Namen an `SURFACES` anhängen. Damit greifen automatisch text/muted/accent 4,5 (+0,05 Marge), focus/border-control 3, die Tönungs-Chips (Badges, überfälliges Datum) und urgent. `glass-aurora` landet per Filter korrekt in `GLASS` (Hover-, tint-accent- und Fortschrittsbalken-Paare). `aurora` landet ebenfalls in GLASS. Das ist strenger als nötig und damit unschädlich, solange es grün bleibt. Falls dadurch nur GLASS-Hover-Paare auf der bare-Fläche scheitern, den GLASS-Filter um `'aurora'` ergänzen und das in einem Kommentar begründen (auf dem blanken Seitengrund gibt es kein Hover).
- `'aurora-a', 'aurora-b'` an `UNDER` anhängen, sodass Header, Bottom-Nav und Sidebar (Shell-Glas `--side`) über der Aurora mitgeprüft werden (`side-over-aurora-*`).
- Export-Erinnerung über der Aurora (`.export-reminder`: `--tint-neutral` auf dem Seitengrund, Rand `--border`, Text/Links `--text`, Hinweistext `--muted`) in `PAIRS` ergänzen, mit Kommentar „Übersicht (Quick 270101-qwk): Export-Erinnerung über der Aurora“: `{ fg: 'text', on: ['aurora'], min: 4.5, margin: 0.05, overlay: 'tint-neutral' }`, `{ fg: 'muted', on: ['aurora'], min: 4.5, margin: 0.05, overlay: 'tint-neutral' }`, `{ fg: 'border-control', on: ['aurora'], min: 3, overlay: 'tint-neutral' }`.
- Einen kurzen Kommentar über den neuen Stapeln schreiben (z. B. „Übersicht (Quick 270101-qwk): Aurora über Glow und beiden Blobs, Worst Case 320 px“). Die Tool-Datei wird nicht ausgeliefert, also kein Budget.

Danach `VERBOSE=1 npm run contrast` ausführen. Bei Verstößen NUR die Alphas von `--aurora-a`/`--aurora-b` in Schritten von 0.02 senken (beide Themes getrennt), bis alles grün ist. Die Untergrenze für sichtbare Wirkung liegt bei etwa 0.10. Liegt der schwächste Wert schon bei 0.10 noch unter der Grenze, den Stapel auf die realistische Geometrie reduzieren (nur den dunkleren bzw. helleren Blob je Theme). Das dann als eigenen E-Eintrag in Task 3 begründen und NICHT die Grenzwerte oder Margen der Paare absenken. Die final gewählten Alphas und den schwächsten Kontrastwert je Theme notieren (für E-23).
  </action>
  <verify>
    <automated>cd /d/Projekte/join-refactory && npm run contrast && node --test test/unit/contrast.test.mjs test/unit/css-rules.test.mjs && file styles/10-tokens.css tools/contrast-pairs.mjs</automated>
  </verify>
  <done>`npm run contrast` meldet „alle AA“ mit mehr Prüfungen als vorher (1430), keinen „ungeprüfter Farb-Token“ und keinen Verstoß. contrast- und css-rules-Unit-Tests sind grün. Beide Dateien bleiben CRLF (nicht „mixed“). Die finalen Alphas und der schwächste Wert sind notiert.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Deko-Element, Aurora-CSS im Budget und E2E-Spec</name>
  <files>test/e2e/aurora.spec.js, dashboard.html, styles/components/stats.css, test/unit/budget.test.mjs</files>
  <read_first>styles/components/stats.css (komplett), test/e2e/dashboard.spec.js (Zeilen 1–46), dashboard.html (Zeilen 27–30)</read_first>
  <behavior>
    - Übersicht: genau ein `.aurora` mit `aria-hidden="true"`. Computed: `position: fixed`, `z-index: -1`, `pointer-events: none`, `background-image` enthält mindestens zwei `radial-gradient`.
    - Ohne Reduktion: `el.getAnimations()` liefert genau eine CSSAnimation `aurora` mit `getTiming().iterations === 1` und Dauer ≤ 5000 ms. Nach `finish()` gilt computed `transform === 'none'` und `opacity === '1'` (steht still).
    - `reducedMotion: 'reduce'` (vor dem Laden emuliert): `getAnimations().length === 0`, `background-image` enthält weiterhin `radial-gradient` (statischer Verlauf).
    - `forcedColors: 'active'` und separat `contrast: 'more'`: `.aurora` hat computed `display: none` und `getAnimations().length === 0`.
    - Board (`/board`) und Kontakte (`/contacts`): `.aurora` ist nicht vorhanden (Anzahl 0).
    - 320×640: `documentElement.scrollWidth <= clientWidth` einmal direkt nach dem Laden (Animation läuft) und einmal nach `finish()`.
    - axe (Tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa) auf der Übersicht mit `colorScheme` light und dark, jeweils nach dem Beenden aller Animationen ohne Verstöße.
    - Klick auf eine Kachel (`a.stat-tile`) navigiert weiter (die Aurora schluckt keine Pointer-Events).
  </behavior>
  <action>
RED: `test/e2e/aurora.spec.js` mit den Fällen aus `<behavior>` anlegen. Setup wie in dashboard.spec.js: `beforeEach` mit `setViewportSize(1280×800)`, `goto('/login')`, `clearAll`, `guestBoard`, danach `page.goto('/dashboard')` und auf `.stats:not([aria-busy="true"])` warten. Theme über `page.emulateMedia({ colorScheme })` steuern, denn die Standard-Einstellung „System“ folgt dem Schema. Reduced motion, forced colors und contrast ebenfalls per `emulateMedia` VOR `goto('/dashboard')` setzen. Falls `contrast: 'more'` in der installierten Playwright-Version fehlt, per CDP emulieren: `context.newCDPSession(page)` und dann `Emulation.setEmulatedMedia` mit `features: [{ name: 'prefers-contrast', value: 'more' }]` (Projekt edge ist Chromium). axe-Scan wie in `test/e2e/a11y.spec.js` (`scan`-Funktion mit TAGS), vorher `document.getAnimations().forEach((a) => a.finish())`. Den Spec laufen lassen, er muss rot sein (Element fehlt).

GREEN, Markup: In `dashboard.html` direkt nach der Zeile mit dem Skip-Link (`<a class="skip" …>`) und vor `<div class="app">` eine Zeile `<div class="aurora" aria-hidden="true"></div>` einfügen (CRLF). Nicht in `<main>` einfügen, nicht an `<body>`. Begründung: html-rules/shell-markup verlangen `<body>` ohne Attribute direkt gefolgt vom Skip-Link. Ein echtes Element statt Pseudo-Element liefert das geforderte `aria-hidden`, scoped ohne `:has()` nur auf die Übersicht und ergibt den kürzesten Selektor. Es ist out-of-flow (fixed), also weder Grid-Item noch Flex-Slot und damit ohne CLS.

GREEN, CSS: in `styles/components/stats.css` innerhalb des bestehenden `@layer components`-Blocks (kein neues @import, keine neue Datei, denn jede Datei kostet gzip-Overhead) eine einzige, kompakte Regel ergänzen:
- Grundregel `.aurora` direkt im `@layer components`-Block (ohne umschließende Media Query) mit Position, Hintergrund und verschachtelter Animation (siehe unten).
- Abschalten, passend zum Test (`display: none`): In den BESTEHENDEN Block `@media (forced-colors: active) { … }` in stats.css (ca. Zeile 236, dort wo `.stat-tile, .next-up, .dash-progress { border: 1px solid CanvasText; }` steht) die Zeile `.aurora { display: none; }` einfügen. Dazu eine knappe eigene Regel `@media (prefers-contrast: more) { .aurora { display: none; } }`. Weil `display: none` weder Hintergrund noch Animation rendert (`getAnimations()` bleibt leer), wirken Hintergrund und Animation nur außerhalb dieser beiden Bedingungen. Keine zusätzliche Level-4-Media-Query und kein Fallback-Zweig.
- Eigenschaften: `position: fixed; inset: 0; z-index: -1; pointer-events: none;` und `background:` mit drei `radial-gradient(...)`-Ebenen in EINEM Element. Fleck 1 `var(--aurora-a)` oben links, aber tiefer gesetzt (ca. `at 15% 22%`, Bereich 20–25 %), damit ihn der Verlauf hinter dem Milchglas-Header (`--head-fade`) nicht verdeckt, Fleck 2 `var(--aurora-b)` rechts mittig (ca. `at 90% 35%`), Fleck 3 `var(--aurora-a)` unten mittig (ca. `at 45% 95%`). Ellipsengrößen in Prozent (z. B. `60% 45%`), damit sie auf 320 px mitskalieren. Jeweils `transparent` als Endfarbe, damit die Falloff-Kante die Weichzeichnung ersetzt. KEIN `filter: blur()` (viewportgroße Filter-Layer kosten GPU-Speicher und INP), kein `will-change` (die Animation promotet selbst), kein `contain` nötig.
- Bewegung darin verschachtelt: `@media (prefers-reduced-motion: no-preference) { animation: aurora var(--dur-aurora) var(--ease); }` (einmalig, `--ease` bremst sanft aus; kein `fill-mode` nötig, weil der Endzustand dem eigenen Stil entspricht, und kein `infinite`).
- `@keyframes aurora { from { opacity: 0; transform: translate(-4%, 3%) scale(1.08); } }`: nur `from`, das implizite `to` ist der Ruhezustand. Nur transform/opacity (GPU-composited). Die Verschiebung zeigt an den Rändern nur die transparenten Gradient-Ausläufer, und ein fixed-Element erzeugt keinen Scroll-Überlauf (der 320-px-Test sichert das ab).
- Keine Kommentare zur Aurora-Regel (Budget), keine Farb-Literale.

Budget: vorher und nachher `BUDGET_DUMP=1 node --test test/unit/budget.test.mjs` laufen lassen (Baseline App-CSS 29469, settings 30472). Reichen die 227 B Reserve nicht, in dieser Reihenfolge verschlanken, nur in `stats.css` und ohne Verhaltensänderung: (1) die drei Kommentare in stats.css entfernen („Zeile vorab reservieren (CLS).“, „Lade-Platzhalter: …“, „Schmal: kompakt, …“); (2) in `.export-reminder` die doppelten Blöcke `& a` und `& .btn` mit `min-block-size: 40px` plus `@media (pointer: coarse) { min-block-size: 44px; }` zu einem `& a, & .btn`-Block zusammenführen (die `& a`-Sonderzeilen color/text-decoration/display/align-items in einem eigenen kleinen `& a`-Block behalten); (3) die Aurora auf zwei Gradient-Ebenen reduzieren (Fleck 3 weg). Erst wenn danach die Reserve immer noch negativ ist, `css` in `APP_BUDGET_BY_PAGE` für die betroffenen Seiten (board, contacts, dashboard, index, login, signup; settings nur, falls auch dort überschritten) NUR um den gemessenen Fehlbetrag plus einen kleinen Puffer anheben, z. B. `css: 29 * KB + 128` (settings analog `30 * KB + N`). Kein volles KB. Dann mit Kommentar im Stil der vorhandenen: Datum 2027-01-01, „Quick 270101-qwk (Aurora Übersicht)“, Messwerte vorher/nachher B gzip (CRLF), welche Verschlankungen schon gemacht wurden, gemessener Fehlbetrag und Puffer in B. Die neue Reserve notieren. Dashboard-JS NICHT anfassen (15 B Reserve).

Nach allen Edits mit `file dashboard.html styles/components/stats.css` prüfen, dass CRLF erhalten ist.
  </action>
  <verify>
    <automated>cd /d/Projekte/join-refactory && npx playwright test test/e2e/aurora.spec.js --project=edge && node --test test/unit/budget.test.mjs test/unit/css-rules.test.mjs test/unit/html-rules.test.mjs test/unit/shell-markup.test.mjs && file dashboard.html styles/components/stats.css</automated>
  </verify>
  <done>aurora.spec.js war zuerst rot und ist jetzt vollständig grün (edge). Die Budget-, css-rules-, html-rules- und shell-markup-Unit-Tests sind grün. Die CSS-Messwerte vorher/nachher sind notiert (und falls angehoben, mit Kommentar in budget.test.mjs begründet). Keine Datei ist „mixed“ CRLF. `grep -c 'class="aurora"' board.html` ergibt 0.</done>
</task>

<task type="auto">
  <name>Task 3: MORNING-CHECKS E-23 ff. und Abnahme-Läufe</name>
  <files>.planning/MORNING-CHECKS.md</files>
  <read_first>.planning/MORNING-CHECKS.md (nur die letzten ~15 Zeilen, Format der E-Einträge: `- [ ] Info (E-NN, Stichwort): …`)</read_first>
  <action>
Abnahme-Läufe (NICHT die komplette E2E-Suite):
1. `npm run test:fast` (Lint, Kontrast, Deps, Unit, Server-Tests). Zahlen notieren: Kontrast-Prüfungen, Unit x/y, Server-Tests.
2. Gezielte E2E-Specs auf Projekt edge: `npx playwright test test/e2e/aurora.spec.js test/e2e/dashboard.spec.js test/e2e/a11y.spec.js test/e2e/reduced-motion.spec.js test/e2e/forced-colors.spec.js test/e2e/reflow-320.spec.js test/e2e/cls.spec.js test/e2e/shell-glass.spec.js test/e2e/contrast-browser.spec.js test/e2e/contrast-probe.spec.js test/e2e/iphone-design.spec.js test/e2e/layout.spec.js --project=edge`. Bestanden, fehlgeschlagen, flaky und Dauer notieren. Bei Fehlern Ursache beheben (nicht Erwartungen lockern, `retries`/Configs nicht ändern). Einen reinen Altfehler ohne Bezug zur Aurora als eigenen E-Eintrag dokumentieren.

Dann am Ende von `.planning/MORNING-CHECKS.md` gezielt neue Zeilen anhängen (CRLF beibehalten, Datei nicht umschreiben; danach `file` prüfen). Fortlaufend ab E-23, im vorhandenen Format `- [ ] Info (E-NN, Stichwort): …`:
- E-23 (Aurora Übersicht, Gestaltung und Kontrast): ein `aria-hidden` Deko-Element statt Pseudo-Element. Begründung: `<body>` muss laut html-rules attributlos bleiben, so gibt es kein `:has()` und den kürzesten Selektor, nur die Übersicht hat es. Zwei Tokens `--aurora-a/-b` mit den finalen Alphas hell/dunkel, drei (bzw. zwei) radiale Flecken, kein `filter: blur`. Kontrast-Gate mit Worst-Case-Stapeln `aurora`/`glass-aurora` (bg-glow + beide Blobs + beide Aurora-Flecken, glass mit `--surface`) in SURFACES sowie `side-over-aurora-*`. Schwächster Wert je Theme, Anzahl Prüfungen vorher 1430 → nachher.
- E-24 (Aurora Bewegung und Abschaltung): 4 s, eine Iteration, `--ease`, nur transform/opacity, danach stehend (WCAG 2.2.2). Bei reduced motion keine Animation (Media-Query-Gate, `--dur-aurora` nicht in der Reduce-Zeile), bei forced-colors (Zeile im bestehenden forced-colors-Block von stats.css) und prefers-contrast: more (eigene knappe Regel) per `display: none` aus.
- E-25 (Budget): CSS-Messwerte B gzip (CRLF) vorher/nachher für App-Seiten und settings, welche Verschlankungen gemacht wurden, neue Reserve. Falls angehoben: nur um Fehlbetrag plus kleinen Puffer (z. B. `29 * KB + 128`), neue Budgets und Verweis auf den Kommentar in test/unit/budget.test.mjs. Dashboard-JS unverändert.
- E-26 (Abnahme): Zahlen aus test:fast und den gezielten E2E-Läufen (bestanden/fehlgeschlagen/flaky/Dauer), ausdrücklich „volle E2E-Suite nicht gelaufen (Auftrag)“. Nichts gepusht.
- Bestehenden Punkt „Gebündelte Handprüfung auf dem echten iPhone …“ um einen Unterpunkt ergänzen: „(13) Aurora auf der Übersicht hell/dunkel: kurze Drift, dann still; mit ‚Bewegung reduzieren‘ statisch; Glas von Header/Bottom-Nav darüber“. Nur diese Zeile gezielt editieren.

Die Zahlen gehören auch ins SUMMARY (`270101-qwk-SUMMARY.md`, per execute-plan-Workflow).

Commits auf Deutsch, je Task ein Commit, z. B. „feat(270101-qwk): Aurora-Tokens und Kontrast-Stapel“, „feat(270101-qwk): Aurora-Hintergrund auf der Übersicht“, „docs(270101-qwk): MORNING-CHECKS E-23 bis E-26“. Jede Commit-Nachricht endet mit genau diesen zwei Zeilen (niemals Sonnet als Co-Author):
Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_011EgotuxpT7mujZLkrWQ35t
Nicht pushen.
  </action>
  <verify>
    <automated>cd /d/Projekte/join-refactory && npm run test:fast && grep -c "E-2[3-6]" .planning/MORNING-CHECKS.md && file .planning/MORNING-CHECKS.md && git log origin/main..HEAD --oneline</automated>
  </verify>
  <done>`npm run test:fast` ist grün, die gezielten E2E-Specs (edge) laufen mit 0 fehlgeschlagen und 0 flaky. E-23 bis E-26 stehen mit konkreten Zahlen in MORNING-CHECKS.md (CRLF, nicht „mixed“), der iPhone-Handprüfungspunkt (13) ist ergänzt. Die Commits sind deutsch mit den zwei Pflichtzeilen, nichts ist gepusht.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| keine neue | Reine statische CSS/HTML-Deko ohne Eingaben, ohne JS, ohne Netzwerk-Requests |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-qwk-01 | Denial of Service (Verfügbarkeit/Barrierefreiheit) | .aurora über Inhalt | mitigate | `z-index: -1` und `pointer-events: none`. E2E-Klick auf eine Kachel und axe hell/dunkel sichern ab, dass nichts verdeckt oder abgefangen wird |
| T-qwk-02 | Information Disclosure | Assets | accept | Keine Drittanbieter-Requests, keine Bilder, nur CSS-Gradients aus Tokens; die CSP bleibt unverändert |
| T-qwk-03 | Tampering (Kontrastregression) | Tokens --aurora-* | mitigate | Worst-Case-Stapel im Kontrast-Gate (`npm run contrast` ist Teil von test:fast), Grenzwerte und Margen werden nicht abgesenkt |
</threat_model>

<verification>
- `npm run contrast`: alle AA, mehr Prüfungen als 1430, kein ungeprüfter Token.
- `npx playwright test test/e2e/aurora.spec.js --project=edge` grün (vorhanden, aria-hidden, Animation ≤ 5 s einmalig, reduced motion, forced-colors, contrast more, Board/Kontakte ohne Aurora, 320 px, axe hell/dunkel, Klick durch).
- `node --test test/unit/budget.test.mjs` grün, Messwerte dokumentiert.
- `npm run test:fast` plus die gezielten E2E-Specs aus Task 3 grün.
- `file` meldet für alle geänderten Dateien CRLF (nicht mixed).
</verification>

<success_criteria>
- Die Übersicht zeigt eine Aurora aus einem Element mit mehreren radialen Verläufen in Token-Farben, hell und dunkel passend, die kurz driftet und dann stillsteht.
- Bei reduced motion ist sie statisch, bei forced colors und contrast more aus, im Board und auf allen anderen Seiten nicht vorhanden.
- AA-Kontrast ist per Gate belegt, kein 320-px-Überlauf, kein CLS, kein JS.
- Das CSS-Budget wird eingehalten oder ist nur um Fehlbetrag plus kleinen Puffer (kein volles KB) begründet angehoben (Kommentar plus E-25).
- MORNING-CHECKS E-23 bis E-26 und das SUMMARY enthalten die Abnahme-Zahlen. Die Commits sind deutsch mit den Pflichtzeilen, nicht gepusht.
</success_criteria>

<output>
Create `.planning/quick/270101-qwk-aurora-hintergrund-uebersicht/270101-qwk-SUMMARY.md` when done
</output>
