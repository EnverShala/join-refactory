# Domain Pitfalls: Backend (v2.0) nachrüsten

**Domain:** Session-Auth-REST-Backend (Hono + PostgreSQL) an eine bestehende offline-first Vanilla-MPA mit IndexedDB-Repository anbauen
**Researched:** 2026-12-24
**Gesamtvertrauen:** MEDIUM. Die Sicherheits-, Concurrency- und Postgres-Muster sind etabliert (OWASP-Cheat-Sheets, Postgres-Doku), stammen hier aber aus Fachwissen ohne Primärquellen-Abruf in dieser Session. Konkrete Parameterwerte (Argon2/scrypt), Hono-Middleware-Namen und Node-API-Verfügbarkeit (`crypto.argon2`) vor Einsatz per Context7 bzw. Doku prüfen. Rechtliche Aussagen (DSGVO, Aufbewahrung) juristisch prüfen lassen.

Legende: Phase = Vorschlag, wo das Thema gelöst werden muss. Vorgeschlagene Phasen: **P-A** Server-Fundament (Hono, Postgres, Docker, Migrationen, Test-DB), **P-B** Auth (Registrierung, Login, Sessions, CSRF), **P-C** Board-API (CRUD, Versionen, Moves), **P-D** HttpRepository und Sync (Polling, Fehler-UX, Moduswechsel), **P-E** Import, Anhänge, Konto löschen, DSGVO-Abschluss.

---

## Kritische Pitfalls (Rewrite- oder Sicherheitsrisiko)

### K1: Gast- und Server-Daten vermischen sich (zwei Wahrheiten im selben Browser)
**Was schiefgeht:** Die IndexedDB-Datenbank heißt für Gast und angemeldeten Nutzer gleich, oder der `HttpRepository` fällt bei Netzfehler stillschweigend auf IndexedDB zurück. Gast-Demodaten tauchen im Konto auf (oder umgekehrt), Server-Daten bleiben nach Logout lokal liegen und der nächste Nutzer am selben Rechner sieht sie. Auch: Writes im Offline-Fall landen lokal und werden nie synchronisiert.
**Warum:** Das Repository-Interface ist austauschbar, daher wirkt ein Fallback bequem. Die v1-Auth-Simulation kennt nur "lokal".
**Konsequenzen:** Datenleck zwischen Nutzern (DSGVO), verlorene Änderungen, nicht reproduzierbare Bugs.
**Prävention:**
- Genau EIN Modus pro Sitzung, explizit: `mode = 'guest' | 'server'`, einmal beim Seitenstart aus dem Sessionzustand (`GET /api/me`) bestimmt, nie zur Laufzeit gewechselt. Factory `createRepository(mode)`; kein Fallback-Pfad zwischen den Implementierungen.
- Gast-DB behält einen eigenen Namen (`join-guest`); der Server-Modus nutzt IndexedDB höchstens als Cache mit separatem Namen (`join-cache-<userId>`) oder gar nicht (empfohlen für v2.0: kein Offline-Schreiben, kein Cache).
- Beim Logout: Cache löschen, `localStorage`-Präferenzen (Theme, Sprache) bleiben.
- Gast sieht niemals Server-Aufrufe (Test: Netzwerk-Mock schlägt bei jedem `/api`-Request im Gastmodus fehl).
- Contract-Suite gegen beide Implementierungen, plus Test "Wechsel Gast zu Konto verändert keine Daten".
**Warnzeichen:** `catch` im `HttpRepository`, das auf `IdbRepository` ausweicht; gemeinsamer DB-Name; Gast-Seed erscheint nach Login.
**Phase:** P-D (Entscheidung schon in P-A festhalten).

### K2: Import von `join-export` v1 als Massenschreibzugriff ohne Validierung (Mass Assignment, DoS, IDOR)
**Was schiefgeht:** Der Import-Endpunkt nimmt das JSON 1:1 an und schreibt Felder wie `id`, `version`, `createdBy`, `position`, `archived` direkt in die Tabellen. IDs aus dem Export kollidieren mit Server-IDs oder überschreiben Daten anderer Nutzer; ein präpariertes Export-File ist ein Angriffsvektor (riesig, tief verschachtelt, Blobs).
**Prävention:**
- Import ist ein serverseitiger Befehl `POST /api/import` mit striktem Schema (Whitelist pro Entität, unbekannte Felder verwerfen oder ablehnen), Größenlimit (Body, Anzahl Tasks, Anhänge), alles in EINER Transaktion (alles oder nichts).
- Server vergibt neue UUIDs und mappt Referenzen (Zuweisung, Label, Spalte, Subtask) per ID-Remap-Tabelle; `version` startet bei 1, `createdBy` kommt aus der Session, Fractional-Index wird neu berechnet oder validiert.
- Kontakte/Labels/Spalten aus Import mit bestehenden Board-Daten zusammenführen oder abweisen: Vorab festlegen, ob der Import ins gemeinsame Board hinzufügt (Duplikate!) und eine Vorschau mit Zählern zeigen. Es gibt EIN gemeinsames Board: Import kann fremde Sicht verändern, daher Bestätigung.
- Idempotenz: Import-Token oder Hash, damit doppeltes Klicken nicht doppelt importiert.
- Anhänge: Blobs aus dem Export (base64 oder Blob-Verweis) gegen Größen- und Typlimit prüfen (siehe M6).
**Warnzeichen:** `INSERT ... SELECT * FROM json_populate_recordset(...)` direkt auf Zieltabelle; Import behält Original-IDs.
**Phase:** P-E.

### K3: Session-Cookie falsch konfiguriert (Flags, Prefix, localhost vs. Produktion)
**Was schiefgeht:**
- `Secure` fehlt in Produktion, oder wird in Dev gesetzt und das Cookie wird dann nicht gespeichert. Chromium und Firefox behandeln `http://localhost` als sicheren Kontext (Secure-Cookies funktionieren), Safari nicht zuverlässig. Auf `http://127.0.0.1` oder einem LAN-Host (Handy-Test) fehlt das Cookie dagegen.
- `__Host-`-Prefix verlangt `Secure`, `Path=/` und kein `Domain`; in Dev ohne HTTPS bricht er.
- `SameSite=None` "damit es läuft" statt Lax/Strict, Frontend und API auf verschiedenen Ports/Origins (CORS plus `credentials: 'include'`) statt same-origin.
- Cookie-Lebensdauer unklar (Session-Cookie vs. 30 Tage), keine serverseitige Ablaufzeit.
**Prävention:**
- Frontend und API same-origin ausliefern (Dev: `serve.mjs` proxyt `/api` an Hono, oder Hono liefert statische Dateien). Dann entfällt CORS komplett und `SameSite=Lax` genügt. Kein `Access-Control-Allow-Origin: *`, nie mit Credentials.
- Cookie-Konfiguration in EINER Funktion, gesteuert über `NODE_ENV`/`COOKIE_SECURE`: Prod `__Host-sid; HttpOnly; Secure; SameSite=Lax; Path=/`, Dev `sid` ohne Prefix, `Secure` nur wenn HTTPS. Test, der die Prod-Flags aus einer Prod-Konfiguration prüft (nicht nur Dev).
- Hinter Reverse-Proxy (nginx/Caddy): `trust proxy`-Äquivalent bewusst setzen, sonst sieht Hono `http` und setzt falsche Flags bzw. falsche Client-IP (siehe M2, M9).
- Serverseitiger Session-Speicher in Postgres (Tabelle `sessions`: Hash des Tokens, `user_id`, `created_at`, `expires_at`, `last_seen_at`); Absolute (z. B. 30 Tage) und Idle-Timeout (z. B. 7 Tage); Cleanup-Job.
**Warnzeichen:** Cookie erscheint in DevTools nicht; Login klappt auf localhost, nicht auf dem Handy; `SameSite=None` im Code.
**Phase:** P-B.

