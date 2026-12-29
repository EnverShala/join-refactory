---
gsd_state_version: 1.0
milestone: v2.0
milestone_name: Backend – gemeinsames Board
status: planning
stopped_at: Phase 13 context gathered
last_updated: "2026-12-29T14:54:52.608Z"
last_activity: "2026-12-29 - Completed quick task 261229-ku2: Statischer Release für All-Inkl (join.enver-shala.de)"
progress:
  total_phases: 7
  completed_phases: 5
  total_plans: 50
  completed_plans: 50
  percent: 71
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-29)

**Core value:** Ein extrem schnelles, barrierefreies Kanban-Board (WCAG 2.2 AA / BITV), auf dem ein Team Aufgaben zuverlässig anlegen, verschieben und verfolgen kann, ohne Framework-Ballast.
**Current focus:** Phase 13 — konto, team identität und datenhoheit

## Current Position

Phase: 13
Plan: Not started
Status: Ready to plan
Last activity: 2026-12-29 - Completed quick task 261229-ku2: Statischer Release für All-Inkl (join.enver-shala.de)

Progress: [██████████] 100%

## Performance Metrics

**Velocity:**

- Total plans completed: 112 (153 Tasks)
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

## Accumulated Context

### Decisions

Vollständiges Entscheidungsprotokoll mit Ergebnis in `.planning/PROJECT.md` (Key Decisions). Für v2 wichtig:

- Repository-Interface (inklusive `delete()`-Snapshot und `restoreDeleted()`) muss vom HttpRepository 1:1 nachgebildet werden
- `moveTask` arbeitet ohne Version (Last-Write-Wins); mit mehreren Nutzern optimistisches Locking nachziehen
- Saubere URLs ohne `.html`/Hash; Prod-Server braucht `try_files $uri $uri.html` und die Header aus `docs/hosting-headers.md`
- v2.0 Phasenfolge: Fundament (8) → PgEngine + Contract-Suite (9) → Auth (10) → REST/HttpRepository/Anhänge/Undo (11) → Sync/Konflikte (12) → Konto/Import/Export (13) → Härtung (14)
- v2.0: Server nutzt `src/data/*` direkt (kein Umzug nach `shared/`), eigenes `server/package.json` ohne Workspace, Hard Delete + `undo_log`, `change_log`-Polling, `moveTask` immer mit `version`
- v2.0: Registrierung per `REGISTRATION=open|code|closed`, Standard `code`; Gast bleibt lokale Demo, ein Modus pro Seitenstart
- [Phase ?]: 09-04: Spaltenreihenfolge im Test über Engine-Index byColumn geprüft; replaceAll prüft Erledigt-Invariante erst beim Commit
- [Phase ?]: Phase 10-01: Argon2id m=19456,t=2,p=1 mit scrypt-Fallback, Sitzungstoken nur als sha256, Cookie zentral in server/auth/cookie.mjs
- [Phase ?]: 10-03: Signup-Code-Feld 'code', sha256+timingSafeEqual; createApp akzeptiert store und hasher
- [Phase ?]: 10-04: Seed der lokalen Board-DB idempotent ueber selfContactId; Servermodus-Probe nur auf login/signup/settings oder bei Nicht-Gast-Marker
- [Phase ?]: 10-05: Passwort-Formular lazy per import(), [hidden]-Regel in utilities-Layer
- [Phase ?]: 10-06: Server-E2E in eigener Konfiguration (Port 4174), Wegwerf-DB per globalTeardown gelöscht

### Pending Todos

None yet.

### Blockers/Concerns

- Rechtstexte und Betreiberdaten (Impressum, Datenschutz, Barrierefreiheit) brauchen Befüllung und juristische Prüfung vor Veröffentlichung (42 Platzhalter, `npm run build` bricht bis dahin ab)
- Screenreader-Verhalten (NVDA, VoiceOver) nur per Realtest klärbar; Ergebnis muss in die Barrierefreiheitserklärung
- Safari-Eviction von IndexedDB: Export/Import ist das Sicherheitsnetz, echtes Safari ungetestet
- Lighthouse-Performance auf ruhigem Rechner nachmessen (QLT-01)

