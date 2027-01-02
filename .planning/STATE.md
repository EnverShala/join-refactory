---
gsd_state_version: 1.0
milestone: v2.0
milestone_name: Backend – gemeinsames Board
status: Awaiting next milestone
stopped_at: Milestone v2.0 abgeschlossen und archiviert (Tag v2.0)
last_updated: "2026-12-30T06:44:48.397Z"
last_activity: 2026-12-30 — Milestone v2.0 completed and archived
progress:
  total_phases: 7
  completed_phases: 7
  total_plans: 88
  completed_plans: 88
  percent: 100
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-30)

**Core value:** Ein extrem schnelles, barrierefreies Kanban-Board (WCAG 2.2 AA / BITV), auf dem ein Team Aufgaben zuverlässig anlegen, verschieben und verfolgen kann, ohne Framework-Ballast.
**Current focus:** Nächsten Milestone planen (`/gsd-new-milestone`)

## Current Position

Phase: Milestone v2.0 complete
Plan: —
Status: Awaiting next milestone
Last activity: 2027-01-02 - Completed quick task 270102-2on: Desktop-Layout linksbündig statt zentriert

## Performance Metrics

**Velocity:**

- Total plans completed: 150 (153 Tasks)
- Zeitraum: 2026-12-22 → 2026-12-23

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 1 | 12 | - | - |
| 2 | 6 | - | - |
| 3 | 9 | - | - |
| 4 | 7 | - | - |
| 5 | 7 | - | - |
| 6 | 9 | - | - |
| 7 | 12 | - | - |
| 08 | 6 | - | - |
| Phase 09 P04 | 15min | - tasks | - files |
| 9 | 4 | - | - |
| Phase 10 P01 | 25min | - tasks | - files |
| Phase 10 P02 | 20min | - tasks | - files |
| Phase 10 P03 | 25min | - tasks | - files |
| Phase 10 P04 | 30min | - tasks | - files |
| Phase 10 P05 | 70min | - tasks | - files |
| Phase 10 P06 | 60min | - tasks | - files |
| 12 | 13 | - | - |
| 13 | 16 | - | - |
| 14 | 22 | - | - |

## Accumulated Context

### Decisions

Vollständiges Entscheidungsprotokoll mit Ergebnis in `.planning/PROJECT.md` (Key Decisions); Milestone-Entscheidungen in `.planning/milestones/v2.0-ROADMAP.md` (Milestone Summary). Für den nächsten Milestone wichtig:

- Dieselbe Fachlogik läuft über IndexedDB, `PgEngine` und `HttpRepository`; neue Features zuerst im `Repository` und in der Contract-Suite
- Saubere URLs ohne `.html`/Hash; Prod-Server braucht `try_files $uri $uri.html` und die Header aus `docs/hosting-headers.md`
- Migrationen werden nie nachträglich geändert (Runner vergleicht Prüfsummen); Korrekturen als neue Datei (Beispiel 0011)
- Server-Undo existiert, die Oberfläche nutzt es nur für Kontakte (Audit TD-2, Entscheidung offen)

### Pending Todos

None yet.

### Blockers/Concerns

- Reflow-Blocker aus 14-UI-REVIEW (lange Datei- und Labelnamen bei 320 px, WCAG 1.4.10) vor einer öffentlichen Team-Version beheben
- Rechtstexte juristisch prüfen lassen (Team-Version mit Server, 7-Tage-Frist des Änderungsprotokolls, Aussage zu Sicherungen); Datenschutztext zu Undo-Kopien klären (TD-2)
- Screenreader-Verhalten (NVDA, VoiceOver), echtes Safari/iOS und Touch nur per Realtest klärbar
- Hosting (API-04) noch nicht umgesetzt: nginx/Caddy validieren, Backup-Wiederherstellung testen, Produktiv-Cookie unter HTTPS prüfen
- Lighthouse-Performance auf ruhigem Rechner nachmessen (QLT-01)

## Deferred Items

Items acknowledged and deferred at milestone close on 2026-12-30 (v2.0):