### K4: Session-Fixation und schwache Session-Tokens
**Was schiefgeht:** Die Session-ID bleibt beim Login dieselbe (Fixation); Token aus `Math.random()` oder UUIDv4 mit Zeitanteil; Token im Klartext in der DB (DB-Leak = alle Sessions übernehmbar); Logout löscht nur das Cookie clientseitig; Passwortänderung beendet andere Sessions nicht.
**Prävention:**
- Token = `crypto.randomBytes(32)` (base64url), in der DB nur SHA-256-Hash speichern.
- Bei Login IMMER neue Session erzeugen und eine eventuell vorhandene alte verwerfen. Gleiches bei Registrierung und Passwortwechsel.
- Logout: Zeile serverseitig löschen UND Cookie mit `Max-Age=0` überschreiben (gleiche Flags/Pfad, sonst wird es nicht gelöscht).
- Passwort ändern: alle anderen Sessions des Nutzers löschen; aktuelle neu ausstellen. Konto löschen: alle Sessions kaskadierend.
- Pre-Login-Cookies gar nicht erst vergeben (keine anonymen Sessions).
**Warnzeichen:** Cookie-Wert vor und nach Login identisch; `sessions.token` im Klartext.
**Phase:** P-B.

### K5: CSRF unterschätzt, weil "SameSite=Lax reicht"
**Was schiefgeht:** Lax schützt nicht bei same-site-Angriffen (Subdomains), nicht bei GET mit Nebenwirkung, und ältere/abweichende Browser verhalten sich anders. State-ändernde Endpunkte als GET (`/api/logout`), `Content-Type`-Prüfung fehlt (Form-POST mit `text/plain` trifft JSON-Parser), CORS-Preflight wird als Schutz missverstanden.
**Prävention:**
- Mehrschichtig: (1) `SameSite=Lax` (oder Strict), (2) Origin-/`Sec-Fetch-Site`-Prüfung für alle nicht-sicheren Methoden (Hono bringt eine CSRF-Middleware mit; Verhalten und Optionen der aktuellen Version per Context7 prüfen und für `Origin` fehlend explizit entscheiden), (3) Mutationen nur mit `Content-Type: application/json` akzeptieren (415 sonst), (4) keine Mutationen per GET.
- Optional zusätzlich Double-Submit-/Custom-Header (`X-Requested-With`), billig und robust.
- Login-CSRF mitdenken (Angreifer loggt Opfer in sein Konto ein): Origin-Prüfung auch auf `/api/login` und `/api/register`.
- Test: Request mit fremdem `Origin` und gültigem Cookie liefert 403.
**Warnzeichen:** Keine Origin-Prüfung; Logout per Link; JSON-Parser akzeptiert jeden Content-Type.
**Phase:** P-B.

### K6: Verschieben mit Fractional Index: Kollisionen, Präzisionsverlust, Last-Write-Wins bleibt
**Was schiefgeht:**
- Zwei Clients schieben gleichzeitig zwischen dieselben Nachbarn: beide erzeugen denselben Mittelwert-Schlüssel, Reihenfolge ist nicht mehr eindeutig (Tie).
- Der Client berechnet den Schlüssel aus seinem veralteten Nachbarbild, der Server nimmt ihn ungeprüft an.
- Wiederholtes Einfügen an derselben Stelle verlängert Schlüssel unbegrenzt (Fließkomma-Präzisionsverlust bei `double`/`numeric`-Mittelwert, oder Stringlänge wächst).
- Die v1-Entscheidung `moveTask` ohne Version (Last-Write-Wins) wird mitgeschleppt; Spaltenwechsel und Reihenfolge werden in zwei Requests aufgeteilt (Zwischenzustand sichtbar, Teilfehler).
**Prävention:**
- Move ist EIN atomarer Befehl: `POST /api/tasks/:id/move { toColumnId, beforeId | afterId, expectedVersion }`. Der Server berechnet den Schlüssel selbst aus den aktuellen Nachbarn in einer Transaktion (Nachbarn per `SELECT ... FOR UPDATE` oder pro Spalte Advisory-Lock `pg_advisory_xact_lock(hashtext(column_id))`), nicht der Client.
- Schlüsseltyp: String-Fractional-Index (z. B. base62 wie bei "fractional-indexing", handgeschrieben, ca. 40 Zeilen) mit Spalte `COLLATE "C"` für Sortierung nach Bytes. Sortierung nach Locale-Collation zerstört die Reihenfolge (siehe M8). Zusätzlich UNIQUE `(column_id, position)` als Sicherheitsnetz; bei Kollision Retry bzw. Rebalancing.
- Rebalancing-Pfad, wenn Schlüssellänge einen Grenzwert (z. B. 32 Zeichen) überschreitet: Spalte in einer Transaktion neu nummerieren und Versionen der betroffenen Tasks erhöhen (oder Position getrennt von der Task-Version versionieren, siehe unten).
- Entscheidung treffen: Erhöht ein Move `tasks.version`? Empfehlung: Ja, aber ein Move darf wegen eines Konflikts auf ANDERE Felder (Titel-Edit, anderer Nutzer) nicht scheitern. Zwei Möglichkeiten: Move prüft nur `expectedVersion` gegen die Task-Version ODER Move ist versionsfrei idempotent und nur Felder-Edits sind versioniert. Dokumentieren, testen, im Frontend identisch behandeln.
- Concurrency-Test mit `Promise.all` von N parallelen Moves; Invariante: alle Positionen in der Spalte eindeutig und deterministisch sortiert.
**Warnzeichen:** `position = (a + b) / 2` im Client; zwei Tasks mit gleicher Position; Move macht zwei Requests.
**Phase:** P-C (Algorithmus), P-D (Rollback-UX).

