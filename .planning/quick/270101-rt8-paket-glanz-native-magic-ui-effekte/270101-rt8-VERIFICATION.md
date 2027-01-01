---
phase: quick-270101-rt8-paket-glanz-native-magic-ui-effekte
verified: 2027-01-01T23:00:00Z
status: human_needed
score: 15/17 must-haves verified
overrides_applied: 0
re_verification:
  previous_status: gaps_found
  previous_score: 14/17
  gaps_closed:
    - "Budgets minimal begründet angehoben: modulepreload wird jetzt gemessen (078b5c7, 6558984, HEAD b7a8405)"
  gaps_remaining: []
  regressions: []
human_verification:
  - test: "Aurora auf dem echten iPhone (Safari, hell und dunkel) nach dem Deploy ansehen"
    expected: "Farbige, weiche Flecken oben um Begrüßung/Untertitel und rechts zwischen den Kacheln, kurze Drift (≤ 5 s), danach Stillstand, Text ruhig lesbar"
    why_human: "Die Screenshots stammen aus Chromium mit deviceScaleFactor 3. P3-Display, Safari-Rendering und die Wahrnehmung („klar sichtbar, edel“) lassen sich nur am Gerät prüfen (MORNING-CHECKS Punkt 13)"
  - test: "Paket Glanz am iPhone mit und ohne „Bewegung reduzieren“ durchgehen (MORNING-CHECKS Punkt 14)"
    expected: "Lichtstreifen an Login/Registrierung, Glanz der Hauptknöpfe, Theme-Welle vom Umschalter, Zahlen zählen hoch und VoiceOver liest nur den Endwert, Welle beim Tippen, Konfetti plus Ansage bei der letzten Aufgabe; mit reduzierter Bewegung alles still, Ansage bleibt"
    why_human: "VoiceOver-Ausgabe, Touch-Gefühl und WebKit-Verhalten von View Transitions kann grep nicht prüfen"
  - test: "perf-Projekt (perf-inp.spec.js und perf-inp-touch.spec.js, --project=perf --workers=1) in CI bzw. lokal laufen lassen"
    expected: "Handler-Zeit max. < 200 ms und P30 < 200 ms, auch für Touch-Taps mit Welle"
    why_human: "Laut Auftrag wurde hier keine E2E-Suite gestartet. Der INP-Nachweis stützt sich nur auf das SUMMARY von Plan 03 (P30 dialog 40, menu 72, archive 56 ms)"
  - test: "Abweichung Aurora-Helligkeit bestätigen (Plan 00 Truth 5)"
    expected: "Der Nutzer akzeptiert, dass die dunklen Flecken den Grund messbar um bis zu ΔL 0,13 aufhellen (Plan: ≤ 0,04), solange das Kontrast-Gate AA belegt"
    why_human: "Die Plan-Truth „weder aufhellen noch spürbar abdunkeln“ ist im Code nicht erfüllt. Das ist bewusst und dokumentiert (E-29), braucht aber eine Produktentscheidung"
---

# Quick 270101-rt8: Paket Glanz, Prüfbericht

**Ziel:** Paket Glanz, neun native Magic-UI-Effekte ohne Abhängigkeiten (Border Beam, Shimmer, Number Ticker, Spotlight, Blur Fade, Theme-Welle, Ripple, Konfetti, sichtbare Aurora). Für alle gelten: reduced motion aus oder statisch, forced-colors und contrast more aus, Fokus sichtbar, Zielgrößen gleich, keine Drittanbieter, INP < 200 ms, Budgets nur minimal und begründet angehoben, E2E pro Effekt.
**Geprüft:** 2027-01-01 (HEAD caf4ef0, main)
**Status:** human_needed (Nachprüfung am 2027-01-01 nach Gap-Fix, HEAD b7a8405)
**Nachprüfung:** ja, nach Gap-Closure (vorher gaps_found, 14/17)

## Zielerreichung

### Beobachtbare Truths

