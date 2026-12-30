# Join (Refactoring 2026)

## What This Is

Join ist ein Kanban-basierter Task-Manager für kleine Teams: Aufgaben anlegen, priorisieren, Kontakten zuweisen und auf einem Board visuell durch die Spalten bewegen. Dieses Projekt ist ein vollständiges Refactoring des ursprünglichen Join (Developer Akademie, IHK-Zertifikat). Die Inhalte und Funktionen bleiben, das Design (inklusive Logo) ist komplett neu im Stil „Tiefsee“ und um zeitgemäße Kanban-Features erweitert (eigene Spalten und Labels, Filter und Suche, Command Palette, Dark Mode). Leichtgewichtig, barrierefrei, DSGVO-konform.

Mit v1.0 ist das Frontend fertig: eine Vanilla-MPA ohne Laufzeit-Abhängigkeiten, deren Daten lokal in IndexedDB hinter einem austauschbaren async Repository liegen. Die Anmeldung ist lokal simuliert, ein echtes Backend folgt in v2.

## Core Value

Ein extrem schnelles, barrierefreies Kanban-Board (WCAG 2.2 AA / BITV), auf dem ein Team Aufgaben zuverlässig anlegen, verschieben und verfolgen kann, ohne Framework-Ballast.

## Current State

**v1.0 Frontend v1 – Tiefsee** shipped 2026-12-23 (Phasen 1–7, 62 Pläne, 153 Tasks). Audit-Status `tech_debt`, keine Blocker. Vor einer Veröffentlichung fehlen noch die Betreiberdaten in den Rechtstexten, die manuellen Screenreader-, Touch- und Safari-Prüfungen sowie eine ruhige Lighthouse-Messung (siehe `.planning/MORNING-CHECKS.md`).

**v2.0 Fortschritt:** Phase 8 (Server-Fundament) abgeschlossen am 2026-12-24: `server/`-Paket mit genau drei gepinnten Abhängigkeiten (hono, @hono/node-server, postgres), eigener SQL-Migrationsrunner mit Checksumme und Advisory-Lock, Konfiguration per Umgebung (`.env.example`), Docker Compose mit Dev- und Test-Postgres, isolierte Test-Datenbanken, same-origin-Server auf Port 4174 mit `/api/health` und unveränderter CSP (SRV-01, SRV-02, SRV-03, SRV-05, SRV-06).

Phase 9 (PgEngine und Server-Repository) abgeschlossen am 2026-12-25: `PgEngine` führt das unveränderte `Repository` aus `src/data/` auf PostgreSQL aus (globaler Schreib-Lock, `join.by` pro Transaktion, Fehlerabbildung auf Repository-Fehler), Migrationen 0002–0004 (Entitäten, `change_log` mit Triggern, Invarianten als CHECK/Exclusion-Constraints); Contract-Suite, Parallelitäts- und change_log-Nachweise grün, `src/data` per Test DOM-frei (SRV-04).

Phase 10 (Authentifizierung und Querschnitt-Schutz) abgeschlossen am 2026-12-28: echte Registrierung (Modi `open`/`code`/`closed`), Login/Logout mit serverseitiger Sitzung im `__Host-join_session`-Cookie (HttpOnly, SameSite=Lax, Secure in Produktion, Remember per `SESSION_REMEMBER_DAYS`), Argon2id/scrypt-Hashing, gleichförmige Login-Antworten, Drosselung pro IP und E-Mail mit Reservierung vor der Passwort-Ableitung und In-flight-Limit, CSRF-Schutz und Default-deny-Allowlist, Passwortwechsel beendet andere Sitzungen, Stärke-Hinweis ohne Fremddienst; Frontend erkennt den Servermodus per `/api/auth/config` und zeigt ursachengerechte Fehler samt 429-Sperre (AUTH-07 bis AUTH-13, AUTH-15). Offen: manuelle NVDA- und Deploy-Cookie-Prüfung (`10-HUMAN-UAT.md`); AUTH-14 folgt in Phase 11.