### K7: Optimistisches Locking nur halb: Lost Updates trotz `version`
**Was schiefgeht:** `UPDATE tasks SET ... WHERE id = $1` ohne `AND version = $2`; Version wird im Client erhöht statt im Server; Prüfung per `SELECT` und anschließend `UPDATE` (Race); 409 wird vom Frontend wie ein Netzfehler behandelt und die Eingabe geht verloren; Teil-Updates (PATCH) überschreiben Felder, die der Nutzer nicht angefasst hat, weil der Client das ganze Objekt schickt.
**Prävention:**
- Atomar: `UPDATE tasks SET ..., version = version + 1 WHERE id = $1 AND version = $2 RETURNING *`; 0 Zeilen heißt 409 (oder 404, mit zweiter Abfrage unterscheiden). Version nur serverseitig erhöhen, `ETag`/`If-Match` oder Feld `expectedVersion` im Body.
- PATCH sendet nur geänderte Felder (Feld-Level-Merge möglich, wenn Server die geänderten Felder mit dem Stand vergleicht) oder 409 mit aktuellem Stand zurückgeben.
- Löschen ebenfalls versioniert (`DELETE ... WHERE id AND version`), sonst löscht man eine zwischenzeitlich bearbeitete Aufgabe.
- Frontend: 409 öffnet nicht stillschweigend, sondern zeigt den Konflikt ("Jemand hat diese Aufgabe geändert", Optionen: Meine Änderung auf neuen Stand anwenden / Verwerfen), mit erhaltener Nutzereingabe (Dialog bleibt offen). Rollback des optimistischen Moves mit Ansage (siehe M10).
- Contract-Suite um Konfliktfälle erweitern (`VERSION_CONFLICT` als Fehlercode im Repository-Interface, in IDB und HTTP identisch).
- Nebenläufige Abhängigkeiten: Spalte löschen, die noch Tasks enthält; Kontakt löschen, der zugewiesen ist; Label löschen: Verhalten serverseitig per Fremdschlüssel/Transaktion festlegen und gleich zur IDB-Implementierung halten.
**Warnzeichen:** `UPDATE` ohne Versionsbedingung im Log; Test mit zwei parallelen Updates passt nur zufällig.
**Phase:** P-C.

### K8: Authentifizierung ohne Autorisierung auf Objektebene (IDOR, auch bei EINEM gemeinsamen Board)
**Was schiefgeht:** "Alle sehen alles" verleitet dazu, nur zu prüfen, dass JEMAND eingeloggt ist. Folgen: Kontakt- oder Konto-Daten anderer Nutzer (E-Mail, Passwort-Hash) lassen sich per `GET /api/users/:id` abrufen; `PATCH /api/users/:id` ändert fremde Profile; Anhänge per `GET /api/attachments/:id` ohne Prüfung; Session-Endpunkte listen fremde Sessions; Listen-Endpunkte liefern Spalten wie `password_hash`, `email`, weil `SELECT *` serialisiert wird.
**Prävention:**
- Trenne klar: gemeinsame Board-Daten (Tasks, Spalten, Labels, Kontakte) = alle angemeldeten Nutzer; persönliche Daten (Konto, Sessions, Prefs) = nur eigener Nutzer, `userId` NIE aus Pfad/Body, immer aus der Session.
- Zentrale Auth-Middleware auf `/api/*` (Default deny, öffentlich nur `register`, `login`, `health` per Allowlist) statt Prüfung in jedem Handler.
- Explizite Response-DTOs (Whitelist), nie `SELECT *` oder `row` direkt serialisieren. `password_hash` nie in einer Abfrage, die serialisiert wird.
- Mass Assignment: Body-Schema je Endpunkt mit Whitelist (`title`, `description`, ...), serverseitig gesetzte Felder (`id`, `version`, `created_by`, `created_at`) werden ignoriert oder mit 400 abgelehnt; kein `UPDATE ... SET` aus `Object.keys(body)` ohne Allowlist.
- Eigene Kontakte vs. Konten: Klären, ob Kontakte (Zuweisungsziele) mit Konten verknüpft sind. Wenn ja, keine Konto-E-Mails in Kontakt-Antworten leaken.
- Negativ-Tests je Endpunkt: unauthentifiziert 401; fremde Konto-Ressource 403/404.
**Warnzeichen:** Handler lesen `req.body.userId`; `SELECT *`; fehlender Default-deny.
**Phase:** P-B (Middleware), P-C (DTOs/Schemas).

### K9: SQL-Injection durch Dynamik (Sortierung, Filter, Spaltennamen)
**Was schiefgeht:** Parametrisierte Werte sind Standard, aber dynamische Teile (ORDER BY, Spaltenliste für PATCH, Suche mit `LIKE`, `IN`-Listen) werden per String gebaut. Suchbegriffe mit `%`/`_` verändern die Semantik (kein Injection, aber falsche Treffer und DoS durch Pattern).
**Prävention:**
- Alle Werte als `$n`-Parameter (postgres.js: Tagged Template, nie `sql.unsafe` mit Nutzerdaten). Dynamische Identifier nur aus fester Allowlist (`const SORTABLE = {title:'title', due:'due_date'}`).
- PATCH-Spaltenliste aus Schema-Allowlist, nicht aus Body-Keys.
- `LIKE`-Suche: Wildcards escapen (`\%`, `\_`) oder Volltextsuche; Länge begrenzen. Filter/Suche bleiben in v2.0 clientseitig, wenn das Board klein ist (das spart eine ganze Fehlerklasse).
- Postgres-Rolle der App ohne `SUPERUSER`/`CREATEDB`, Migrationsrolle getrennt.
**Warnzeichen:** Template-Literale mit `${}` in SQL ohne Tagged-Template-Treiber; `sql.unsafe`.
**Phase:** P-A (Konvention), P-C.

---

## Moderate Pitfalls

### M1: Benutzer-Enumeration bei Registrierung und Login
**Was schiefgeht:** "E-Mail bereits vergeben" verrät Konten; Login antwortet für unbekannte E-Mail schneller (kein Hash berechnet) als für falsches Passwort (Timing); unterschiedliche Fehlertexte oder Statuscodes; Antwortgröße unterschiedlich.
**Spannung:** Offene Registrierung ohne E-Mail-Verifikation (kein Mailversand in v2.0) kann Enumeration NICHT vollständig verhindern, weil die Registrierung bei Duplikat zwangsläufig scheitern muss.
**Prävention:**
- Login: immer dieselbe Meldung ("E-Mail oder Passwort falsch") und derselbe Status 401. Bei unbekanntem Konto trotzdem einen Dummy-Hash verifizieren (fester, einmalig beim Start berechneter Hash mit denselben Parametern), damit die Zeit gleich ist.
- Registrierung: ehrlich dokumentieren, dass Duplikat-E-Mail erkennbar ist (Akzeptanz, da ohne Mailversand nicht anders lösbar); dafür strenges Rate-Limit pro IP für `/register` und Login. Keine Hinweise wie "Nutzer existiert" im Login.
- E-Mail normalisieren (`trim`, Unicode NFC, lowercase) und mit `UNIQUE` auf `lower(email)` bzw. `citext` absichern; Race zweier Registrierungen über Constraint-Verletzung (`23505`) abfangen, nicht über vorheriges `SELECT`.
- Timing-sichere Vergleiche (`crypto.timingSafeEqual`) bei Token-Vergleich; Hash-Bibliotheken verifizieren meist selbst timing-sicher.
**Warnzeichen:** Login-Antwort für unbekannte E-Mail im Test messbar schneller.
**Phase:** P-B.

