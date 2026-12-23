# Roadmap: Join (Refactoring 2026)

## Überblick

Milestone v1 liefert das komplette Frontend (Vanilla HTML/CSS/JS, IndexedDB hinter einem async Repository-Interface) im Design „Tiefsee“. Die Reihenfolge folgt der Abhängigkeitskette: Designsystem und Konventionen zuerst, dann die Datenschicht, dann Shell, Auth und Kontakte, dann Board und Tasks, danach Drag & Drop als eigene Phase, anschließend Übersicht und Erweiterungen, zuletzt Rechtliches, Datenhoheit und Härtung. Light und Dark müssen in jeder Phase AA-Kontrast halten, und jede Phase endet mit Tastatur-, Zoom- und axe-Prüfung.

## Phasen

**Phasennummerierung:**

- Ganzzahlige Phasen (1, 2, 3): geplante Meilenstein-Arbeit
- Dezimalphasen (2.1, 2.2): dringende Einschübe (via `/gsd:phase insert`)

- [x] **Phase 1: Fundament & Designsystem Tiefsee** - Tokens, Logo, Themes, i18n-Kern, CSP und Basiskomponenten als verbindliche Grundlage (completed 2026-12-22)
- [x] **Phase 2: Domain & Datenschicht** - Async Repository mit IndexedDB-Adapter, UUIDs, Fractional Index, Versionen, persistenter Speicher (completed 2026-12-22)
- [x] **Phase 3: Shell, Auth & Kontakte** - Navigation mit zugänglichem Router, lokal simulierte Anmeldung und vollständige Kontaktverwaltung
 (completed 2026-12-22)
- [x] **Phase 4: Board, Tasks & Detail** - Board mit Karten, Task-Formular, Detailansicht, Anhänge, Undo und Archiv
 (completed 2026-12-23)
- [x] **Phase 5: Drag & Drop und Tastatur-Verschieben** - Karten per Maus, Touch, Tastatur und Menü verschieben, mit Ansagen
 (completed 2026-12-23)
- [x] **Phase 6: Übersicht & Erweiterungen** - Dashboard, eigene Spalten und Labels, Filter und Suche, Command Palette
 (completed 2026-12-23)
- [x] **Phase 7: Rechtliches, Datenhoheit & Härtung** - Rechtstexte, Hilfe, Export/Import/Löschung, Audit sowie Lighthouse- und INP-Ziele (completed 2026-12-23)

## Phasendetails

### Phase 1: Fundament & Designsystem Tiefsee

**Goal**: Nutzer erleben in jeder Ansicht ein konsistentes, schnelles und barrierefreies Design „Tiefsee“ mit neuem Logo, Dark/Hell, DE/EN und ohne Drittanfragen
**Depends on**: Nichts (erste Phase)
**Requirements**: FND-01, FND-02, FND-03, FND-04, FND-05, FND-06, FND-07, FND-08, QLT-03, QLT-04
**Success Criteria** (what must be TRUE):

  1. Eine Styleguide-Seite zeigt alle Basiskomponenten (Button, Feld, Chip, Avatar, Dialog, Toast, Menü) im Tiefsee-Look mit Navy/Cyan und Glas-Flächen, in Dunkel und Hell
  2. Nutzer sieht das neue Logo (J + Verlaufskachel) als SVG, Favicon und App-Icon
  3. Nutzer kann Theme (Dunkel, Hell, System) und Sprache (DE, EN) umschalten. Ohne Wahl folgt die App dem System, und es wird erst nach aktiver Wahl gespeichert
  4. Das Kontrast-Skript meldet für alle Token-Kombinationen in beiden Themes AA, auch auf Glas. `forced-colors` und `prefers-reduced-motion` werden respektiert
  5. Der Netzwerk-Test findet keine Anfrage an Fremd-Origins, die CSP `default-src 'self'` ist aktiv, und die Layout-Prüfung bei 320 px zeigt keinen horizontalen Scroll
  6. Lint verbietet `innerHTML`, und es gibt keine Laufzeit-Abhängigkeiten

