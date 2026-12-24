# Feature-Landschaft: v2.0 Backend, gemeinsames Board

**Domain:** Multi-User-Kanban für kleine Teams (ein gemeinsames Board, Polling-Sync)
**Recherchiert:** 2026-12-24
**Gesamt-Confidence:** MEDIUM (Muster aus Domänenwissen zu Trello, Planka, Focalboard, Linear, GitHub Projects, OWASP-Session-Empfehlungen; keine Live-Quellenprüfung in dieser Runde, vor Umsetzung je Phase gegen OWASP Cheat Sheets und WCAG-Understanding-Docs prüfen)

Fokus: nur das, was für die NEUEN Backend-Features nötig ist. Bestehende v1.0-Features (Board, Filter, Export/Import, Undo, i18n) werden nur als Abhängigkeit genannt.

## Table Stakes

Fehlt eines davon, wirkt ein Multi-User-Board kaputt oder unsicher.

### Authentifizierung und Sitzung

| Feature | Warum erwartet | Komplexität | Abhängigkeit von v1.0 / Hinweise |
|---|---|---|---|
| Registrierung (Name, E-Mail, Passwort), offen | Vorgabe des Milestones | Low-Med | Ersetzt lokale Auth-Simulation (PBKDF2). Bestehende Formulare/Validierung wiederverwenden. E-Mail eindeutig, normalisiert (trim, lowercase). |
| Login mit HttpOnly-Cookie (`Secure`, `SameSite=Lax`, `Path=/`) | Standard; kein Token im JS/LocalStorage | Med | Cookie `__Host-`-Präfix erwägen (braucht Secure, also HTTPS; lokal über `localhost` Sonderfall prüfen). Sitzungs-ID zufällig (128+ Bit), Server-seitig in DB gespeichert, nur Hash der ID ablegen. |
| Logout (aktuelles Gerät) | Erwartet; löscht Server-Sitzung und Cookie | Low | Bestehender Logout-Button ruft `POST /auth/logout`. Muss serverseitig invalidieren, nicht nur Cookie löschen. |
| Passwort-Hashing Argon2id oder scrypt | Pflicht | Low-Med | `node:crypto` scrypt = null Abhängigkeiten, passt zur Linie. Parameter und Salt im Hash-String speichern, damit Upgrade möglich. |
| Passwort ändern im Konto (altes Passwort verlangen) | Vorgabe; Standard | Low | Nach Änderung: alle anderen Sitzungen invalidieren, aktuelle behalten (siehe Differenzierer "Überall abmelden"). |
| Generische Fehlermeldung bei Login ("E-Mail oder Passwort falsch") | Verhindert Account-Enumeration | Low | Auch bei Registrierung: Enumeration durch "E-Mail vergeben" ist bei offener Registrierung unvermeidlich, akzeptieren und dokumentieren. |
| Rate-Limiting / Drosselung für Login und Registrierung | Ohne E-Mail-Reset ist Brute Force das Hauptrisiko | Med | In-Memory pro IP+E-Mail reicht für v2.0; in Postgres nur wenn mehrere Instanzen. DSGVO: IP nur flüchtig im Speicher, nicht persistent loggen. |
| Sitzungs-Ablauf (absolut, z. B. 30 Tage, plus Idle) und Gleitverlängerung | Erwartet | Low-Med | Verlängerung nur gedrosselt (z. B. 1x pro Stunde schreiben), sonst Schreiblast. |
| CSRF-Schutz | Cookie-Auth macht es nötig | Med | `SameSite=Lax` plus Origin-/`Sec-Fetch-Site`-Prüfung bei allen mutierenden Requests, plus JSON-only `Content-Type`. Kein Token-Aufwand nötig, wenn Origin-Check strikt. Hono hat `csrf`-Middleware (Verhalten verifizieren). |
| Session-abgelaufen-UX: 401 bei laufender Nutzung leitet zu Login mit Rückkehr (`?next=`) und ohne Datenverlust im offenen Dialog | Sonst verliert Nutzer Eingaben | Med | Offener Task-Dialog: Entwurf behalten, Hinweis, nach Login weiter. Rücksprung nur auf same-origin-Pfade (Open-Redirect vermeiden). |
| Konto löschen auf dem Server (Passwort bestätigen) | DSGVO Art. 17; v1.0 hat bereits UI | Med | Siehe Abschnitt "Kontolöschung". |

