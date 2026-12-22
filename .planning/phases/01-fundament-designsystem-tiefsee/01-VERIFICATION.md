---
phase: 01-fundament-designsystem-tiefsee
verified: 2026-12-22T21:00:00Z
status: human_needed
score: 6/6 must-haves verified
overrides_applied: 0
re_verification:
  previous_status: gaps_found
  previous_score: 5/6
  gaps_closed:
    - "Das Kontrast-Skript meldet für alle Token-Kombinationen in beiden Themes AA, auch auf Glas (Erfolgskriterium 4 / FND-04)"
  gaps_remaining: []
  regressions: []
human_verification:
  - test: "Echter Windows-Kontrastmodus (Kontrastdesign Nachtnebel oder Wüste) auf /styleguide"
    expected: "Glas-Flächen opak, Buttons/Felder/Chips/Karten mit sichtbaren Rahmen, Primärbutton ohne Verlauf, Fokusring bei Tab sichtbar"
    why_human: "Die E2E-Tests emulieren forced-colors nur. Echtes Systemverhalten ist per Code nicht prüfbar."
  - test: "200 % Zoom auf Startseite und /styleguide"
    expected: "Nichts abgeschnitten, kein horizontaler Scroll, Dialog und Menü vollständig bedienbar"
    why_human: "Reflow und Bedienbarkeit bei Zoom sind visuell zu beurteilen."
  - test: "Screenreader (NVDA oder Windows-Sprachausgabe)"
    expected: "Ansagen 'Farbschema: Hell', 'Sprache: English', Toast 'Aufgabe gelöscht.', Dialogtitel 'Neue Aufgabe', Esc schließt"
    why_human: "Tatsächliche Sprachausgabe ist nicht automatisiert prüfbar (getestet wird nur das Live-Region-DOM)."
  - test: "Favicon (J auf Navy-Kachel) auf hellem und dunklem Browser-Tab-Hintergrund"
    expected: "Logo ist in beiden Fällen erkennbar"
    why_human: "Visuelle Beurteilung."
  - test: "Visuelle Gesamtabnahme des Tiefsee-Looks (Navy/Cyan, Glas, Dunkel und Hell), dabei Logo-Größe auf der Startseite (Soll 36 px, rendert laut Review derzeit 20 px)"
    expected: "Konsistenter, moderner Eindruck"
    why_human: "Ästhetische Bewertung."
---

# Phase 1: Fundament & Designsystem Tiefsee - Verifikationsbericht

**Phasenziel:** Nutzer erleben in jeder Ansicht ein konsistentes, schnelles und barrierefreies Design "Tiefsee" mit neuem Logo, Dunkel/Hell, DE/EN und ohne Drittanfragen
**Verifiziert:** 2026-12-22T21:00:00Z
**Status:** human_needed
**Re-Verifikation:** Ja, nach Gap-Closure (Pläne 01-11 und 01-12)

## Zielerreichung

Die einzige blockierende Lücke der Erstverifikation (Kriterium 4 / FND-04, Kontrast-Gate mit falschem Farbraum) ist geschlossen. Automatisierte Prüfungen belegen alle sechs Erfolgskriterien. Offen bleiben ausschließlich die fünf manuellen Prüfungen (echter Kontrastmodus, Zoom, Screenreader, Favicon, visuelle Abnahme), die im Auto-Modus nicht von einem Menschen ausgeführt wurden. Deshalb gilt der Status `human_needed`, nicht `passed`.

### Beobachtbare Wahrheiten (ROADMAP-Erfolgskriterien)

