---
phase: 01-fundament-designsystem-tiefsee
reviewed: 2026-12-22T21:00:00Z
depth: standard
files_reviewed: 7
files_reviewed_list:
  - styles/10-tokens.css
  - test/e2e/contrast-browser.spec.js
  - test/unit/color.test.mjs
  - test/unit/contrast.test.mjs
  - tools/color.mjs
  - tools/contrast-pairs.mjs
  - tools/contrast.mjs
findings:
  critical: 0
  warning: 4
  info: 8
  total: 12
status: issues_found
---

# Phase 01: Code-Review-Bericht (Re-Review nach Gap-Closure 01-11 und 01-12)

**Geprüft:** 2026-12-22T21:00:00Z
**Tiefe:** standard
**Geprüfte Dateien:** 7 (Diff `d16d25f..HEAD`)
**Status:** issues_found

## Zusammenfassung

Dieses Re-Review umfasst nur das Kontrast-Gate und seine Tests nach den Gap-Closure-Plänen 01-11 (gamma-korrektes Alpha-Compositing, Tönungspaare auf allen Flächen, exportiertes `pairRatio`, nachjustierte Hell-Tokens) und 01-12 (Browser-Pixel-Gegenprobe mit Toleranz 0,15). Der vorherige Bericht deckte die ganze Phase ab (44 Dateien). Dieser ersetzt ihn und beschränkt sich auf die oben gelisteten Dateien.

Die beiden kritischen Befunde CR-02 und CR-03 sind behoben. Ich habe das empirisch geprüft:

- `npm run contrast`: 342 Prüfungen, keine Verstöße. Die knappsten AA-Paare liegen bei 4,58:1 (`urgent` auf `bg-glow`/`dialog-glow` plus Tönung, hell).
- `node --test`: 104 von 104 Tests bestanden.
- `playwright test test/e2e/contrast-browser.spec.js`: 4 von 4 bestanden. Gemessene Modellabweichung 0,045 (hell) und 0,107 (dunkel).
- Gegenrechnung mit dem alten linearen `composite` auf denselben Prüfflächen: Abweichung bis 1,05 (hell) bzw. 4,47 (dunkel). Die Toleranz 0,15 erkennt einen Rückfall also sicher.
- Kombinationen, die das Manifest nicht abdeckt (Menüeintrag „danger“ mit Hover, Segmented mit Tönung plus Hover, Text auf Spaltenfläche), habe ich mit `pairRatio` nachgerechnet. Alle bestehen derzeit (mindestens 4,10:1 bei einer Schwelle von 3:1, mindestens 4,22:1 bei 3:1 bzw. 6,32:1 bei 4,5:1).

Es gibt keine kritischen Befunde mehr. Offen sind vor allem Schwächen der Browser-Gegenprobe: Sie misst die Textfarbe nicht am gerenderten Chip, und die Abtastung reagiert auf eine sichtbare Scrollbar. Dazu kommen Lücken im Paar-Manifest und ein fehlender Sicherheitsabstand im Modell-Gate, das für alle Nicht-Chip-Paare das einzige Gate ist.

## Status früherer Befunde

| ID | Thema | Status | Beleg |
|---|---|---|---|
| CR-02 | Lineares statt gamma-kodiertes Alpha-Compositing | **behoben** | `tools/color.mjs:18-21` mischt im gamma-kodierten sRGB. Unit-Tests mit Browser-Referenzwerten (`color.test.mjs:22-38`), Overlay-Test für `pairRatio` (`contrast.test.mjs:66-71`), Browser-Abweichung höchstens 0,107 |
| CR-03 | Getönte Chips auf Seitenhintergrund nicht geprüft | **behoben** | `contrast-pairs.mjs:45-47`: Tönungen, `muted`+`hover` und `urgent` ohne Tönung auf allen `SURFACES`. Abdeckungstests in `contrast.test.mjs:42-56`. Rest-Lücken (Spaltenfläche, Hover-Kombinationen) stehen unter WR-03 |
| IN-08 | `var()`-Tokens werden vom Parser still übersprungen | **offen** | `tools/contrast.mjs:13-31` ist an dieser Stelle unverändert |
| WR-11 | E2E nur in Edge | **offen, betrifft jetzt auch das Kontrast-Gate** | Die Gegenprobe lief nur als `[edge]`. Das „modellunabhängige“ zweite Gate bestätigt das Compositing-Modell also nur für Chromium |
| CR-01, WR-01 bis WR-10, WR-12, IN-01 bis IN-07, IN-09, IN-10 | Server, UI-Module, CSS-Komponenten, Gates außerhalb des Kontrasts | **nicht erneut geprüft** | Die Dateien liegen außerhalb dieses Review-Umfangs. Der Status stammt aus dem vorherigen Bericht |

