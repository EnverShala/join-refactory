# Requirements: Join (Refactoring 2026)

**Defined:** 2026-12-22
**Core Value:** Ein extrem schnelles, barrierefreies Kanban-Board (WCAG 2.2 AA / BITV), auf dem ein Team Aufgaben zuverlässig anlegen, verschieben und verfolgen kann, ohne Framework-Ballast.

**Milestone v1 = Frontend komplett** (Vanilla HTML/CSS/JS, IndexedDB-Datenschicht hinter einem async Repository-Interface). Designrichtung: **C „Tiefsee“** (`.planning/sketches/001-design-directions/c-tiefsee.html`).

## v1 Requirements

### Fundament & Designsystem (FND)

- [x] **FND-01**: Nutzer sieht ein konsistentes Designsystem „Tiefsee“ (Tokens in OKLCH, `@layer`, Navy/Cyan, Glas-Flächen) in allen Views
- [x] **FND-02**: Nutzer erkennt Join an einem neuen Logo (J + Verlaufskachel) als SVG, Favicon und App-Icon
- [x] **FND-03**: Nutzer kann zwischen Dunkel (Standard) und Hell umschalten; ohne Wahl folgt die App dem System. Die Wahl wird nur nach aktiver Nutzerwahl gespeichert
- [x] **FND-04**: Alle Texte und UI-Zustände erreichen in beiden Themes WCAG-AA-Kontrast (4,5:1 Text, 3:1 UI und Fokus), auch auf Glas-Flächen; `forced-colors` wird unterstützt
- [x] **FND-05**: Die App lädt keine Ressourcen von Fremd-Origins (Fonts und Icons selbst gehostet). Eine CSP `default-src 'self'` ist aktiv
- [x] **FND-06**: Nutzer kann die Sprache zwischen Deutsch (Standard) und Englisch umschalten; `lang` und Datums-/Zahlenformate passen sich an
- [x] **FND-07**: Alle Animationen respektieren `prefers-reduced-motion`
- [x] **FND-08**: Die App ist auf Mobile (ab 320 px), Tablet und Desktop voll nutzbar (Reflow 1.4.10, Zielgrößen ≥ 24 px)

### Navigation & Shell (NAV)

- [x] **NAV-01**: Nutzer navigiert über Sidebar (Desktop) bzw. Bottom-/Burger-Navigation (Mobile) zwischen Übersicht, Board, Kontakte und Hilfe
- [x] **NAV-02**: Beim View-Wechsel ändert sich der Seitentitel, der Fokus springt auf die Hauptüberschrift, und Screenreader erfahren den Wechsel
- [x] **NAV-03**: Nutzer kann per Skip-Link direkt zum Hauptinhalt springen
- [x] **NAV-04**: Deep-Links (z. B. geöffneter Task, aktive Filter) sind per URL teilbar und mit Zurück/Vor bedienbar

### Auth-UI (AUTH), lokal simuliert

- [x] **AUTH-01**: Nutzer kann sich mit Name, E-Mail und Passwort registrieren (mit Zustimmung zur Datenschutzerklärung)
- [x] **AUTH-02**: Nutzer kann sich mit E-Mail und Passwort anmelden; Passwort-Manager und Einfügen funktionieren (WCAG 3.3.8, kein Captcha)
- [x] **AUTH-03**: Nutzer kann als Gast fortfahren und startet mit einem befüllten Demo-Board
- [x] **AUTH-04**: Nutzer kann sich von jeder Ansicht aus abmelden
- [x] **AUTH-05**: Formularfehler werden textuell, feldbezogen und per Screenreader angekündigt (3.3.1, 3.3.3)
- [x] **AUTH-06**: Die Auth-Simulation steckt hinter einem `AuthGateway`-Interface und speichert keine Klartext-Passwörter

### Übersicht / Summary (SUM)

- [x] **SUM-01**: Nutzer sieht eine zeitabhängige Begrüßung mit seinem Namen
- [x] **SUM-02**: Nutzer sieht Kennzahlen: Tasks gesamt, pro Spalte, dringend, erledigt, nächste Deadline
- [x] **SUM-03**: Nutzer gelangt per Klick auf eine Kennzahl zum passend gefilterten Board

