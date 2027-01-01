---
phase: quick-270101-qwk
verified: 2027-01-01T12:00:00Z
status: human_needed
score: 7/7 must-haves verified
overrides_applied: 0
human_verification:
  - test: "Übersicht (/dashboard) hell und dunkel im Browser und auf dem iPhone öffnen"
    expected: "2–3 weiche, sichtbare Lichtflecken in den Markenfarben hinter dem Inhalt; kurze Drift (~4 s), danach Stillstand; Glas von Header und Bottom-Nav liegt darüber; keine harten Kanten"
    why_human: "Sichtbarkeit und Wirkung der Alphas 0.10–0.14 (unter den Einstiegswerten) sind eine Gestaltungsfrage, die grep und Kontrast-Gate nicht beantworten. Punkt (13) steht bereits in der iPhone-Handprüfung der MORNING-CHECKS."
  - test: "Übersicht bei 320 px in Firefox und Safari/WebKit während der Drift"
    expected: "Kein horizontaler Scrollbalken, während das fixe Element mit scale(1.08)/translate(-4 %) animiert"
    why_human: "Der 320-px-E2E-Test lief nur im Projekt edge (Chromium). Ob transformierte fixe Elemente in anderen Engines Scroll-Überlauf erzeugen, ist nicht automatisiert belegt."
---

# Quick 270101-qwk: Aurora-Hintergrund auf der Übersicht – Verifikationsbericht

**Ziel:** Aurora-Hintergrund nur auf der Übersicht, reines CSS, aria-hidden, pointer-events none, hinter dem Inhalt, nur transform/opacity, Drift ≤ 5 s, reduced motion statisch, forced-colors und prefers-contrast: more aus, AA über der Aurora per erweitertem Kontrast-Gate, kein 320-px-Überlauf, keine CLS, Dashboard-JS unverändert, Budget eingehalten, E2E-Spec, MORNING-CHECKS.
**Geprüft:** 2027-01-01, Diff `23ead7a..db00fdb`
**Status:** human_needed (alle Must-haves belegt, offen sind nur visuelle bzw. engine-übergreifende Handprüfungen)
**Re-Verifikation:** nein

## Beobachtbare Wahrheiten

| # | Wahrheit | Status | Beleg |
|---|----------|--------|-------|
| 1 | 2–3 weiche Lichtflecken in Markenfarben hinter dem Inhalt, hell/dunkel | VERIFIZIERT (Optik: Handprüfung) | `stats.css` `.aurora`: drei `radial-gradient(... var(--aurora-a/b), transparent)`, `position: fixed; inset: 0; z-index: -1`. Tokens `--aurora-a/-b` in `10-tokens.css` als `light-dark(oklch(...)/α)` mit Farbtönen von `--grad-a/-b`. Kein `filter`, kein JS, kein Canvas. |
| 2 | Drift ≤ 4 s, eine Iteration, danach still | VERIFIZIERT | `--dur-aurora: 4s`; `animation: aurora var(--dur-aurora) var(--ease)` ohne iteration-count (= 1), kein `infinite`; `@keyframes aurora { from { opacity: 0; transform: … } }` nur transform/opacity. E2E-Test prüft iterations 1, ≤ 5000 ms, nach `finish()` transform none / opacity 1. |
| 3 | reduced motion: keine Animation, statischer Verlauf | VERIFIZIERT | `animation` steht nur in `@media (prefers-reduced-motion: no-preference)`, Hintergrund außerhalb. E2E-Fall vorhanden. |
| 4 | forced-colors und prefers-contrast: more → aus | VERIFIZIERT | `.aurora { display: none; }` im bestehenden `@media (forced-colors: active)`-Block; verschachtelt `@media (prefers-contrast: more) { display: none; }`. E2E-Fälle für beide, inkl. `matchMedia`-Gegenprobe. |
| 5 | Nur Übersicht (nicht Board, keine andere Seite) | VERIFIZIERT | `grep -l 'class="aurora"' *.html` → nur `dashboard.html`. Element steht nach dem Skip-Link, vor `.app`, `<body>` attributlos. E2E prüft /board und /contacts auf 0. |
| 6 | AA über der Aurora (npm run contrast grün) | VERIFIZIERT (mit Abweichung, siehe unten) | `npm run contrast` selbst ausgeführt: `1678 Prüfungen, alle AA` (vorher 1430). Neue Stapel `aurora`, `aurora-b`, `aurora-blob-a/-b`, `glass-aurora*` (in SURFACES), `side-over-aurora-a/-b`, eigene Paare text/muted/accent 4,5+0,05, focus 3, Export-Erinnerung mit `tint-neutral`. Grenzwerte/Margen unverändert. |
| 7 | Kein Überlauf bei 320 px, keine CLS, Klicks gehen durch | VERIFIZIERT (Chromium) | fixed + out-of-flow (kein Grid-/Flex-Slot), `pointer-events: none`. E2E-Fälle 320 px (während/nach Drift) und Kachel-Klick. Nur in edge gelaufen (siehe Handprüfung 2). |