### Gemeinsames Board und Locking

| Feature | Warum erwartet | Komplexität | Abhängigkeit von v1.0 / Hinweise |
|---|---|---|---|
| Alle angemeldeten Nutzer sehen und ändern dasselbe Board | Kernziel | Med | Ein Board, kein Mandanten-Modell. Trotzdem `board_id` in Tabellen vorsehen? Nein (YAGNI, Out of Scope Mehrfach-Boards), aber Tabellen so schneiden, dass Nachrüsten möglich bleibt. |
| Versionsfeld pro Task/Spalte/Label/Kontakt; Update mit `If-Match`/`expectedVersion`; 409 bei Konflikt | Vorgabe, optimistisches Locking | Med | Repository kennt Versionen bereits. Atomar per `UPDATE ... WHERE id=$1 AND version=$2 RETURNING`. |
| `moveTask` mit Version (löst Revisit aus Key Decisions: bisher Last-Write-Wins) | Verschieben ist die häufigste Aktion und Konfliktquelle | Med | Fractional Index plus Version. Reihenfolge-Kollision (zwei Karten gleicher Index) serverseitig auflösen (Tiebreak per ID), nicht als Konflikt an Nutzer melden. |
| Konflikt-UX bei 409 (siehe eigener Abschnitt) | Ohne sie geht Arbeit verloren oder Nutzer sieht kryptischen Fehler | Med-High | Rollback des optimistischen Updates existiert bereits (Move). |
| Löschen mit Konflikt: gelöschte Entität bei Update liefert 404/410 mit klarer Meldung | Zweiter Nutzer hat Task gelöscht, während man ihn bearbeitet | Low-Med | `NOT_FOUND`-Fehlercode im Repository existiert schon. |
| Hintergrund-Polling mit `If-None-Match`/ETag oder `?since=` | Vorgabe | Med | Siehe Abschnitt "Polling". |
| Fehlerzustände sichtbar (Offline, Server 5xx, Timeout) | Erwartet, sonst "stilles Scheitern" | Med | Siehe Abschnitt "Netzwerk-UX". |

### Anhänge auf dem Server

| Feature | Warum erwartet | Komplexität | Abhängigkeit / Hinweise |
|---|---|---|---|
| Upload Bild-Blobs (bereits EXIF-frei und verkleinert im Client) | Parität zu v1.0 | Med | Client-Verkleinerung bleibt (spart Bandbreite). Server darf dem Client NICHT vertrauen: Größe, MIME per Magic Bytes prüfen, harte Obergrenze (z. B. 5 MB pro Datei, Anzahl pro Task begrenzen). |
| Speicherung: Dateisystem (Volume) mit Metadaten in Postgres, oder `bytea` | Muss entschieden werden | Med | Empfehlung: Dateisystem-Verzeichnis mit zufälligem Dateinamen (UUID), Metadaten (Name, MIME, Größe, SHA-256, task_id) in DB. `bytea` ist für kleine Teams akzeptabel und vereinfacht Backup/Transaktionen, aber belastet Postgres-Speicher. Entscheidung in Architektur-Phase. |
| Auslieferung nur authentifiziert, mit `Content-Type` aus DB, `X-Content-Type-Options: nosniff`, `Content-Disposition` bei Download | Sicherheit, Lightbox braucht Bildauslieferung | Med | Lightbox nutzt aktuell Blob-URLs aus IndexedDB; mit Server `<img src="/api/attachments/:id">` (Cookie reicht, same-origin). Cache: `Cache-Control: private, max-age` mit ETag (Inhalt ist unveränderlich pro ID). |
| Löschen von Anhängen entfernt auch Datei (kein Waisen-Speicher) | Datensparsamkeit, DSGVO | Med | Transaktionale Reihenfolge: DB-Zeile löschen, dann Datei; periodischer Waisen-Cleanup als Absicherung. |
| Undo-Löschen (`restoreDeleted`) auch für Anhänge | v1.0-Parität (Key Decision "Revisit") | High | Snapshot eines Tasks mit Anhängen muss restorebar sein. Pragmatisch: Soft-Delete mit Frist (`deleted_at`, Purge nach z. B. 24 h/Session) statt Blobs durch den Client zurückzuschicken. Sauberer als Snapshot-Roundtrip. |