## Narrative Findings (AI reviewer)

## Warnungen

### WR-01: Browser-Gegenprobe misst die Textfarbe am Token-Swatch, nicht am gerenderten Chip

**Datei:** `test/e2e/contrast-browser.spec.js:12-18,75-82,136-147`
**Problem:** Beide Tests lesen die Vordergrundfarbe von einem separaten, opaken 8×8-Feld mit `background: var(--<token>)`. Welcher Token zu welchem Ton gehört, ist im Test fest hinterlegt (`TONES` bzw. `tone === 'neutral' ? 'muted' : tone`) und dupliziert damit `styles/components/chip.css:12-35`. Die tatsächlich verwendete Textfarbe des Chips misst der Test nicht. Damit bleibt die Gegenprobe gerade bei den Fehlern blind, die sie unabhängig vom Modell finden soll:
- Setzt `chip.css` `opacity`, `color-mix()` oder einen anderen Farb-Token (z. B. `color: var(--text)` für `neutral`), bestehen beide Tests weiter. Bei `opacity` ändert sich nur die abgetastete Fläche, das Swatch-Feld außerhalb des Chips nicht.
- Kommt ein neuer Ton hinzu (`data-tone="info"`), sucht der Real-Chip-Test `var(--info)`. Fehlt der Token, ist das Feld transparent und der Test misst die Seite statt der Schrift.

Der Kopfkommentar („modellunabhängig“, Zeile 1-3) verspricht also mehr, als der Test hält.
**Fix:** Den Vordergrund aus dem gerenderten Chip ableiten. Das Swatch-Feld bekommt die berechnete Farbe und dieselbe effektive Deckkraft:
```js
const { color, opacity } = await chip.evaluate((el) => {
  const cs = getComputedStyle(el);
  return { color: cs.color, opacity: cs.opacity };
});
// Swatch: background = color, opacity = opacity, über demselben Flächenstapel platziert.
```
Alternativ eine Glyphe sehr groß (z. B. `font-size: 64px`, Zeichen „█“) im Chip rendern und ihren Kernpixel abtasten. Dann misst der Test echte Textpixel einschließlich aller Kaskadeneffekte.

### WR-02: Real-Chip-Test tastet bei sichtbarer Scrollbar die Scrollbar statt des Swatch ab

**Datei:** `test/e2e/contrast-browser.spec.js:142-150`
**Problem:** Das Swatch-Feld steht `position: fixed; inset: 0 0 auto auto`, also am rechten Rand des Layout-Viewports. Dieser endet links von einer klassischen Scrollbar. Abgetastet wird aber bei `page.viewportSize().width - 4`, und diese Breite schließt die Scrollbar ein. Der Test besteht heute nur, weil headless Chromium Scrollbars ausblendet. Mit `--headed`, `--debug`/UI-Mode oder einer Engine bzw. Plattform mit nicht überlagernden Scrollbars landet der Pixel auf der Scrollbar. Das Ergebnis ist ein falscher Fehlschlag oder, bei passender Scrollbar-Farbe, ein falscher Erfolg. Test 1 hat das Problem nicht, weil er relativ zum eigenen Fixture abtastet (`160 - 4, 4`).
**Fix:** Die Position aus dem Swatch selbst lesen:
```js
const probe = await page.evaluate((name) => {
  /* ... d anlegen wie bisher ... */
  const r = d.getBoundingClientRect();
  return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
}, fg);
const fgPx = await pixelAt(page, context, probe.x, probe.y);
```
Oder das Feld mit `left`/`top` an einer festen Koordinate links oben platzieren.

### WR-03: Paar-Manifest deckt reale Kombinationen weiterhin nicht vollständig ab

