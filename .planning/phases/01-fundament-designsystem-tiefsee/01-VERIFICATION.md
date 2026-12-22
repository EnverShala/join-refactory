---
phase: 01-fundament-designsystem-tiefsee
verified: 2026-12-22T19:00:00Z
status: gaps_found
score: 5/6 must-haves verified
overrides_applied: 0
gaps:
  - truth: "Das Kontrast-Skript meldet für alle Token-Kombinationen in beiden Themes AA, auch auf Glas (Erfolgskriterium 4 / FND-04)"
    status: failed
    reason: "Das Gate meldet '282 Prüfungen, alle AA', rechnet Alpha-Schichten aber linear statt im gamma-kodierten sRGB wie der Browser. Mit browsergenauer Verrechnung verfehlen 13 Kombinationen im hellen Theme AA (4,03 bis 4,39:1 statt 4,5:1). Das Gate ist damit systematisch zu optimistisch, und echte AA-Verstöße gehen als bestanden durch."
    artifacts:
      - path: "tools/color.mjs"
        issue: "composite() mischt lineare Werte (Zeile 18) statt gamma-kodierte"
      - path: "tools/contrast-pairs.mjs"
        issue: "Tönungs-Paare (tint-*) nur auf GLASS, nicht auf bg/bg-glow, wo die Chips im Styleguide tatsächlich stehen"
      - path: "styles/10-tokens.css"
        issue: "Hell-Werte von --urgent/--medium/--low/--accent bzw. --tint-* reichen auf getönten Flächen nicht für 4,5:1"
    missing:
      - "composite() auf gamma-kodiertes sRGB umstellen (Fix siehe 01-REVIEW.md CR-02) und Unit-Test mit bekanntem Browser-Referenzwert ergänzen"
      - "Tönungs-Paare und neutralen Chip (muted auf hover) auf alle realen Flächen (SURFACES) ausdehnen (CR-03)"
      - "Hell-Tokens der Prioritäts-/Akzent-Farben und Tönungen so nachjustieren, dass alle Paare unter dem korrigierten Modell >= 4,5:1 erreichen"
      - "Optional: Browser-Gegenprobe (Playwright liest berechnete Farben und verrechnet sie) als zweites, modellunabhängiges Gate"
human_verification:
  - test: "Echter Windows-Kontrastmodus (Kontrastdesign Nachtnebel oder Wüste) auf /styleguide"
    expected: "Glas-Flächen opak, Buttons/Felder/Chips/Karten mit sichtbaren Rahmen, Primärbutton ohne Verlauf, Fokusring bei Tab sichtbar"
    why_human: "Die E2E-Tests emulieren forced-colors nur. Das echte Systemverhalten ist per Code nicht prüfbar. 01-10-SUMMARY.md: im Auto-Modus ohne Mensch freigegeben."
  - test: "200 % Zoom auf Startseite und /styleguide"
    expected: "Nichts abgeschnitten, kein horizontaler Scroll, Dialog und Menü vollständig bedienbar (Menü und sticky Dialog-Footer siehe WR-02, WR-08)"
    why_human: "Reflow und Bedienbarkeit bei Zoom sind visuell zu beurteilen. Auto-Modus ohne Mensch."
  - test: "Screenreader (NVDA oder Windows-Sprachausgabe)"
    expected: "Ansagen 'Farbschema: Hell', 'Sprache: English', Toast 'Aufgabe gelöscht.', Dialogtitel 'Neue Aufgabe', Esc schließt"
    why_human: "Tatsächliche Sprachausgabe ist nicht automatisiert prüfbar (Live-Region-DOM wird getestet, nicht die Ansage). Auto-Modus ohne Mensch."
  - test: "Favicon (J auf Navy-Kachel) auf hellem und dunklem Browser-Tab-Hintergrund"
    expected: "Logo ist in beiden Fällen erkennbar"
    why_human: "Visuelle Beurteilung. Auto-Modus ohne Mensch."
  - test: "Visuelle Gesamtabnahme des Tiefsee-Looks (Navy/Cyan, Glas, Dunkel und Hell)"
    expected: "Konsistenter, moderner Eindruck. Logo auf der Startseite mit Soll-Größe 36 px (siehe WR-06, rendert derzeit 20 px)"
    why_human: "Ästhetische Bewertung. Auto-Modus ohne Mensch."