**Plans**: 12 plans (10 + 2 Gap-Closure)

Plans:
**Wave 1**

- [x] 01-01-PLAN.md — Gerüst, Dev-Dependencies, ESLint-Verbot HTML-Sinks (QLT-04), check-deps (QLT-03), Zielbrowser-Matrix
- [x] 01-02-PLAN.md — Token-Satz Tiefsee (OKLCH, light-dark) und Kontrast-Gate inkl. Glas-Stapel
- [x] 01-03-PLAN.md — Logo-Varianten, Lucide-Icon-Sprite mit Sicherheits-Vetting, Manrope selbst gehostet
- [x] 01-04-PLAN.md — theme-init, prefs (Speichern nur nach Wahl), i18n-Kern und Wörterbücher DE/EN

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 01-05-PLAN.md — CSP-Single-Source, Dev-Server mit Allowlist, Playwright-Infrastruktur, App-Icons und Manifest
- [x] 01-06-PLAN.md — CSS-Layer, Base/Typografie und alle Basiskomponenten mit Glas-, forced-colors- und Motion-Regeln
- [x] 01-07-PLAN.md — UI-Module (DOM-Helfer, Announcer, Dialog, Menü, Toast) und main.js

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 01-08-PLAN.md — styleguide.html, index.html und HTML-Regel-Gate

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 01-09-PLAN.md — E2E Teil A: Netzwerk/CSP, Icons, Styleguide, 320 px/Zielgrößen, reduced motion, forced-colors, Kontrast-Gegenprobe

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 01-10-PLAN.md — E2E Teil B: Theme, Sprache, Tastatur, axe, CLS plus manuelle Abnahme

**Gap-Closure Wave 1** *(FND-04 Kontrast-Gate)*

- [x] 01-11-PLAN.md — Gap-Closure: composite() gamma-korrekt, Tönungs-/Hover-Paare auf allen Flächen, Hell-Tokens für AA nachjustiert

**Gap-Closure Wave 2** *(blocked on 01-11)*

- [x] 01-12-PLAN.md — Gap-Closure: Browser-Gegenprobe der Chip-Kontraste über gerenderte Pixel als zweites Gate

**UI hint**: yes

### Phase 2: Domain & Datenschicht

**Goal**: Alle Daten liegen zuverlässig lokal hinter einem API-förmigen, später austauschbaren Repository und bleiben nach dem Neuladen erhalten
**Depends on**: Phase 1
**Requirements**: DAT-01, DAT-05
**Success Criteria** (what must be TRUE):

  1. Contract-Tests laufen grün gegen den IndexedDB-Adapter (Entitäten, Blobs, UUIDs, Fractional-Index-Positionen, Versionen, typisierte Fehler)
  2. Angelegte Daten sind nach einem Neuladen des Browsers noch vorhanden
  3. Die App fordert persistenten Speicher an und behandelt volle Speicher-Quota mit einer verständlichen Meldung
  4. Ein Schema-Versionswechsel migriert vorhandene Daten ohne Verlust

**Plans**: 6 plans

Plans:
**Wave 1**

- [x] 02-01-PLAN.md — Fehlerklassen, Fractional Index (CC0-Port), Schema mit Validierung, STORE_DEFS und UUIDs

**Wave 2**

- [x] 02-02-PLAN.md — MemoryEngine, Repository (CRUD, restore, meta, Ereignisse) und importfreie Contract-Suite mit Node-Runner

**Wave 3**

- [x] 02-03-PLAN.md — moveTask/moveColumn mit Rebalancing und atomare Lösch-Kaskaden
- [x] 02-04-PLAN.md — IndexedDB-Engine, Migrationen, mapError und openRepository(accountId) mit BroadcastChannel

**Wave 4**