| # | Truth | Status | Evidenz |
|---|-------|--------|---------|
| 1 | Border Beam an Login/Registrierung, ≤ 5 s, danach still | ✓ VERIFIED | auth.css:2 `@property --beam`, :119-131 `.auth-card::before` nur unter der Effekt-Media-Query, `animation: beam var(--dur-beam) linear` (4 s, eine Iteration), Keyframes `to { --beam: 2turn; opacity: 0 }`, Grundzustand opacity 0, `pointer-events: none`; glanz-auth.spec.js:37 |
| 2 | Shimmer an den Hauptknöpfen, nicht endlos, Glanz unter dem Text, AA in jedem Frame | ✓ VERIFIED | button.css:118-143 `isolation: isolate`, `::after z-index: -1`, Erstglanz einmal (300 ms Verzögerung), Hover/Fokus hängen `shine-again` an, kein `infinite`. `data-shine` an login:54, signup:56, board:77, contacts:71 und form.js:161 (nur Anlegen). Gate-Paare on-grad + shine/hover (min 4,5). Pixeltest glanz-auth.spec.js:129 |
| 3 | Number Ticker: SR hört nur den Endwert, tabular-nums, kein CLS | ✓ VERIFIED | ticker.js ändert nur den letzten Textknoten von `.stat-value` (aria-hidden), der versteckte Satz bleibt unberührt. `min-inline-size` während des Zählens, stats.css:128 `tabular-nums`. ticker-logic.test.mjs grün, glanz-dashboard.spec.js:72/101 |
| 4 | Spotlight nur bei hover:hover + pointer:fine, passiv, rAF | ✓ VERIFIED | spotlight.js: `{ passive: true }`, nur `pointerType === 'mouse'`, höchstens ein rAF-Schreibvorgang. dashboard-fx.js prüft `(hover: hover) and (pointer: fine)`. stats.css:114 Media Query mit hover/fine/reduced-motion/forced-colors/contrast, Kegel über tint-neutral + surface |
| 5 | Blur Fade gestaffelt, LCP nicht versteckt | ✓ VERIFIED | blur-fade.js: Start-opacity 0,2, nur opacity/filter/translate, 60 ms Staffel, max. 8. dashboard-fx.js animiert nur Blattelemente, nicht #greeting/Untertitel. Einmal-Flag in dashboard.js:130/149 |
| 6 | Theme-Welle per startViewTransition + clip-path, Feature-Detect, verträglich mit cross-document VT | ✓ VERIFIED | prefs.js:143-146 (`!document.startViewTransition \|\| !fxOk()` → sofort setTheme, sonst dynamischer import). theme-wave.js: WAAPI clip-path `circle()` auf `::view-transition-new(root)`, try/catch-Fallback. shell.css:304-314 `:root[data-vt="theme"]` schaltet Standard-Überblendung und Shell-Namen nur während der Welle ab. theme-wave.spec.js:115 |
| 7 | Ripple dekorativ, ohne INP-Einfluss | ✓ VERIFIED (Code) | ripple.js: passiver pointerdown, nur touch/pen, DOM-Arbeit im rAF, `aria-hidden`, `pointer-events: none`, Aufräumen per finished + 700-ms-Netz, kein preventDefault. boot-page.js:101 lazy. Die INP-Messung selbst steht unter Handprüfung |
| 8 | Konfetti lazy bei der letzten erledigten Aufgabe, Live-Region, DE/EN gleiche Keys | ✓ VERIFIED | move.js:272-285 (`done && allDone?.()` → `announceQueued(t('move.allDone'))`, Konfetti nur bei fxOk per import, nie bei Undo). controller.js:276 filtert die Lösch-Warteschlange. allTasksDone in move-logic.js:117. de.js/en.js:376, i18n.test grün |
| 9 | Aurora am iPhone klar sichtbar (Screenshots im Quick-Ordner) | ✓ VERIFIED (Emulation) | 12 PNGs (vorher/nachher/runde2) vorhanden. runde2-390 hell/dunkel angesehen: himmelblau/petrol oben links, lavendel/indigo rechts zwischen den Kacheln. ΔE-Spec mit Schwellen 0,05/0,045. Das echte Gerät steht unter Handprüfung |
| 10 | Aurora driftet ≤ 5 s, eine Iteration, danach Stillstand | ✓ VERIFIED | tokens `--dur-aurora: 5s`, zwei Pseudo-Flecken, Keyframes from/50 %/explizites to, nur transform/opacity, nur unter `no-preference` |
| 11 | Aurora ersetzt die html-Blobs nur auf der Übersicht | ✓ VERIFIED | 20-base.css:33 `html:has(.aurora)`, `.aurora` nur in dashboard.html |
| 12 | Text auf dem Hintergrund AA, Gate nicht gelockert | ✓ VERIFIED | `npm run contrast`: 1706 Prüfungen, alle AA (selbst ausgeführt). Diff contrast-pairs.mjs seit 18313be~1: Grenzwerte/Margen unverändert (4,5 + 0,05, 3). Neue Stapel aurora-ab/glass-aurora-ab/side-over-aurora-ab. Entfallene Paare (accent, muted/border-control auf tint-neutral) mit Beleg kommentiert, Belege gegen shell.css (.legal-foot a = --muted) und stats.css (.export-reminder = --text) geprüft |
| 13 | Fleckfarben „weder aufhellen (dunkel) noch spürbar abdunkeln (hell)“ (Plan 00 Truth 5) | ? UNCERTAIN | aurora.spec.js:194-195 erlaubt ΔL +0,13 (dunkel) bzw. −0,07 (hell), der Plan verlangte ≤ 0,04. Bewusste, dokumentierte Abweichung (00-SUMMARY Deviation 2, E-29). Die Begründung ist physikalisch plausibel, AA belegt das Gate |
| 14 | reduced motion / forced-colors / contrast more: alle Effekte aus (Aurora statisch bzw. aus) | ✓ VERIFIED | Eine gemeinsame Media Query in auth.css/button.css/stats.css, fxOk() in dom.js:55 mit gleicher Bedingung, genutzt in prefs.js, dashboard.js, move.js, ripple.js. Aurora: reduce statisch, forced-colors/contrast more `display: none`. E2E-Schleifen in allen vier Glanz-Specs |
| 15 | Keine Drittanbieter, keine Laufzeit-Abhängigkeiten | ✓ VERIFIED | Keine URLs in den neuen Modulen, nur same-origin `import()`/modulepreload, Farben als Token-Variablen. csp.test grün |
| 16 | Budgets minimal begründet angehoben | ✓ VERIFIED (nach Gap-Fix) | budget.test.mjs zählt jetzt `rel=modulepreload` samt statischer Importe (media wird bewusst ignoriert, Worst Case), zwei neue Unit-Tests. Die fünf Module sind in src/pages/dashboard-fx.js zusammengelegt (1841 B gzip, CRLF), nur noch ein Preload mit media-Bedingung. dashboard JS gemessen 67633 B von 66 KB + 256 = 67840 B, offen angehoben und kommentiert; E-45 neu, E-39 mit „Korrigiert durch E-45“ |
| 17 | E2E pro Effekt | ✓ VERIFIED | aurora.spec (270 Z.), glanz-auth (202), theme-wave (139), glanz-dashboard (300), glanz-board (233), perf-inp-touch (142). Kein `.skip`/`.only`/`fixme` |
| – | INP < 200 ms (Querschnitt) | ? UNCERTAIN | Nicht selbst gemessen (Auftrag: keine E2E). Der Code ist INP-freundlich (passiv, rAF, lazy). Nachweis nur per SUMMARY 03 |