**Score:** 7/7

## Bewertung der Abweichung beim Kontrast-Stapel

Der Plan sah einen Vollstapel `bg-glow + blob-a + blob-b + aurora-a + aurora-b` vor. Der Executor hat stattdessen je Fleck „Glow + Fleck“ und „bg + Blob + Fleck“ modelliert, mit der Begründung, dass der Vollstapel schon ohne Aurora scheitert.

Eigene Gegenprobe (Scratch-Skript mit den Gate-Funktionen `parseTokens`/`pairRatio`, keine Repo-Änderung):
- Stimmt: Vollüberlagerungen bei voller Deckkraft scheitern, z. B. dunkel `glow+blob-b+aurora-a+aurora-b` muted 3,97, Export-Rand 2,26. Die kommen geometrisch aber so nicht vor, weil alle Verläufe zum Rand hin linear ausblenden.
- Realistische Geometrie: Ich habe die tatsächlichen Verläufe aus `20-base.css` (Glow farthest-corner bis 60 %, Blobs 36/32 rem bis 70 %) und `.aurora` (drei Ellipsen) auf einem 65×65-Raster simuliert, bei 1280×800, 320×640, 390×844 und 1920×1080, hell und dunkel. Schlechtester Wert über den ganzen Viewport mit Aurora: muted hell 5,27 / dunkel 5,93, muted in der Export-Erinnerung hell 4,69 / dunkel 5,03, Rand der Export-Erinnerung hell 3,13 / dunkel 3,32. Das liegt überall über AA (4,5 bzw. 3). Das Gate-Modell des Executors (volle Glow-Deckkraft plus voller Fleck) ist also strenger als die reale Darstellung.
- Kleine Ungenauigkeit: Der Kommentar in `tools/contrast-pairs.mjs` („Die Flecken … überlappen sich nicht“) stimmt nicht ganz. Fleck 1 (15 %/22 %, 60 %×45 %) und Fleck 2 (90 %/35 %, 50 %×45 %) überlappen in den Ausläufern bei x ≈ 40–75 %. Dort wirkt aber jeweils nur ein Bruchteil der Deckkraft, und die Rastersimulation schließt die Überlappung ein. Ein Kontrastproblem ergibt sich daraus nicht, nur eine ungenaue Doku (Info).
- Fleck 1 liegt oben links tatsächlich unter `blob-b` (35 % 0), nicht unter `blob-a`. Modelliert ist `aurora-blob-a`. Nachgerechnet ist `bg+blob-b+aurora-a` in beiden Themes milder (muted hell 5,19 / dunkel 6,04) als die geprüften Stapel. Die Abdeckung bleibt also konservativ.
- Kein Bildpunkt-Test deckt die Übersicht ab (`contrast-browser`/`contrast-probe` laufen nur auf `/styleguide`), und axe wertet Verlaufshintergründe nur als „incomplete“. Der AA-Beleg ruht also auf dem Modell plus dieser Simulation. Für ein Quick-Ziel reicht das, zumal der Altbefund (Glow plus Blob zusammen wird nicht geprüft) in E-23 offen dokumentiert ist.

Ergebnis: Die Abweichung ist gerechtfertigt und entspricht dem Plan-Fallback „realistische Geometrie“. Grenzwerte wurden nicht abgesenkt. Kein Blocker.

## Artefakte