- [x] 02-05-PLAN.md — persist()-Anfrage, storageStatus(), Quota-Toast (DE/EN), Standardspalten-Seed und E2E dazu

**Wave 5**

- [x] 02-06-PLAN.md — Contract-Suite im Browser gegen IDB, Reload, Migration, Isolation, Zwei-Tab, Gate über Edge/Firefox/WebKit

### Phase 3: Shell, Auth & Kontakte

**Goal**: Nutzer können sich anmelden oder als Gast starten, zugänglich navigieren und ihre Kontakte verwalten
**Depends on**: Phase 2
**Requirements**: NAV-01, NAV-02, NAV-03, NAV-04, AUTH-01, AUTH-02, AUTH-03, AUTH-04, AUTH-05, AUTH-06, CON-01, CON-02, CON-03, CON-04
**Success Criteria** (what must be TRUE):

  1. Nutzer kann sich registrieren (mit Datenschutz-Zustimmung), anmelden, als Gast mit Demo-Board starten und sich von jeder Ansicht abmelden. Formularfehler erscheinen textuell am Feld und werden vom Screenreader angesagt
  2. Nutzer navigiert per Sidebar (Desktop) bzw. Bottom-/Burger-Navigation (Mobile). Beim Wechsel ändern sich Seitentitel und Fokus (auf die Hauptüberschrift), und der Skip-Link springt zum Inhalt
  3. Deep-Links sind per URL teilbar und mit Zurück/Vor bedienbar
  4. Nutzer sieht Kontakte alphabetisch gruppiert mit Initialen-Avatar, kann Kontakte anlegen, ansehen, bearbeiten und mit Undo löschen
  5. Wird ein Kontakt gelöscht, verschwindet er aus allen Task-Zuweisungen

**Plans**: 9 plans

Plans:
**Wave 1**

- [x] 03-01-PLAN.md — serve.mjs-Allowlist, Session-Modul (Marker, safeNext) und klassischer Route-Guard
- [x] 03-07-PLAN.md — Kontaktlogik: Gruppierung (Collator de), Avatar-Hue/Initialen, Löschen/Undo mit Self-Schutz

**Wave 2**

- [x] 03-02-PLAN.md — Auth-Kern: PBKDF2 (600 000), Registry join-accounts, AuthError, LocalAuthGateway
- [x] 03-03-PLAN.md — Zehn Seiten-Skelette mit statischer Shell, Nav-/Shell-CSS, 13 Lucide-Icons, Drift-Test

**Wave 3**

- [x] 03-04-PLAN.md — bootPage und renderShell: Auth-Check, Nav-Fokus, Logout, Gast-Chip, Multi-Tab, E2E
- [x] 03-06-PLAN.md — Demo-Daten DE/EN und idempotenter Gast-Seed in logInGuest

**Wave 4**

- [x] 03-05-PLAN.md — Login/Signup mit zugänglicher Fehlerführung, Gast-Einstieg, E2E

**Wave 5**

- [x] 03-08-PLAN.md — Kontaktseite: Liste/Detail, Dialog, Undo-Löschen, Deep-Link, (Du)-Kontakt, E2E

**Wave 6**

- [x] 03-09-PLAN.md — Qualitäts-Gate: axe, Netzwerk/CSP, 320-px-Reflow, Tastatur-Komplettablauf
**UI hint**: yes

### Phase 4: Board, Tasks & Detail