### M2: Rate-Limiting und Brute-Force: falsche Schlüssel, falsche IP, Speicherleck
**Was schiefgeht:**
- Limit nur pro IP: hinter Reverse-Proxy sehen alle dieselbe IP (alle gesperrt) oder `X-Forwarded-For` wird blind vertraut (Angreifer setzt Header selbst und umgeht das Limit).
- Limit nur pro Konto: Angreifer sperrt gezielt fremde Konten (Account-Lockout als DoS).
- In-Memory-Zähler wachsen unbegrenzt und gehen beim Neustart verloren.
- Test-Läufe treffen das Limit und machen E2E flaky.
**Prävention:**
- Kombination: Limit pro IP (grob, z. B. 20 Versuche/10 min) UND pro normalisierter E-Mail (weich, mit steigender Verzögerung statt hartem Lockout). Fehlversuch-Tabelle in Postgres oder Map mit TTL-Cleanup; für eine einzelne Instanz reicht In-Memory mit Ablauf.
- Proxy-Vertrauen konfigurierbar (`TRUSTED_PROXY_HOPS`), nur dann `X-Forwarded-For` auswerten, sonst Socket-IP. Deployment ist API-04, aber die Konfigurationsstelle jetzt anlegen.
- Hash-Kosten selbst schützen: Argon2/scrypt sind CPU-/RAM-schwer. Ohne Limit ist `/login` ein DoS-Hebel. Gleichzeitige Hash-Operationen begrenzen (Semaphore, z. B. 2 bis 4), `429` mit `Retry-After`.
- Test-Umgebung: Limits per Config hochsetzen, aber EINEN dedizierten Test, der das Limit mit produktiven Werten prüft.
- Frontend: 429 mit verständlicher Meldung und `Retry-After`-Anzeige, a11y-Ansage (siehe M10).
**Phase:** P-B.

### M3: Passwort-Hashing: falsche Parameter, Blockieren der Event-Loop, Migration von PBKDF2
**Was schiefgeht:**
- Zu schwache Parameter (scrypt mit Default `N=16384`; Argon2 mit minimalem Speicher), oder so starke, dass `/login` den Server mit parallelen Anmeldungen in OOM treibt (Argon2 mit 64 MiB × 20 parallele Logins).
- Synchrone Varianten (`scryptSync`) blockieren die Event-Loop, alle API-Anfragen stocken.
- Parameter nicht im Hash gespeichert, sodass spätere Erhöhung alle Konten bricht.
- Native Argon2-Pakete (`argon2` npm) bringen Build-Probleme (node-gyp, Windows-Toolchain) und eine Laufzeit-Abhängigkeit; Node-Built-in-Argon2 existiert nur in neueren Node-Versionen (Verfügbarkeit in der eingesetzten Version prüfen, MEDIUM).
- Das lokale PBKDF2-(600 000)-Verfahren aus v1 wird versehentlich ins Backend kopiert.
**Prävention:**
- Entscheidung: `crypto.scrypt` (async, in Node eingebaut, keine Abhängigkeit, passt zum Zero-Dependency-Ziel) mit mindestens `N=2^17, r=8, p=1` (ca. 128 MiB; OWASP nennt diese Größenordnung, aktuelle Empfehlung vor Einsatz prüfen; `maxmem` entsprechend erhöhen, sonst wirft Node einen Fehler). Alternativ eingebautes Argon2id, falls die Node-LTS es bietet (OWASP-Minimum grob `m=19 MiB, t=2, p=1`, bzw. `m=46 MiB, t=1`).
- Gespeichertes Format selbstbeschreibend: `scrypt$N$r$p$salt$hash` (bzw. PHC-String), Salt 16 Byte aus `randomBytes`, Rehash-bei-Login, wenn Parameter veraltet.
- Nur asynchrone Varianten; Hash-Concurrency begrenzen (siehe M2). Messen: Ziel 100 bis 300 ms pro Hash auf Zielhardware, nicht auf dem Dev-Rechner raten.
- Passwortregeln: Länge ≥ 8 (besser 12), Maximum großzügig (z. B. 128, wegen DoS), KEINE Kompositionszwänge; Unicode NFKC-normalisieren vor dem Hashen; Pepper optional (Env-Secret).
- Tests mit niedrigen Parametern (Config), sonst werden Unit-/E2E-Läufe minutenlang.
**Warnzeichen:** `scryptSync` im Code; `N` nicht im gespeicherten Hash; Server-RAM spitzt bei Login-Last.
**Phase:** P-B.

### M4: Polling: Last, veraltete Daten, Race mit eigenen Änderungen
**Was schiefgeht:**
- Jeder Tab pollt alle 2 s; N Nutzer × M Tabs erzeugen Dauerlast; hintergründige Tabs pollen weiter (Browser drosseln Timer, aber nicht auf Null).
- Poll-Antwort überschreibt die gerade laufende optimistische Änderung ("Karte springt zurück") oder ein offenes Bearbeiten-Formular.
- Jeder Poll lädt das ganze Board (Anhänge-Metadaten, alle Felder) statt Änderungen.
- Poll bei Fehlern ohne Backoff hämmert auf einen kaputten Server; Antworten treffen außer der Reihe ein (alter Poll überholt neuen).
- Fokus geht verloren, weil beim Poll das Board neu gerendert wird (a11y!), Screenreader sagen bei jedem Poll etwas an.
**Prävention:**
- Günstige Abfrage: `GET /api/board?since=<revision>` mit globaler monotonen Revision (Postgres-Sequenz bzw. `board_revision`-Zähler oder `updated_seq`-Spalte, NICHT Zeitstempel, siehe M5) und `304`/leere Antwort bei Nichtänderung (`ETag`). Löschungen als Tombstones (`deleted_at`) oder Revisionslog, sonst sieht der Client gelöschte Karten nie verschwinden.
- Intervall 5 bis 15 s, Jitter, `document.visibilityState`-Pause (beim Sichtbarwerden sofort ein Poll), exponentieller Backoff bei Fehlern, nur ein Poll gleichzeitig in Flight (`AbortController`, Sequenznummer verwerfen alter Antworten). Poll pausiert während eines Moves/Speicherns und bei offenem Editier-Dialog (oder markiert den Konflikt statt zu überschreiben).
- Merge statt Ersetzen: Aufgaben per `id` und `version` abgleichen, nur geänderte Karten im DOM aktualisieren (Fokus bleibt, keine Ansage). Eine neutrale, seltene Ansage ("Board aktualisiert: 2 Änderungen") optional und nur wenn Nutzer nicht gerade interagiert.
- Mehrere Tabs: Poll nur im führenden Tab (`BroadcastChannel`/Web Locks) als Optimierung, nicht als Voraussetzung.
**Warnzeichen:** `setInterval(fetchAll, 2000)`; komplettes Re-Render pro Poll; Fokus springt nach 5 s.
**Phase:** P-D.