---

# Phase 1: Fundament & Designsystem Tiefsee - Verifikationsbericht

**Phasenziel:** Nutzer erleben in jeder Ansicht ein konsistentes, schnelles und barrierefreies Design "Tiefsee" mit neuem Logo, Dunkel/Hell, DE/EN und ohne Drittanfragen
**Verifiziert:** 2026-12-22T19:00:00Z
**Status:** gaps_found
**Re-Verifikation:** Nein, erste Verifikation

## Zielerreichung

Die Phase liefert ein lauffähiges Fundament, das fast alle Erfolgskriterien trägt (`npm test`: Lint, Kontrast, Deps, Unit und 71 E2E-Tests in Edge laufen grün). Das Kriterium "barrierefrei" ist aber nicht belegt: Das einzige Kontrast-Gate für Glas gibt eine falsche Freigabe. Die Verfehlung ist im Browser-Modell real und betrifft das helle Theme. Deshalb gilt das Phasenziel in der Barrierefreiheit als nicht erreicht.

### Beobachtbare Wahrheiten (ROADMAP-Erfolgskriterien)

| # | Wahrheit | Status | Beleg |
|---|----------|--------|-------|
| 1 | Styleguide zeigt alle Basiskomponenten (Button, Feld, Chip, Avatar, Dialog, Toast, Menü) in Tiefsee-Look, Dunkel und Hell | VERIFIZIERT | `styleguide.html` enthält alle Komponenten, CSS je Komponente unter `styles/components/`, E2E `styleguide.spec.js` ("alle Basiskomponenten sind vorhanden", "Themes unterscheiden sich", "Glas nutzt backdrop-filter") grün. Optik selbst: Human-Item 5 |
| 2 | Neues Logo als SVG, Favicon und App-Icon | VERIFIZIERT (mit Warnung) | `public/icons/logo.svg`, `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-192/512/maskable-512.png`, Manifest, Links in `index.html` Z. 13-16. Warnung: `.brand .icon` rendert 20 statt 36 px (WR-06, Layer-Kaskade). Erkennbarkeit des Favicons: Human-Item 4 |
| 3 | Theme (Dunkel/Hell/System) und Sprache (DE/EN) umschaltbar. Ohne Wahl System-Folge, Speichern erst nach aktiver Wahl | VERIFIZIERT | `theme.spec.js` ("folgt dem System ohne Wahl", "nichts gespeichert ohne Wahl", "Hell wählen, speichern, Reload", "System wählen entfernt data-theme", "kein FOUC"), `i18n.spec.js`, `src/app/prefs.js`, `src/boot/theme-init.js`. Warnung WR-05: Race beim schnellen Sprachwechsel |
| 4 | Kontrast-Skript meldet AA für alle Token-Kombinationen in beiden Themes, auch auf Glas. `forced-colors` und `prefers-reduced-motion` werden respektiert | FEHLGESCHLAGEN (Kontrast), VERIFIZIERT (forced-colors, reduced-motion) | Siehe Abschnitt "Unabhängige Kontrast-Nachprüfung". `forced-colors.spec.js` und `reduced-motion.spec.js` grün (Transition-Dauern 0 s, `scroll-behavior: auto`) |
| 5 | Netzwerk-Test ohne Fremd-Origins, CSP `default-src 'self'` aktiv, 320 px ohne horizontalen Scroll | VERIFIZIERT | `tools/csp.mjs` (`default-src 'self'`), `network.spec.js` (keine Fremd-Origins, Meta-CSP, Selbsttest des Detektors, Resource-Timing nur eigener Origin), `smoke.spec.js` (CSP-Header), `layout.spec.js` (`scrollWidth <= 320` auf Seiten und Dialog) |
| 6 | Lint verbietet `innerHTML`, keine Laufzeit-Abhängigkeiten | VERIFIZIERT | `eslint.config.js` (`no-restricted-properties`/`no-restricted-syntax` für innerHTML, outerHTML, insertAdjacentHTML, setHTMLUnsafe, createContextualFragment, srcdoc, computed-Zugriff), `test/fixtures/bad-innerhtml.js` + `lint.test.mjs`, `package.json` hat nur `devDependencies`, `tools/check-deps.mjs` + Test grün. Einschränkung WR-10: Gate hat Blindstellen (CSS, `fetch`-Literale, Pin-Positivliste), erfüllt das Kriterium in seiner formulierten Form aber |

