# Requirements: Join (Refactoring 2026)

**Defined:** 2026-12-24
**Core Value:** Ein extrem schnelles, barrierefreies Kanban-Board (WCAG 2.2 AA / BITV), auf dem ein Team Aufgaben zuverlässig anlegen, verschieben und verfolgen kann, ohne Framework-Ballast.

**Milestone v2.0 = Backend – gemeinsames Board.** Hono und PostgreSQL ersetzen für angemeldete Nutzer die lokale IndexedDB; ein Team arbeitet gemeinsam auf einem Board. Der Gast-Zugang bleibt eine lokale Demo. Grundlage: `.planning/research/SUMMARY.md` (2026-12-24).

Nutzerentscheidungen 2026-12-24:
- Server mit Hono, PostgreSQL lokal per Docker Compose.
- Registrierung per Schalter `REGISTRATION=open|code|closed`, Standard `code`.
- Ein gemeinsames Board; Abgleich per Hintergrund-Abfrage.
- Gast bleibt lokale Demo.
- Kein Passwort-Reset per Mail, kein Hosting und kein Aktivitätsprotokoll in v2.0.
- Registrierte Nutzer erhalten automatisch einen eigenen, verknüpften Kontakt.
- Extras: Änderungshinweis, Passwort-Stärke-Hinweis, Export des Server-Boards.

## v2.0 Requirements

### Server-Fundament (SRV)

- [x] **SRV-01**: Entwickler startet PostgreSQL mit `docker compose up` und den Server mit einem npm-Skript; Frontend und API laufen same-origin (`/api`) mit unveränderter CSP `default-src 'self'`
- [x] **SRV-02**: Das Datenbankschema entsteht aus nummerierten SQL-Migrationen, die ein eigener Runner idempotent, transaktional und mit Checksumme anwendet
- [x] **SRV-03**: Der Server hat nur die Laufzeit-Abhängigkeiten `hono`, `@hono/node-server` und `postgres` in `server/package.json`; das Frontend bleibt ohne Laufzeit-Abhängigkeiten (`check-deps` grün)
- [x] **SRV-04**: Der Server nutzt dieselbe Repository-Fachlogik wie das Frontend über eine Postgres-Engine; die bestehende Contract-Suite läuft grün gegen Postgres direkt
- [x] **SRV-05**: Server-Tests laufen gegen eine isolierte Test-Datenbank und hinterlassen keinen Zustand; `npm test` bleibt ohne laufendes Docker nutzbar (Server-Tests getrennt aufrufbar)
- [x] **SRV-06**: Konfiguration (Datenbank-URL, Registrierungsmodus, Team-Code, Sitzungsdauern, Upload-Limits) kommt aus Umgebungsvariablen mit dokumentierten Standardwerten; Geheimnisse liegen nie im Repo

### Anmeldung & Sitzung (AUTH)

- [x] **AUTH-07**: Nutzer kann sich mit Name, E-Mail und Passwort registrieren, sofern der Registrierungsmodus es erlaubt (`open`; `code` nur mit gültigem Team-Code; `closed` gar nicht)
- [x] **AUTH-08**: Nutzer kann sich anmelden und erhält eine serverseitige Sitzung im HttpOnly-Cookie (`SameSite=Lax`, in Produktion `Secure` und `__Host-`); bei jedem Login entsteht eine neue Sitzung
- [x] **AUTH-09**: Nutzer kann sich abmelden; die Sitzung wird serverseitig ungültig
- [x] **AUTH-10**: Passwörter werden mit Argon2id (`node:crypto`, Fallback scrypt) und selbstbeschreibendem Hash-String gespeichert; Sitzungstokens nur als Hash
- [x] **AUTH-11**: Login antwortet bei falscher E-Mail und falschem Passwort gleich und in gleicher Zeit; Login und Registrierung sind pro IP und E-Mail gedrosselt, ohne IPs dauerhaft zu speichern
- [x] **AUTH-12**: Alle schreibenden API-Aufrufe sind gegen CSRF geschützt (Origin-/`Sec-Fetch-Site`-Prüfung, nur JSON bzw. erlaubte Upload-Typen); jede API-Route außer Anmeldung verlangt eine gültige Sitzung (Default-deny)
- [x] **AUTH-13**: Nutzer kann im Konto sein Passwort ändern (altes Passwort erforderlich); danach enden alle anderen Sitzungen
- [x] **AUTH-14**: Läuft die Sitzung während der Nutzung ab, landet der Nutzer mit Hinweis auf dem Login und kehrt danach auf die vorige Seite zurück (nur same-origin-Ziele); offene Dialog-Eingaben gehen nicht verloren
- [x] **AUTH-15**: Bei Registrierung und Passwortwechsel sieht der Nutzer einen Stärke-Hinweis (Mindestlänge, lokale Liste häufiger Passwörter, kein Fremddienst)