**Score:** 15/17 Truths verifiziert (0 FAILED, 2 UNCERTAIN: Aurora-Helligkeitsabweichung und INP; die INP-Zeile ist der 17. Punkt)

### Nachprüfung Gap-Fix (HEAD b7a8405)

| Prüfung | Ergebnis | Status |
|---------|----------|--------|
| `node --test test/unit/budget.test.mjs test/unit/ticker-logic.test.mjs` | 23/23 pass | ✓ |
| measure() zählt modulepreload | Regex `\b(?:stylesheet\|modulepreload)\b` (Zeile ~92), Test „modulepreload zählt samt statischer Importe, preload und icon nicht“ sowie Graph-Test für dashboard.html → dashboard-fx.js | ✓ |
| Gelöschte Module | src/ui/blur-fade.js, ticker.js, ticker-logic.js, spotlight.js existieren nicht mehr | ✓ |
| Verweise auf gelöschte Module (HTML, JS, MJS, JSON außerhalb .planning/dist) | keine Treffer; ticker-logic.test.mjs importiert aus src/pages/dashboard-fx.js | ✓ |
| Preload in dashboard.html | genau einer, mit `media="(prefers-reduced-motion: no-preference) and (forced-colors: none) and (prefers-contrast: no-preference)"` | ✓ |
| dashboard JS mit Preload | 67633 B (Executor nennt 67782, Abweichung durch Zeilenenden) ≤ 67840 B | ✓ |
| E-45 / Hinweis an E-39 | vorhanden | ✓ |
| tools/build.mjs | nicht ausgeführt (schreibt Ausgabedateien), keine Verweise auf gelöschte Module per grep | ? nicht selbst belegt |