Phase 11 (REST-API, HttpRepository und Moduswechsel) abgeschlossen am 2026-12-29: REST-Routen unter `/api` führen je Request das unveränderte `Repository` über `PgEngine` aus (Lesen nackt, Schreiben als `{ data, events }`, Fehler über das geteilte `src/data/wire.js`), `HttpRepository` ersetzt im Servermodus die IndexedDB-Engine und die Contract-Suite läuft auch über HTTP grün; Verschieben mit Versionsprüfung und serverseitiger Position, bei Konflikt Rollback samt Ansage; Server-Undo per `undo_log`/`undo_blobs` (24 h, einmalig einlösbar); Bildanhänge mit Magic-Byte- und Größenprüfung, Auslieferung nur mit Sitzung und `private, no-store`; genau ein Modus pro Seitenstart ohne Rückfall (Gast nie `/api`, Konto nie IndexedDB); bei Sitzungsablauf Login mit Hinweis, Rückkehr per `safeNext` und Entwurfserhalt für Task- und Kontakt-Dialog (SYNC-01, SYNC-03, SYNC-07, SYNC-08, SYNC-09, AUTH-14). Einschränkung des Entwurfserhalts auf Task- und Kontakt-Dialog per Override angenommen (Bestätigung in MORNING-CHECKS offen). Offen: manuelle Prüfungen zu Bediengefühl, Screenreader, echtem Netzabbruch und keepalive-Löschen in Firefox/Safari (`11-HUMAN-UAT.md`).

Phase 12 (Sync, Konflikte und Fehler-UX) abgeschlossen am 2026-12-29: `GET /api/changes` liefert fremde Änderungen ab einem Cursor (Echo-Filter je Instanz, Reset-Regeln, Poll ohne Sitzungsverlängerung), ein DOM-freier Poller fragt alle 5 s (±1 s) ab, pausiert im verborgenen Tab und holt bei Rückkehr, Fokus und `online` sofort nach; Board, Kontakte und Übersicht übernehmen fremde Änderungen erst, wenn weder Drag, offener Dialog noch Texteingabe laufen, mit 2 s Hervorhebung (reduced-motion- und Forced-Colors-konform) und höchstens einer höflichen Sammelansage je 15 s; alle Updates verlangen eine `version`, ein Konflikt zeigt in Aufgaben-, Kontakt-, Labels- und Spalten-Dialog einen sticky Hinweis mit „Neu laden“ und „Erneut anwenden“, die Eingabe bleibt bis zur bewussten Wahl; Offline, Timeout und 5xx erscheinen als angesagtes Banner mit „Jetzt aktualisieren“, die automatische Aktualisierung ist im Popover und in den Einstellungen abschaltbar (`join.autoRefresh`, WCAG 2.2.2); dazu Busy-Guard gegen Doppel-Submit, Toasts im obersten Dialog und gestylter Boot-Fehler (SYNC-02, SYNC-04, SYNC-05, SYNC-06). Code-Review in drei Iterationen behoben, Verifikation 5/5 mit `human_needed`, UI-Review 18/24 (Blocker: Konflikt-Hinweis und Dialogfuß verdecken mobil die Felder, Kandidat Phase 13). Bewusste Abweichung: Kontakt-Löschen sendet noch keine `version` (Behebung empfohlen in Phase 13). Offen: Screenreader-, Tastatur-, Sicht- und Zwei-Browser-Prüfungen (`12-HUMAN-UAT.md`).