### Board (BRD)

- [x] **BRD-01**: Nutzer sieht das Board mit den Standardspalten To do, In Arbeit, Warte auf Feedback, Erledigt
- [x] **BRD-02**: Nutzer sieht pro Karte Labels, Titel, gekürzte Beschreibung, Subtask-Fortschritt, Priorität (Icon + Text), Fälligkeit und Avatare der Zugewiesenen
- [x] **BRD-03**: Nutzer erkennt überfällige und bald fällige Tasks an einem Fälligkeits-Badge (nicht nur über Farbe)
- [x] **BRD-04**: Nutzer kann Karten per Maus und Touch per Drag & Drop zwischen und innerhalb von Spalten verschieben
- [x] **BRD-05**: Nutzer kann Karten per Tastatur greifen, bewegen und ablegen; Position und Ergebnis werden angesagt
- [x] **BRD-06**: Nutzer kann Karten ohne Ziehen per „Verschieben nach …“-Menü versetzen (WCAG 2.5.7)
- [x] **BRD-07**: Nutzer kann direkt in einer Spalte per Quick-Add einen Task nur mit Titel anlegen
- [x] **BRD-08**: Nutzer sieht leere Spalten mit einem hilfreichen Leerzustand
- [x] **BRD-09**: Nutzer kann zwischen kompakter und bequemer Kartendichte wählen

### Tasks (TSK)

- [x] **TSK-01**: Nutzer kann einen Task mit Titel (Pflicht), Beschreibung, Fälligkeit, Priorität (Dringend/Mittel/Niedrig), mehreren Labels, zugewiesenen Kontakten und Subtasks anlegen
- [x] **TSK-02**: Nutzer kann Bilder an einen Task anhängen; EXIF- und GPS-Daten werden beim Speichern entfernt, und es gilt ein Größenlimit
- [x] **TSK-03**: Nutzer kann einen Task in einer Detailansicht öffnen, Subtasks abhaken und Anhänge in einer Lightbox ansehen und herunterladen
- [x] **TSK-04**: Nutzer kann alle Felder eines Tasks bearbeiten
- [x] **TSK-05**: Nutzer kann einen Task löschen und per Undo-Toast wiederherstellen (statt Bestätigungsdialog)
- [x] **TSK-06**: Nutzer kann erledigte Tasks archivieren und das Archiv ansehen und wiederherstellen
- [x] **TSK-07**: Dialoge sind voll zugänglich: Fokus wird gefangen und zurückgegeben, Esc schließt, der Hintergrund ist inert

### Kontakte (CON)

- [x] **CON-01**: Nutzer sieht Kontakte alphabetisch gruppiert mit Initialen-Avatar
- [x] **CON-02**: Nutzer kann einen Kontakt anlegen (Name, E-Mail, Telefon)
- [x] **CON-03**: Nutzer kann einen Kontakt in einer Detailansicht ansehen, bearbeiten und löschen (mit Undo)
- [x] **CON-04**: Wird ein Kontakt gelöscht, wird er aus allen Task-Zuweisungen entfernt

### Spalten & Labels (CUS)

- [x] **CUS-01**: Nutzer kann Spalten umbenennen, hinzufügen, sortieren und löschen (Tasks einer gelöschten Spalte werden verschoben, nicht verloren)
- [x] **CUS-02**: Eine Spalte kann als „Erledigt“-Spalte markiert werden; Kennzahlen hängen am Flag, nicht am Namen
- [x] **CUS-03**: Nutzer kann pro Spalte ein weiches WIP-Limit setzen. Bei Überschreitung gibt es eine Warnung, keine Blockade
- [x] **CUS-04**: Nutzer kann eigene Labels anlegen, umbenennen und löschen und dabei eine Farbe aus einer kuratierten, kontrastgeprüften Palette wählen

### Filter & Suche (FLT)

- [x] **FLT-01**: Nutzer kann Tasks per Volltext (Titel, Beschreibung) durchsuchen
- [x] **FLT-02**: Nutzer kann das Board nach Priorität, Person, Label und Fälligkeit filtern (Filter-Chips, kombinierbar)
- [x] **FLT-03**: Die Anzahl der Treffer wird Screenreadern angesagt, und aktive Filter stehen in der URL

