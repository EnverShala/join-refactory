# Milestones

## v2.0 Backend – gemeinsames Board (Shipped: 2026-12-30)

**Delivered:** Ein schlankes Node-Backend (Hono, PostgreSQL, echte Sitzungen) ersetzt für angemeldete Nutzer die lokale IndexedDB; ein Team arbeitet gemeinsam an einem Board mit Versionskonflikten, Hintergrund-Abgleich und Server-Anhängen, der Gast-Zugang bleibt eine lokale Demo.

**Phases completed:** 7 Phasen (8–14), 88 Pläne

**Key accomplishments:**

- Server-Fundament mit genau drei Laufzeit-Abhängigkeiten (hono, @hono/node-server, postgres), eigenem SQL-Migrationsrunner (Checksumme, Advisory-Lock, 0001–0011), Docker Compose mit Dev- und Test-DB und same-origin-Betrieb unter unveränderter CSP `default-src 'self'`
- `PgEngine` führt das unveränderte Frontend-`Repository` auf PostgreSQL aus; die Contract-Suite läuft gegen IndexedDB, Postgres und über HTTP (`HttpRepository`)
- Echte Authentifizierung: Registrierung `open`/`code`/`closed`, Sitzung im `__Host-`-HttpOnly-Cookie mit Token-Hash, Argon2id/scrypt, gleichförmige Login-Antworten, Drosselung ohne IP-Speicherung, CSRF und Default-deny, Passwortwechsel beendet andere Sitzungen, Sitzungsablauf mit Entwurfserhalt
- Gemeinsames Board: REST-API mit Versionsprüfung (409 mit verständlichem Konflikt-Hinweis), atomares Verschieben mit Rollback und Ansage, Server-Undo, Bildanhänge mit Magic-Byte-Prüfung, strikte Trennung Gast/Server
- Sync per Polling über `/api/changes` (Cursor, Echo-Filter, Pause im verborgenen Tab, keine Störung laufender Bearbeitung), dezente Hervorhebung und gebündelte Ansagen, abschaltbar (WCAG 2.2.2), sichtbare und angesagte Offline-/Serverfehler
- Datenhoheit im Servermodus: eigener Kontakt bei Registrierung, Import als Hinzufügen mit Vorschau und alles oder nichts, Export `join-export` v1, Konto löschen mit Passwort; Datenschutz und Hilfe DE/EN; alle neuen Oberflächen übersetzt, kontrastgeprüft und axe-frei (ACC-07)

**Stats:**

- 660 Commits seit v1.0 (davon 112 `feat(...)`), 747 Dateien geändert, +70 164 / −2 118 Zeilen; ohne `.planning/`: 285 Dateien, +28 088 / −854
- Versionierter Code: JS 28 337, MJS 18 432, CSS 3 849, HTML 1 729, SQL 288 Zeilen; `src/` ca. 16 000, `test/` ca. 20 300, `server/` ca. 9 400
- Tests: 790 Unit, 487 Server (Test-DB, ohne Skips), 596 statische E2E, 369 Server-E2E (Edge), 734 Kontrastpaare AA; Release 173 Dateien, ca. 1 029 kB
- Zeitraum: 2026-12-24 → 2026-12-30 (7 Tage)
- Git-Bereich: `feat(08-01)` (84e7164) → `feat(14-08)` (151d5ea), Abschluss mit Audit 334fb74

**Audit:** `tech_debt`, keine Blocker. Requirements 31/31, Phasen 7/7, Integration 31/31, Flows 8/8 (siehe `milestones/v2.0-MILESTONE-AUDIT.md`).

### Known Gaps

Alle 31 v2.0-Requirements sind erfüllt. Als Tech-Debt akzeptiert und für den nächsten Milestone offen:

- Zwei Reflow-Blocker aus dem UI-Review 14 (lange Datei- und Labelnamen bei 320 px, WCAG 1.4.10), Task-Fuß 401–480 px
- Audit TD-2: Server-Undo wird nur für Kontakte genutzt, der Datenschutztext begründet die 24-h-Kopien mit Undo
- 23 Handprüfungen (Screenreader, echtes Safari/iOS, Touch, Zoom, zwei Browser, juristisch, Betrieb)

Known deferred items at close: 21 (siehe STATE.md, Abschnitt „Deferred Items“). Manuelle Prüfungen sind in `.planning/MORNING-CHECKS.md` gesammelt.

---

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