### M5: Zeit und Uhren: Clock Skew
**Was schiefgeht:** Client-Zeit als Wahrheit (`updatedAt` aus dem Browser), Poll mit `since=<Zeitstempel>` verpasst Änderungen bei Uhrabweichung oder gleichzeitigen Commits (Transaktion mit älterem `now()` committet später als der Poll); Session-Ablauf mit Client-Uhr; Fälligkeitsdatum ("heute") durch Zeitzone verschoben; Postgres-`timestamp` ohne Zeitzone.
**Prävention:**
- Alle Zeitstempel serverseitig (`timestamptz`, `now()`); Client schickt nie `createdAt`/`updatedAt`. Für Sync Revisionsnummer statt Zeit (siehe M4). Wenn Zeit nötig, `since` als Server-Wert zurückgeben und unverändert zurückschicken, mit Überlappungsfenster.
- Fälligkeit als `date` (ohne Zeit/Zone), wie in v1; Anzeige per `Intl` in Browser-Zone. "Überfällig" clientseitig mit lokalem Datum, dokumentieren.
- Session-Ablauf nur serverseitig prüfen; im Client keine Ablaufzeit raten.
- Tests mit eingefrorener Zeit (injizierbare Uhr in Server-Modulen).
**Phase:** P-C/P-D.

### M6: Anhänge: Große Uploads (DoS), Speicherung in der DB, Typ-Täuschung
**Was schiefgeht:** Body wird komplett in den Speicher gelesen (`await c.req.json()` bei 200 MB); kein Limit im Hono-Server oder Reverse-Proxy; base64 im JSON (+33 %); Anhänge als `bytea` in jeder Task-Zeile werden bei jedem Board-Poll mitgeladen; SVG/HTML-Uploads als Stored XSS; Content-Type vom Client vertraut; Dateien öffentlich ohne Auth abrufbar; v1 entfernt EXIF clientseitig, der Server darf sich darauf nicht verlassen.
**Prävention:**
- Eigene Endpunkte: `POST /api/tasks/:id/attachments` mit `multipart` oder rohem Body; hartes Limit per `Content-Length` UND beim Streamen zählen (Abbruch bei Überschreitung, `413`). Hono-Body-Limit-Middleware nutzen und im Proxy (`client_max_body_size`) spiegeln. Limits: pro Datei (z. B. 5 MB), pro Task (Anzahl), global pro Nutzer (Quota).
- Nur Raster-Bilder (JPEG/PNG/WebP) per Magic-Bytes prüfen, SVG ablehnen; Auslieferung mit festem `Content-Type`, `X-Content-Type-Options: nosniff`, `Content-Disposition` passend, hinter Auth, `Cache-Control: private`. Strikte CSP `default-src 'self'` unterstützt `img-src 'self'`; `blob:` nur falls nötig explizit.
- Speicherung: Blobs in separater Tabelle oder Large Objects/Dateisystem; Board-Antwort enthält nur Metadaten und URL. Bilder lazy per `<img src="/api/attachments/:id">` (Cookie wird mitgesendet, same-origin).
- Serverseitig EXIF/Metadaten nicht verlassen: entweder ablehnen, wenn EXIF vorhanden, oder dokumentieren, dass der Client verantwortlich ist (Datenschutz-Hinweis); Server rechnet keine Bilder um (keine Abhängigkeit).
- Beim Import (K2) dieselben Limits.
- Aufräumen: Task löschen löscht Anhänge (FK `ON DELETE CASCADE`); verwaiste Blobs per Job.
**Warnzeichen:** Speicherverbrauch steigt bei Upload; Board-Poll dauert Sekunden; SVG wird angenommen.
**Phase:** P-E.

### M7: Migrationen: Nummerierte SQL-Dateien ohne Disziplin
**Was schiefgeht:** Migrationen laufen doppelt oder parallel (zwei Serverstarts); bereits angewandte Migration wird nachträglich editiert (Checksummen-Drift); fehlgeschlagene Migration lässt halben Zustand zurück (DDL außerhalb Transaktion); `CREATE INDEX CONCURRENTLY` in Transaktion; destruktive Änderung ohne Datensicherung; Schema der Test-DB weicht von Entwicklungs-DB ab; Reihenfolge `010` vs. `10` (String-Sortierung).
**Prävention:**
- Kleiner eigener Runner (ca. 50 Zeilen): Tabelle `schema_migrations(version, checksum, applied_at)`, sortiert nach numerischem Präfix mit fester Breite (`0001_...sql`), pro Migration eine Transaktion, `pg_advisory_lock` gegen parallele Läufer, Checksumme prüfen und bei Abweichung hart abbrechen.
- Nur vorwärts; "Down"-Skripte weglassen. Fehlerkorrektur per neuer Migration.
- Postgres-DDL ist transaktional, das nutzen (außer `CONCURRENTLY`, dann eigene Datei).
- Migration im CI gegen leere DB UND gegen "v-1"-Snapshot testen.
- Migrationen laufen als eigenes Kommando (`npm run migrate`), nicht still beim Serverstart in Produktion (Entscheidung dokumentieren; Dev/Test dürfen automatisch).
- Zeilenenden: `.sql` mit LF erzwingen (`.gitattributes`), sonst ändert Windows (CRLF) die Checksumme.
**Phase:** P-A.

### M8: Unicode, Collation und deutsche Sortierung in Postgres
**Was schiefgeht:**
- `ORDER BY name` nutzt die DB-Collation: Im Docker-Image `postgres` ist das Default meist `en_US.utf8` (je nach Image) oder `C`; Ä/Ö/Ü, ß und Akzente sortieren dann falsch oder anders als das v1-`Intl.Collator('de')`. Die alphabetisch gruppierte Kontaktliste (A bis Z, Gruppierung nach Anfangsbuchstabe) weicht ab.
- Fractional-Index-Spalte wird mit Locale-Collation sortiert (siehe K6): Reihenfolge falsch.
- `lower(email)` in der Locale-Sicht: Türkisches İ, ß-Faltung; `UNIQUE` auf Eingabe ohne Normalisierung (NFC vs. NFD "ü" als zwei Codepunkte erzeugt Duplikate/visuelle Doppelgänger).
- Collation-Version ändert sich nach Image-Update (glibc), Indizes sind still korrupt (Warnung "collation version mismatch").
**Prävention:**
- Kontakte-Sortierung bleibt clientseitig per `Intl.Collator('de')` (identisch zu v1, eine Wahrheit, getestet). Der Server liefert eine stabile Reihenfolge (z. B. nach `id`/Anlagezeit), sortiert aber NICHT fachlich. Falls doch serverseitig: ICU-Collation `CREATE COLLATION de_icu (provider = icu, locale = 'de-u-ks-level2')` und gezielt pro Spalte/Abfrage einsetzen; ICU-Verfügbarkeit im Image prüfen.
- Position/Fractional-Index-Spalte: `COLLATE "C"`. Datenbank mit `ENCODING 'UTF8'` anlegen (Compose-Init, `POSTGRES_INITDB_ARGS`), `LC_COLLATE` bewusst setzen.
- Eingaben auf NFC normalisieren (E-Mail, Namen, Titel) vor Speicherung; E-Mail-Eindeutigkeit über normalisierte Form (`lower`, ggf. `citext`).
- Test mit Daten "Ärger, Zoë, Östen, ß, Überraschung" gegen Server und IDB: gleiche Reihenfolge.
**Phase:** P-A (DB-Anlage), P-C (Sortier-Entscheidung).