### Command Palette & Tastatur (CMD)

- [x] **CMD-01**: Nutzer öffnet mit Strg/Cmd+K eine Command Palette mit Aktionen (Task anlegen, Navigation, Theme, Sprache, Task suchen und öffnen)
- [x] **CMD-02**: Die Command Palette ist eine zugängliche Combobox (Pfeiltasten, Enter, Esc, Ansagen)
- [x] **CMD-03**: Nutzer findet in einer Hilfe-Übersicht alle Tastaturkürzel. Einzeltasten-Kürzel lassen sich abschalten (2.1.4)

### Daten & Datenschutz (DAT)

- [x] **DAT-01**: Alle Daten liegen lokal in IndexedDB hinter einem async Repository-Interface, das später gegen die REST-API austauschbar ist (UUIDs, Fractional-Index-Positionen, Versionen)
- [x] **DAT-02**: Nutzer kann alle seine Daten als JSON exportieren (Art. 15/20 DSGVO)
- [x] **DAT-03**: Nutzer kann alle seine Daten bzw. sein Konto vollständig löschen (Art. 17 DSGVO)
- [x] **DAT-04**: Nutzer kann einen JSON-Export wieder importieren (Backup)
- [x] **DAT-05**: Daten bleiben nach dem Neuladen erhalten, und die App fordert persistenten Speicher an

### Rechtliches & Barrierefreiheit (LEG)

- [x] **LEG-01**: Nutzer findet Impressum, Datenschutzerklärung und Barrierefreiheitserklärung als statische Seiten, die ohne JavaScript lesbar sind
- [x] **LEG-02**: Die Barrierefreiheitserklärung enthält einen Feedback-Mechanismus (Kontakt) und eine Schlichtungsstelle und beruht auf einer echten Prüfung
- [x] **LEG-03**: Nutzer findet eine Hilfe-Seite zur Bedienung von Join
- [x] **LEG-04**: Alle Views bestehen die automatisierten axe-Tests ohne Verstöße und einen manuellen Tastatur- und Screenreader-Test (NVDA, VoiceOver)

### Qualität & Performance (QLT)

- [x] **QLT-01**: Lighthouse-Performance ≥ 95 und Accessibility = 100 auf allen Views
- [x] **QLT-02**: Interaktionen (Karte verschieben, Dialog öffnen, Filter) bleiben bei 200 Tasks unter 200 ms INP
- [x] **QLT-03**: Keine Laufzeit-Abhängigkeiten. Dev-Abhängigkeiten nur für Test und Lint
- [x] **QLT-04**: Nutzerdaten werden nie per `innerHTML` gerendert (Lint-Regel, XSS-Schutz)

## v2 Requirements (Milestone v2: Backend)

- **API-01**: REST-API mit Node.js (minimal, z. B. Hono) und PostgreSQL ersetzt den lokalen Adapter
- **API-02**: Echte Authentifizierung (Sessions per HttpOnly-Cookie, Passwort-Hashing mit Argon2/scrypt)
- **API-03**: Mehrere Nutzer teilen sich das Board, mit optimistischem Locking (Versionen)
- **API-04**: Hosting auf einem EU/DE-Server, mit Deployment-Doku
- **API-05**: Aktivitätsprotokoll pro Task

## v3 Requirements (Milestone v3: App & KI)

- **MCP-01**: MCP-Server, mit dem KIs Tasks lesen, anlegen, verschieben und kommentieren können (über die REST-API)
- **APP-01**: Native Mobile App (voraussichtlich Capacitor-Wrapper des Web-Frontends)
- **APP-02**: PWA bzw. Offline-Fähigkeit

## Out of Scope