| # | Wahrheit | Status | Beleg |
|---|----------|--------|-------|
| 1 | Styleguide zeigt alle Basiskomponenten in Tiefsee-Look, Dunkel und Hell | VERIFIZIERT | Unverändert zur Erstverifikation, `styleguide.spec.js` im Lauf grün. Optik: Human-Item 5 |
| 2 | Neues Logo als SVG, Favicon und App-Icon | VERIFIZIERT (Warnung WR-06 aus altem Review: Logo rendert 20 statt 36 px) | Icon-Dateien und Verlinkung unverändert vorhanden |
| 3 | Theme und Sprache umschaltbar, System-Folge, Speichern erst nach aktiver Wahl | VERIFIZIERT | `theme.spec.js`, `i18n.spec.js` im Gesamtlauf grün |
| 4 | Kontrast-Skript meldet AA für alle Token-Kombinationen in beiden Themes, auch auf Glas. forced-colors und reduced-motion werden respektiert | VERIFIZIERT (Gap geschlossen) | Siehe Abschnitt "Re-Verifikation Kriterium 4" |
| 5 | Keine Fremd-Origins, CSP `default-src 'self'`, 320 px ohne horizontalen Scroll | VERIFIZIERT | `network.spec.js`, `smoke.spec.js`, `layout.spec.js` im Gesamtlauf grün |
| 6 | Lint verbietet `innerHTML`, keine Laufzeit-Abhängigkeiten | VERIFIZIERT | Lint und `check-deps` im Lauf grün |

**Score:** 6/6 Wahrheiten verifiziert

### Re-Verifikation Kriterium 4 (FND-04)

Selbst ausgeführt, nicht aus den SUMMARYs übernommen:

| Prüfung | Befehl | Ergebnis |
|---------|--------|----------|
| Modell-Gate | `npm run contrast` | `342 Prüfungen, alle AA` (vorher 282, jetzt mit Tönungen auf allen SURFACES, neutralem Chip und urgent-Paaren) |
| Schnelle Suite | `npm run test:fast` | Lint, Kontrast, Deps, 104 Unit-Tests: 104 bestanden, 0 fehlgeschlagen |
| Browser-Gegenprobe | `npx playwright test test/e2e/contrast-browser.spec.js` | 4 bestanden. Hell knappster Wert 4,58:1 (urgent auf dialog-glow), dunkel 5,36:1. Maximale Modellabweichung hell 0,045, dunkel 0,107 |
| Gesamtsuite | `npm test` | Lint, Kontrast, Deps, Unit grün. E2E: 74 bestanden, 1 fehlgeschlagen (`keyboard.spec.js:99`, Toast-Timing), siehe unten |

Die ursprünglichen 13 Verstöße wurden durch das Absenken der Hell-L in `styles/10-tokens.css` behoben (nur Hell-Werte von urgent, medium, low, accent samt Tönung/Dot/Fokus). Das Modell rechnet jetzt gamma-kodiert, und die Browser-Gegenprobe misst unabhängig davon aus gerenderten 8-Bit-Pixeln mit eigener WCAG-Formel. Damit hängt das Gate für Chips nicht mehr allein von seinem eigenen Rechenmodell ab. Die Schärfe des Tests ist belegt: Mit zurückgestelltem linearem `composite` schlug er in beiden Themes fehl (laut SUMMARY, Abweichung 1,06 bzw. 4,49).