Die folgende Bewertung beschreibt den Stand VOR dem Gap-Fix und ist nur noch als Historie enthalten.

### Bewertung modulepreload (Auftragspunkt, Stand vor Gap-Fix)

**Ja, das umgeht die Budget-Messung.** `measure()` in test/unit/budget.test.mjs geht von `<script src>` und `<link rel="stylesheet">` aus (Zeilen 80-90) und verfolgt deren statische Imports. `rel="modulepreload"` fällt durch den Filter auf Zeile 86. Die Datei beschreibt sich selbst als Wächter über den „statischen Ressourcengraph“. modulepreload-Links gehören aber zum statischen Graphen der HTML-Seite: Der Browser holt sie sofort und mit hoher Priorität, parallel zu dashboard.js, und zwar immer, auch wenn fxOk() false ist und die Module nie ausgeführt werden.

| Datei | gzip (B) |
|-------|---------:|
| src/pages/dashboard-fx.js | 508 |
| src/ui/blur-fade.js | 440 |
| src/ui/ticker.js | 934 |
| src/ui/ticker-logic.js | 518 |
| src/ui/spotlight.js | 613 |
| **Summe** | **3013** |

Gemessen: dashboard JS 65792 B (Budget 66048 B). Mit Preloads wären es 68805 B, also rund 2757 B über dem Budget. Die Projektregel „dynamische import() zählen nicht“ setzt voraus, dass diese Bytes erst bei Bedarf kommen. Das Preload hebt genau das auf. Die Angabe „Fehlbetrag 30 B plus 98 B Puffer“ ist deshalb irreführend. Die Preloads sind technisch begründet (ohne sie griff firstPaint nie, 02-SUMMARY Deviation 1), aber das Gewicht muss offen im Budget stehen oder anders gelöst werden.

Zum Vergleich: ripple.js (1233 B), confetti.js (1046 B) und theme-wave.js (717 B) laden wirklich erst per `import()` und ohne Preload. Sie halten die Regel ein. ripple.js lädt allerdings auf jeder App-Seite beim Boot, auch bei reduzierter Bewegung (E-41 dokumentiert das).

### Pflicht-Artefakte

| Artefakt | Status | Details |
|----------|--------|---------|
| styles/10-tokens.css | ✓ | --aurora-a/-b je Theme (hell L 0,87/0,85, dunkel 0,45/0,42), --shine, --spot, --dur-aurora 5s, --dur-beam 4s, --dur-shine 900ms |
| styles/components/stats.css | ✓ | Aurora ohne Element-Hintergrund, zwei Pseudo-Flecken, Keyframes mit 3 Stufen; Spotlight-Hover; tabular-nums |
| styles/20-base.css | ✓ | `html:has(.aurora)` |
| tools/contrast-pairs.mjs | ✓ | Stapel aurora-ab usw., Glanz- und Spotlight-Paare, `'shine'`, `spot` |
| styles/components/auth.css | ✓ | @property --beam, @keyframes beam |
| styles/components/button.css | ✓ | [data-shine], @keyframes shine/shine-again |
| styles/components/shell.css | ✓ | :root[data-vt="theme"] |
| src/ui/dom.js | ✓ | `export function fxOk` |
| src/ui/theme-wave.js | ✓ WIRED | dynamisch aus prefs.js:146 |
| src/ui/ticker-logic.js / ticker.js / spotlight.js / blur-fade.js | ✓ WIRED | über dashboard-fx.js |
| src/pages/dashboard-fx.js | ✓ WIRED | dashboard.js:107 import(), :149 firstPaint einmalig |
| src/ui/ripple.js | ✓ WIRED | boot-page.js:101 |
| src/ui/confetti.js | ✓ WIRED | move.js:284 |
| src/board/move-logic.js allTasksDone | ✓ WIRED | controller.js:276 |
| aurora-shots.mjs + 12 PNGs | ✓ | 48 Zeilen, Screenshots vorhanden |