**Goal**: Nutzer können Aufgaben auf einem Board anlegen, ansehen, bearbeiten, löschen und archivieren
**Depends on**: Phase 3
**Requirements**: BRD-01, BRD-02, BRD-03, BRD-07, BRD-08, BRD-09, TSK-01, TSK-02, TSK-03, TSK-04, TSK-05, TSK-06, TSK-07
**Success Criteria** (what must be TRUE):

  1. Nutzer sieht das Board mit den vier Standardspalten und Karten mit Labels, Titel, Kurzbeschreibung, Subtask-Fortschritt, Priorität (Icon + Text), Fälligkeits-Badge und Avataren. Leere Spalten zeigen einen hilfreichen Leerzustand
  2. Nutzer kann Tasks vollständig anlegen (auch per Quick-Add nur mit Titel) und alle Felder bearbeiten
  3. Nutzer öffnet einen Task im Detail-Dialog, hakt Subtasks ab und sieht Bildanhänge in einer Lightbox samt Download. Hochgeladene Bilder sind frei von EXIF/GPS und größenbegrenzt
  4. Nutzer löscht einen Task und stellt ihn über den Undo-Toast wieder her. Erledigte Tasks lassen sich archivieren und aus dem Archiv wiederherstellen
  5. Dialoge halten den Fokus, geben ihn zurück, schließen mit Esc und machen den Hintergrund inert. Nutzer kann zwischen kompakter und bequemer Kartendichte wählen

**Plans**: 7 plans

Plans:
**Wave 1**

- [x] 04-01-PLAN.md — Reine Logik: Fälligkeit, Karten-Ableitungen, Delete-Queue, Standard-Labels
- [x] 04-02-PLAN.md — CSP blob:, Toast onClose, 8 Icons, i18n-Schlüssel
- [x] 04-03-PLAN.md — Bild-Pipeline (Magic Bytes, Re-Encode) und ObjectUrlScope

**Wave 2**

- [x] 04-04-PLAN.md — Board-Seite: Spalten, Karten, Leerzustände, Quick-Add, Dichte

**Wave 3**

- [x] 04-05-PLAN.md — Task-Dialog: Anlegen, Detail, Bearbeiten, Subtasks, Löschen mit Undo

**Wave 4**

- [x] 04-06-PLAN.md — Anhänge und Lightbox

**Wave 5**

- [x] 04-07-PLAN.md — Archiv, a11y-/Netz-Gates, menschliche Abnahme
**UI hint**: yes

### Phase 5: Drag & Drop und Tastatur-Verschieben

**Goal**: Nutzer können Karten auf jedem Eingabeweg verschieben, auch ohne Ziehen und mit Screenreader
**Depends on**: Phase 4
**Requirements**: BRD-04, BRD-05, BRD-06
**Success Criteria** (what must be TRUE):

  1. Nutzer verschiebt Karten per Maus und per Touch zwischen und innerhalb von Spalten. Ein Drop-Indikator zeigt das Ziel, und die Seite scrollt am Rand automatisch
  2. Nutzer greift, bewegt und legt Karten per Tastatur ab (Abbrechen mit Esc). Position und Ergebnis werden per Live-Region angesagt
  3. Nutzer verschiebt eine Karte über „Verschieben nach …“ ohne jede Ziehgeste
  4. Nach jedem Verschieben bleibt der Fokus auf der Karte, und ein Fehler beim Speichern rollt die Position sichtbar zurück

**Plans**: 7 plans

Plans:
**Wave 1**

- [x] 05-01-PLAN.md — Reine Verschiebelogik (node:test), announceDebounced, move.*-Texte DE/EN, 4 Icons, #drag-help
- [x] 05-02-PLAN.md — CSS-Vertrag: Ghost, Platzhalter, Greifzustand, ⋯-Knopf, reduced motion, forced-colors, Kontrastpaare

**Wave 2**

- [x] 05-03-PLAN.md — applyMove-Service (optimistisch, View Transition, Rollback, Undo-Toast), Controller-Sperre, Karten-Markup

**Wave 3**

- [x] 05-04-PLAN.md — Tastatur-Verschieben (Leertaste, Pfeile, Enter, Esc) mit Ansagen (BRD-05)

**Wave 4**

- [x] 05-05-PLAN.md — Pointer-DnD Maus und Touch-Long-Press, Auto-Scroll (BRD-04)

**Wave 5**

- [x] 05-06-PLAN.md — Menü „Verschieben nach …“ an Karte und im Detail-Dialog (BRD-06)