**Bewertung der Toleranzanhebung 0,1 auf 0,15:** Angemessen begründet, mit kleiner Einschränkung.
- Der Plan erlaubt die Anhebung nur bei belegter Rundungs-/Gamut-Ursache und höchstens bis 0,15. Der Wert liegt exakt an dieser Obergrenze, nicht darüber.
- Die Ursache ist plausibel und konsistent mit den Daten: Der Browser rundet Text und Fläche auf 8 Bit, das Modell rechnet exakt. Die Abweichung tritt nur im Dunkelmodus bei hohen Verhältnissen (ca. 8 bis 9) auf, wo eine halbe 8-Bit-Stufe heller Textfarbe rund 0,05 ausmacht. Das Vorzeichen (Browser höher als Modell) ist für die Sicherheit günstig. Im Hellmodus liegt die Abweichung bei 0,045.
- Wichtiger noch: Die harte Aussage "AA erreicht" hängt nicht an der Toleranz. Die Assertion `browser >= 4.5` ist eine reine Pixelmessung, und die knappsten Werte (4,58) liegen weit entfernt von der Toleranzdiskussion. Die Toleranz betrifft nur die Kalibrierung des Modells, und ein Rückfall auf lineares Compositing (Abweichung > 0,5) bleibt sicher erkennbar.
- Einschränkung: Die Ursache ist argumentiert und mit Messmustern gestützt, aber nicht durch ein Experiment (z. B. Quantisierung im Modell nachgebildet, Abweichung verschwindet) belegt. Das ist ein Warnhinweis, kein Blocker, und deckt sich mit WR-04 im neuen Review (Modell-Gate ohne 8-Bit-Sicherheitsabstand). Kein Override nötig, da die Toleranz selbst innerhalb der Planvorgabe liegt.

### Zurückgestellte Punkte

Keine. Die Befunde des 01-REVIEW.md (0 kritisch, 4 Warnungen) sind nicht phasenblockierend. QLT-01 (Phase 7) deckt Alpha-Stapel auf Glas nicht ab, daher bleiben die Review-Warnungen WR-03/WR-04 Aufgabe der Nacharbeit vor weiteren Phasen, wenn neue Komponenten auf Spalten- und Overlay-Flächen hinzukommen.

### Erforderliche Artefakte

| Artefakt | Status | Details |
|----------|--------|---------|
| `tools/color.mjs`, `tools/contrast.mjs`, `tools/contrast-pairs.mjs` | VERIFIZIERT | Gamma-korrektes `composite`, `pairRatio` exportiert, Manifest erweitert, Gate läuft in `npm test` |
| `styles/10-tokens.css` | VERIFIZIERT | Hell-L nachjustiert, Gate und Browserprobe grün |
| `test/e2e/contrast-browser.spec.js` | VERIFIZIERT | Vorhanden, substantiell, im Lauf 4/4 grün |
| Übrige Artefakte der Erstverifikation | VERIFIZIERT | Stichprobenartig per Gesamtlauf bestätigt |

### Schlüsselverbindungen

| Von | Nach | Via | Status |
|-----|------|-----|--------|
| `contrast-browser.spec.js` | `tools/contrast.mjs` (`pairRatio`) | Import, Modellkalibrierung | VERBUNDEN |
| `contrast.mjs` | `10-tokens.css` | `readFileSync` | VERBUNDEN |
| `npm run contrast` | `npm test` / `test:fast` | `package.json` | VERBUNDEN |

### Abdeckung der Anforderungen

Alle zehn Phasen-IDs kommen in PLAN-Frontmattern vor (FND-04 zusätzlich in 01-11 und 01-12, FND-01 in 01-11) und stehen in REQUIREMENTS.md für Phase 1. Keine verwaisten Anforderungen.

| Anforderung | Status | Beleg |
|-------------|--------|-------|
| FND-01 Designsystem Tiefsee | ERFÜLLT (Optik: Human-Item 5) | Tokens, Komponenten, Styleguide |
| FND-02 Logo | ERFÜLLT (Warnung Logo-Größe) | Dateien und Verlinkung |
| FND-03 Theme-Umschaltung | ERFÜLLT | Theme-E2E |
| FND-04 AA-Kontrast, forced-colors | ERFÜLLT (forced-colors real: Human-Item 1) | 342 Modellprüfungen plus Browser-Pixelmessung |
| FND-05 Keine Fremd-Origins, CSP | ERFÜLLT | Netzwerk-E2E |
| FND-06 Sprachumschaltung | ERFÜLLT | i18n-E2E, Schlüsselmengen-Test |
| FND-07 reduced-motion | ERFÜLLT | `reduced-motion.spec.js` |
| FND-08 Responsiv ab 320 px, Zielgrößen | ERFÜLLT (Zoom: Human-Item 2) | `layout.spec.js`, `a11y.spec.js` |
| QLT-03 Keine Laufzeit-Abhängigkeiten | ERFÜLLT | `check-deps` |
| QLT-04 Kein innerHTML | ERFÜLLT | ESLint-Regeln, Fixture-Test |