### Key-Links

| Von | Nach | Über | Status |
|-----|------|------|--------|
| stats.css | 10-tokens.css | var(--aurora-a/-b), var(--dur-aurora) | ✓ WIRED |
| 20-base.css | dashboard.html | html:has(.aurora) | ✓ WIRED |
| contrast-pairs.mjs | 10-tokens.css | aurora-a, shine, spot | ✓ WIRED (Gate meldet keinen ungeprüften Token) |
| prefs.js | theme-wave.js | `import('../ui/theme-wave.js')` nur mit VT und fxOk | ✓ WIRED |
| theme-wave.js | shell.css | data-vt | ✓ WIRED |
| dashboard.js | dashboard-fx.js | import() + firstPaint im ersten Render | ✓ WIRED |
| dashboard.html | dashboard-fx.js | modulepreload | ✓ WIRED (aber Budget-Bypass, siehe Lücke) |
| stats.css | spotlight.js | var(--mx)/var(--my) | ✓ WIRED |
| boot-page.js | ripple.js | `import('../ui/ripple.js')` | ✓ WIRED (fxOk-Prüfung je Tap statt vor dem Import, dokumentierte Abweichung E-41) |
| move.js | confetti.js | move.allDone + fxOk + import() | ✓ WIRED |
| controller.js | move-logic.js | allTasksDone | ✓ WIRED |

### Datenfluss (Level 4)

| Artefakt | Daten | Quelle | Echte Daten | Status |
|----------|-------|--------|-------------|--------|
| ticker.js | Endtext `.stat-value` | von render() aus dem Repository gemalt | ja, liest den gerenderten Text, nichts hart kodiert | ✓ FLOWING |
| confetti-Auslöser | allDone() | taskMap/columns des Controllers (live `let columns`) | ja | ✓ FLOWING |
| Ansage | t('move.allDone') | i18n DE/EN | ja | ✓ FLOWING |

### Verhaltens-Stichproben

| Verhalten | Befehl | Ergebnis | Status |
|-----------|--------|----------|--------|
| Budget | `node --test test/unit/budget.test.mjs` | 15/15 pass (dashboard JS 65792/66048, CSS 29826/29952) | ✓ PASS (aber siehe Bypass) |
| Kontrast-Gate | `npm run contrast` | 1706 Prüfungen, alle AA | ✓ PASS |
| Unit-Tests rund ums Paket | `node --test contrast, css-rules, i18n, move-logic, ticker-logic, ui-modules, html-rules, shell-markup, csp` | 120/120 pass | ✓ PASS |
| Preload-Gewicht | gzip der fünf Preload-Module | 3013 B | ✗ ungezählt |
| E2E / perf | nicht ausgeführt (Auftrag) | – | ? SKIP |

### Probe-Ausführung

Nicht anwendbar: keine Probe-Skripte deklariert.

### Anforderungsabdeckung

| Anforderung | Plan | Status | Evidenz |
|-------------|------|--------|---------|
| QUICK-270101-rt8-AURORA-SICHTBAR | 00 | ✓ SATISFIED (Gerät: Handprüfung) | Truths 9-13 |
| QUICK-270101-rt8-GLANZ-BEAM | 01 | ✓ SATISFIED | Truth 1 |
| QUICK-270101-rt8-GLANZ-SHIMMER | 01 | ✓ SATISFIED | Truth 2 |
| QUICK-270101-rt8-GLANZ-THEME | 01 | ✓ SATISFIED | Truth 6 |
| QUICK-270101-rt8-GLANZ-TICKER | 02 | ✓ SATISFIED | Truth 3 |
| QUICK-270101-rt8-GLANZ-SPOTLIGHT | 02 | ✓ SATISFIED | Truth 4 |
| QUICK-270101-rt8-GLANZ-BLURFADE | 02 | ✓ SATISFIED | Truth 5 |
| QUICK-270101-rt8-GLANZ-RIPPLE | 03 | ✓ SATISFIED | Truth 7 |
| QUICK-270101-rt8-GLANZ-KONFETTI | 03 | ✓ SATISFIED | Truth 8 |
| QUICK-270101-rt8-GLANZ-ABNAHME | 03 | ? NEEDS HUMAN | perf/INP nur laut SUMMARY gelaufen, Budget-Lücke geschlossen |