Phase 13 (Konto, Team-Identität und Datenhoheit) abgeschlossen am 2026-12-29: Bei der Registrierung legt der Server in derselben Transaktion einen eigenen, mit dem Konto verknüpften Kontakt an (zuweisbar, Initialen-Avatar, Namensabgleich bei Umbenennung, keine automatische Übernahme gleicher E-Mail); verknüpfte Kontakte sind gegen Löschen geschützt (`CONTACT_LINKED`) und überall als „Du“ bzw. Teammitglied erkennbar. `/settings` „Daten“ bietet im Servermodus Export als `join-export` v1 (inkl. Anhängen, Roundtrip) und Import nur als Hinzufügen mit Vorschau, ausdrücklicher Bestätigung, neuen IDs, Spalten-/Label-Zusammenführung per Name, alles oder nichts und Idempotenz (`POST /api/import`, Upload-Grenzen mit eigenen Meldungen); „Ersetzen“ und „Alle Daten löschen“ sind im Servermodus weder im DOM noch als Route vorhanden. Konto löschen verlangt das Passwort, erklärt die Folgen vorher und entfernt Sitzungen, Konto und eigenen Kontakt, löst Zuweisungen und lässt gemeinsame Tasks ohne Urheber. Kontakt-Löschen sendet jetzt eine `version` mit Konfliktdialog; Dialog-Hinweise verschieben das Layout nicht mehr, mobile Dialoge haben einen statischen Hinweis und kompakten Fuß (Blocker aus 12-UI-REVIEW behoben). Datenschutzerklärung und Hilfe (DE/EN) beschreiben die Team-Version mit Server (ACC-01 bis ACC-06). Code-Review in drei Iterationen behoben, Verifikation 6/6 mit `human_needed`, UI-Review 19/24 (2 Blocker: Fehlerboxen im Konto-löschen- und Import-Dialog mobil unter dem Fuß, Pflichtumfang Phase 14). Offen für Phase 14: ACC-07 als Ganzes, JS-Budget der Kontaktseite (47 B Reserve), Wackeltest `auth-server.spec.js:210`. Offen: Screenreader-, Mobil-, Sicht-, Zwei-Nutzer- und juristische Prüfungen (`13-HUMAN-UAT.md`).

Phase 14 (Härtung und Abnahme) abgeschlossen am 2026-12-30: ACC-07 ist über alle neuen Oberflächen belegt. Registrierungs-Code, Konto, Konflikt- und Fehlermeldungen sowie Import-Vorschau sind DE/EN vollständig übersetzt (Schlüsselgleichheit per Test), in beiden Themes kontrastgeprüft (734 AA-Paare) und in axe-Scans aller Seiten und Dialoge ohne Verstoß. Die Fehlerboxen im Konto-löschen- und Import-Dialog bleiben mobil sichtbar (Blocker aus 13-UI-REVIEW behoben), Ansagen landen zentral im obersten Dialog, der Wackeltest ist ursächlich behoben, Budgets und Log-Audit sind nachgewiesen und die Hosting-Doku ergänzt. Das Review fand in zwei Iterationen 3 Warnungen, alle behoben (Feed-Reset am Boden, Migration 0011 zum Nachziehen von Kontonamen, Kopfzeile nach Umbenennen). Endstand: Unit 790, Server 487, statische E2E 596, Server-E2E 369, alle grün. Verifikation 5/5 mit `human_needed`. UI-Review 19/24 mit 2 Blockern (Reflow bei 320 px durch lange Datei- und Labelnamen), die bewusst für den nächsten Milestone offen bleiben. Offen sind außerdem die Handprüfungen in `14-HUMAN-UAT.md`.

## Current Milestone: v2.0 Backend – gemeinsames Board

**Goal:** Ein Node-Backend (Hono) mit PostgreSQL und echter Anmeldung ersetzt für angemeldete Nutzer die lokale IndexedDB, sodass ein Team gemeinsam an einem Board arbeitet.

