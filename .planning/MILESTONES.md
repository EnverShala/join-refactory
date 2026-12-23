# Milestones

## v1.0 Frontend v1 – Tiefsee (Shipped: 2026-12-23)

**Delivered:** Vollständiges, barrierefreies Kanban-Frontend in Vanilla HTML/CSS/JS im neuen Design „Tiefsee“, mit IndexedDB-Datenschicht hinter einem austauschbaren async Repository, DE/EN, Dunkel/Hell und ohne Laufzeit-Abhängigkeiten.

**Phases completed:** 7 Phasen (1–7), 62 Pläne, 153 Tasks

**Key accomplishments:**

- Designsystem „Tiefsee“: OKLCH-Tokens mit `light-dark()` und `@layer`, Glas-Flächen, neues Logo (J + Verlaufskachel), Manrope selbst gehostet, Dunkel/Hell/System und DE/EN; zweistufiges Kontrast-Gate (Modell plus gerenderte Pixel) in beiden Themes, CSP `default-src 'self'`, keine Fremd-Requests, keine Laufzeit-Abhängigkeiten
- Austauschbare Datenschicht: async Repository mit IndexedDB- und Memory-Engine, UUIDs, Fractional Index, Versionen, typisierten Fehlern, Migrationen und persistentem Speicher; eine Contract-Suite läuft in Node und im Browser
- Shell mit sauberen URLs, lokal simulierter Anmeldung (PBKDF2, Gast-Zugang mit Demo-Board) und Kontaktverwaltung mit alphabetischer Gruppierung, Initialen-Avatar und Undo-Löschen
- Board mit Tasks, Detail-Dialog, EXIF-freien Bildanhängen samt Lightbox, Undo und Archiv; Karten lassen sich per Maus, Touch, Tastatur und Menü „Verschieben nach …“ verschieben, mit Live-Region-Ansagen und Rollback (WCAG 2.5.7)
- Dashboard mit Kennzahlen-Links, eigene Spalten (weiches WIP-Limit, Erledigt-Spalte), Labels in kontrastgeprüfter Palette, Volltextsuche und kombinierbare Filter mit URL-Zustand, Command Palette (Strg/Cmd+K) und abschaltbare Kürzel
- Rechtstexte und Hilfe als statische DE/EN-Seiten, Export/Import (`join-export` v1), Daten- und Kontolöschung, axe-Gate über alle Seiten und Dialoge, Lighthouse-Accessibility 100, INP-Messung bei 200 Tasks und optionaler esbuild-Release-Build

**Stats:**

- 383 Commits (davon 106 `feat(...)`), 471 Dateien geändert, +56 765 / −14 Zeilen
- Code ohne `.planning/`: ca. 26 000 Zeilen (JS 15 534, MJS 5 449, CSS 3 556, HTML 1 508); davon `src/` 9 852 und `test/` 10 273
- Tests: 502 Unit-Tests und 158 gezielte E2E-Tests (Edge) grün laut Audit
- Zeitraum: 2026-12-22 → 2026-12-23 (2 Tage)
- Git-Bereich: `feat(01-01)` (e529a3f) → `feat(07-11)` (0ea0393), Abschluss mit Audit 0424e6b

**Audit:** `tech_debt`, keine Blocker. Requirements 61/64 erfüllt, 3 teilweise; Integration 15/16; Flows 8/8 (siehe `milestones/v1.0-MILESTONE-AUDIT.md`).

### Known Gaps

Alle 64 v1-Requirements sind abgehakt. Laut Audit sind drei davon nur teilweise erfüllt und wurden als Tech-Debt akzeptiert:

- **QLT-01**: Lighthouse-Performance gemessen 0,86–0,92 statt ≥ 0,95 (Messung auf verrauschtem Rechner); Accessibility 100 ist belegt. Messung auf ruhigem Rechner wiederholen
- **LEG-01**: Rechtsseiten DE/EN sind statisch und ohne JS lesbar, enthalten aber noch 42 Platzhalter (Betreiberdaten, Rechtsgrundlagen). `npm run build` bricht bis zur Befüllung bewusst ab
- **LEG-02**: Feedback-Kontakt und Schlichtungsstelle der Barrierefreiheitserklärung sind Platzhalter; das Ergebnis des manuellen Screenreader-Tests (NVDA, VoiceOver) fehlt noch

Weitere Warnung: Dashboard-Kachel „Dringend“ zählt nur offene Tasks, der Board-Filter zeigt auch die Erledigt-Spalte (W1, SUM-03/FLT-02, Nutzerentscheidung WR-06b offen).

Known deferred items at close: 19 (siehe STATE.md, Abschnitt „Deferred Items“). Manuelle Prüfungen sind in `.planning/MORNING-CHECKS.md` gesammelt.

---