### Gemeinsames Board (SYNC)

- [x] **SYNC-01**: Alle angemeldeten Nutzer sehen und bearbeiten dasselbe Board (Tasks, Spalten, Labels, Kontakte) über ein `HttpRepository`, das die IndexedDB-Engine 1:1 ersetzt; die Contract-Suite läuft auch über HTTP grün
- [x] **SYNC-02**: Änderungen an Tasks, Spalten, Labels und Kontakten werden über Versionen geprüft; bei Konflikt (409) wird der eigene Stand nicht still überschrieben, der Nutzer sieht eine verständliche Meldung und den aktuellen Stand
- [x] **SYNC-03**: Verschieben einer Karte prüft die Version und berechnet die Position serverseitig atomar; bei Konflikt wird das optimistische Update zurückgerollt und per Live-Region angesagt
- [x] **SYNC-04**: Das Board übernimmt Änderungen anderer Nutzer per Hintergrund-Abfrage (Cursor), pausiert im unsichtbaren Tab, holt bei Rückkehr sofort nach und stört keine laufende Bearbeitung (Drag, offener Dialog, Fokus)
- [x] **SYNC-05**: Neue Änderungen anderer erscheinen mit dezentem Hinweis und kurzer Hervorhebung der betroffenen Karten (reduced-motion-konform, gebündelte Screenreader-Ansage)
- [x] **SYNC-06**: Netzwerk- und Serverfehler (offline, Timeout, 5xx) werden sichtbar und für Screenreader angesagt; Nutzer kann manuell neu laden; die Hintergrund-Abfrage ist abschaltbar (WCAG 2.2.2)
- [x] **SYNC-07**: Löschen mit Undo funktioniert auch auf dem Server (inklusive Anhänge und Zuweisungen); ein bereits von anderen gelöschtes Element führt zu einer klaren Meldung
- [x] **SYNC-08**: Bildanhänge werden auf dem Server gespeichert; der Server prüft Typ (Magic Bytes) und Größe, liefert Anhänge nur an angemeldete Nutzer und entfernt sie beim Löschen vollständig
- [x] **SYNC-09**: Gast-Modus und Server-Modus mischen nie Daten: pro Sitzung genau eine Datenquelle, kein Rückfall auf IndexedDB im Server-Modus

### Konto & Datenhoheit (ACC)

- [x] **ACC-01**: Bei Registrierung wird automatisch ein eigener, mit dem Nutzer verknüpfter Kontakt angelegt (zuweisbar, Initialen-Avatar); vorhandene Kontakte mit gleicher E-Mail werden nicht automatisch übernommen
- [x] **ACC-02**: Nutzer kann lokale Daten (`join-export` v1, z. B. aus dem Gast-Modus) in das Server-Board importieren: Vorschau, ausdrückliche Bestätigung, nur Hinzufügen mit neuen IDs, alles oder nichts, Ergebnis als Statusmeldung
- [x] **ACC-03**: Nutzer kann das Server-Board als `join-export` v1 herunterladen (gleiches Format wie v1.0, Roundtrip möglich)
- [x] **ACC-04**: Nutzer kann sein Konto nach Passwortbestätigung löschen: Sitzungen, Konto und verknüpfter Kontakt werden entfernt, Zuweisungen gelöst, gemeinsame Tasks bleiben ohne Urheber; der Dialog erklärt das
- [x] **ACC-05**: Im Server-Modus können „Alle Daten löschen“ und „Ersetzen“-Import das gemeinsame Board nicht für alle löschen
- [x] **ACC-06**: Datenschutzerklärung und Hilfe (DE/EN) beschreiben Server-Speicherung, Sitzungs-Cookie, Logs ohne IP, Löschung und Registrierungsmodus (mit Platzhaltern für Betreiberdaten)
- [x] **ACC-07**: Alle neuen Oberflächen (Registrierungs-Code, Konto, Konflikt- und Fehlermeldungen, Import-Vorschau) sind DE/EN übersetzt, in beiden Themes kontrastgeprüft und axe-frei