**Target features:**
- REST-API mit Hono und PostgreSQL; `HttpRepository` ersetzt die IndexedDB-Engine über dasselbe Repository-Interface, Contract-Suite läuft auch gegen den Server, SQL-Migrationen als nummerierte Dateien
- Echte Anmeldung: offene Registrierung, Login/Logout mit HttpOnly-Session-Cookie, Passwort-Hashing mit Argon2/scrypt, Passwort im Konto ändern
- Gemeinsames Board für alle Nutzer, optimistisches Locking über Versionen (auch beim Verschieben), Abgleich per Hintergrund-Abfrage
- Gast-Zugang bleibt lokale Demo in IndexedDB; lokale Daten per Export/Import auf den Server übernehmbar

**Key context:** PostgreSQL lokal per Docker Compose (eigene Test-DB). Kein Passwort-Reset per Mail, kein Hosting/Deployment (API-04) und kein Aktivitätsprotokoll (API-05) in v2.0. Frontend bleibt ohne Laufzeit-Abhängigkeiten; DSGVO und WCAG 2.2 AA gelten weiter.

## Requirements

### Validated

- ✓ Neues Designsystem „Tiefsee“ (OKLCH-Tokens, `@layer`, Glas-Flächen, Komponenten, Dunkel/Hell) und neues Logo (J + Verlaufskachel); Richtung C aus drei vorgestellten Sketches gewählt — v1.0
- ✓ Dark Mode: folgt dem System, manuell umschaltbar, Speicherung erst nach aktiver Wahl — v1.0
- ✓ Zweisprachigkeit DE/EN (Standard Deutsch), umschaltbar, `lang` und `Intl`-Formate passen sich an — v1.0
- ✓ Vollständig responsive ab 320 px (Reflow, Zielgrößen ≥ 24 px) — v1.0 (manuelle Zoom-/Touch-Prüfung offen)
- ✓ Datenschicht (Repository/API-Interface) mit IndexedDB-Implementierung, später 1:1 gegen die REST-API austauschbar — v1.0
- ✓ Auth-UI: Registrierung, Login, Gast-Zugang, Logout (lokal simuliert) — v1.0
- ✓ Kontakte: anlegen, bearbeiten, löschen mit Undo; alphabetisch gruppierte Liste mit Detailansicht und Initialen-Avatar — v1.0
- ✓ Tasks anlegen und bearbeiten: Titel, Beschreibung, Fälligkeit, Label, Priorität, Zuweisung, Subtasks, Bildanhänge (EXIF-frei) — v1.0
- ✓ Task-Detailansicht: Subtasks abhaken, Anhänge in einer Lightbox ansehen und herunterladen, bearbeiten, löschen, archivieren — v1.0
- ✓ Board mit Spalten (Standard: To do, In progress, Await feedback, Done), Drag & Drop mit Maus, Touch **und Tastatur** sowie Menü „Verschieben nach …“ — v1.0
- ✓ Summary/Dashboard mit Kennzahlen (gesamt, pro Spalte, dringend, erledigt, nächste Deadline, Begrüßung) — v1.0
- ✓ Erweiterung: Filter (Priorität, Person, Label, Fälligkeit) und Volltextsuche mit URL-Zustand — v1.0
- ✓ Erweiterung: Command Palette (Strg/Cmd+K) und abschaltbare Tastaturkürzel — v1.0
- ✓ Erweiterung: eigene Spalten (umbenennen, hinzufügen, sortieren, weiches WIP-Limit) und eigene Labels mit kontrastgeprüfter Farbpalette — v1.0
- ✓ Datenhoheit: Export/Import als JSON (`join-export` v1), Daten und Konto vollständig löschen — v1.0
- ✓ Rechtliches: Impressum, Datenschutzerklärung, Barrierefreiheitserklärung (BITV), Hilfe-Seite, je DE/EN statisch — v1.0 (Inhalte noch mit Platzhaltern, siehe Active)
- ✓ Qualität: keine Laufzeit-Abhängigkeiten, kein `innerHTML` für Nutzerdaten, axe ohne Verstöße, Lighthouse-Accessibility 100 — v1.0