### M9: DSGVO im Backend: Logs, IPs, Aufbewahrung, Löschung
**Was schiefgeht:**
- Access-Logs und Fehlerlogs enthalten IP-Adressen, E-Mails, Passwörter (Request-Body-Logging!), Session-Tokens (Cookie-Header im Debug-Log), personenbezogene Task-Inhalte; Logs ohne Aufbewahrungsfrist; Reverse-Proxy-Logs separat vergessen.
- Rate-Limit-Tabellen speichern IPs dauerhaft.
- Konto löschen entfernt nur den Nutzer, aber nicht Sessions, Anhänge, Zuweisungen, Tasks mit `created_by`, Backups; im gemeinsamen Board ist unklar, was mit vom Nutzer erstellten Tasks geschieht (anonymisieren statt löschen?).
- v1-Rechtstexte (lokale Daten, "keine Server") sind nach v2 falsch: Datenschutzerklärung nennt weder Server, Hosting, Logs, Sessions-Cookie, Speicherdauer, Empfänger noch Auftragsverarbeitung.
- Session-Cookie: Notwendig (§ 25 Abs. 2 TDDDG), aber Cookie-Banner-Verzicht gilt nur, wenn wirklich nur notwendige Cookies gesetzt werden.
**Prävention:**
- Logging-Konvention: strukturierte Logs ohne Body, ohne `Cookie`/`Authorization`-Header; IP maximal gekürzt (letztes Oktett/ `/64`) oder gar nicht; E-Mail in Logs maskieren oder durch Nutzer-ID ersetzen; Aufbewahrung kurz (z. B. 7 Tage) mit automatischer Rotation. Gilt auch für Docker (`logging: max-size/max-file`).
- Rate-Limit-Zähler flüchtig mit TTL; keine IP-Historie.
- Datenmodell für Löschung vorab festlegen: `DELETE /api/me` in einer Transaktion: Sessions, Konto, persönliche Prefs löschen; Board-Inhalte des Nutzers: Autor anonymisieren (`created_by = NULL`, Anzeige "gelöschter Nutzer"), Zuweisungen auf das Konto auflösen. Fremdschlüssel (`ON DELETE SET NULL/CASCADE`) bewusst je Beziehung wählen. Löschen bestätigt der Nutzer mit Passwort.
- Datenexport (Art. 15/20): vorhandener `join-export`-Export serverseitig bereitstellen; er enthält die gemeinsamen Daten, Datenschutz-Hinweis (enthält Daten Dritter, z. B. Kontakte).
- Inaktive Konten: Aufbewahrungs-/Löschkonzept dokumentieren (z. B. Hinweis nach 24 Monaten Inaktivität); Backups: Rotation (z. B. 30 Tage) und Hinweis in der Erklärung.
- Datenschutzerklärung (DE/EN) für v2 aktualisieren; Verzeichnis von Verarbeitungstätigkeiten und AVV mit Hoster sind Deployment-Themen (API-04), die Texte aber jetzt vorbereiten.
- Passwörter: in keinem Log, kein "Passwort vergessen"-Mail (nicht in Scope).
**Phase:** P-A (Log-Konvention), P-E (Löschung, Texte).

### M10: Fehler-UX und Barrierefreiheit bei Netzwerkfehlern
**Was schiefgeht:**
- Fehler nur als Konsolenmeldung oder rotes Toast, das nach 3 s verschwindet (WCAG 2.2.1 Zeitbegrenzung, 4.1.3 Statusmeldungen); Screenreader sagt nichts.
- Rollback eines optimistischen Moves geschieht stumm: die Karte springt zurück, Fokus verloren.
- Jeder Fehler gleich behandelt: 401 (Session abgelaufen) wird als Netzfehler wiederholt; 409 als "Fehler"; 429; 5xx; Offline.
- Beim Sessionablauf mitten im Formular geht die Eingabe verloren; Redirect zu Login ohne Rückkehr (`?next=` und offene Redirects, siehe unten).
- Dauerhafte Fehlerzustände (Server offline) erzeugen jede Poll-Runde eine neue Ansage.
**Prävention:**
- Fehlerkategorien im `HttpRepository` als typisierte Codes (`NETWORK`, `UNAUTHENTICATED`, `VERSION_CONFLICT`, `VALIDATION`, `RATE_LIMITED`, `SERVER`), aufs bestehende Repository-Fehlermodell abbilden.
- Zentrale Live-Region (existiert aus v1): `role="alert"` für blockierende Fehler (Speichern fehlgeschlagen), `role="status"` für Information ("Verbindung wiederhergestellt"). Ansagen entprellen, bei Dauerzustand EINMAL melden und beim Wiederherstellen einmal.
- Persistenter, sichtbarer Banner bei Offline/Serverfehler (nicht auto-dismiss), mit "Erneut versuchen"-Button (Zielgröße ≥ 24 px, Fokus nicht verdeckt). Nachrichten i18n DE/EN.
- Rollback: Karte an alte Position, Fokus auf dieselbe Karte, Ansage "Verschieben fehlgeschlagen, Aufgabe X wieder in Spalte Y". Dialogeingaben bei Fehlern erhalten.
- 401: Nutzer-Eingabe lokal sichern (Formular-Draft im Speicher), zur Anmeldung leiten, nach Login zurück. `next`-Parameter nur auf interne Pfade (Allowlist/Prefix-Check) zulassen, sonst Open Redirect.
- Fehlerantworten der API einheitlich (`{ error: { code, message } }`), keine Stacktraces, keine SQL-Fehler an den Client; `message` nie direkt als HTML einsetzen (kein `innerHTML`, v1-Regel).
- E2E: Netzwerk-Offline-Modus in Playwright (`context.setOffline`), Server liefert 500/409/401 per Mock; axe-Prüfung des Fehlerzustands.
**Phase:** P-D.