| Feature | Reason |
|---------|--------|
| Mehrere Boards/Projekte, Rollen, Einladungen | Zielgruppe sind kleine Teams mit einem Board |
| Echtzeit-Kollaboration, Kommentare, Benachrichtigungen | Brauchen ein Backend, frühestens v2 |
| Swimlanes, Gantt, Sprints | Overkill für kleine Teams, verwässert den Kern |
| Harte WIP-Limits | Blockieren eher, als dass sie helfen; wir nehmen weiche Warnungen |
| Cookie-Banner | Ohne nicht notwendigen Speicher nicht nötig (§ 25 Abs. 2 TDDDG) |
| Frontend-Frameworks, Tailwind, CDNs, Google Fonts, Tracking | Performance und DSGVO |
| Freie Farbwahl für Labels | Kontrast nicht garantierbar, daher kuratierte Palette |
| Leichte Sprache / DGS-Videos | Nur für öffentliche Stellen Pflicht; später prüfen |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| FND-01 | Phase 1 | Complete |
| FND-02 | Phase 1 | Complete |
| FND-03 | Phase 1 | Complete |
| FND-04 | Phase 1 | Complete |
| FND-05 | Phase 1 | Complete |
| FND-06 | Phase 1 | Complete |
| FND-07 | Phase 1 | Complete |
| FND-08 | Phase 1 | Complete |
| QLT-03 | Phase 1 | Complete |
| QLT-04 | Phase 1 | Complete |
| DAT-01 | Phase 2 | Complete |
| DAT-05 | Phase 2 | Complete |
| NAV-01 | Phase 3 | Complete |
| NAV-02 | Phase 3 | Complete |
| NAV-03 | Phase 3 | Complete |
| NAV-04 | Phase 3 | Complete |
| AUTH-01 | Phase 3 | Complete |
| AUTH-02 | Phase 3 | Complete |
| AUTH-03 | Phase 3 | Complete |
| AUTH-04 | Phase 3 | Complete |
| AUTH-05 | Phase 3 | Complete |
| AUTH-06 | Phase 3 | Complete |
| CON-01 | Phase 3 | Complete |
| CON-02 | Phase 3 | Complete |
| CON-03 | Phase 3 | Complete |
| CON-04 | Phase 3 | Complete |
| BRD-01 | Phase 4 | Complete |
| BRD-02 | Phase 4 | Complete |
| BRD-03 | Phase 4 | Complete |
| BRD-07 | Phase 4 | Complete |
| BRD-08 | Phase 4 | Complete |
| BRD-09 | Phase 4 | Complete |
| TSK-01 | Phase 4 | Complete |
| TSK-02 | Phase 4 | Complete |
| TSK-03 | Phase 4 | Complete |
| TSK-04 | Phase 4 | Complete |
| TSK-05 | Phase 4 | Complete |
| TSK-06 | Phase 4 | Complete |
| TSK-07 | Phase 4 | Complete |
| BRD-04 | Phase 5 | Complete |
| BRD-05 | Phase 5 | Complete |
| BRD-06 | Phase 5 | Complete |
| SUM-01 | Phase 6 | Complete |
| SUM-02 | Phase 6 | Complete |
| SUM-03 | Phase 6 | Complete |
| CUS-01 | Phase 6 | Complete |
| CUS-02 | Phase 6 | Complete |
| CUS-03 | Phase 6 | Complete |
| CUS-04 | Phase 6 | Complete |
| FLT-01 | Phase 6 | Complete |
| FLT-02 | Phase 6 | Complete |
| FLT-03 | Phase 6 | Complete |
| CMD-01 | Phase 6 | Complete |
| CMD-02 | Phase 6 | Complete |
| CMD-03 | Phase 6 | Complete |
| LEG-01 | Phase 7 | Complete |
| LEG-02 | Phase 7 | Complete |
| LEG-03 | Phase 7 | Complete |
| LEG-04 | Phase 7 | Complete |
| DAT-02 | Phase 7 | Complete |
| DAT-03 | Phase 7 | Complete |
| DAT-04 | Phase 7 | Complete |
| QLT-01 | Phase 7 | Complete |
| QLT-02 | Phase 7 | Complete |

**Coverage:**
- v1 requirements: 64 total
- Mapped to phases: 64
- Unmapped: 0 ✓

---
*Requirements defined: 2026-12-22*
*Last updated: 2026-12-22 after roadmap creation*