**Score:** 5/6 Wahrheiten verifiziert

### Unabhängige Kontrast-Nachprüfung (Kriterium 4)

Der Befund aus 01-REVIEW.md (CR-02, CR-03) wurde nicht übernommen, sondern selbst nachvollzogen:

1. `npm run contrast` im Repo: `282 Prüfungen, alle AA` (Gate grün).
2. Kopie von `tools/` und `styles/10-tokens.css` im Scratchpad, einzige Änderung: `composite()` mischt gamma-kodiert (`dec(enc(fg)*a + enc(bg)*(1-a))`), so wie Browser Alpha im sRGB-Raum verrechnen. Ergebnis mit unverändertem Paar-Manifest: **8 Verstöße**, alle hell:
   - urgent auf dialog+tint-urgent 4,33:1 (+glow 4,31)
   - medium auf dialog+tint-medium 4,30:1 (+glow 4,28)
   - low auf dialog+tint-low 4,05:1 (+glow 4,03)
   - accent auf dialog+tint-accent 4,38:1 (+glow 4,35)
3. Zusätzlich Manifest erweitert, sodass Tönungen auf allen `SURFACES` geprüft werden (dort stehen die Chips im Styleguide, Z. 84-88): **13 Verstöße**. Neu: urgent und medium auf bg-glow (4,32 / 4,29), low auf bg (4,39) und bg-glow (4,06), accent auf bg-glow (4,39). Dunkel-Theme: keine Verstöße.
4. Der neutrale Chip (`muted` auf `hover`) wurde ebenfalls ergänzt: Unter gamma-korrekter Verrechnung besteht er in beiden Themes. Das lineare Original-Modell würde ihn im dunklen Theme fälschlich durchfallen lassen (3,4 bis 3,8:1), also ist das Modell nicht nur zu optimistisch, sondern verzerrt in beide Richtungen. Das bestätigt, dass das Gate mit dem falschen Farbraum rechnet.

Einordnung: Gamma-Compositing ist das CSS-Verhalten für Alpha-Farben auf sRGB-Flächen, die Messwerte sind also als Browser-Realität zu behandeln. Die Differenz ist knapp (0,1 bis 0,45 Punkte), aber 1.4.3 kennt keine Rundung, und der Gate-Kommentar nennt `tools/contrast.mjs` ausdrücklich das alleinige Gate für Glas. Das Kriterium "meldet AA für alle Kombinationen" ist formal erfüllt (das Skript meldet es), inhaltlich aber falsch. FND-04 ("Alle Texte ... erreichen WCAG-AA-Kontrast") ist damit nicht erfüllt. Kein Override möglich, da keine gleichwertige Alternative vorliegt.

Betroffene Verwendung: Prioritäts-/Akzent-Chips im hellen Theme, besonders `low` (Styleguide und später Board-Karten und Dialoge).

### Zurückgestellte Punkte (Schritt 9b)

Keine Lücke ist durch eine spätere Phase abgedeckt. QLT-01 (Lighthouse Accessibility = 100, Phase 7) deckt axe-erkennbare Fehler ab, nicht Alpha-Stapel auf Glas. Daher bleibt die Kontrast-Lücke in Phase 1.

Hinweis zu CR-01 (Rechtstext-URLs `privacy.de.html` landen per 301 auf 404): Für Phase 1 nicht relevant. Es gibt in dieser Phase keine Rechtstext-Seite, und die Nutzerentscheidung vom 2026-12-22 (saubere URLs ohne `.html`, STATE.md) ist im Server umgesetzt (`smoke.spec.js`: `/index.html` leitet auf `/` um). Der Befund ist ein latenter Fehler an der Schnittstelle zwischen Clean-URL-Logik und CLAUDE.md-Namenskonvention und betrifft Phase 7 (Rechtstexte). Er sollte dort als Vorbedingung eingeplant werden: entweder `serve.mjs` an die MIME-Endungen koppeln (Fix im Review) oder die Rechtstext-Dateien anders benennen (z. B. `/legal/privacy` mit Sprachwahl), konsistent mit der Entscheidung zu sauberen URLs. Für das Phasenziel keine Lücke.

### Erforderliche Artefakte