### Migration lokale Daten zu Konto

| Feature | Warum erwartet | Komplexität | Abhängigkeit / Hinweise |
|---|---|---|---|
| Import der bestehenden `join-export` v1 JSON in das Server-Board | Vorgabe | Med-High | Import-Endpunkt oder Client iteriert über Repository-Aufrufe. Empfehlung: dedizierter Bulk-Endpunkt in einer Transaktion (alles oder nichts), serverseitig validiert. Anhänge als Multipart oder Base64 im Export? Das bestehende Format entscheidet, Größenlimit des Requests beachten. |
| Vorschau vor dem Import ("12 Tasks, 5 Kontakte, 3 Spalten werden hinzugefügt") und explizite Bestätigung | Gemeinsames Board: Import schreibt in Daten ALLER Nutzer | Low-Med | Wichtige Warnung: Import ist hier sichtbar für das ganze Team. |
| Import fügt hinzu (Merge/Append), überschreibt nie das gemeinsame Board | Sonst kann ein Nutzer das Team-Board zerstören | Med | Neue UUIDs vergeben bzw. Kollisionen mit vorhandenen IDs vermeiden; Spalten/Labels per Name zusammenführen statt doppelt anlegen. Das ist die kritische Designentscheidung (siehe Pitfalls). |
| Rückmeldung: Ergebnis-Zusammenfassung und Fehlerliste, Fokus auf Statusmeldung (`role="status"`) | WCAG 4.1.3 | Low | Bestehende Import-UI erweitern. |
| Gast-Daten bleiben unangetastet lokal; Hinweis "Lokale Daten übernehmen" nach Registrierung/Login | Natürlicher Übergang | Low-Med | Gast = lokales IndexedDB. Auto-Migration NICHT automatisch auslösen (siehe Anti-Features). |

### Nutzer und Kontakte

| Feature | Warum erwartet | Komplexität | Abhängigkeit / Hinweise |
|---|---|---|---|
| Registrierter Nutzer ist zuweisbar | Sonst sind Tasks nicht den echten Teammitgliedern zuordenbar | Med | Siehe Abschnitt "Nutzer vs. Kontakt". |
| Anzeigename/Initialen/Avatar aus Nutzerprofil | Parität mit Kontakt-Avataren | Low | Initialen-Avatar existiert. |

## Differenzierer

Nicht erwartet, aber mit gutem Aufwand/Nutzen-Verhältnis.