**Datei:** `tools/contrast-pairs.mjs:29-31,36-58`
**Problem:** Laut Kommentar in `tools/contrast.mjs:1` ist das Modell-Gate das alleinige Kontrast-Gate für Glas, und die Browser-Gegenprobe deckt nur Chips ab. Folgende real verwendete Kombinationen tauchen in keinem Paar auf. Sie bestehen heute nur zufällig, und eine künftige Token-Änderung kann sie unbemerkt unter AA drücken:
- **Spaltenfläche:** `.column` hat `--surface-col` (`card.css:13-15`). Darauf stehen die Spaltenüberschrift (`text`) und der Empty State (`muted`, `card.css:96-107`, `styleguide.html:155-156`). `col`/`col-glow` kommen nur bei den Status-Punkten vor, `SURFACES` enthält sie nicht. Nachgerechnet: `muted` auf `col-glow` [hell] 6,32:1, `border-control` auf `col-glow` [hell] 4,22:1.
- **Menüeintrag „danger“ mit Hover/Fokus:** `urgent` auf Glas plus `hover` (`menu.css:44-52`) fehlt. Geprüft wird nur `urgent` ohne Overlay.
- **Segmented, ausgewählt und gehovert:** `text` und `accent` auf Glas plus `tint-accent` plus `hover` (`segmented.css:39-49`). Das Modell kennt nur ein Overlay, Doppel-Overlays sind gar nicht ausdrückbar. Nachgerechnet: `accent` auf `dialog-glow`+`tint-accent`+`hover` [hell] 4,10:1.

**Fix:** `col` und `col-glow` in `SURFACES` aufnehmen, sofern Text auf Spalten erlaubt ist, oder ein eigenes Paar `{ fg: 'muted', on: ['col', 'col-glow'], min: 4.5 }` (analog für `text`) anlegen. `{ fg: 'urgent', on: GLASS, min: 4.5, overlay: 'hover' }` ergänzen. Für Doppel-Overlays den Overlay-Parameter als Liste zulassen (`overlay: ['tint-accent', 'hover']`) und in `surfaceColor` der Reihe nach verrechnen.

### WR-04: Modell-Gate ohne Sicherheitsabstand zur 8-Bit-Darstellung

**Datei:** `tools/contrast.mjs:60-65,90`
**Problem:** `pairRatio` rechnet mit exakten Fließkommafarben. Der Browser quantisiert dagegen Text- und Flächenfarbe auf 8 Bit. Der Kommentar in `contrast-browser.spec.js:21-26` belegt das selbst, gemessen wurden Abweichungen bis 0,107. Das Gate meldet einen Verstoß aber erst ab `ratio < p.min`. Ein Paar mit 4,50 bis ca. 4,55 im Modell besteht also das Gate und kann gerendert unter 4,5:1 liegen. Die Browser-Probe fängt das nur für Chips ab. Für `text`, `muted`, `accent`, `placeholder`, `on-avatar`, `on-grad`, `focus` und `border-control` ist das Modell-Gate die einzige Instanz. Dass der Browser heute nach oben abweicht, ist beobachtet, aber nicht garantiert, etwa bei dunklem Text auf heller Fläche oder anderer Rundung in Firefox/WebKit.
**Fix:** Im Modell die Darstellung nachbilden und Flächen- und Textfarbe vor dem Kontrast auf 8 Bit quantisieren:
```js
const q8 = (lin) => toSrgb8(lin).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
return contrast(q8(composite(toLinear(fgC), fgC.a, base)), q8(base));
```
Ergänzend oder alternativ einen kleinen Puffer verlangen (`ratio < p.min + 0.05`).

## Info

### IN-01: Redundantes Paar `accent` auf Glas plus `tint-accent` mit 3:1

**Datei:** `tools/contrast-pairs.mjs:50`
**Problem:** Seit Zeile 45 prüft `accent` plus `tint-accent` alle `SURFACES` mit 4,5:1. Das Paar mit 3:1 auf `GLASS` ist vollständig enthalten und verdoppelt nur Zeilen in der `VERBOSE`-Ausgabe (z. B. zweimal `4.59 accent auf dialog-glow+tint-accent`).
**Fix:** Zeile 50 entfernen. Ist ein Nicht-Text-Fall gemeint (Segmented-Häkchen), ihn per Kommentar benennen und mit dem tatsächlichen Hover-Stapel prüfen (siehe WR-03).

### IN-02: Veralteter Kontrast-Kommentar an `--side-active`

**Datei:** `styles/10-tokens.css:15`
**Problem:** Der Kommentar nennt „side-text 4,33:1“. Das Gate misst jetzt 7,40:1 (`side-text auf side-active [dark]`). 4,33:1 läge außerdem unter AA und verwirrt beim Lesen.
**Fix:** Den Kommentar auf den aktuellen Wert bringen oder entfernen.

### IN-03: `--danger-fill` (hell) hängt am alten `--urgent`-Wert