| Artefakt | Erwartet | Status | Details |
|----------|----------|--------|---------|
| `styles/10-tokens.css` + `styles/index.css` (`@layer`) | Tokens OKLCH, light-dark | VORHANDEN, WIRKSAM | Werte im hellen Theme für Chips unter AA (siehe Lücke) |
| `tools/contrast.mjs`, `color.mjs`, `contrast-pairs.mjs` | Kontrast-Gate | VORHANDEN, FEHLERHAFT | Falscher Farbraum beim Compositing, Manifest unvollständig |
| `styleguide.html`, `styles/components/*.css`, `src/ui/*.js` | Komponenten | VERIFIZIERT | Eingebunden und per E2E geprüft |
| `public/icons/*`, `assets/logo-mark.svg`, `favicon.ico`, `manifest.webmanifest` | Logo, Favicon, App-Icons | VERIFIZIERT | Alle Dateien vorhanden und verlinkt |
| `src/app/i18n.js`, `src/app/prefs.js`, `src/boot/theme-init.js`, `src/i18n/{de,en}.js` | Theme- und Sprachlogik | VERIFIZIERT | E2E und Unit-Tests grün |
| `tools/csp.mjs`, `scripts/serve.mjs` | CSP, Server | VERIFIZIERT | Header und Meta-CSP aktiv |
| `eslint.config.js`, `tools/check-deps.mjs` | HTML-Sink-Verbot, Dependency-Gate | VERIFIZIERT | Mit Einschränkungen aus WR-10 |

### Schlüsselverbindungen

| Von | Nach | Via | Status |
|-----|------|-----|--------|
| `index.html`/`styleguide.html` | `styles/index.css` | `<link rel="stylesheet">` | VERBUNDEN |
| `index.html` | `theme-init.js` / `main.js` | Skripte, CSP-konform | VERBUNDEN |
| `contrast.mjs` | `10-tokens.css` | `readFileSync` | VERBUNDEN, aber falsches Rechenmodell |
| `npm run contrast` | `npm test` / `test:fast` | `package.json` | VERBUNDEN |
| Browser-Kontrast (E2E) | Glas-Stapel | `contrast-probe.spec.js` / axe | TEILWEISE: axe erkennt Alpha-Stapel nicht (laut Gate-Kommentar), keine unabhängige Gegenprobe der Gate-Rechnung |

### Verhaltens-Stichproben

| Verhalten | Befehl | Ergebnis | Status |
|-----------|--------|----------|--------|
| Gesamtsuite | `npm test` | Lint, Kontrast, Deps, Unit grün, 71 E2E bestanden (36 s, Edge) | BESTANDEN |
| Kontrast, browsergenau | gepatchte Kopie im Scratchpad | 8 bzw. 13 Verstöße (hell) | FEHLGESCHLAGEN |

### Abdeckung der Anforderungen

Alle zehn Phasen-IDs (FND-01 bis FND-08, QLT-03, QLT-04) kommen in den PLAN-Frontmattern vor und stehen in REQUIREMENTS.md als Phase 1 (`Complete`). Keine verwaisten Anforderungen (QLT-01/QLT-02 sind Phase 7).

| Anforderung | Plan(e) | Status | Beleg |
|-------------|---------|--------|-------|
| FND-01 Designsystem Tiefsee | 02, 06, 07, 08, 09, 10 | ERFÜLLT (Optik: Human-Item 5) | Tokens, `@layer`, Komponenten, Styleguide |
| FND-02 Logo | 03, 05, 08, 09 | ERFÜLLT (Warnung WR-06) | Dateien und Verlinkung |
| FND-03 Theme-Umschaltung | 04, 07, 08, 10 | ERFÜLLT | Theme-E2E |
| FND-04 AA-Kontrast, forced-colors | 02, 06, 09, 10 | **NICHT ERFÜLLT** | 13 Verstöße im hellen Theme unter browsergenauer Verrechnung. forced-colors-Teil per Emulation geprüft, echtes Verhalten Human-Item 1 |
| FND-05 Keine Fremd-Origins, CSP | 03, 05, 08, 09 | ERFÜLLT | Netzwerk-Test, CSP |
| FND-06 Sprachumschaltung | 04, 07, 08, 10 | ERFÜLLT | i18n-E2E, Unit-Test Schlüsselmengen. Warnung WR-05 |
| FND-07 reduced-motion | 02, 06, 09 | ERFÜLLT | `reduced-motion.spec.js` |
| FND-08 Responsiv ab 320 px, Zielgrößen | 06, 08, 09, 10 | ERFÜLLT (Zoom: Human-Item 2) | `layout.spec.js`, `a11y.spec.js` |
| QLT-03 Keine Laufzeit-Abhängigkeiten | 01 | ERFÜLLT | `package.json`, `check-deps` |
| QLT-04 Kein innerHTML | 01, 07 | ERFÜLLT | ESLint-Regeln und Fixture-Test |

