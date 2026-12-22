# Feature Landscape

**Domain:** Kanban-Task-Manager für kleine Teams (ein gemeinsames Board), Frontend-only v1, Vanilla JS, WCAG 2.2 AA, DSGVO
**Researched:** 2026-12-22
**Confidence:** MEDIUM. Die Feature-Inventare von Trello, Linear, Jira, GitHub Projects, Plane und Vikunja stammen aus dem Trainingswissen und wurden in dieser Session nicht live gegen die Produktdokus geprüft. Die WCAG-2.2-Kriterien (2.5.7, 2.5.8, 2.4.11, 4.1.3, 3.3.7, 3.3.8) und die DSGVO-Artikel (15, 17, 20, 25, 7) sind stabil und HIGH. Das Altprojekt wurde über README.md und PROJECT.md geprüft.

## Marktüberblick (kurz)

| Tool | Kern-Stärke | Relevante Muster für Join |
|------|-------------|---------------------------|
| Trello | Einfachstes Board, Karten, Labels, Checklisten, Due-Date-Badges, Quick-Add am Spaltenende | Karten-Badges (Fälligkeit, Subtasks x/y, Anhänge), Inline-Quick-Add, Labels mit Farbe |
| Linear | Geschwindigkeit, Tastatur-first, Command Palette (Cmd+K), Undo-Toasts, Filter-Chips | Palette, Shortcuts, optimistische UI, Undo, Filter-Leiste |
| Jira | Konfigurierbare Spalten, WIP-Limits, Swimlanes, Quick Filters | WIP-Limits pro Spalte (Warnfarbe), Quick Filters; der Rest ist für kleine Teams zu schwer |
| GitHub Projects | Gespeicherte Views, Gruppierung, Filtersyntax (`assignee:x label:y`) | Filter als Text/Chips, Spalten-Zähler |
| Plane | Open-Source-Linear-Alternative, Layouts (Board/Liste/Kalender), Module/Cycles | Layout-Umschalter als späterer Ausbau, Display-Properties (Kartendichte) |
| Vikunja | Self-hosted, Kontakte-/Labelfokus, Export, Listen/Gantt/Kanban | Datenexport und Self-Hosting-Argument (passt zu DSGVO-Positionierung) |

## Table Stakes

Fehlt eines davon, wirkt das Produkt unfertig oder unbenutzbar.