| Feature | Wert | Komplexität | Hinweise |
|---|---|---|---|
| "Überall abmelden" (alle anderen Sitzungen beenden) und Liste aktiver Sitzungen (Gerät/Browser, zuletzt aktiv) | Sicherheitsgefühl, ersetzt fehlenden E-Mail-Reset teilweise | Med | Tabelle `sessions` existiert ohnehin. Nur User-Agent-Kurzform und "zuletzt aktiv" speichern, KEINE IP dauerhaft (Datensparsamkeit). Mindestens "Überall abmelden" als eine Schaltung; Liste optional. |
| Konflikt-Dialog mit Feldvergleich ("Deine Änderung" vs. "Aktuell auf Server") und Übernehmen/Verwerfen je Feld | Hohe Nutzerzufriedenheit, kaum ein Kanban für kleine Teams bietet das gut | High | Dreiwege-Merge feldweise: Wenn unterschiedliche Felder geändert wurden, automatisch zusammenführen (siehe Konflikt-UX). Nur bei echter Überschneidung Dialog. |
| Automatisches feldweises Zusammenführen bei Versionskonflikt | Weniger Dialoge | Med-High | Client hält Basisversion; bei 409 holt er aktuelle Entität, vergleicht Felder gegen Basis, wendet nicht überlappende Änderungen erneut an. Serverseitig besser: `PATCH` mit geänderten Feldern plus `baseVersion`; Server merged nicht überlappende Felder. |
| Dezenter "Board hat sich geändert"-Hinweis mit Zähler statt hartem Reload, Karten-Hervorhebung geänderter Elemente (kurz, reduced-motion-konform) | Orientierung, Vertrauen | Med | Siehe Polling. |
| Polling-Takt adaptiv: pausiert bei `visibilitychange` hidden, schneller nach eigener Aktion, Backoff bei Fehlern | Spart Server und Akku | Low-Med | `document.visibilityState`, Fokus-Event löst sofortigen Poll aus. |
| Export des Server-Boards als `join-export` v1 (Roundtrip) | Datenhoheit, Art. 20 DSGVO (Portabilität) | Low-Med | Export-Format bleibt identisch; Server liefert die Daten oder Client aggregiert über Repository. |
| Daten des eigenen Kontos als Download vor Löschung (Hinweis im Löschdialog) | DSGVO-freundlich | Low | Bestehender Export-Button im Dialog verlinken. |
| Passwort-Stärke-Hinweis (Länge statt Zeichenregeln, NIST 800-63B: min. 8-12, Blocklist häufiger Passwörter optional) | Sicherheit ohne Frust | Low | Kleine lokale Blocklist (Top 1000) ohne Fremd-API (kein HIBP-Aufruf wegen DSGVO/Drittanbieter; k-Anonymität wäre Drittanbieter-Request). |
| `Idempotency-Key` für Anlegen (Doppelklick, Retry nach Timeout) | Verhindert doppelte Tasks bei Netzfehlern | Low-Med | Client-seitig generierte UUIDs (bereits vorhanden) machen `PUT /tasks/:id` idempotent: kostenlos nutzbar. |

## Anti-Features

| Anti-Feature | Warum vermeiden | Stattdessen |
|---|---|---|
| WebSockets/SSE/Presence ("X bearbeitet gerade") | Out of Scope (Echtzeit), Komplexität, Infrastruktur | Polling plus "geändert"-Hinweis, Konflikt-UX bei 409. Kein Cursor, keine Online-Liste (auch Datenschutz). |
| JWT im LocalStorage oder als lesbares Cookie | XSS-Risiko, Revocation schwer | Opaque Server-Sitzung im HttpOnly-Cookie. |
| Last-Write-Wins stillschweigend bei Konflikt | Datenverlust, bisheriger Stand von `moveTask` | Version prüfen, 409, Konflikt-UX. |
| Automatisches Hochladen lokaler Gast-Daten beim ersten Login | Gemeinsames Board: ungewollte Veröffentlichung privater Demo-Daten an alle | Explizite Migration mit Vorschau und Bestätigung. |
| Import, der das Server-Board ersetzt | Team-Datenverlust | Nur Hinzufügen/Zusammenführen. |
| Passwort-Reset per E-Mail, E-Mail-Bestätigung, Benachrichtigungen | Out of Scope in v2.0 | Klar kommunizieren: "Passwort vergessen" ohne Mail gibt es nicht, Hinweis in Hilfe/Login ("Wende dich an die Betreiber/Admin" nur wenn Admin-Prozess existiert). Registrierungsfehler nicht mit Reset-Versprechen verbinden. |
| Rollen, Einladungen, Admin-Oberfläche | Out of Scope (kleine Teams, offene Registrierung) | Alle Nutzer gleichberechtigt. Aber: Offene Registrierung heißt, jeder Fremde sieht alles (siehe Pitfalls, Produktentscheidung Betreiber). |
| Dauerhaftes Loggen von IP/User-Agent/Anfragen im Klartext | DSGVO Datensparsamkeit | Nur Fehlerlogs ohne personenbezogene Felder, kurze Aufbewahrung, Hinweis in Datenschutzerklärung. |
| Drittanbieter-Dienste (HIBP, Gravatar, Captcha-Cloud wie reCAPTCHA) | DSGVO, Projektregel | Eigenes Rate-Limit, optional Honeypot/Proof-of-Work-light gegen Bot-Registrierungen. |
| Anhänge als Base64 in JSON-Zeilen | Größe, Speicher | Binär-Upload (Multipart/`application/octet-stream`). |
| Service Worker/Offline-Queue in v2.0 | Gehört zu v3 (APP-02) | Nur Online-Betrieb mit klarer Fehlermeldung; Entwürfe im Dialog erhalten. |
| Eigene Passwort-Reset-Fragen, "Remember me" ohne Ablauf | Schwache Sicherheit | Feste Maximaldauer der Sitzung. |