### Gefundene Anti-Muster

Keine `TBD`/`FIXME`/`XXX`-Debt-Marker als Blocker gesichtet (nicht flächendeckend gescannt, Fokus lag auf Kriterium 4). Weitere Befunde aus 01-REVIEW.md bleiben als Warnungen bestehen und sind nicht phasenblockierend, sollten aber vor Phase 3 bis 4 behoben werden, da sie in jede Seite kopiert werden:

| Datei | Befund | Schwere |
|-------|--------|---------|
| `styles/30-layout.css` / `90-utilities.css` | Logo 36 px wird durch Utility-Ebene auf 20 px überschrieben (WR-06), berührt Kriterium 2 | Warnung |
| `src/ui/toast.js` | Pause bei Hover/Fokus überschreibt sich (WR-03, WCAG 2.2.1), Verdrängung verliert Fokus und Undo (WR-04) | Warnung |
| `src/ui/menu.js` | Drift beim Scrollen, kein Vertikal-Clamp (WR-02) | Warnung |
| `src/app/i18n.js` | Race beim Sprachwechsel (WR-05) | Warnung |
| `styles/components/field.css` | Verstecktes Fehlerfeld bleibt in `aria-describedby` hörbar (WR-07) | Warnung |
| `styles/components/dialog.css` | Sticky Footer ohne Hintergrund, Fokus kann verdeckt werden (WR-08, 2.4.11) | Warnung |
| `src/ui/dom.js` | `h()` erlaubt `javascript:`-URLs und beliebige Tags (WR-09), nur durch CSP entschärft | Warnung |
| `tools/check-deps.mjs` | Blindstellen: CSS, `fetch`-Literale, Pin-Positivliste (WR-10) | Warnung |
| `playwright.config.js` | Standardlauf nur Edge, entgegen Multi-Engine-Vorgabe (WR-11) | Warnung |

### Menschliche Prüfung erforderlich

Die fünf manuellen Prüfungen aus 01-10-SUMMARY.md wurden im Auto-Modus ohne Mensch freigegeben ("Es wurden keine manuellen Ergebnisse erfunden") und gelten daher als **nicht bestanden, sondern offen**. Details stehen im Frontmatter unter `human_verification`:

1. Echter Windows-Kontrastmodus
2. 200 % Zoom
3. Screenreader-Ansagen (NVDA/Sprachausgabe)
4. Favicon auf hellem und dunklem Tab
5. Visuelle Gesamtabnahme

### Zusammenfassung der Lücken

**Eine blockierende Lücke (Kriterium 4 / FND-04):** Das Kontrast-Gate rechnet im falschen Farbraum und prüft die tatsächlichen Chip-Flächen nicht. Unter browsergenauer Verrechnung verfehlen im hellen Theme 13 Kombinationen (Chips urgent, medium, low, accent auf Dialog, bg-glow und bg) AA knapp (4,03 bis 4,39:1). Abhilfe in drei Schritten: (1) `composite()` auf gamma-kodiertes sRGB umstellen und per Unit-Test gegen einen bekannten Referenzwert absichern, (2) Paar-Manifest für Tönungen auf alle realen Flächen ausdehnen, (3) Hell-Tokens (`--urgent`, `--medium`, `--low`, `--accent`, `--tint-*`) nachziehen, bis das korrigierte Gate grün ist. Empfehlenswert ist zusätzlich eine Browser-Gegenprobe über berechnete Farben, damit das Gate nicht erneut allein von seinem eigenen Modell abhängt.

CR-01 (Rechtstext-URLs) ist für Phase 1 irrelevant und gehört als Vorbedingung in Phase 7.

---

_Verifiziert: 2026-12-22T19:00:00Z_
_Prüfer: Claude (gsd-verifier)_