## Deferred Items

Items acknowledged and deferred at milestone close on 2026-12-23:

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

| # | Description | Date | Commit | Directory |
|---|-------------|------|--------|-----------|
| 261222-ty6 | Fundament-Nachbesserung: Logo-Größe und Kontrast Doppel-Overlays | 2026-12-22 | dafea93 | [261222-ty6-fundament-nachbesserung-logo-gr-e-und-ko](./quick/261222-ty6-fundament-nachbesserung-logo-gr-e-und-ko/) |
| 261223-gbw | Board-Feinschliff: Spaltenköpfe, Avatar-Stapel, Board-Steuerung | 2026-12-23 | 3e65b64 | [261223-gbw-board-feinschliff](./quick/261223-gbw-board-feinschliff/) |
| 261223-lxn | Board-Nachbesserung: Spaltentitel umbrechen, Haken statt Erledigt-Chip | 2026-12-23 | 0eb4cd5 | [261223-lxn-board-nachbesserung](./quick/261223-lxn-board-nachbesserung/) |
| 261223-mk7 | Eingabe-Feinschliff: Eingabefilter Telefon/WIP, Feldregeln, Task-Dialog-Hinweise, Auth-Footer, Gastmodus mobil | 2026-12-23 | f0bde0f | [261223-mk7-eingabe-feinschliff](./quick/261223-mk7-eingabe-feinschliff/) |
| 261223-n7y | Glas-Design: schwebende Sidebar, Top-Bar, Bottom-Nav, Hintergrund-Farbflächen | 2026-12-23 | dc212f2 | [261223-n7y-glas-design-shell](./quick/261223-n7y-glas-design-shell/) |
| 261223-p1c | Glas-Nachschliff: Board-Toolbar als Glasfläche, Nutzername mobil ausgeblendet | 2026-12-23 | 17a1ac7 | [261223-p1c-glas-nachschliff](./quick/261223-p1c-glas-nachschliff/) |
| 261228-1to | E2E-Suite grün nach Phase 10: Auth-Karte eindeutig, Probe-404 ausgenommen, Interaktion erst nach Boot | 2026-12-28 | c7a206d | [261228-1to-e2e-suite-gruen-nach-phase-10](./quick/261228-1to-e2e-suite-gruen-nach-phase-10/) |
| 261228-ivr | Offene Punkte Phase 10: Login-429-Sperre und Passwort leeren, Cookie-/Ansage-Tests, Export-Test gehärtet | 2026-12-28 | d310e2c | [261228-ivr-offene-punkte-phase-10](./quick/261228-ivr-offene-punkte-phase-10/) |
| 261228-lhb | Restpunkte Phase 10: Worker-Default 2 (PW_WORKERS), settled() wartet auf Neurendern | 2026-12-28 | 05f403c | [261228-lhb-restpunkte-phase-10](./quick/261228-lhb-restpunkte-phase-10/) |
| 261229-ku2 | Statischer Release für All-Inkl: build-release.mjs + .htaccess (CSP, HSTS, Clean-URLs, /api-404), Rechtstexte ausgefüllt, Deploy-Doku | 2026-12-29 | 72bcc47 | [261229-ku2-statischer-release-allinkl](./quick/261229-ku2-statischer-release-allinkl/) |

## Session Continuity

Last session: 2026-12-29T14:54:52.578Z
Stopped at: Phase 13 context gathered
Resume file: .planning/phases/13-konto-team-identit-t-und-datenhoheit/13-CONTEXT.md

## Operator Next Steps

- Nachlauf v1.0: `.planning/MORNING-CHECKS.md` abarbeiten (Rechtstexte, NVDA/VoiceOver, Touch, Safari, Lighthouse)
- Phase 8 starten: `/gsd:plan-phase 8`