## Detailabschnitte

### Konflikt-UX bei Versionskonflikt (409)

Typisches Muster in Tools wie Trello (letzter Schreiber gewinnt, unsichtbar), Planka/Focalboard (meist LWW oder Reload-Hinweis), Linear/Notion (feldweise Merge, CRDT). Für optimistisches Locking im Kleinteam empfohlen:

1. **Verschieben (moveTask) bei 409:** KEIN Dialog. Optimistisches Update zurückrollen, aktuelle Position/Spalte vom Server übernehmen, kurze Statusmeldung ("Karte wurde inzwischen von Anna verschoben. Aktueller Stand wird angezeigt.") per `role="status"`/Live-Region. Optional Toast mit Aktion "Trotzdem hierhin verschieben" (neuer Versuch mit frischer Version). Name des Urhebers nur anzeigen, wenn Server `updated_by` liefert (kein Aktivitätsprotokoll nötig, ein Feld reicht).
2. **Bearbeiten im Task-Dialog bei 409:** Dialog bleibt offen, Eingaben bleiben erhalten. Server liefert aktuelle Version. Nicht überlappende Felder automatisch zusammenführen; bei Überlappung Inline-Konfliktpanel (`role="alert"` oder Fokus auf Panel) pro Feld: "Dein Wert" / "Aktueller Wert", Auswahl per Radiobuttons, Button "Übernehmen und speichern". Fokus-Management ist Pflicht (WCAG 2.4.3, 3.3.1 Fehler identifizieren, 4.1.3 Statusmeldungen).
3. **Subtask-Toggle, Zuweisung u. ä. kleine Änderungen:** feldgranulare PATCHes ohne Gesamt-Versionssperre, wenn Felder disjunkt; sonst Retry nach Refetch automatisch (ein Versuch), bei erneutem Fehlschlag Meldung.
4. **Löschkonflikt:** Entität weg: Dialog schließen, Hinweis "Wurde von jemand anderem gelöscht", Fokus auf Board-Überschrift oder Nachbarkarte (Fokus nie verlieren, WCAG 2.4.3).
5. **Keine Farbe allein** als Konfliktkennzeichnung (1.4.1), Meldungen in DE/EN-Schlüsseln mit Platzhaltern.

Komplexität: Move-Pfad Med, Dialog-Merge High. Empfehlung: Phase 1 = Rollback plus Statusmeldung plus "Neu laden/Meine Version erneut senden"; Feldvergleich als spätere Stufe.

### Polling und "Board geändert"-Anzeige

- Table Stakes: Poll-Intervall 5-15 s bei sichtbarem Tab, pausiert bei hidden, sofortiger Poll bei `visibilitychange`/`focus` und nach eigenen Schreibaktionen. Konditional per ETag/`If-None-Match` (304 spart Last) oder `GET /board?since=<revision>` mit globalem Board-Revisionszähler.
- Gelöschte Entitäten brauchen Tombstones (`deleted_at`), sonst erkennt Polling Löschungen nicht. Alternative: Gesamt-Snapshot-Vergleich (bei kleinen Boards vertretbar, einfacher).
- Anwendung von Änderungen: NICHT mitten in Interaktion rendern. Während Drag, geöffnetem Dialog oder Texteingabe die Änderungen puffern; danach anwenden. Eigene ausstehende optimistische Änderungen haben Vorrang bis Bestätigung.
- Anzeige: unaufdringlicher Hinweis ("3 Änderungen von anderen. Aktualisiert 14:32") in einer `aria-live="polite"`-Region; Screenreader nicht bei jedem Poll belästigen (nur wenn tatsächlich etwas geändert wurde, gebündelt, gedrosselt). Hervorhebung geänderter Karten kurz und mit `prefers-reduced-motion` ohne Animation. Kein Fokus-Klau, kein Layout-Sprung unter dem Cursor/Fokus (WCAG 2.4.11/3.2.x).
- WCAG 2.2.2 (Pausieren, Stoppen, Ausblenden): Automatische Aktualisierung betrifft Inhalte. Empfehlung: Sichtbarer Schalter "Automatisch aktualisieren" (Standard an) und manuelle Aktualisieren-Schaltfläche. Das ist zugleich der Fallback bei Netzproblemen.
- Anzeige "Zuletzt synchronisiert" und Verbindungsstatus als Text, nicht nur Icon.

