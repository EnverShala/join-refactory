# Join (Refactoring 2026)

## What This Is

Join ist ein Kanban-basierter Task-Manager für kleine Teams: Aufgaben anlegen, priorisieren, Kontakten zuweisen und auf einem Board visuell durch die Spalten bewegen. Dieses Projekt ist ein vollständiges Refactoring des ursprünglichen Join (Developer Akademie, IHK-Zertifikat). Die Inhalte und Funktionen bleiben, das Design (inklusive Logo) wird komplett neu und modern gestaltet und um zeitgemäße Kanban-Features erweitert. Leichtgewichtig, barrierefrei, DSGVO-konform.

## Core Value

Ein extrem schnelles, barrierefreies Kanban-Board (WCAG 2.2 AA / BITV), auf dem ein Team Aufgaben zuverlässig anlegen, verschieben und verfolgen kann, ohne Framework-Ballast.

## Requirements

### Validated

- [x] Datenschicht (Repository/API-Interface) mit IndexedDB-Implementierung, später 1:1 gegen die REST-API austauschbar — Validated in Phase 2: Domain & Datenschicht
- [x] Auth-UI: Registrierung, Login, Gast-Zugang, Logout (vorerst lokal simuliert) — Validated in Phase 3: Shell, Auth & Kontakte
- [x] Kontakte: anlegen, bearbeiten, löschen; alphabetisch gruppierte Liste mit Detailansicht und Initialen-Avatar — Validated in Phase 3: Shell, Auth & Kontakte
- [x] Tasks anlegen und bearbeiten: Titel, Beschreibung, Fälligkeit, Kategorie/Label, Priorität (Urgent/Medium/Low), Zuweisung an Kontakte, Subtasks, Bildanhänge — Validated in Phase 4: Board, Tasks & Detail
- [x] Task-Detailansicht: Subtasks abhaken, Anhänge in einer Lightbox ansehen und herunterladen, bearbeiten, löschen — Validated in Phase 4: Board, Tasks & Detail
- [x] Board mit Spalten (Standard: To do, In progress, Await feedback, Done), Drag & Drop mit Maus, Touch **und Tastatur** — Validated in Phase 5: Drag & Drop und Tastatur-Verschieben
- [x] Summary/Dashboard mit Kennzahlen (offene, dringende, erledigte Tasks, nächste Deadline, Begrüßung) — Validated in Phase 6: Übersicht & Erweiterungen
- [x] Erweiterung: Filter (Priorität, Person, Label, Fälligkeit) und Volltextsuche — Validated in Phase 6: Übersicht & Erweiterungen
- [x] Erweiterung: Command Palette (Ctrl/Cmd+K) und Tastaturkürzel — Validated in Phase 6: Übersicht & Erweiterungen
- [x] Erweiterung: eigene Spalten (umbenennen, hinzufügen, sortieren) und eigene Labels/Kategorien mit Farben — Validated in Phase 6: Übersicht & Erweiterungen
- [x] Rechtliches: Impressum, Datenschutzerklärung, Barrierefreiheitserklärung (BITV), Hilfe-Seite — Validated in Phase 7: Rechtliches, Datenhoheit & Härtung

### Active

<!-- Milestone v1 = Frontend komplett (mit LocalStorage-Datenschicht). -->

- [ ] Neues, modernes Designsystem (Tokens, Komponenten, Light/Dark) und ein neues Logo. Der Nutzer wählt aus 2–3 vorgestellten Designrichtungen
- [ ] Erweiterung: Dark Mode (folgt dem System, manuell umschaltbar)
- [ ] Zweisprachigkeit DE/EN (Standard Deutsch), umschaltbar
- [ ] Vollständig responsive (Mobile, Tablet, Desktop)

### Out of Scope (für Milestone v1)

- Backend (Node.js + PostgreSQL, echte Auth) — Milestone v2, kommt nach dem fertigen Frontend
- MCP-Server für KI-Anbindung — Milestone v3
- Native Mobile App — Milestone v3+ (Technologie wird später entschieden)
- Mehrere Boards/Projekte, Rollen und Einladungen — Zielgruppe sind kleine Teams mit einem gemeinsamen Board
- Echtzeit-Kollaboration (WebSockets) — erst mit Backend sinnvoll
- Frontend-Frameworks (React, Vue usw.) und Tailwind — Performance und minimale Abhängigkeiten haben Vorrang
- Externe CDNs, Google Fonts, Tracking und Analytics — DSGVO (keine Datenübertragung an Dritte)