### Active

<!-- Nachlauf aus v1.0 (vor Veröffentlichung) -->

- [ ] Rechtstexte: 42 Platzhalter (Betreiber, Rechtsgrundlagen, Aufsichtsbehörde, Schlichtungsstelle) ausfüllen und juristisch prüfen lassen (LEG-01/LEG-02)
- [ ] Manueller Screenreader-Test (NVDA + Firefox, VoiceOver + Safari) und Ergebnis in die Barrierefreiheitserklärung eintragen (LEG-02/LEG-04)
- [ ] Lighthouse-Performance ≥ 95 auf ruhigem Rechner nachweisen (QLT-01, gemessen 0,86–0,92)

<!-- v2.0 Backend – gemeinsames Board (Details in REQUIREMENTS.md) -->

- [x] REST-API mit Hono und PostgreSQL ersetzt den lokalen IndexedDB-Adapter für angemeldete Nutzer (API-01) — Validated in Phase 11: REST-API, HttpRepository und Moduswechsel (SYNC-01, SYNC-07, SYNC-08, SYNC-09)
- [x] Echte Authentifizierung mit HttpOnly-Session-Cookie und Passwort-Hashing per Argon2/scrypt (API-02) — Validated in Phase 10: Authentifizierung und Querschnitt-Schutz; AUTH-14 Sitzungsablauf validated in Phase 11
- [x] Mehrere Nutzer teilen sich das Board, optimistisches Locking über Versionen, Abgleich per Hintergrund-Abfrage (API-03) — Validated in Phase 12: Sync, Konflikte und Fehler-UX (SYNC-02, SYNC-04, SYNC-05, SYNC-06; Grundlage SYNC-03 aus Phase 11); Kontakt-Löschen mit `version` nachgezogen in Phase 13
- [x] Gast-Daten per Export/Import auf den Server übernehmbar, Team-Identität und Datenhoheit im Servermodus — Validated in Phase 13: Konto, Team-Identität und Datenhoheit (ACC-01, ACC-02, ACC-03, ACC-04, ACC-05, ACC-06)
- [x] Alle neuen Oberflächen von v2.0 DE/EN übersetzt, in beiden Themes kontrastgeprüft und axe-frei (ACC-07) — Validated in Phase 14: Härtung und Abnahme

<!-- Spätere Milestones -->

- [ ] Hosting auf einem EU/DE-Server mit Deployment-Doku, Passwort-Reset per Mail (API-04)
- [ ] Aktivitätsprotokoll pro Task (API-05)
- [ ] v3: MCP-Server, über den KIs Tasks lesen, anlegen, verschieben und kommentieren (über die REST-API) (MCP-01)
- [ ] v3: native Mobile App (voraussichtlich Capacitor) bzw. PWA mit Offline-Fähigkeit (APP-01, APP-02)

### Out of Scope

- Mehrere Boards/Projekte, Rollen und Einladungen — Zielgruppe sind kleine Teams mit einem gemeinsamen Board
- Echtzeit-Kollaboration (WebSockets), Kommentare, Benachrichtigungen — erst mit Backend sinnvoll, frühestens v2
- Swimlanes, Gantt, Sprints — Overkill für kleine Teams
- Harte WIP-Limits — weiche Warnung hat sich in v1.0 bewährt
- Freie Farbwahl für Labels — Kontrast nicht garantierbar, kuratierte Palette bleibt
- Cookie-Banner — ohne nicht notwendigen Speicher nicht nötig (§ 25 Abs. 2 TDDDG)
- Frontend-Frameworks (React, Vue usw.) und Tailwind — Performance und minimale Abhängigkeiten haben Vorrang; v1.0 hat gezeigt, dass natives CSS und Vanilla JS reichen
- Externe CDNs, Google Fonts, Tracking und Analytics — DSGVO (keine Datenübertragung an Dritte)

## Context

