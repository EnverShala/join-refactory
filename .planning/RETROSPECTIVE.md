# Project Retrospective

*A living document updated after each milestone. Lessons feed forward into future planning.*

## Milestone: v1.0 — Frontend v1 – Tiefsee

**Shipped:** 2026-12-23
**Phases:** 7 | **Plans:** 62 (153 Tasks) | **Sessions:** nicht erfasst (überwiegend autonomer Nachtlauf)

### What Was Built
- Designsystem „Tiefsee“ mit OKLCH-Tokens, Glas-Flächen, neuem Logo, Dunkel/Hell/System und DE/EN, abgesichert durch ein zweistufiges Kontrast-Gate
- Async Repository mit IndexedDB- und Memory-Engine, UUIDs, Fractional Index, Versionen und Contract-Suite (Node und Browser)
- Shell mit sauberen URLs, lokal simulierter Auth inklusive Gast-Demo-Board und Kontaktverwaltung mit Undo
- Board mit Tasks, Detail-Dialog, EXIF-freien Bildanhängen, Lightbox, Undo und Archiv; Verschieben per Maus, Touch, Tastatur und Menü mit Live-Region-Ansagen
- Dashboard, eigene Spalten und Labels, Filter/Suche mit URL-Zustand, Command Palette und Kürzel
- Statische Rechts- und Hilfeseiten DE/EN, Export/Import/Löschung, axe-Gate aller Seiten und Dialoge, Lighthouse- und INP-Messung, optionaler esbuild-Release-Build

### What Worked
- Reihenfolge nach Abhängigkeitskette (Designsystem → Datenschicht → Shell → Board → DnD → Erweiterungen → Härtung): keine Phase musste eine frühere grundlegend umbauen
- DOM-freie Logikmodule mit `node:test` (502 Unit-Tests) plus gezielte Playwright-Specs pro Phase; Regressionen fielen sofort auf
- Contract-Suite für das Repository, die gegen Memory- und IndexedDB-Engine läuft, macht den späteren Tausch gegen ein HttpRepository planbar
- Code-Review nach jeder Phase mit REVIEW-FIX: alle WR/CR-Befunde wurden umgesetzt
- Gap-Closure-Pläne (01-11, 01-12) statt Nachbessern im Nebenbei: FND-04 wurde sauber geschlossen
- Autonomer Nachtlauf mit gesammelter `MORNING-CHECKS.md` statt Rückfragen hielt das Tempo hoch (7 Phasen in 2 Tagen)

### What Was Inefficient
- Glas-Optik und Kontrast: Das Kontrastmodell musste gamma-korrekt neu gebaut und durch eine Pixel-Gegenprobe ergänzt werden; Doppel-Overlays brauchten zusätzliche Quick-Tasks
- Sechs Quick-Tasks zum visuellen Feinschliff kamen erst nach den Phasen. Eine frühere visuelle Abnahme pro Phase hätte sie teilweise vermieden
- Lighthouse- und INP-Messungen auf einem verrauschten Rechner: QLT-01 ließ sich nicht belastbar abschließen, Perf-Tests brauchten Retries
- Doku-Drift: VALIDATION.md der Phasen 3, 4, 6, 7 nicht finalisiert, `requirements-completed` fehlt in vielen SUMMARY-Frontmattern; deshalb lieferte die automatische Erfolgs-Extraktion keine brauchbaren One-Liner
- Standardlauf nur in Edge; Firefox/WebKit nur gelegentlich mit `ALL_BROWSERS=1`, Playwright-WebKit unter Windows kann keine Blobs in IndexedDB speichern

### Patterns Established
- Jede CSS-Datei wickelt sich selbst in `@layer`; Glas-Regeln zentral, `forced-colors`- und `prefers-reduced-motion`-Fallbacks pro Komponente
- Kontrastpaare in einem Manifest, das von Skript und Browser-Gegenprobe geprüft wird
- `h()`-Helfer statt `innerHTML`, per ESLint-Regel erzwungen
- Persistenz von Präferenzen erst nach aktiver Nutzerwahl
- Optimistische Updates mit View Transition, Rollback bei Fehler und Undo-Toast
- Statische Rechtsseiten pro Sprache mit Platzhalter-Gate (`check-placeholders --release`), das den Release-Build blockiert

### Key Lessons
1. Glas-Flächen und AA-Kontrast nur mit einem Gate über gerenderte Pixel verlässlich prüfen, nicht allein per Modell
2. Performance-Ziele (Lighthouse, INP) auf einem ruhigen, reproduzierbaren Messrechner oder in CI messen, sonst bleibt das Requirement offen
3. SUMMARY-Frontmatter (`one_liner`, `requirements-completed`, Task-Zahl) konsequent füllen, damit Audit und Milestone-Abschluss automatisch auswerten können
4. Manuelle Prüfungen (Screenreader, Touch, echtes Safari) früh einplanen; sie stauen sich sonst bis zum Milestone-Ende
5. Visuelle Abnahme direkt am Phasenende, nicht erst nachträglich per Quick-Task

### Cost Observations
- Model mix: nicht erfasst
- Sessions: nicht erfasst
- Notable: 62 Pläne in 2 Tagen bei 383 Commits; der autonome Lauf ohne Rückfragen war sehr effizient, verschob aber alle menschlichen Prüfungen ans Ende

---

## Cross-Milestone Trends

### Process Evolution

| Milestone | Sessions | Phases | Key Change |
|-----------|----------|--------|------------|
| v1.0 | n/a | 7 | Erster Milestone; autonomer Nachtlauf mit MORNING-CHECKS, Code-Review nach jeder Phase |

### Cumulative Quality

| Milestone | Tests | Coverage | Zero-Dep Additions |
|-----------|-------|----------|-------------------|
| v1.0 | 502 Unit + 158 E2E (Edge) | nicht gemessen | 0 Laufzeit-Abhängigkeiten |

### Top Lessons (Verified Across Milestones)

1. Noch keine – wird ab v2 durch den Vergleich mehrerer Milestones gefüllt