| Category | Item | Status |
|----------|------|--------|
| debug | knowledge-base | unknown (keine aktive Debug-Session, nur Wissensablage) |
| quick_task | 261222-ty6-fundament-nachbesserung-logo-gr-e-und-ko | missing (Status-Feld fehlt; laut Tabelle unten erledigt) |
| quick_task | 261223-gbw-board-feinschliff | missing (Status-Feld fehlt; laut Tabelle unten erledigt) |
| quick_task | 261223-lxn-board-nachbesserung | missing (Status-Feld fehlt; laut Tabelle unten erledigt) |
| quick_task | 261223-mk7-eingabe-feinschliff | missing (Status-Feld fehlt; laut Tabelle unten erledigt) |
| quick_task | 261223-n7y-glas-design-shell | missing (Status-Feld fehlt; laut Tabelle unten erledigt) |
| quick_task | 261223-p1c-glas-nachschliff | missing (Status-Feld fehlt; laut Tabelle unten erledigt) |
| quick_task | 261228-1to-e2e-suite-gruen-nach-phase-10 | missing (Status-Feld fehlt; laut Tabelle unten erledigt) |
| quick_task | 261228-ivr-offene-punkte-phase-10 | missing (Status-Feld fehlt; laut Tabelle unten erledigt) |
| quick_task | 261228-lhb-restpunkte-phase-10 | missing (Status-Feld fehlt; laut Tabelle unten erledigt) |
| quick_task | 261229-ku2-statischer-release-allinkl | missing (Status-Feld fehlt; laut Tabelle unten erledigt) |
| uat_gap | Phase 10: 10-HUMAN-UAT.md (3 offene Szenarien) | partial |
| uat_gap | Phase 11: 11-HUMAN-UAT.md (4 offene Szenarien) | partial |
| uat_gap | Phase 12: 12-HUMAN-UAT.md (5 offene Szenarien) | partial |
| uat_gap | Phase 13: 13-HUMAN-UAT.md (5 offene Szenarien) | partial |
| uat_gap | Phase 14: 14-HUMAN-UAT.md (7 offene Szenarien) | partial |
| verification_gap | Phase 10: 10-VERIFICATION.md | human_needed |
| verification_gap | Phase 11: 11-VERIFICATION.md | human_needed |
| verification_gap | Phase 12: 12-VERIFICATION.md | human_needed |
| verification_gap | Phase 13: 13-VERIFICATION.md | human_needed |
| verification_gap | Phase 14: 14-VERIFICATION.md | human_needed |

Die Handprüfungen und offenen Punkte sind in `.planning/MORNING-CHECKS.md` gesammelt. Die HUMAN-UAT-Dateien liegen nach dem Cleanup unter `.planning/milestones/v2.0-phases/`.

### Deferred at v1.0 close (2026-12-23)

| Category | Item | Status |
|----------|------|--------|
| uat_gap | Phase 02: 02-HUMAN-UAT.md (2 offene Szenarien) | partial |
| uat_gap | Phase 03: 03-HUMAN-UAT.md (5 offene Szenarien) | partial |
| uat_gap | Phase 04: 04-HUMAN-UAT.md (3 offene Szenarien) | partial |
| uat_gap | Phase 05: 05-HUMAN-UAT.md (3 offene Szenarien) | partial |
| uat_gap | Phase 06: 06-HUMAN-UAT.md (3 offene Szenarien) | partial |
| uat_gap | Phase 07: 07-HUMAN-UAT.md (3 offene Szenarien) | partial |
| verification_gap | Phase 01: 01-VERIFICATION.md | human_needed |
| verification_gap | Phase 02: 02-VERIFICATION.md | human_needed |
| verification_gap | Phase 03: 03-VERIFICATION.md | human_needed |
| verification_gap | Phase 04: 04-VERIFICATION.md | human_needed |
| verification_gap | Phase 05: 05-VERIFICATION.md | human_needed |
| verification_gap | Phase 06: 06-VERIFICATION.md | human_needed |
| verification_gap | Phase 07: 07-VERIFICATION.md | human_needed |
| quick_task | 261222-ty6-fundament-nachbesserung-logo-gr-e-und-ko | missing (Status-Feld fehlt; laut Tabelle unten erledigt) |
| quick_task | 261223-gbw-board-feinschliff | missing (Status-Feld fehlt; laut Tabelle unten erledigt) |
| quick_task | 261223-lxn-board-nachbesserung | missing (Status-Feld fehlt; laut Tabelle unten erledigt) |
| quick_task | 261223-mk7-eingabe-feinschliff | missing (Status-Feld fehlt; laut Tabelle unten erledigt) |
| quick_task | 261223-n7y-glas-design-shell | missing (Status-Feld fehlt; laut Tabelle unten erledigt) |
| quick_task | 261223-p1c-glas-nachschliff | missing (Status-Feld fehlt; laut Tabelle unten erledigt) |