- **Stand nach v1.0:** ca. 26 000 Zeilen ohne Planung (JS 15 534, MJS 5 449, CSS 3 556, HTML 1 508); `src/` 9 852 Zeilen, `test/` 10 273 Zeilen. 16 HTML-Seiten (App-Seiten plus statische Rechts- und Hilfeseiten DE/EN). 502 Unit-Tests (`node:test`) und 158 gezielte E2E-Tests (Playwright, Edge) grün.
- **Tech-Stack:** Vanilla HTML, natives CSS (`@layer`, OKLCH, `light-dark()`, Container Queries), Vanilla ES-Module mit JSDoc, IndexedDB über eigenen Wrapper, Manrope selbst gehostet, Lucide-SVG-Sprite, eigener Dev-Server `scripts/serve.mjs`. Dev-Abhängigkeiten: Playwright, axe-core, ESLint, Lighthouse, esbuild (nur Release-Build).
- **Bekannte Schulden:** 84 Tech-Debt-Punkte laut Audit (35 davon Info-Befunde), Nyquist-Validierung der Phasen 3, 4, 6, 7 nicht finalisiert, Standard-E2E nur in Edge, Dashboard-Kachel „Dringend“ vs. Erledigt-Spalte offen (WR-06b). Details: `.planning/milestones/v1.0-MILESTONE-AUDIT.md`.
- **Altes Projekt:** `D:\Developer Akademie\IHK Zertifikat\Join`: Vanilla HTML/CSS/JS (~4.000 Zeilen JS in 17 Dateien), Firebase Realtime DB via REST. Altes Design: Navy-Sidebar `#2A3647`, Akzent `#29ABE2`, Logo „J“ mit Quadrat.
- **Alte Konventionen:** JSDoc, Funktionen ≤ 14 Zeilen (IHK-Richtwert), CSS pro Feature. Als Orientierung sinnvoll, nicht bindend.
- **Später:** Die REST-API ersetzt die lokale Datenschicht über dasselbe Repository-Interface (inklusive `delete()`-Snapshot und `restoreDeleted()`). Der MCP-Server nutzt dieselbe API.
- **Nutzer:** kleine Teams, ein gemeinsames Board. Der Gast-Zugang bleibt für Demos.

## Constraints