Komplexität: Med (Table Stakes), Med-High (Puffern während Interaktion, Tombstones).

### Netzwerk- und Offline-UX (ohne Offline-Modus)

- Aktionen schlagen fehl: optimistisches Update zurückrollen (existiert für Move), Fehlermeldung mit Retry-Button, Eingaben im Dialog behalten.
- Erkennung: `navigator.onLine` ist unzuverlässig; echte Fehler aus fetch (TypeError/Timeout) und Heartbeat des Polls verwenden. Banner "Keine Verbindung. Änderungen werden nicht gespeichert." (`role="status"`), bei Wiederkehr "Wieder verbunden", Poll holt Stand nach.
- Schreibaktionen bei Offline sperren statt stillschweigend queueing (Offline-Queue = v3). Lesezugriff zeigt letzten bekannten Stand mit Hinweis "Stand von HH:MM".
- Timeouts per `AbortSignal.timeout`, keine unendlichen Spinner. Doppelte Requests durch Client-UUID idempotent.
- 401: Sitzung abgelaufen (siehe Table Stakes). 403/409/422/429/5xx jeweils eigene verständliche Meldung (i18n-Schlüssel), 429 mit "Bitte kurz warten".
- Dauerhafter Datenverlust vermeiden: Task-Dialog-Entwurf bei Fehlschlag nicht verwerfen.

Komplexität: Med. Abhängigkeit: zentraler HttpRepository-Fehlermapper (HTTP-Status zu Repository-Fehlercodes wie `NOT_FOUND`, `CONFLICT`, `UNAUTHENTICATED`, `OFFLINE`).

### Nutzer vs. Kontakt

Typische Muster: (a) Nutzer = Kontakt (ein Verzeichnis), (b) getrennte Konzepte mit optionaler Verknüpfung (Trello: Mitglieder; Asana/Linear: nur Nutzer; CRM-ähnliche Tools: Kontakte extern).

Join hat Kontakte (Name, E-Mail, Telefon, Avatar-Initialen) als Zuweisungsziel. Empfehlung für v2.0:

- **Getrennte Entitäten beibehalten**, Kontakte bleiben gemeinsam und frei bearbeitbar (Team-Adressbuch). Zuweisung bleibt auf Kontakten (Repository-Interface unverändert, Contract-Suite grün).
- **Optionale Verknüpfung `contacts.user_id`**: Bei Registrierung wird ein Kontakt für den Nutzer angelegt oder mit vorhandenem Kontakt gleicher E-Mail verknüpft (Vorschlag mit Bestätigung, nicht stillschweigend, da E-Mail-Besitz nicht verifiziert ist: ein Fremder könnte sich mit der E-Mail eines Kontakts registrieren und "dieser Kontakt" werden. Ohne E-Mail-Verifizierung daher NICHT automatisch verknüpfen).
- Eigener Kontakt ("Ich") markiert, Summary-Begrüßung und "Meine Tasks"-Filter (Person) greifen darauf. Kontakt eines Nutzers: Name/E-Mail nur über Kontoeinstellungen änderbar, im Kontaktbereich schreibgeschützt oder gespiegelt.
- Löschen des Kontos: verknüpften Kontakt löschen oder anonymisieren (siehe Kontolöschung). Zuweisungen auf diesen Kontakt werden entfernt oder auf "Ehemaliges Mitglied" gesetzt (Empfehlung: Zuweisung entfernen, kein Personenbezug im Verlauf).
- Datenschutz: Mit offener Registrierung sieht jeder Nutzer Name/E-Mail aller anderen Nutzer (über Kontakte). Das ist in der Datenschutzerklärung zu benennen; E-Mail-Sichtbarkeit minimieren (Anzeige nur bei Kontakt-Detail, nicht in Zuweisungs-Auswahl).