| Feature | Warum erwartet | Komplexität | Notizen |
|---------|----------------|-------------|---------|
| Board mit 4 Standardspalten, Karten, Spaltenzähler | Kern des Produkts, Altbestand | Low | Spaltenzähler (Anzahl Tasks) im Header |
| Drag & Drop per Maus und Touch (Pointer Events) | Erwartetes Kanban-Verhalten | High | Eigene Implementierung ohne Library: Platzhalter, Auto-Scroll, Drop-Indikator, Touch ohne Scroll-Konflikt (`touch-action`, Long-Press) |
| Tastatur-Verschieben von Karten (WCAG 2.5.7) | Pflicht: Drag braucht Einzelzeiger-Alternative | Med | Siehe Abschnitt Barrierefreiheit |
| Task anlegen/bearbeiten/löschen (Titel, Beschreibung, Fälligkeit, Kategorie, Priorität, Zuweisung, Subtasks, Bildanhänge) | Altbestand | Med | Formularvalidierung mit Fehlertexten (3.3.1, 3.3.3) |
| Task-Detailansicht als Dialog (natives `<dialog>`), Subtasks abhaken, Lightbox | Altbestand | Med | Fokusfalle, Esc, Fokus-Rückgabe |
| Priorität sichtbar (Icon + Text, nicht nur Farbe) | Scannen des Boards | Low | WCAG 1.4.1 |
| Fälligkeits-Indikator auf Karte (überfällig, heute, bald) | Trello/Linear/Jira-Standard | Low | Farbe plus Icon plus Text ("Überfällig") |
| Subtask-Fortschritt auf Karte (z. B. 2/5, Balken) | Trello-Checklisten-Badge | Low | Mit `<progress>` oder `role="img"` und Label |
| Zugewiesene Personen als Initialen-Avatare | Altbestand, Standard | Low | Avatar-Farbe deterministisch aus Name, Kontrast prüfen |
| Kontakte CRUD, alphabetisch gruppiert, Detailansicht | Altbestand | Med | Beim Löschen: Zuweisungen in Tasks bereinigen und warnen |
| Summary-Dashboard (offen, dringend, erledigt, nächste Deadline, Begrüßung) | Altbestand | Low | Kacheln sind Links, die das Board vorgefiltert öffnen |
| Auth-UI: Registrierung, Login, Gast, Logout (lokal simuliert) | Altbestand | Med | Ehrlich kennzeichnen: lokal, kein echter Schutz in v1 (siehe Pitfalls) |
| Löschen bestätigen oder Undo | Schutz vor Datenverlust | Low | Undo-Toast bevorzugt (siehe Differentiators) |
| Leere Zustände (leere Spalte, leere Suche, keine Kontakte) | Basis-UX | Low | Mit Handlungsaufforderung |
| Responsive (Mobile, Tablet, Desktop) | Anforderung | Med | Mobile: Spalten horizontal scrollbar mit Scroll-Snap oder Spalten-Tabs |
| Light/Dark Mode (System-Standard, manuell umschaltbar) | 2026 erwartet | Low-Med | Tokens mit `light-dark()`/`color-scheme`, beide Themes AA-Kontrast |
| Filter und Volltextsuche | Ab ~20 Karten unverzichtbar | Med | Titel, Beschreibung, Subtasks; Filter: Priorität, Person, Label, Fälligkeit |
| Rechtstexte: Impressum, Datenschutz, Barrierefreiheitserklärung, Hilfe | DE-Pflicht (DDG, DSGVO, BITV) | Low | Inhalte vom Betreiber; Erklärung zur Barrierefreiheit mit Feedback-Kontakt |
| Sichtbarer Fokus, Skip-Link, Landmarks, Zielgröße ≥ 24 px | WCAG 2.2 AA | Low-Med | 2.4.11 Fokus nicht verdeckt (sticky Header beachten), 2.5.8 |
| DE/EN-Umschaltung | Anforderung | Med | `lang`-Attribut mitwechseln (3.1.1), Datums-/Zahlenformat über `Intl` |
| Datenexport (JSON) und Löschung aller Daten | DSGVO Art. 15/17/20 | Low-Med | Siehe Abschnitt DSGVO |
| Persistenz über Reload (LocalStorage/IndexedDB) | Sonst unbenutzbar | Med | Bilder in IndexedDB (nicht LocalStorage, Quota), Schema-Version und Migration |

## Differentiators

Nicht erwartet, aber wertvoll. Die gewählten Erweiterungen sind markiert mit (gewählt).