## Context

- **Altes Projekt:** `D:\Developer Akademie\IHK Zertifikat\Join`: Vanilla HTML/CSS/JS (~4.000 Zeilen JS in 17 Dateien), Firebase Realtime DB via REST, Seiten: login, signup, summary, task (Add Task), board, contacts, help, legalNotice, privacy. Altes Design: Navy-Sidebar `#2A3647`, Akzent `#29ABE2`, Logo „J“ mit Quadrat. Optik wirkt veraltet.
- **Alte Konventionen:** JSDoc, Funktionen ≤ 14 Zeilen (IHK-Richtwert), CSS pro Feature. Das ist als Code-Qualitätsorientierung sinnvoll, aber nicht bindend.
- **Später:** Die REST-API (Node.js minimal, z. B. `node:http` oder Hono) mit PostgreSQL ersetzt die lokale Datenschicht. Der MCP-Server nutzt dieselbe API, damit KIs Tasks lesen, anlegen und verschieben können.
- **Nutzer:** kleine Teams, ein gemeinsames Board. Der Gast-Zugang bleibt für Demos.

## Constraints

- **Tech-Stack**: Vanilla HTML, modernes natives CSS (Custom Properties, Nesting, Container Queries, `:has()`), Vanilla JS (ES-Module). Keine Laufzeit-Abhängigkeiten, Build-Tooling nur wenn unvermeidbar. Grund: maximale Performance und Effizienz.
- **Performance**: minimales JS/CSS-Gewicht, kein Framework, Lighthouse-Performance ~100, schnelle Interaktionen (INP < 200 ms).
- **Barrierefreiheit**: WCAG 2.2 AA bzw. BITV 2.0 verpflichtend: Kontraste, Fokus sichtbar und nicht verdeckt, Tastaturbedienung inklusive Drag-Alternative (2.5.7), Zielgrößen ≥ 24 px (2.5.8), Screenreader-Ansagen, `prefers-reduced-motion`.
- **Datenschutz**: DSGVO. Fonts und Assets selbst gehostet, keine Drittanbieter-Requests, keine Cookies ohne Notwendigkeit, Datensparsamkeit, später Hosting in der EU/DE.
- **Hosting**: später selbst gehostet auf einem EU/DE-Server (z. B. Hetzner, netcup).
- **i18n**: DE (Standard) und EN, schlanke eigene Lösung ohne Bibliothek.
- **Zielbrowser**: Chrome/Edge ≥ 123, Firefox ≥ 125, Safari macOS/iOS ≥ 18.3 (Baseline Widely plus Popover API; Anchor Positioning, `closedby`, Invoker Commands werden nicht vorausgesetzt). Quelle: Phase-1-Research, webstatus.dev 2026-12-22.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Natives CSS statt Tailwind | Keine Abhängigkeit, kein Build, moderne CSS-Features reichen | — Pending |
| Frontend zuerst, mit LocalStorage-Datenschicht hinter einem API-Interface | Frontend voll nutzbar; Backend später ohne UI-Umbau einsteckbar | — Pending |
| DE + EN umschaltbar | Zielgruppe DE, Original auf EN | — Pending |
| Backend später: Node.js minimal + PostgreSQL | Ein JS-Stack, MCP-SDK in JS/TS erstklassig | — Pending |
| Designrichtung C „Tiefsee“ (Sketch 001): Navy/Cyan-Evolution, Dark-first, Glas, Verlaufs-Logo „J + Kachel“ | Vom Nutzer gewählt; vertraut zur alten Marke, aber modern | — Pending |
| Schrift: Manrope Variable, selbst gehostet (WOFF2, OFL) | DSGVO, Variable Font, gute Lesbarkeit | — Pending |
| Standardsprache DE ohne navigator.language-Ableitung; Theme ohne Wahl = System, Design dark-first | Auto-Mode-Entscheidung des Orchestrators | — Pending |
| Erweiterungen: Dark Mode, Filter/Suche, eigene Spalten/Labels, Command Palette | Moderner Kanban-Standard | — Pending |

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
*Last updated: 2026-12-23 after Phase 7 (Rechtliches, Datenhoheit & Härtung)*