Komplexität: Med. Entscheidung hat Datenmodell-Folgen, früh festlegen.

### Kontolöschung auf dem Server (DSGVO Art. 17)

- Passwort-Bestätigung, klarer Dialog mit Konsequenzen und Link "Vorher exportieren".
- Löscht: Nutzerzeile, alle Sitzungen (alle Geräte), verknüpften Kontakt (oder entpersonalisiert), Passwort-Hash. Keine Backups-Zusage nötig außer Hinweis in der Datenschutzerklärung zur Aufbewahrung von Backups (später Deployment).
- **Gemeinsame Inhalte:** Tasks, die der Nutzer angelegt hat, gehören dem Team und bleiben (Urheber auf NULL, `ON DELETE SET NULL`), außer es handelt sich um reinen Personenbezug (Zuweisung entfernen). Das muss in Datenschutzerklärung und Löschdialog stehen. Alternative "Meine Tasks mitlöschen" nur als Opt-in, da es Team-Arbeit zerstört.
- Anhänge, die der Nutzer hochlud, bleiben am Task (Teil des Tasks). Hinweis ausgeben, dass hochgeladene Bilder personenbezogen sein können, Nutzer kann sie vorher selbst löschen.
- Transaktional, mit Rückmeldung und Weiterleitung auf Startseite plus Statusmeldung. Letzter Nutzer löscht: Board bleibt leer bestehen.
- Gast: unverändert lokale Löschung (v1.0).

Komplexität: Med. Abhängigkeit: Fremdschlüssel-Strategie (`SET NULL` vs `CASCADE`) im Schema.

### Sitzungs-UX und "Überall abmelden"

- Logout-Aktion immer erreichbar; nach Logout Weiterleitung zur Login-Seite, Cache sensibler Seiten verhindern (`Cache-Control: no-store` für API, Zurück-Taste zeigt sonst Board aus bfcache/Cache: `pageshow`-Handler prüft Sitzung oder `no-store`).
- "Auf allen Geräten abmelden": Button im Konto, Bestätigung per Statusmeldung "N weitere Sitzungen beendet". Automatisch bei Passwortänderung für alle anderen Sitzungen.
- Wechsel Gast zu Konto und zurück: klare Anzeige des Modus (Badge "Gast, lokale Demo" gegenüber "Team-Board") damit Nutzer nie verwechseln, wo Daten liegen; ARIA-Beschriftung im Header.
- Mehrere Tabs: Logout in einem Tab erkennt der andere beim nächsten Poll (401) und leitet um; optional `BroadcastChannel`/`storage`-Event (LocalStorage nur für nicht-sensible Flags).

Komplexität: Low-Med.

## Feature-Abhängigkeiten

```
Schema + Migrationen -> Auth (Nutzer, Sitzungen) -> geschützte API
HttpRepository (Fehlermapper) -> Versionen/409 -> Move mit Version -> Konflikt-UX
Versionen + Revisionszähler/Tombstones -> Polling -> "geändert"-Hinweis -> Puffern während Interaktion
Anhang-Speicherentscheidung -> Upload/Auslieferung -> Undo-Löschen (Soft-Delete) -> Waisen-Cleanup
Auth + Nutzer/Kontakt-Modell -> Zuweisung registrierter Nutzer -> Kontolöschung (FK-Strategie)
Bulk-Import (Transaktion, Merge) -> Migrations-UI (Vorschau/Bestätigung) <- Auth + Contract-Suite
Contract-Suite gegen HttpRepository -> Tausch Gast (Idb) / Konto (Http) per Modus im Bootstrap
```

Bestehende Abhängigkeiten aus v1.0: Repository-Interface und Contract-Suite (Gate für HttpRepository), UUIDs (Idempotenz), Fractional Index und Versionen im Modell, `delete()`/`restoreDeleted()`-Snapshot (muss nachgebildet werden), Export/Import-Format `join-export` v1, i18n-Schlüsselgleichheitstest (neue Fehlermeldungen in DE und EN), axe-Tests (neue Dialoge, Statusregionen, Konfliktpanel).

## A11y-/DSGVO-Implikationen (Querschnitt)