| Feature | Wertversprechen | Komplexität | Notizen |
|---------|-----------------|-------------|---------|
| Command Palette Ctrl/Cmd+K (gewählt) | Linear-Gefühl: Navigation, Task anlegen, Theme, Sprache, Filter, Task suchen | Med | `<dialog>` + Combobox-Muster (ARIA 1.2), Fuzzy-Suche selbst (klein halten), Aktionsregister als Datenstruktur |
| Tastaturkürzel (gewählt) | Schnelligkeit (`c` neu, `/` Suche, `?` Hilfe, `g b` Board) | Low-Med | WCAG 2.1.4: Einzeltasten-Kürzel müssen abschaltbar/umbelegbar sein oder nur bei Fokus gelten; `?`-Overlay mit Liste |
| Eigene Spalten: anlegen, umbenennen, sortieren, löschen (gewählt) | Anpassbarer Workflow | Med-High | Löschen: Tasks in andere Spalte verschieben lassen; "Done"-Semantik über Flag `isDone` statt Namen, sonst brechen KPIs |
| Eigene Labels/Kategorien mit Farben (gewählt) | Trello-Niveau | Med | Farbpalette mit vorab geprüftem Kontrast; Label immer mit Text |
| Filterleiste mit Chips plus Speichern der Auswahl in URL-Hash | Teilbare/bookmarkbare Ansichten (GitHub-Projects-Gefühl) | Med | Filterstatus in `location.hash` oder Query, kein Server nötig |
| Undo-Toast (Löschen, Verschieben, Archivieren) | Linear/Gmail-Muster, ersetzt nervige Bestätigungsdialoge | Med | `role="status"`, Timeout ≥ 8 s oder pausiert bei Hover/Fokus (2.2.1), per Tastatur erreichbar; Command-Pattern mit Undo-Stack |
| Quick-Add inline am Spaltenende | Trello-Standard, senkt Hürde massiv | Low-Med | Nur Titel, Enter speichert, bleibt offen für nächste Karte; "Mehr Optionen" öffnet Voll-Dialog |
| WIP-Limits pro Spalte | Echtes Kanban, Jira-Feature, kleine Teams profitieren | Low-Med | Weiches Limit: Spalten-Header färbt sich plus Text "3/3 Limit erreicht", kein harter Block; abhängig von eigenen Spalten |
| Kartendichte (kompakt/komfortabel) | Plane/Jira "Display"-Optionen | Low | Eine CSS-Variable plus Persistenz; reine Darstellung |
| Archivieren statt Löschen (Done-Tasks) | Board bleibt übersichtlich | Low-Med | Archiv-Ansicht mit Wiederherstellen; hängt an Datenmodell-Flag |
| Aktivitätsprotokoll pro Task (erstellt, verschoben, geändert) | Nachvollziehbarkeit im Team | Med | In v1 lokal mit nur einem Nutzer begrenzt aussagekräftig; Datenmodell jetzt vorbereiten, UI schlank (Liste im Detaildialog) |
| Onboarding / Demo-Daten für Gast | Gast-Zugang bleibt für Demos, erster Eindruck | Low-Med | Beispiel-Board beim ersten Start oder per Button; Leerzustand mit "Beispieldaten laden" |
| Fälligkeits-Ansicht "Heute / Diese Woche" im Dashboard | Handlungsorientiertes Summary | Low | Nur Filter-Shortcut auf das Board |
| Export auch als CSV/Markdown | Vikunja-Datenportabilität | Low | Nach JSON-Export, wenig Aufwand |
| Barrierefreie Live-Ansagen mit Positionsangabe ("Task X in Spalte In progress, Position 2 von 4") | Echte Screenreader-Qualität, hebt sich von den meisten Boards ab | Med | Teil der Tastatur-Verschiebung |
| `prefers-reduced-motion`, `prefers-contrast`, `forced-colors` Unterstützung | Über AA hinaus | Low-Med | Windows-Kontrastmodus testen: Karten-Ränder nicht nur über Hintergrund |
| Installierbar als PWA (Manifest, Service Worker, offline) | Passt zu LocalStorage-v1, schnell | Med | Optional; Service-Worker-Cache-Invalidierung beachten, nach v1 verschiebbar |

## Anti-Features

Bewusst nicht bauen.