## Future Requirements

- **API-04**: Hosting auf EU/DE-Server mit Reverse Proxy (nginx/Caddy), TLS, Backups und Deployment-Doku
- **API-05**: Aktivitätsprotokoll pro Task
- **AUTH-F1**: Passwort-Reset und E-Mail-Bestätigung per Mail (mit Hosting)
- **AUTH-F2**: „Überall abmelden“ und Liste aktiver Sitzungen
- **SYNC-F1**: Feldweises Zusammenführen bei Versionskonflikten mit Vergleichsdialog
- **MCP-01**: MCP-Server über die REST-API (v3)
- **APP-01/APP-02**: Native App bzw. PWA mit Offline-Fähigkeit (v3)

## Out of Scope

| Feature | Reason |
|---------|--------|
| WebSockets, SSE, Presence („X bearbeitet gerade“) | Polling reicht für kleine Teams; Komplexität und Datenschutz |
| Mehrere Boards, Rollen, Admin-Oberfläche, Einladungen | Kleine Teams mit einem Board; Zugang über Registrierungsmodus und Team-Code |
| JWT im LocalStorage | XSS-Risiko; opake Server-Sitzung im HttpOnly-Cookie |
| Automatisches Hochladen der Gast-Daten beim Login | Würde private Demo-Daten für das ganze Team veröffentlichen |
| Import, der das Server-Board ersetzt | Team-Datenverlust |
| Drittanbieter (HIBP, Gravatar, reCAPTCHA, CDNs) | DSGVO und Projektregel |
| Dauerhaftes Speichern von IPs oder Request-Logs mit Personenbezug | Datensparsamkeit |
| Offline-Queue / Service Worker | Gehört zu v3 (APP-02) |
| ORM, Zod/Valibot | Minimale Abhängigkeiten; handgeschriebene Validierung aus `src/data/schema.js` |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| SRV-01 | Phase 8 | Complete |
| SRV-02 | Phase 8 | Complete |
| SRV-03 | Phase 8 | Complete |
| SRV-05 | Phase 8 | Complete |
| SRV-06 | Phase 8 | Complete |
| SRV-04 | Phase 9 | Complete |
| AUTH-07 | Phase 10 | Complete |
| AUTH-08 | Phase 10 | Complete |
| AUTH-09 | Phase 10 | Complete |
| AUTH-10 | Phase 10 | Complete |
| AUTH-11 | Phase 10 | Complete |
| AUTH-12 | Phase 10 | Complete |
| AUTH-13 | Phase 10 | Complete |
| AUTH-15 | Phase 10 | Complete |
| AUTH-14 | Phase 11 | Complete |
| SYNC-01 | Phase 11 | Complete |
| SYNC-03 | Phase 11 | Complete |
| SYNC-07 | Phase 11 | Complete |
| SYNC-08 | Phase 11 | Complete |
| SYNC-09 | Phase 11 | Complete |
| SYNC-02 | Phase 12 | Complete |
| SYNC-04 | Phase 12 | Complete |
| SYNC-05 | Phase 12 | Complete |
| SYNC-06 | Phase 12 | Complete |
| ACC-01 | Phase 13 | Complete |
| ACC-02 | Phase 13 | Complete |
| ACC-03 | Phase 13 | Complete |
| ACC-04 | Phase 13 | Complete |
| ACC-05 | Phase 13 | Complete |
| ACC-06 | Phase 13 | Complete |
| ACC-07 | Phase 14 | Complete |

**Coverage:**
- v2.0 requirements: 31 total
- Mapped to phases: 31
- Unmapped: 0

---
*Requirements defined: 2026-12-24*
*Last updated: 2026-12-30 nach Abschluss von Phase 14 (ACC-07 Complete, 31/31 v2.0-Anforderungen erfüllt)*