| Thema | Anforderung |
|---|---|
| Statusmeldungen (Sync, Konflikt, Offline, Import-Ergebnis) | `role="status"`/`aria-live="polite"`, nur bei echter Änderung, gebündelt; Fehler als `role="alert"` sparsam (WCAG 4.1.3) |
| Automatische Aktualisierung | Pause/Aus-Schalter und manuelles Aktualisieren (WCAG 2.2.2), kein Fokusverlust, kein Layout-Sprung unter Fokus (2.4.3, 2.4.11) |
| Auth-Formulare | Labels, `autocomplete` (`username`, `current-password`, `new-password`), Fehler mit Beschreibung und Fokus auf erstes Feld mit Fehler (3.3.1, 3.3.3), Passwort-Manager erlaubt (3.3.8 Accessible Authentication: kein Kognitionstest, kein Paste-Verbot) |
| Rate-Limit-Sperre (429) | Zeitangabe als Text, nicht nur Timer (WCAG 2.2.1 Zeitvorgaben) |
| Session-Ablauf | Vorwarnung nicht nötig, aber Datenverlust vermeiden (2.2.1/3.3.4) |
| Löschung irreversibel | Bestätigung mit Beschreibung der Folgen (3.3.4 Fehlervermeidung bei rechtlichen/Datenänderungen) |
| Datenschutzerklärung | Update nötig: Server-Verarbeitung, Sitzungs-Cookie (technisch notwendig, § 25 Abs. 2 TDDDG, kein Banner), gespeicherte Daten, Löschfristen, Sichtbarkeit von Teamdaten, Auftragsverarbeitung später beim Hosting |
| Logs | keine Personenbezüge/IPs dauerhaft; kurze Rotation |
| Kein Drittanbieter-Request | Keine externen Captcha-/Leak-Check-/Avatar-Dienste |

## MVP-Empfehlung

Priorisieren:
1. Schema, Auth (Registrierung, Login, Logout, Session, Passwort ändern, Rate-Limit, CSRF) und HttpRepository gegen Contract-Suite.
2. Gemeinsames Board mit Versionen inklusive `moveTask`, 409-Handling mit Rollback plus Statusmeldung.
3. Polling (ETag/Revision, Pause bei hidden, "geändert"-Hinweis, Puffern während Interaktion) plus Netzwerk-Fehler-UX.
4. Anhänge Server (Upload mit Validierung, authentifizierte Auslieferung, Soft-Delete für Undo).
5. Nutzer/Kontakt-Verknüpfung, Kontolöschung mit definierter FK-Strategie, Import/Migration mit Vorschau (Append-only).
6. Differenzierer als Bonus: "Überall abmelden", Feldweises Merge/Konfliktpanel, Export des Server-Boards.

Zurückstellen: Sitzungsliste mit Geräten, Konfliktpanel mit Feldvergleich (zuerst einfache Variante), Passwort-Blocklist.

## Sources

- Domänenwissen zu Trello, Planka, Focalboard, Linear, Notion, GitHub Projects (Konflikt- und Sync-Muster): MEDIUM, nicht live geprüft.
- OWASP Session Management, Password Storage und CSRF Prevention Cheat Sheets (Empfehlungen zu opaken Sitzungs-IDs, HttpOnly/SameSite, Origin-Prüfung, Argon2id/scrypt): MEDIUM, vor Umsetzung gegen aktuelle Fassung prüfen.
- NIST SP 800-63B (Passwortlänge statt Zusammensetzungsregeln): MEDIUM.
- WCAG 2.2 (2.2.1, 2.2.2, 2.4.3, 2.4.11, 3.3.1, 3.3.4, 3.3.8, 4.1.3): HIGH für die Kriterien, MEDIUM für die Anwendung auf Sync-UX.
- DSGVO Art. 17, 20, 25; § 25 Abs. 2 TDDDG (bereits im Projekt verwendet): MEDIUM, juristische Prüfung bleibt Aufgabe (LEG-01).
- Projektkontext: `.planning/PROJECT.md` (HIGH).
- Zu verifizieren in Phase-Research: Hono `csrf`/Cookie-Helper-Verhalten und `__Host-`-Präfix auf localhost, Größenlimits für Multipart in Hono/`@hono/node-server`.