| Anti-Feature | Warum vermeiden | Stattdessen |
|--------------|-----------------|-------------|
| Mehrere Boards, Rollen, Einladungen | Außerhalb Scope; Komplexität des Datenmodells und der Rechte | Ein Board; Backend erst in v2 |
| Echtzeit-Kollaboration, Kommentare, @Mentions, Benachrichtigungen | Braucht Backend; ohne Server wirkt es unecht | Später mit API; Aktivitätsliste vorbereiten |
| Swimlanes, Gantt, Kalender-/Timeline-Ansicht, Story Points, Sprints | Jira-Overhead, für kleine Teams unnötig, hoher Aufwand | Filter plus Gruppierungs-Verzicht; evtl. spätere Listenansicht |
| Harte WIP-Limits, die Verschieben blockieren | Frustriert, Barrierefreiheits-Risiko (unerklärte Blockade) | Weiche Warnung mit Text |
| Harte Spalten-Namenslogik ("Done" per Textvergleich) | Bricht bei Umbenennung/i18n | Flag `isDone`/Kategorie am Spaltenobjekt |
| Tracking, Analytics, Fehler-Reporter von Drittanbietern, externe Fonts/CDNs/Icons | DSGVO, Projekt-Constraint | Selbst gehostet; lokale Fehleranzeige |
| Cookie-Banner | Ohne nicht notwendige Cookies/Storage-Zugriffe nicht erforderlich; Banner verschlechtern UX | Nur technisch notwendiger Storage plus Hinweis in der Datenschutzerklärung; Banner erst bei späteren Drittdiensten |
| Auto-Dark-Mode ohne Override oder Dark-only | Zugänglichkeit | System-Standard plus manueller Umschalter, Wahl speichern |
| Drag & Drop als einzige Verschiebe-Möglichkeit | Verstößt gegen 2.5.7 | Tastatur plus Menü "Verschieben nach" |
| Zeitbasierte Auto-Aktionen ohne Kontrolle (Karten verschwinden automatisch) | 2.2.1/Überraschung | Explizites Archivieren |
| Passwort-Sicherheitsversprechen in v1 (simulierte Auth als "sicher" darstellen) | Irreführend, lokales Hashing ist keine Sicherheit | Deutlich als Demo/lokal kennzeichnen; echte Auth in v2 |
| Emoji-Reaktionen, Gamification, KI-Features in der UI | Ablenkung; KI kommt über MCP in v3 | Fokus auf Kern |
| Captcha, Cognitive-Tests bei Login | WCAG 3.3.8 Accessible Authentication | Normale Felder, Autofill/Passwortmanager erlauben (`autocomplete`) |
| Bildanhänge ohne Größenlimit/Typprüfung | Quota-Überlauf, Sicherheit | Limit (z. B. 2-5 MB), Typ-Whitelist, clientseitige Verkleinerung |

## Barrierefreiheits-spezifische Features (WCAG 2.2 AA / BITV)

| Feature | Kriterium | Komplexität | Umsetzung |
|---------|-----------|-------------|-----------|
| Tastatur-Verschieben: Karte fokussieren, Leertaste greift, Pfeiltasten bewegen (hoch/runter in Spalte, links/rechts zwischen Spalten), Leertaste/Enter legt ab, Esc bricht ab | 2.1.1, 2.5.7 | Med-High | Eigener Zustandsautomat; alternativ/zusätzlich Menü-Button an der Karte "Verschieben nach..." (einfachster, robuster Weg und sinnvoll für Touch-Screenreader) |
| Live-Region-Ansagen (`aria-live="polite"` / `role="status"`) für Greifen, Bewegen, Ablegen, Abbrechen, Undo, Filter-Ergebnisanzahl | 4.1.3 | Low-Med | Eine zentrale Announcer-Komponente |
| Sichtbarer Fokus, nicht verdeckt durch Sticky-Header/Toasts | 2.4.7, 2.4.11 | Low | `scroll-padding`, Toast nicht über fokussierten Elementen |
| Zielgröße ≥ 24x24 px (Icon-Buttons, Checkboxen, Avatare) | 2.5.8 | Low | Design-Token für Mindestgröße |
| Dialoge: Fokusfalle, Esc, Fokus-Rückgabe, Titel als `aria-labelledby` | 2.4.3, 4.1.2 | Low (natives `<dialog>`) | Command Palette und Lightbox gleiches Muster |
| Konsistente Hilfe an gleicher Stelle | 3.2.6 | Low | Hilfe-Link im festen Navigationsbereich |
| Keine Doppeleingabe (redundant entry): Formulare nicht erneut abfragen | 3.3.7 | Low | Bei Fehlern Eingaben erhalten |
| Auth ohne kognitiven Funktionstest | 3.3.8 | Low | `autocomplete`, Einfügen erlaubt |
| Farbe nie alleiniger Träger (Priorität, Fälligkeit, Label, WIP) | 1.4.1 | Low | Immer Icon/Text zusätzlich |
| Kontrast 4.5:1 Text, 3:1 UI-Komponenten, beide Themes | 1.4.3, 1.4.11 | Med | Token-Paletten automatisiert prüfen (Script); gilt auch für Label-Farben |
| Reflow bei 320 px / 400 % Zoom, Textabstände | 1.4.10, 1.4.12 | Med | Board horizontal scrollen erlaubt (Ausnahme für 2D-Layouts) |
| `prefers-reduced-motion` | 2.3.3 (AAA), Best Practice | Low | Animationen abschwächen, auch Drag-Feedback |
| Kürzel abschaltbar | 2.1.4 | Low | Einstellung oder Modifikator-Pflicht |
| Barrierefreiheitserklärung mit Feedback-Mechanismus | BITV/BFSG-Umfeld | Low | Kontaktadresse, Schlichtungsstelle-Hinweis |