**Wave 6**

- [x] 05-07-PLAN.md — axe-Scans, volle Suite, Validierung, Checkpoint NVDA/VoiceOver/Touch-Gerät

**UI hint**: yes

### Phase 6: Übersicht & Erweiterungen

**Goal**: Nutzer behalten per Dashboard den Überblick, passen Spalten und Labels an, finden Tasks schnell und steuern die App per Tastatur
**Depends on**: Phase 5
**Requirements**: SUM-01, SUM-02, SUM-03, CUS-01, CUS-02, CUS-03, CUS-04, FLT-01, FLT-02, FLT-03, CMD-01, CMD-02, CMD-03
**Success Criteria** (what must be TRUE):

  1. Nutzer sieht eine zeitabhängige Begrüßung mit Namen und Kennzahlen (gesamt, pro Spalte, dringend, erledigt, nächste Deadline). Ein Klick auf eine Kennzahl öffnet das passend gefilterte Board
  2. Nutzer kann Spalten umbenennen, hinzufügen, sortieren, löschen (Tasks wandern, nichts geht verloren), eine Erledigt-Spalte markieren und ein weiches WIP-Limit mit Warnung setzen
  3. Nutzer legt eigene Labels in einer kontrastgeprüften Farbpalette an, benennt sie um und löscht sie
  4. Nutzer sucht per Volltext und filtert nach Priorität, Person, Label und Fälligkeit (kombinierbar). Die Trefferzahl wird angesagt, und der Filterzustand steht in der URL
  5. Nutzer öffnet mit Strg/Cmd+K die Command Palette (Combobox mit Pfeiltasten, Enter, Esc) und führt Aktionen aus. Alle Kürzel stehen in der Hilfe-Übersicht, Einzeltasten-Kürzel lassen sich abschalten

**Plans**: 9 plans

Plans:
**Wave 1**

- [x] 06-01-PLAN.md — Reine Logik: filter, wip-logic, fuzzy, dashboard-stats, Shortcut-Gate (Unit-Tests)
- [x] 06-02-PLAN.md — setDoneColumn, Label-Farbpalette mit Kontrast-Gate, Icons, i18n-Schlüssel DE/EN

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 06-03-PLAN.md — Prefs (Dichte, Kürzel) und Einstellungsseite /settings

**Wave 3**

- [x] 06-04-PLAN.md — Spaltenverwaltung im Board (Menü, Dialoge, WIP-Limit, Erledigt, Spalte hinzufügen)

**Wave 4**

- [x] 06-05-PLAN.md — Labels verwalten (Dialog, Pillen auf Karten und im Formular)

**Wave 5**

- [x] 06-06-PLAN.md — Board-Toolbar: Suche, Filter-Chips, URL-Zustand, Trefferansage

**Wave 6**

- [x] 06-07-PLAN.md — Dashboard mit Begrüßung und Kennzahlen-Links
- [x] 06-08-PLAN.md — Command Palette, Einzeltasten-Kürzel, Kürzel-Hilfe

**Wave 7**

- [x] 06-09-PLAN.md — a11y/Layout/forced-colors-Abdeckung, INP-Probe, Morgen-Checks, Abnahme (Checkpoint)
**UI hint**: yes

### Phase 7: Rechtliches, Datenhoheit & Härtung