### Gefundene Anti-Muster

Keine `TBD`/`FIXME`/`XXX`-Marker in `tools/*.mjs`, `test/e2e/contrast-browser.spec.js`, `styles/10-tokens.css`.

| Befund | Schwere |
|--------|---------|
| `keyboard.spec.js:99` (Toast ohne Aktion, `page.clock`) schlug im Gesamtlauf unter paralleler Last einmal fehl (`toHaveCount(1)`), in zwei isolierten Läufen 6/6 grün. Wahrscheinlich Timing-Flake, nicht verursacht durch die Gap-Closure-Änderungen (berühren nur Tools, Tokens, neuen Test). Vorsichtshalber beobachten | Warnung |
| 01-REVIEW.md WR-01: Browserprobe misst Textfarbe am Token-Swatch statt am gerenderten Chip | Warnung |
| 01-REVIEW.md WR-02: Real-Chip-Test tastet bei sichtbarer Scrollbar (headed) falsches Pixel ab | Warnung |
| 01-REVIEW.md WR-03: Manifest deckt Spaltenfläche, Menü-danger mit Hover und Segmented mit Doppel-Overlay nicht ab (u. a. `accent` auf dialog-glow+tint-accent+hover hell 4,10:1 im Review nachgerechnet, in der Praxis nur bei gleichzeitigem Hover und Auswahl) | Warnung |
| 01-REVIEW.md WR-04: Modell-Gate ohne 8-Bit-Sicherheitsabstand | Warnung |
| Weitere Warnungen der Erstverifikation (Toast-Pause, Menü-Drift, i18n-Race, Dialog-Footer, `h()`-URLs, check-deps-Blindstellen, nur Edge im Standardlauf) | Warnung, unverändert |

WR-03 liegt an der Grenze zum Kriterium 4: Der Review weist für eine reale Doppel-Overlay-Kombination 4,10:1 nach, die das Manifest nicht erfasst. Das Kriterium 4 ist für alle im Manifest definierten Kombinationen erfüllt, und die Roadmap fordert "alle Token-Kombinationen" nicht ausdrücklich für Zustandsüberlagerungen. Ich werte es als Warnung mit Empfehlung, die Lücke vor Phase 3 bis 4 zu schließen (Doppel-Overlay im Manifest ausdrückbar machen, Hover-Zustand von Segmented prüfen). Wer es strenger liest, kann es als Gap für `/gsd:plan-phase --gaps` führen.

### Menschliche Prüfung erforderlich

Die fünf Prüfungen aus dem Frontmatter bleiben offen (im Auto-Modus ohne Mensch freigegeben, daher nicht als bestanden gewertet):

1. Echter Windows-Kontrastmodus
2. 200 % Zoom
3. Screenreader-Ansagen
4. Favicon auf hellem und dunklem Tab
5. Visuelle Gesamtabnahme inklusive Logo-Größe

### Zusammenfassung

Das Kontrast-Gate ist jetzt browsergenau (gamma-kodiertes Compositing, alle realen Flächen) und durch eine unabhängige Pixelmessung abgesichert. Alle Hell-Chips liegen bei mindestens 4,58:1, alle Dunkel-Chips bei mindestens 5,36:1. Die Toleranzanhebung auf 0,15 ist im Rahmen des Plans und plausibel begründet. Es bleiben keine automatisiert nachweisbaren Lücken, aber fünf manuelle Prüfungen und mehrere nicht blockierende Review-Warnungen.

---

_Verifiziert: 2026-12-22T21:00:00Z_
_Prüfer: Claude (gsd-verifier)_