## DSGVO-spezifische Features

| Feature | Rechtsgrundlage | Komplexität | Umsetzung in v1 |
|---------|-----------------|-------------|-----------------|
| Datenexport (JSON, maschinenlesbar, inkl. Bilder als Base64 oder ZIP) | Art. 15, 20 | Low-Med | Button in Einstellungen; Schema versioniert; Re-Import optional (Backup-Nutzen, Differentiator) |
| Konto- und Datenlöschung ("Alle meine Daten löschen") | Art. 17 | Low | Leert LocalStorage/IndexedDB/Service-Worker-Caches, mit Bestätigung; im Backend-Milestone durch API-Endpunkt ersetzen |
| Einwilligung bei Registrierung (Checkbox Datenschutz, nicht vorangekreuzt, protokolliert mit Zeitstempel) | Art. 7 | Low | Altbestand (Signup mit Datenschutz-Zustimmung) beibehalten |
| Datenschutzerklärung mit konkreter Aufzählung: welche Daten, wo gespeichert (lokal im Browser), Speicherdauer, keine Drittübermittlung | Art. 13 | Low | Texte durch Betreiber prüfen lassen (kein Rechtsrat durch die Entwicklung) |
| Kein Consent-Banner nötig, solange nur technisch notwendige Speicherung (§ 25 Abs. 2 TDDDG) | TDDDG | Low | Theme/Sprache/Sitzung als "unbedingt erforderlich" bzw. vom Nutzer ausdrücklich gewünscht dokumentieren; Entscheidung in Datenschutzerklärung begründen |
| Datensparsamkeit: Kontakte nur Name/E-Mail/Telefon (optional), keine Klarnamenpflicht beim Gast | Art. 5, 25 | Low | Gast ohne Persönliches |
| Selbst gehostete Assets, keine Drittanfragen, keine IP-Weitergabe | Art. 44 ff., LG München Google-Fonts-Urteil | Low | CSP mit `default-src 'self'` als Absicherung und Test |
| Hinweis, dass Kontakte Dritter gespeichert werden (Verantwortung der Nutzer) | Art. 6/14 | Low | Kurzer Hilfetext |
| Vorbereitung auf Backend: Daten-Löschkonzept (Kaskade bei Kontakt-/Kontolöschung), Auskunftsendpunkt | Art. 15/17 | Med (später) | Repository-Interface bekommt `exportAll()` und `deleteAll()` von Anfang an |

## Feature-Abhängigkeiten