- **Tech-Stack**: Vanilla HTML, modernes natives CSS (Custom Properties, Nesting, Container Queries, `:has()`), Vanilla JS (ES-Module). Keine Laufzeit-Abhängigkeiten, Build-Tooling nur wenn unvermeidbar. Grund: maximale Performance und Effizienz.
- **Performance**: minimales JS/CSS-Gewicht, kein Framework, Lighthouse-Performance ~100, schnelle Interaktionen (INP < 200 ms).
- **Barrierefreiheit**: WCAG 2.2 AA bzw. BITV 2.0 verpflichtend: Kontraste, Fokus sichtbar und nicht verdeckt, Tastaturbedienung inklusive Drag-Alternative (2.5.7), Zielgrößen ≥ 24 px (2.5.8), Screenreader-Ansagen, `prefers-reduced-motion`.
- **Datenschutz**: DSGVO. Fonts und Assets selbst gehostet, keine Drittanbieter-Requests, keine Cookies ohne Notwendigkeit, Datensparsamkeit, später Hosting in der EU/DE.
- **Hosting**: später selbst gehostet auf einem EU/DE-Server (z. B. Hetzner, netcup). Header-Vorgaben in `docs/hosting-headers.md`.
- **i18n**: DE (Standard) und EN, schlanke eigene Lösung ohne Bibliothek.
- **Zielbrowser**: Chrome/Edge ≥ 123, Firefox ≥ 125, Safari macOS/iOS ≥ 18.3 (Baseline Widely plus Popover API; Anchor Positioning, `closedby`, Invoker Commands werden nicht vorausgesetzt). Quelle: Phase-1-Research, webstatus.dev 2026-12-22.
- **URLs**: saubere Pfade ohne `.html` und ohne Hash (`/board`, `/contacts`); Deep-Links per Query-Parameter.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Natives CSS statt Tailwind | Keine Abhängigkeit, kein Build, moderne CSS-Features reichen | ✓ Good — `@layer`, OKLCH und `light-dark()` haben das ganze Designsystem getragen |
| Frontend zuerst, lokale Datenschicht hinter einem API-Interface | Frontend voll nutzbar; Backend später ohne UI-Umbau einsteckbar | ✓ Good — umgesetzt mit IndexedDB statt LocalStorage, Contract-Suite sichert den späteren HttpRepository-Tausch |
| DE + EN umschaltbar | Zielgruppe DE, Original auf EN | ✓ Good — Schlüsselgleichheit per Test gesichert |
| Backend: Node.js mit Hono + PostgreSQL (Docker Compose lokal) | Ein JS-Stack, MCP-SDK in JS/TS erstklassig; Hono statt node:http (Nutzerwahl 2026-12-24) | — Pending (v2.0) |
| v2.0: offene Registrierung, ein gemeinsames Board, Gast bleibt lokale Demo, Abgleich per Polling | Nutzerwahl 2026-12-24; einfach und robust, wie im alten Join | — Pending (v2.0) |
| Designrichtung C „Tiefsee“ (Sketch 001): Navy/Cyan-Evolution, Dark-first, Glas, Verlaufs-Logo „J + Kachel“ | Vom Nutzer gewählt; vertraut zur alten Marke, aber modern | ✓ Good — Glas brauchte ein zweistufiges Kontrast-Gate und forced-colors-Fallbacks |
| Schrift: Manrope Variable, selbst gehostet (WOFF2, OFL) | DSGVO, Variable Font, gute Lesbarkeit | ✓ Good — CLS = 0 beim Font-Swap |
| Standardsprache DE ohne navigator.language-Ableitung; Theme ohne Wahl = System, Design dark-first | Auto-Mode-Entscheidung des Orchestrators | ✓ Good |
| Erweiterungen: Dark Mode, Filter/Suche, eigene Spalten/Labels, Command Palette | Moderner Kanban-Standard | ✓ Good — alle in v1.0 geliefert |
| Saubere URLs ohne `.html`/Hash, MPA statt Hash-Router | Nutzervorgabe 2026-12-22; teilbar, robust für Screenreader | ✓ Good — Prod braucht `try_files $uri $uri.html` |
| Repository async und intent-basiert mit UUIDs, Fractional Index und Versionen | REST-förmig, Verschieben ohne Neunummerierung | ✓ Good |
| `delete()` liefert Snapshot, `restoreDeleted()` für Undo; unbekannte IDs → `NOT_FOUND` | Undo über alle Entitäten inklusive Anhänge und Zuweisungen | ⚠️ Revisit — muss vom HttpRepository in v2 nachgebildet werden |
| Lokale Auth-Simulation mit PBKDF2 (600 000) und Gast-Seed | Realistische UI ohne Backend | — Pending — wird in v2 durch echte Sessions ersetzt |
| Exportformat `join-export` v1 ohne Konto-Identität | Datensparsamkeit, Import in beliebiges Konto | ✓ Good — Roundtrip identisch belegt |
| Verschieben mit optimistischem Update, View Transition und Rollback | Schnelle Interaktion, sichtbare Fehlerbehandlung | ✓ Good — `moveTask` ohne Version (Last-Write-Wins) ⚠️ Revisit in v2 |
| esbuild nur als optionaler Release-Build | Byte-Budget und Perf-Ziel, Dev bleibt build-frei | ⚠️ Revisit — Perf-Ziel ≥ 95 noch nicht bestätigt |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd:complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-12-30 — Phase 14 Härtung und Abnahme abgeschlossen, alle Phasen von v2.0 erledigt*