### M11: Strikte CSP (`default-src 'self'`) kollidiert mit dem Backend-Anschluss
**Was schiefgeht:** `connect-src` fällt auf `default-src` zurück (bei same-origin OK), aber: API auf anderer Origin/Port in Dev wird blockiert; Inline-Skript für Theme-Flash im `<head>` (v1) braucht Hash/Nonce, Nonce bei statischen Dateien nicht möglich; Fehlerseiten/Hono-Defaultantworten ohne CSP-Header; `blob:`-Bilder (Anhänge, Lightbox) blockiert; Header nur im Dev-Server `serve.mjs` gesetzt, aber nicht von Hono; Cookies/`fetch` mit `credentials` auf fremde Origin scheitern.
**Prävention:**
- Same-origin-Architektur (siehe K3): ein Origin, kein CORS. Hono setzt Sicherheitsheader global (`secureHeaders`-Middleware oder eigene), inklusive Antworten für Fehler und statische Dateien; Theme-Skript per Hash (`'sha256-...'`) erlauben oder in externes Skript auslagern (kleiner Perf-Preis).
- CSP-Report ohne Drittanbieter (`report-to` auf eigenen Endpunkt, ohne Personendaten) optional.
- Playwright-Test: Konsole darf keine CSP-Verletzung melden (auf allen Seiten, im Server-Modus).
**Phase:** P-A.

### M12: Test-Datenbank: Isolation, Flakiness, parallele Läufe
**Was schiefgeht:** Tests teilen sich die Dev-DB und löschen Entwicklungsdaten; parallele Testdateien (`node:test` führt Dateien parallel aus) kollidieren auf derselben DB; Sequenzen, `now()` und Auto-IDs führen zu Reihenfolgeabhängigkeit; `TRUNCATE` vergessen; Hash-Parameter produktiv und daher langsam; Rate-Limit in Tests trifft; Playwright-E2E startet vor der DB; Port-Konflikte; Tests laufen auf CI ohne Docker.
**Prävention:**
- Separate DB `join_test` (eigener Compose-Service/Port oder separate Datenbank im selben Server) mit Schutzprüfung: Testlauf bricht ab, wenn `DATABASE_URL` nicht auf `_test` endet.
- Isolation: pro Testdatei eigenes Schema oder eigene DB aus einer Template-DB (`CREATE DATABASE x TEMPLATE join_template`, schnell), bzw. pro Test Transaktion mit Rollback (geht nicht bei Code, der selbst Transaktionen braucht, dann `TRUNCATE ... RESTART IDENTITY CASCADE` pro Test und `--test-concurrency=1` für DB-Tests).
- Deterministische Fixtures (feste UUIDs/Zeiten via injizierter Uhr). Keine Sleep-basierten Warteschleifen: auf Zustände warten.
- Contract-Suite (läuft gegen IDB und HTTP) bekommt eine Fabrik pro Implementierung, die frische Daten garantiert.
- Playwright `webServer` startet Hono mit Test-DB, Migration läuft in `globalSetup`; Wartezeit per Health-Check (`/api/health`).
- Concurrency-Tests (K6, K7) mit echtem Postgres, nicht gegen Mocks.
- Zugriffspaket: für CI ein Postgres-Service-Container; falls kein Docker, Test mit klarer Fehlermeldung überspringen statt hängen.
**Phase:** P-A (früh, sonst wächst alles auf wackliger Basis).

### M13: Docker Compose unter Windows
**Was schiefgeht:**
- Bind-Mounts von Windows-Pfaden mit Postgres-Datenverzeichnis: sehr langsam, Berechtigungsfehler (`chmod`/`chown` im Container schlagen auf NTFS fehl), Datenbank startet nicht.
- Zeilenenden: `.sh`-Init-Skripte mit CRLF brechen im Linux-Container (`bad interpreter`), ebenso `.sql` (Checksummen, siehe M7).
- Port 5432 belegt (lokales Postgres, Hyper-V/Windows-Reservierungen). `localhost` löst auf IPv6 `::1` auf, Container bindet nur IPv4 (oder umgekehrt): Verbindung bricht scheinbar zufällig.
- Docker Desktop / WSL2 nicht gestartet; Lizenzfragen bei Docker Desktop; Datenverlust durch `docker compose down -v`.
- Passwörter und `.env` im Repo; Default-Credentials `postgres/postgres` auf `0.0.0.0` exponiert.
- `depends_on` wartet nicht auf Bereitschaft; App/Migration startet zu früh.
**Prävention:**
- Benanntes Volume statt Bind-Mount (`pgdata:`), `.gitattributes` mit `eol=lf` für `*.sql`, `*.sh`, `Dockerfile`, `*.yml`.
- Port nur an Loopback: `127.0.0.1:5433:5432` (abweichender Port vermeidet Kollision); Verbindung per `127.0.0.1` statt `localhost` oder beides testen.
- `healthcheck: pg_isready`, Skripte und Tests warten per Retry auf Bereitschaft; `depends_on: condition: service_healthy`.
- `.env.example` im Repo, `.env` in `.gitignore`; Dev-Passwörter nie wiederverwenden. Hinweis in der README zum Datenreset (`down -v`) und Backup (`pg_dump`).
- Postgres-Image-Version pinnen (`postgres:17`/`18`, Major-Upgrade erfordert Dump/Restore oder `pg_upgrade`; Major-Versionen im Compose nicht schweben lassen).
- Der Hono-Server selbst läuft in Dev nativ (`node --watch`), nur Postgres im Container (schnell, ohne Volume-Mount-Probleme).
**Phase:** P-A.

---

## Kleinere Pitfalls

### m1: Vorhandene Annahmen aus v1 brechen am Server
- `delete()`-Snapshot und `restoreDeleted()` (Undo): Serverseitig braucht es ein Soft-Delete mit Frist oder ein Restore-Endpunkt, der IDs, Version und Position wiederherstellt; Undo nach Poll/anderer Änderung muss Konflikt behandeln. Entscheidung: Soft-Delete (`deleted_at`) mit Aufräum-Job, Restore setzt die Version hoch.
- IDs: Client erzeugt UUIDs per `crypto.randomUUID()`. Server akzeptiert Client-IDs nur für idempotentes Create (Doppel-Submit) und validiert das Format; sonst könnten fremde IDs "übernommen" werden. Create ist mit Client-ID idempotent: gleiches Payload gleiche Antwort, anderes Payload 409.
- Repository ist async, aber in v1 praktisch sofort: Latenz ändert Annahmen (Doppelklick, Loading-Zustände, Race beim Rendern). Buttons während des Requests sperren oder entprellen, Skelettzustand für das Board.
- Unbekannte IDs liefern `NOT_FOUND` wie in v1, auch bei fehlender Berechtigung (kein Unterschied 403/404 nach außen für fremde Ressourcen).