```
Datenschicht (Repository + Schema-Version)
  -> Tasks CRUD -> Board-Rendering -> Drag&Drop (Maus/Touch)
                                   -> Tastatur-Verschieben + Announcer (Announcer wird auch von Undo, Filter, Palette genutzt)
  -> Kontakte CRUD -> Zuweisung in Tasks -> Person-Filter -> Avatare auf Karten
  -> Eigene Spalten (Spaltenobjekt mit id, order, isDone, wipLimit) -> WIP-Limits
                                                                   -> Summary-KPIs (nutzt isDone, nicht Namen)
  -> Eigene Labels -> Label-Filter, Label-Badges
  -> Export/Löschen (exportAll/deleteAll)
Undo-Stack (Command-Pattern) -> Undo-Toast -> Löschen ohne Bestätigungsdialog, Archivieren
Aktionsregister -> Command Palette, Tastaturkürzel, Hilfe-Overlay (eine Quelle für alle)
Filter-Zustand (URL-Hash) -> Filter-Chips, Suche, Summary-Kacheln als Deep-Links
Designsystem (Tokens, Light/Dark, Zielgrößen) -> alle UI-Features
i18n-Modul -> alle sichtbaren Texte (früh einführen, sonst teures Nachziehen)
Auth-UI (lokal) -> Gast-Demodaten/Onboarding
Aktivitätsprotokoll -> benötigt Ereignis-Hook in der Datenschicht (nachträglich teuer, daher früh vorsehen)
```

## MVP-Empfehlung (Priorisierung für die Roadmap)

Priorisieren (Reihenfolge):
1. Fundament: Designsystem, i18n, Datenschicht mit Schema-Version, Announcer, Dialog-Komponente
2. Kern-Altbestand: Board, Tasks CRUD, Kontakte, Summary, Auth-UI, Rechtstexte
3. Drag & Drop (Maus/Touch) plus Tastatur-Verschieben mit Ansagen (nicht verschieben, Pflicht für AA)
4. Gewählte Erweiterungen: Filter/Suche, eigene Spalten/Labels, Dark Mode, Command Palette/Shortcuts
5. Kleine Zusätze mit hohem Nutzen/Aufwand: Fälligkeits-Badges, Subtask-Fortschritt, Undo-Toast, Quick-Add, Leerzustände, Datenexport/-löschung, Demo-Daten/Onboarding
6. Danach (wenn Zeit): WIP-Limits (weich), Kartendichte, Archiv, Aktivitätsprotokoll

Zurückstellen:
- PWA/Offline: nach v1, braucht Cache-Strategie
- Re-Import, CSV/Markdown-Export: Nice-to-have
- Aktivitätsprotokoll-UI: Datenmodell-Hook ja, UI später (in v1 nur ein Nutzer, geringer Wert)
- Swimlanes, Kalender, Gantt: nicht bauen (Anti-Feature)

Komplexitäts-Hotspots (für Roadmap-Planung): Drag & Drop mit Touch (High), Tastatur-Verschiebung inkl. Ansagen (Med-High), eigene Spalten inkl. Migration/Löschlogik (Med-High), Command Palette als zugängliche Combobox (Med), kontrastgeprüfte Label-Farben in zwei Themes (Med).

## Quellen

- Projektkontext: `.planning/PROJECT.md`, `D:\Developer Akademie\IHK Zertifikat\Join\README.md` (HIGH für Altbestand)
- W3C WCAG 2.2 (Kriterien 1.4.1, 1.4.10-1.4.12, 2.1.1, 2.1.4, 2.2.1, 2.4.7, 2.4.11, 2.5.7, 2.5.8, 3.2.6, 3.3.7, 3.3.8, 4.1.3): https://www.w3.org/TR/WCAG22/ (aus Wissen, nicht neu abgerufen; HIGH wegen Stabilität)
- DSGVO Art. 5, 7, 13, 15, 17, 20, 25; TDDDG § 25 (aus Wissen; HIGH für Artikelzuordnung, Rechtsprüfung der Texte durch Betreiber nötig)
- Produktfeatures Trello, Linear, Jira, GitHub Projects, Plane, Vikunja: Trainingswissen, nicht live verifiziert (MEDIUM/LOW im Detail, aber die genannten Muster sind seit Jahren etabliert)
- ARIA Authoring Practices (Dialog, Combobox, Live Regions; Muster für Tastatur-Verschieben): https://www.w3.org/WAI/ARIA/apg/ (nicht neu abgerufen)
