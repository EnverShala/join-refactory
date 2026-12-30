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

## Milestone: v2.0 — Backend – gemeinsames Board

**Shipped:** 2026-12-30
**Phases:** 7 (8–14) | **Plans:** 88

### What Was Built
- Server-Fundament: Hono, PostgreSQL per Docker Compose, eigener Migrationsrunner (0001–0011), Konfiguration per Umgebung, isolierte Test-DB
- `PgEngine` mit demselben `Repository` wie das Frontend; Contract-Suite gegen IndexedDB, Postgres und HTTP
- Echte Authentifizierung mit Sitzungs-Cookie, Argon2id/scrypt, CSRF, Default-deny und Drosselung
- REST-API, `HttpRepository`, Server-Anhänge und Undo, strikte Gast/Server-Trennung, Sitzungsablauf mit Entwurfserhalt
- Sync per Polling mit Versionskonflikten, Hinweisen und barrierefreien Fehlerzuständen
- Konto, Team-Identität, Import/Export, Kontolöschung, Datenschutztexte; Härtung mit i18n-, Kontrast-, axe-, Browser- und Log-Nachweisen

### What Worked
- Das Repository-Interface aus v1.0 hat sich bewährt: `PgEngine` und `HttpRepository` liefen gegen dieselbe Contract-Suite, die UI musste kaum umgebaut werden
- Getrennte Test-Ebenen (Unit ohne Docker, Server gegen Test-DB, statische und Server-E2E) mit Wegwerf-Datenbanken hielten den Lauf reproduzierbar
- Code-Review mit `--fix` in Iterationen fand in jeder Phase echte Fehler (Limiter-Race, Feed-Reset, Kontonamen nach Migration) und schloss sie vor dem Abschluss
- Das UI-Review nach jeder Phase fand mobile Layoutfehler, die axe nicht sieht; die Blocker aus 12 und 13 wurden in der Folgephase geschlossen
- Integration-Checker mit echten Flows gegen eine Wegwerf-DB statt nur Code-Lesen

### What Was Inefficient
- Wackeltests unter Last (z. B. `auth-server.spec.js`) kosteten mehrere Läufe, bis die Ursache im Test selbst lag; Speicher begrenzte die Worker auf 2
- Budgets (JS/CSS je Seite) mussten mehrfach mit Begründung angehoben werden; die Kontaktseite lief nahe an der Grenze
- Server-E2E-Läufe dauern ca. 17 Minuten in Edge; Firefox/WebKit liefen nur gezielt
- Die automatische Erfolgs-Extraktion für MILESTONES.md lieferte erneut Abweichungsnotizen statt One-Liner; Task-Zahlen sind in den Summaries nicht einheitlich erfasst
- Tests nutzten kurze Testnamen; lange Datei- und Labelnamen fielen erst im UI-Review 14 als Reflow-Blocker auf

### Patterns Established
- Fehler-Wire-Format `{ error: { code } }` geteilt zwischen Server und Client (`src/data/wire.js`)
- Ein Datenmodus pro Seitenstart (`openPageRepository`), nie gemischt
- Migrationen sind unveränderlich; Korrekturen als neue Datei
- Ansagen zentral über `announcer.js`, im offenen Dialog in den obersten Dialog umgeleitet
- Zentrale Sammlung autonomer Entscheidungen und Handprüfungen in `MORNING-CHECKS.md`

### Key Lessons
1. Ein früh festgelegtes, async Repository-Interface mit Contract-Suite macht einen Backend-Tausch planbar und billig
2. axe und Kontrast-Gates ersetzen keine Layoutprüfung mit realistischen, langen Inhalten; Testdaten mit Extremwerten gehören in die E2E-Fixtures
3. Wackeltests zuerst im Test selbst suchen (Wartebedingungen statt fester Pausen), bevor Produktcode geändert wird
4. Was der Server anbietet (z. B. Undo), muss auch von der Oberfläche genutzt oder im Datenschutztext genau beschrieben werden

### Cost Observations
- Model mix: Orchestrator Opus, Executor/Reviewer/Auditor überwiegend Sonnet (Profil `balanced`)
- Sessions: mehrere autonome Läufe über 7 Tage
- Notable: Die Server-E2E-Suite ist der teuerste Einzelschritt; gezielte Spec-Läufe pro Plan, die volle Suite nur im Gate

---

## Cross-Milestone Trends

### Process Evolution

| Milestone | Sessions | Phases | Key Change |
|-----------|----------|--------|------------|
| v1.0 | n/a | 7 | Erster Milestone; autonomer Nachtlauf mit MORNING-CHECKS, Code-Review nach jeder Phase |
| v2.0 | n/a | 7 | Backend-Milestone; Review mit `--fix`-Iterationen, UI-Review und Integration-Checker gegen Wegwerf-DB |

### Cumulative Quality

| Milestone | Tests | Coverage | Zero-Dep Additions |
|-----------|-------|----------|-------------------|
| v1.0 | 502 Unit + 158 E2E (Edge) | nicht gemessen | 0 Laufzeit-Abhängigkeiten |
| v2.0 | 790 Unit + 487 Server + 596 E2E + 369 Server-E2E (Edge) | nicht gemessen | Frontend 0, Server genau 3 (hono, @hono/node-server, postgres) |

### Top Lessons (Verified Across Milestones)

1. Zuerst die Abhängigkeitskette bauen (Fundament → Datenschicht → Features → Härtung); keine Phase musste in v1.0 oder v2.0 eine frühere grundlegend umbauen
2. Code-Review nach jeder Phase mit sofortigem Fix findet in jedem Milestone echte Fehler
3. Manuelle Prüfungen (Screenreader, Safari, Touch) sammeln sich über Milestones an; sie brauchen einen festen Termin statt Nachlauf