### Gefundene Anti-Patterns

| Datei | Zeile | Muster | Schwere | Wirkung |
|-------|-------|--------|---------|---------|
| (alle geänderten Dateien) | – | TBD/FIXME/XXX/TODO/HACK | – | keine Treffer |
| dashboard.html | 26 | modulepreload | ✓ behoben | jetzt gemessen, zusammengelegt, media-gebunden |
| test/unit/budget.test.mjs | – | Kommentar korrigiert (E-45) | ✓ behoben | – |
| test/e2e/theme-wave.spec.js | 87 | Emulationsschleife ohne `contrast: 'more'` | ℹ️ Info | Code deckt es über fxOk() ab, E2E-Lücke |
| test/e2e/glanz-board.spec.js | 216 | Ripple-Negativfälle ohne `forcedColors` | ℹ️ Info | Code deckt es über fxOk() ab, E2E-Lücke |
| src/ui/ripple.js / boot-page.js | 101 | ripple.js lädt auch bei reduzierter Bewegung | ℹ️ Info | dokumentiert (E-41), 1233 B lazy |
| 270101-rt8-03-SUMMARY.md | – | nicht committet (untracked) | ℹ️ Info | der Orchestrator bündelt es |

### Handprüfung erforderlich

1. **Aurora am echten iPhone:** hell und dunkel nach dem Deploy. Erwartet werden klar sichtbare, weiche Flecken mit kurzer Drift und danach Stillstand. Grund: P3/Safari und die Wahrnehmung sind nicht automatisierbar.
2. **Paket Glanz am iPhone (Punkt 14):** mit und ohne „Bewegung reduzieren“, VoiceOver liest beim Ticker nur den Endwert, die Konfetti-Ansage kommt. Grund: VoiceOver und WebKit-VT.
3. **perf-Projekt laufen lassen:** perf-inp + perf-inp-touch, INP < 200 ms. Grund: hier laut Auftrag nicht ausgeführt.
4. **Abweichung Aurora-Helligkeit bestätigen:** ΔL bis +0,13 (dunkel) statt ≤ 0,04. Falls akzeptiert, Override eintragen:

```yaml
overrides:
  - must_have: "Die Sichtbarkeit kommt aus der Chroma: dunkel tiefe, gesättigte Fleckfarben (L 0,40–0,50), hell sehr helle Fleckfarben (L 0,85–0,90), die den Grund weder aufhellen (dunkel) noch spürbar abdunkeln (hell)"
    reason: "Ein Fleck mit L 0,42–0,45 über einem Grund mit L ~0,18 hebt bei sichtbarem Alpha zwangsläufig um 0,08–0,12; AA belegt das Kontrast-Gate (1706 Prüfungen), die Spec fordert zusätzlich einen Chroma-Anteil ΔC ≥ 0,02 und schärfere ΔE-Schwellen"
    accepted_by: "<Name>"
    accepted_at: "<ISO-Zeitstempel>"
```

### Zusammenfassung

Die einzige harte Lücke (modulepreload außerhalb der Budget-Messung) ist geschlossen. Der Budget-Wächter zählt jetzt alles, was die Seite eager holt. Die Effekt-Module sind zu einer Datei zusammengelegt, der Preload ist an die Effekt-Bedingung gebunden, und das Dashboard-Budget ist offen und begründet angehoben (E-45, E-39 korrigiert).

Offen bleiben nur Punkte, die eine Person prüfen oder entscheiden muss:
- Aurora-Helligkeitsabweichung (E-29), Override-Vorschlag oben
- iPhone-Handprüfungen (MORNING-CHECKS 13 und 14)
- perf/INP, laut SUMMARY 03 grün, hier nicht selbst gelaufen

---

_Geprüft: 2027-01-01T23:00:00Z, nachgeprüft nach Gap-Fix (HEAD b7a8405)_
_Prüfer: Claude (gsd-verifier)_