**Datei:** `styles/10-tokens.css:38`
**Problem:** `--urgent`, `--medium`, `--low` und `--accent` samt Tönungen und Punkten wurden gemeinsam nachjustiert. `--danger-fill` (hell) steht weiter auf `oklch(0.500 0.182 30)`, dem früheren `--urgent`. Ob das Absicht ist (eigenes Paar `on-danger`), geht nicht hervor. Driften die Tokens weiter auseinander, wirken Gefahren-Button und Dringend-Chip nicht mehr wie dieselbe Farbe.
**Fix:** Die Absicht kommentieren oder `--danger-fill` (hell) an `--urgent` angleichen. Das `on-danger`-Paar sichert den Kontrast in beiden Fällen ab.

### IN-04: Doppelte sRGB-Transferfunktionen

**Datei:** `tools/color.mjs:19-20,27,29`, `test/e2e/contrast-browser.spec.js:29-35`, `test/unit/color.test.mjs:22`
**Problem:** `enc` und `dec` sind neu dazugekommen. `toSrgb8` (Zeile 27) und `fromSrgb8` (Zeile 29) enthalten aber weiterhin dieselben Formeln inline, und die Tests definieren `dec` ein drittes und viertes Mal. Eine Korrektur an einer Stelle (z. B. Schwellenwert) bleibt an den anderen unbemerkt.
**Fix:** `enc` und `dec` exportieren und in `toSrgb8` bzw. `fromSrgb8` wiederverwenden. In den Tests nur dort eine eigene Referenz behalten, wo sie bewusst unabhängig sein soll (Browser-Spec), und das kommentieren.

### IN-05: Tokens außerhalb des sRGB-Gamuts werden still abgeschnitten

**Datei:** `tools/color.mjs:16-17`, `styles/10-tokens.css:22,27-33,41-42`
**Problem:** Mehrere Tokens liegen außerhalb von sRGB: `accent`/`focus`/`tint-accent`/`dot-progress` [hell] (linear R = −0,018), `medium`/`tint-medium`/`dot-feedback` [hell] (B = −0,003), `urgent`/`tint-urgent` [dunkel] (R = 1,057), `medium` [dunkel] (R = 1,015). `toLinear` schneidet diese Werte pro Kanal ab. Chromium rendert auf sRGB-Displays ähnlich. CSS Color 4 sieht aber Gamut-Mapping per Chroma-Reduktion vor, und P3-Displays zeigen die Farbe ungeschnitten. Die gerenderte Leuchtdichte weicht dann vom Modell ab. Nachgerechnet geht die Abweichung heute in die sichere Richtung (dunkler auf hell, heller auf dunkel). Es gibt aber keine Prüfung dafür.
**Fix:** In `parseTokens` bzw. im Gate eine Warnung ausgeben, wenn ein Kanal von `oklchToLinearSrgb` außerhalb von [0, 1] liegt. Oder die Chroma der betroffenen Tokens so weit senken, dass sie im Gamut liegen.

### IN-06: Browser-Kontext wird bei Fehlschlag nicht geschlossen

**Datei:** `test/e2e/contrast-browser.spec.js:92,117-118,123,131,155-156`
**Problem:** `context.close()` steht hinter `expect(...)`. Schlägt eine Assertion fehl (auch `toBeGreaterThan(0)` mitten in der Schleife), bleibt der manuell erzeugte Kontext bis zum Ende des Workers offen.
**Fix:** `try { ... } finally { await context.close(); }` oder statt `browser.newContext` die Fixture `test.use({ colorScheme })` pro `describe` nutzen.

### IN-07: Token-Datei wird relativ zum Arbeitsverzeichnis gelesen

**Datei:** `test/e2e/contrast-browser.spec.js:10`
**Problem:** `readFileSync('styles/10-tokens.css')` hängt vom Arbeitsverzeichnis ab. Wird Playwright aus einem anderen Verzeichnis gestartet (z. B. mit `--config`), scheitert der Import der Spec mit ENOENT. `tools/contrast.mjs:101` macht es dagegen richtig.
**Fix:** `readFileSync(new URL('../../styles/10-tokens.css', import.meta.url), 'utf8')`.

### IN-08: `PROBE_STACKS` fest verdrahtet und unvollständig

**Datei:** `test/e2e/contrast-browser.spec.js:19`
**Problem:** Die Liste dupliziert `SURFACES` ohne `glass-on-glass` und `glass-on-glass-glow`. Kommt in `contrast-pairs.mjs` eine Fläche hinzu, prüft der Browser-Test sie nicht.
**Fix:** `import { SURFACES } from '../../tools/contrast-pairs.mjs'` und `const PROBE_STACKS = SURFACES;`. Bewusste Ausnahmen explizit herausfiltern und begründen.

---

_Geprüft: 2026-12-22T21:00:00Z_
_Prüfer: Claude (gsd-code-reviewer)_
_Tiefe: standard_