| Artefakt | Status | Details |
|----------|--------|---------|
| `styles/10-tokens.css` | VERIFIZIERT | `--aurora-a` (0.12/0.12), `--aurora-b` (0.10/0.14), `--dur-aurora: 4s`, nicht in der Reduce-Zeile |
| `tools/contrast-pairs.mjs` | VERIFIZIERT | Stapel, UNDER-Erweiterung und Paare wie oben. Kommentar zur Überlappung ungenau (Info) |
| `dashboard.html` | VERIFIZIERT | `<div class="aurora" aria-hidden="true"></div>` nach dem Skip-Link |
| `styles/components/stats.css` | VERIFIZIERT | `.aurora`-Regel, `@keyframes aurora`, forced-colors-Zeile, prefers-contrast verschachtelt; keine Farb-Literale, kein `!important` |
| `test/e2e/aurora.spec.js` | VERIFIZIERT | 118 Zeilen, 10 Tests: vorhanden/aria-hidden/Computed-Stil, Drift ≤ 5 s einmalig, reduced motion, forced-colors, contrast more, Board+Kontakte ohne Aurora, 320 px, Klick durch, axe hell/dunkel |
| `.planning/MORNING-CHECKS.md` | VERIFIZIERT | E-23 bis E-26 mit Zahlen, iPhone-Punkt (13) ergänzt |
| `test/unit/budget.test.mjs` | unverändert (gewollt) | keine Anhebung nötig |

## Verknüpfungen

| Von | Nach | Status |
|-----|------|--------|
| stats.css | 10-tokens.css (`var(--aurora-a/b)`, `--dur-aurora`, `--ease`) | VERBUNDEN |
| contrast-pairs.mjs | 10-tokens.css (aurora-a/-b in Stapeln, kein „ungeprüfter Farb-Token“) | VERBUNDEN |
| dashboard.html | stats.css (Klasse `.aurora`) | VERBUNDEN, nur diese Seite |

## Stichproben (statisch, selbst ausgeführt)

| Verhalten | Befehl | Ergebnis | Status |
|-----------|--------|----------|--------|
| Kontrast-Gate | `npm run contrast` | 1678 Prüfungen, alle AA | PASS |
| Unit-Regeln | `node --test` budget, contrast, css-rules, html-rules, shell-markup | 61/61 bestanden | PASS |
| Budget | `BUDGET_DUMP=1 …budget.test.mjs` | CSS App 29673 / 29696, settings 30676 / 30720 (in diesem Checkout 6 B unter den SUMMARY-Werten, beide im Budget) | PASS |
| Dashboard-JS unverändert | `git diff --stat 23ead7a..db00fdb -- js` | leer | PASS |
| Nur Übersicht | `grep -l 'class="aurora"' *.html` | nur dashboard.html | PASS |
| CRLF | `file …` | alle 6 Dateien „with CRLF line terminators“ | PASS |
| Debt-Marker | grep TBD/FIXME/XXX/TODO/HACK in hinzugefügten Zeilen | keine | PASS |
| Commits | `git log` | deutsch, Pflichtzeilen vorhanden, nicht gepusht (ahead 6) | PASS |
| E2E | nicht ausgeführt (Auftrag) | laut SUMMARY aurora 10/10, gezielte Specs 320/0/0 | SKIP |

## Anforderungen

| Anforderung | Status | Beleg |
|-------------|--------|-------|
| QUICK-270101-qwk-AURORA | ERFÜLLT | Wahrheiten 1–7 |

## Anti-Pattern

| Datei | Zeile | Muster | Schwere | Auswirkung |
|-------|-------|--------|---------|------------|
| tools/contrast-pairs.mjs | 39 | Kommentar „Flecken überlappen sich nicht“ stimmt geometrisch nicht (Ausläufer überlappen) | Info | Nur Doku. Die Simulation zeigt AA mit Reserve |
| Budget | – | CSS-Reserve nur noch 17–23 B | Info | Die nächste CSS-Änderung braucht eine Anhebung oder Verschlankung (in E-25 vermerkt) |

## Handprüfung erforderlich

### 1. Optische Wirkung der Aurora
**Test:** /dashboard hell und dunkel (Desktop und iPhone) ansehen.
**Erwartet:** weiche, erkennbare Lichtflecken, kurze Drift, danach Stillstand, Glas darüber.
**Warum Hand:** Die Sichtbarkeit bei den reduzierten Alphas lässt sich nicht automatisiert beurteilen (MORNING-CHECKS Punkt 13).

### 2. 320 px in Firefox/WebKit
**Test:** 320 px breit, /dashboard neu laden, während der ersten 4 s horizontal scrollen.
**Erwartet:** kein Scroll-Überlauf.
**Warum Hand:** Der E2E-Test lief nur in Chromium.

## Lücken

Keine Blocker. Alle Must-haves sind im Code belegt. Die Abweichung beim Kontrast-Stapel ist fachlich begründet und durch eine unabhängige Geometrie-Simulation gestützt. Offen sind nur die visuelle Abnahme und die engine-übergreifende Prüfung auf 320 px.

---

_Geprüft: 2027-01-01_
_Prüfer: Claude (gsd-verifier)_