**Goal**: Nutzer finden alle Pflichttexte und Hilfe, behalten die Hoheit über ihre Daten, und die App besteht den Qualitäts- und Barrierefreiheits-Audit
**Depends on**: Phase 6
**Requirements**: LEG-01, LEG-02, LEG-03, LEG-04, DAT-02, DAT-03, DAT-04, QLT-01, QLT-02
**Success Criteria** (what must be TRUE):

  1. Nutzer findet Impressum, Datenschutzerklärung und Barrierefreiheitserklärung (je DE/EN) als statische, ohne JavaScript lesbare Seiten. Die Barrierefreiheitserklärung enthält Feedback-Kontakt und Schlichtungsstelle und beruht auf dem echten Audit
  2. Nutzer findet eine Hilfe-Seite zur Bedienung von Join
  3. Nutzer exportiert alle Daten als JSON, importiert einen Export wieder und löscht Daten bzw. Konto vollständig
  4. Alle Views bestehen axe ohne Verstöße sowie den manuellen Tastatur- und Screenreader-Test (NVDA, VoiceOver)
  5. Lighthouse zeigt Performance ≥ 95 und Accessibility 100 auf allen Views, und Verschieben, Dialog öffnen und Filtern bleiben bei 200 Tasks unter 200 ms INP

**Plans**: 12 plans

Plans:
**Wave 1**

- [x] 07-01-PLAN.md — Datenkern: Exportformat join-export v1, Import-Validierung/Migration, replaceAll/clearAll/exportSnapshot (DAT-02..04)
- [x] 07-03-PLAN.md — Statische Seiten: Sprachaushandlung in serve.mjs, theme-init lang-Schutz, legal.css, Impressum DE/EN, Platzhalter-Skript (LEG-01)

**Wave 2**

- [x] 07-02-PLAN.md — deleteAccount (DB -> Registry -> Session), resetAccountData, Backup-Merker (DAT-03)
- [x] 07-04-PLAN.md — Datenschutzerklärung und Erklärung zur Barrierefreiheit DE/EN (LEG-01, LEG-02)

**Wave 3**

- [x] 07-05-PLAN.md — Hilfe DE/EN als öffentliche statische Seite, Tests auf statische Hilfe umgestellt (LEG-03)

**Wave 4**

- [x] 07-06-PLAN.md — Footer „Rechtliches“ auf App-Seiten, Login, Registrierung; legal-links.js; legal.spec.js (LEG-01, LEG-03)
- [x] 07-09-PLAN.md — Perf-Projekt mit harter INP-Messung bei 200 Tasks, Flake-Härtung (QLT-02)

**Wave 5**

- [x] 07-07-PLAN.md — /settings „Daten“: Export, Import-Dialog, Alle Daten löschen, Konto löschen, data.spec.js (DAT-02..04)

**Wave 6**

- [x] 07-08-PLAN.md — Export-Erinnerung auf dem Dashboard, axe-Gate aller Seiten/Dialoge, Kontrastpaare (LEG-04)

**Wave 7**

- [x] 07-10-PLAN.md — lighthouse-Audit-Skript, Byte-Budget-Test, Header-Doku mit Drift-Test (QLT-01, D-09)

**Wave 8**

- [x] 07-11-PLAN.md — Lighthouse-Messgate, bedingte Optimierung bzw. esbuild-Release-Build (QLT-01)

**Wave 9**

- [x] 07-12-PLAN.md — Audit-Ergebnisse in Barrierefreiheitserklärung, Gesamtlauf, MORNING-CHECKS, menschliche Abnahme (Checkpoint)

**UI hint**: yes

## Fortschritt

**Ausführungsreihenfolge:** 1 → 2 → 3 → 4 → 5 → 6 → 7 (Dezimalphasen dazwischen)

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Fundament & Designsystem Tiefsee | 12/12 | Complete   | 2026-12-22 |
| 2. Domain & Datenschicht | 6/6 | Complete    | 2026-12-22 |
| 3. Shell, Auth & Kontakte | 9/9 | Complete    | 2026-12-22 |
| 4. Board, Tasks & Detail | 7/7 | Complete    | 2026-12-23 |
| 5. Drag & Drop und Tastatur-Verschieben | 7/7 | Complete    | 2026-12-23 |
| 6. Übersicht & Erweiterungen | 9/9 | Complete    | 2026-12-23 |
| 7. Rechtliches, Datenhoheit & Härtung | 12/12 | Complete    | 2026-12-23 |