### m2: JSON- und Hono-Details
- Ungültiges JSON ergibt unbehandelte Exception und 500 mit Stacktrace: globaler `onError`, `notFound`, Body-Parsing mit try/catch und `400`.
- Zahlen/Datum/UUID-Validierung fehlt (Postgres wirft `22P02`, Client sieht 500): Eingaben vor der DB validieren, Postgres-Fehlercodes (`23505`, `23503`, `22P02`) gezielt auf 409/400/422 abbilden.
- `Cache-Control` auf API-Antworten fehlt: Browser/Proxy cachen Board-Daten. API-Antworten `no-store` (private Daten, besonders Konto/Anhänge `private`).
- Fehlende Pagination/Limits bei Listen (Board klein, aber Kontakte und Anhänge wachsen); Obergrenzen serverseitig.
- Unbehandelte Promise-Rejections, Pool-Erschöpfung: Pool-Größe, `statement_timeout`, `idle_in_transaction_session_timeout` setzen, Graceful Shutdown (SIGTERM, Pool schließen).

### m3: Registrierung offen: Missbrauch
- Offene Registrierung ohne Mailverifikation lädt zu Spam-Konten ein, die Zugriff auf das GEMEINSAME Board erhalten (jeder Registrierte sieht alle Daten). Das ist die größte Produkt-Unsicherheit: Vor dem Start festlegen, ob "offen" wirklich offen heißt (Board öffentlich für jeden Registrierten) oder ob ein Registrierungscode/Admin-Freigabe nötig ist. Mindestens: strenge Limits (M2), Passwortregeln, Hinweis in der UI, dass alle Nutzer das Board sehen.
- E-Mail-Format nur grob validieren (`@`, Länge ≤ 254), keine übertriebenen Regex.

### m4: Frontend-Details
- Session-Abfrage beim Start (`GET /api/me`) blockiert das Rendering: Seite mit Skelett laden, Redirect-Flackern vermeiden. Ein geschützter Seitenaufruf ohne Session leitet serverseitig (oder früh clientseitig) auf `/login` um.
- Bfcache: Nach Logout zeigt die Zurück-Taste noch Board-Daten aus dem bfcache. Für authentifizierte Seiten `Cache-Control: no-store` oder `pageshow`-Handler, der die Session erneut prüft.
- Zwei Tabs: Logout in Tab A lässt Tab B scheinbar angemeldet, der nächste Request liefert 401: einheitliche 401-Behandlung (M10) und optional `BroadcastChannel('auth')`.
- `fetch`-Aufrufe mit `credentials: 'same-origin'` (Standard), keine Tokens in `localStorage` (XSS-Risiko, widerspricht HttpOnly-Entscheidung).
- Passwortfeld: `autocomplete="current-password"`/`new-password`, `type=password`, Fehlermeldungen per `aria-describedby`; Passwortmanager nicht blockieren (WCAG 3.3.8 Accessible Authentication).
- Performance-Budget: Der `HttpRepository` bleibt klein (kein Axios, keine Bibliothek); Lighthouse-Ziel nicht durch Auth-Schleifen gefährden.

---

## Phasenspezifische Warnungen

| Phase / Thema | Wahrscheinliches Problem | Gegenmaßnahme |
|---|---|---|
| P-A Fundament | Test-DB teilt sich Dev-DB, CRLF in SQL, falsche Collation, Docker-Volume unter Windows | M7, M8, M12, M13 früh lösen; Contract-Suite-Fabrik für beide Backends |
| P-A Fundament | CSP/Header nur im Dev-Server, nicht in Hono; Cross-Origin-Dev-Setup | Same-Origin-Proxy oder Hono liefert Statisches (M11, K3) |
| P-B Auth | Cookie-Flags Dev vs. Prod, Fixation, fehlender CSRF-Origin-Check | K3, K4, K5; Tests mit Prod-Konfiguration |
| P-B Auth | Hash-Parameter zu schwach/zu stark, Event-Loop blockiert, Enumeration per Timing | M1, M2, M3; Dummy-Hash, Semaphore, Messung |
| P-C Board-API | Update ohne Versionsbedingung, Move in zwei Schritten, Positionskollision | K6, K7; atomare Moves, Concurrency-Tests mit echtem Postgres |
| P-C Board-API | `SELECT *` leakt Hash/E-Mail, Mass Assignment | K8, K9; DTOs, Schema-Allowlist |
| P-D HttpRepository/Sync | Moduswechsel/Fallback vermischt Daten; Poll überschreibt Eingaben, ruiniert Fokus | K1, M4; Merge statt Re-Render, Pause bei Interaktion |
| P-D Fehler-UX | Stumme Rollbacks, flüchtige Toasts, 401 als Netzfehler | M10; typisierte Fehlercodes, Banner, Live-Region, Draft-Erhalt |
| P-E Import/Anhänge | Import mit fremden IDs/Feldern, Upload ohne Limit, SVG-XSS | K2, M6; Transaktion, Schema, Limits, Magic-Bytes |
| P-E DSGVO | Logs mit IP/E-Mail, unvollständige Löschkaskade, veraltete Datenschutzerklärung | M9; Logkonvention, Löschtest, Texte DE/EN aktualisieren |

## Forschungsflags (tiefere Recherche pro Phase nötig)

- **P-B:** Aktuelle Argon2-/scrypt-Parameter (OWASP) und ob die eingesetzte Node-LTS `crypto.argon2` bietet; Hono-CSRF-Middleware-Verhalten (Origin vs. Sec-Fetch-Site) per Context7 prüfen.
- **P-C:** Fractional-Index-Algorithmus (Schlüsselformat, Rebalancing, Advisory-Lock vs. `FOR UPDATE`); Entscheidung "Version bei Move".
- **P-D:** Sync-Protokoll (Revision/Tombstones), Interaktion Poll und optimistische Updates; Screenreader-Verhalten bei Statusmeldungen manuell testen.
- **P-E:** Rechtliche Prüfung Löschkonzept/Logs/Backups; Quotas und Anhangsspeicher (DB vs. Dateisystem).
- Standard-Muster, kaum Recherche nötig: Migrationsrunner (M7), Docker-Compose (M13), Test-DB-Isolation (M12).

## Quellen und Vertrauen

- OWASP Cheat Sheets (Session Management, CSRF Prevention, Password Storage, Authentication, File Upload, Logging): Fachwissen, MEDIUM; Parameterwerte vor Einsatz gegen die aktuelle Fassung prüfen.
- PostgreSQL-Dokumentation (Collation/ICU, Advisory Locks, `SELECT ... FOR UPDATE`, `timestamptz`): Fachwissen, MEDIUM-HIGH.
- Hono-Dokumentation (CSRF, Secure Headers, Body Limit, Cookie-Helper): nicht abgerufen, MEDIUM; per Context7 bestätigen.
- Node-Doku (`crypto.scrypt`, `crypto.argon2`, `node:test`-Concurrency): nicht abgerufen, MEDIUM.
- Projektkontext: `.planning/PROJECT.md` (Entscheidungen zu `moveTask` ohne Version, `delete()`/`restoreDeleted()`, Export-Format, Gast-Demo): HIGH.
- Browser-Verhalten zu `Secure`-Cookies auf `localhost` (Safari-Abweichung): MEDIUM, in P-B auf den Zielbrowsern testen.