Die manuellen Prüfungen dazu sind in `.planning/MORNING-CHECKS.md` gesammelt (bleibt bestehen). Quick-Tasks bleiben in `.planning/quick/`.

### Quick Tasks Completed

| # | Description | Date | Commit | Status | Directory |
|---|-------------|------|--------|--------|-----------|
| 261222-ty6 | Fundament-Nachbesserung: Logo-Größe und Kontrast Doppel-Overlays | 2026-12-22 | dafea93 |  | [261222-ty6-fundament-nachbesserung-logo-gr-e-und-ko](./quick/261222-ty6-fundament-nachbesserung-logo-gr-e-und-ko/) |
| 261223-gbw | Board-Feinschliff: Spaltenköpfe, Avatar-Stapel, Board-Steuerung | 2026-12-23 | 3e65b64 |  | [261223-gbw-board-feinschliff](./quick/261223-gbw-board-feinschliff/) |
| 261223-lxn | Board-Nachbesserung: Spaltentitel umbrechen, Haken statt Erledigt-Chip | 2026-12-23 | 0eb4cd5 |  | [261223-lxn-board-nachbesserung](./quick/261223-lxn-board-nachbesserung/) |
| 261223-mk7 | Eingabe-Feinschliff: Eingabefilter Telefon/WIP, Feldregeln, Task-Dialog-Hinweise, Auth-Footer, Gastmodus mobil | 2026-12-23 | f0bde0f |  | [261223-mk7-eingabe-feinschliff](./quick/261223-mk7-eingabe-feinschliff/) |
| 261223-n7y | Glas-Design: schwebende Sidebar, Top-Bar, Bottom-Nav, Hintergrund-Farbflächen | 2026-12-23 | dc212f2 |  | [261223-n7y-glas-design-shell](./quick/261223-n7y-glas-design-shell/) |
| 261223-p1c | Glas-Nachschliff: Board-Toolbar als Glasfläche, Nutzername mobil ausgeblendet | 2026-12-23 | 17a1ac7 |  | [261223-p1c-glas-nachschliff](./quick/261223-p1c-glas-nachschliff/) |
| 261228-1to | E2E-Suite grün nach Phase 10: Auth-Karte eindeutig, Probe-404 ausgenommen, Interaktion erst nach Boot | 2026-12-28 | c7a206d |  | [261228-1to-e2e-suite-gruen-nach-phase-10](./quick/261228-1to-e2e-suite-gruen-nach-phase-10/) |
| 261228-ivr | Offene Punkte Phase 10: Login-429-Sperre und Passwort leeren, Cookie-/Ansage-Tests, Export-Test gehärtet | 2026-12-28 | d310e2c |  | [261228-ivr-offene-punkte-phase-10](./quick/261228-ivr-offene-punkte-phase-10/) |
| 261228-lhb | Restpunkte Phase 10: Worker-Default 2 (PW_WORKERS), settled() wartet auf Neurendern | 2026-12-28 | 05f403c |  | [261228-lhb-restpunkte-phase-10](./quick/261228-lhb-restpunkte-phase-10/) |
| 261229-ku2 | Statischer Release für All-Inkl: build-release.mjs + .htaccess (CSP, HSTS, Clean-URLs, /api-404), Rechtstexte ausgefüllt, Deploy-Doku | 2026-12-29 | 72bcc47 |  | [261229-ku2-statischer-release-allinkl](./quick/261229-ku2-statischer-release-allinkl/) |
| 261230-vz8 | GitHub-Actions-Pipeline: Tests (fast mit Postgres, E2E, Server-E2E, Perf nicht blockierend) und FTPS-Deploy per lftp nach join.enver-shala.de mit Verifikation und Live-Smoke | 2026-12-30 | e754f9f |  | [261230-vz8-github-actions-ci-und-deploy-nach-all-in](./quick/261230-vz8-github-actions-ci-und-deploy-nach-all-in/) |
| 261230-wa5 | UI-Feinschliff nach Nutzer-Feedback: kein h1-Fokus beim Seitenstart (initNavFocus entfernt, randloser Fokus für nicht interaktive Sprungziele), Schließen-X in Kontakt- und Spalten-Dialogen, Hover-/Cursor-/Fokus-Audit inkl. Kalender-Icon, Reflow-Blocker aus UI-Review 14 behoben | 2026-12-31 | 6e22438 | Needs Review | [261230-wa5-ui-feinschliff-fokus-hover-reflow](./quick/261230-wa5-ui-feinschliff-fokus-hover-reflow/) |
| 261231-2bj | Flaky E2E-Test safeNext stabilisiert: ein Test pro next-Wert statt Schleife mit Storage-Löschen während laufendem Boot (Guard-Redirect konkurrierte mit page.goto), kein App-Bug | 2026-12-31 | 12e0130 |  | [261231-2bj-flaky-e2e-test-safenext-stabilisieren](./quick/261231-2bj-flaky-e2e-test-safenext-stabilisieren/) |
| 261231-d7c | Mobile-Feinschliff nach iPhone-Feedback: Bottom-Nav-Highlight füllt ganze Zelle (minmax(0,1fr), gestreckte Zellen), Befehlspalette per Backdrop-Tap und X-Knopf schließbar (iOS: modales dialog ohne Light-Dismiss, kein Esc), Board-Toolbar ≤860px/≤600px Höhe nicht sticky, Fußzeile mobil 13px einzeilig | 2026-12-31 | ed22f38 | Needs Review | [261231-d7c-mobile-feinschliff-nach-iphone-feedback-](./quick/261231-d7c-mobile-feinschliff-nach-iphone-feedback-/) |
| 261231-fn7 | Mobile-Nachbesserung nach erneutem iPhone-Feedback: Bottom-Nav-Inhalt je Zelle vertikal zentriert, zentrales Light-Dismiss für alle modalen Dialoge (touchend mit 10-px-Schwelle, kein Durchklicken, Verwerfen-Nachfrage wie X), Board mobil bis „Spalte hinzufügen“ wischbar (Snap-Punkt), CI installiert WebKit | 2026-12-31 | 535e6e6 | Needs Review | [261231-fn7-mobile-nachbesserung-iphone-bottom-nav-z](./quick/261231-fn7-mobile-nachbesserung-iphone-bottom-nav-z/) |
| 261231-l5w | Design-Paket Mobil (10 Ideen): Dashboard ohne Doppelzahlen im 2×2-Raster, Fortschrittsbalken, „Als Nächstes fällig“ (3 Einträge, Deep-Link), Board-Sprungleiste mit aria-current beim Wischen, kompakte Karten (Einstellung Dichte), Überfällig mit Icon+sr-Text, Erfolgs-Puls in Erledigt, ruhiger Header per Verlauf, Leerzustände mit Sprite-Illustration und Handlung | 2026-12-31 | 1bb52b3 | Needs Review | [261231-l5w-design-paket-mobil-dashboard-board-tabs](./quick/261231-l5w-design-paket-mobil-dashboard-board-tabs/) |
| 270101-kiq | Design-Paket 2 (Mobil/iPhone-Feeling + lebendigere Karten): Manifest standalone + Home-Bildschirm-Tags, theme-color hell/dunkel, viewport-fit=cover mit Safe-Area-Tokens (auch Login/Registrierung), Milchglas Header/Bottom-Nav mit AA-sicherer Deckkraft und deckenden Fallbacks, Cross-document View Transition (Opt-in-Fix per Script-Reihenfolge), Prioritätskante, überlappender Avatar-Stapel mit Intl.ListFormat-Namen, Fortschrittsring, Anheben beim Ziehen mit getönter Zielspalte, Begrüßung ohne Namen + Satz zu heute fälligen Aufgaben, CSS-Skeletons an aria-busy; kein Service Worker, Akzentfarbe ausgelassen | 2027-01-01 | c958608 | Needs Review | [270101-kiq-design-paket-2-mobil-iphone-feeling-lebe](./quick/270101-kiq-design-paket-2-mobil-iphone-feeling-lebe/) |
| 270101-qwk | Aurora-Hintergrund auf der Übersicht: aria-hidden Deko-Element nur in dashboard.html mit drei weichen radialen Lichtflecken (Tokens --aurora-a/-b, light-dark), 4 s Drift nur transform/opacity mit Stillstand, reduced motion statisch, forced-colors und prefers-contrast: more aus; Kontrast-Gate um Aurora-Stapel je Fleck erweitert (1678 Prüfungen AA); kein JS, CSS-Budget ohne Anhebung (Reserve 17 B) | 2027-01-01 | db00fdb | Needs Review | [270101-qwk-aurora-hintergrund-uebersicht](./quick/270101-qwk-aurora-hintergrund-uebersicht/) |
| 270101-rt8 | Paket Glanz, native Magic-UI-Effekte ohne Abhängigkeiten, vier Pläne plus Gap-Fix: (9) Aurora auf der Übersicht klar sichtbar (je Theme eigene Fleckhelligkeit, 5 s Drift, ersetzt dort die html-Blobs, Screenshots 390/1440 hell/dunkel); (1) Border Beam an Login/Registrierung; (2) Shimmer unter dem Text an fünf Hauptknöpfen; (6) Theme-Welle per View Transition mit Feature-Detect; (3) Number Ticker mit SR-Endwert; (4) Spotlight nur bei feiner Maus; (5) Blur Fade auf Blattelementen; (7) Ripple bei Touch/Stift; (8) Konfetti lazy plus Live-Region-Ansage. Alles über fxOk() bei reduced motion, forced-colors und Kontrast aus. Kontrast-Gate 1706 AA, nicht gelockert; Budget zählt jetzt modulepreload; E-27 bis E-45 | 2027-01-01 | b7a8405 | Needs Review | [270101-rt8-paket-glanz-native-magic-ui-effekte](./quick/270101-rt8-paket-glanz-native-magic-ui-effekte/) |
| 270102-1op | Header-Auto-Hide auf dem Smartphone (bis 860 px): 10 px runter blendet per transform aus, 4 px hoch blendet ein, oben immer sichtbar; Fokus im Header/Skip-Link und offenes Header-Popover halten ihn sichtbar; scroll-padding folgt data-head (2.4.11), Fokus-Scroll friert Zustand kurz ein; reduced motion ohne Gleiten; Modul lazy, kein Budget angehoben (Kommentare gekürzt); E-46 | 2027-01-02 | d270290 |  | [270102-1op-header-auto-hide-beim-scrollen-auf-smart](./quick/270102-1op-header-auto-hide-beim-scrollen-auf-smart/) |
| 270102-2on | Desktop-Layout linksbündig statt zentriert (nur App-Shell ab Desktop, Auth/Mobil unverändert): gemeinsames Token --page-inset (32 px) für Seiteninhalt und Header-Kante, Board volle Breite, Übersicht/Kontakte linksbündig mit 1200 px Maximalbreite, Hilfe/Rechtstexte linksbündig mit 72ch; neuer E2E in layout.spec; CSS-Budget nicht angehoben | 2027-01-02 | 43ab0b0 |  | [270102-2on-desktop-layout-linksbuendig-statt-zentri](./quick/270102-2on-desktop-layout-linksbuendig-statt-zentri/) |

## Session Continuity

Last session: 2026-12-30
Stopped at: Milestone v2.0 abgeschlossen, archiviert und lokal getaggt (v2.0, nicht gepusht)
Resume file: .planning/MORNING-CHECKS.md

## Operator Next Steps

- `.planning/MORNING-CHECKS.md` abarbeiten (Reflow-Blocker, TD-2, Handprüfungen)
- Nächsten Milestone starten: `/gsd-new-milestone`
| 2027-01-02 | fast | Footer-Links auf dem Desktop bündig zur Inhaltskante | ✅ |
