# Phase 13: Konto, Team-Identität und Datenhoheit - Research

**Researched:** 2026-12-29
**Domain:** Hono/Postgres-Backend, Vanilla-JS-Frontend, DSGVO-Texte, WCAG 2.2 AA
**Confidence:** HIGH (Code und Schema im Repo geprüft), MEDIUM (juristische Aussagen)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Eigener Kontakt und Team-Identität (ACC-01)
- **D-01:** Neue Migration `0009_account_contact.sql`: FK `users.contact_id references contacts(id) on delete set null`, eindeutiger Index auf `users.contact_id` (ein Kontakt gehört höchstens einem Konto). Nachtrag: Für bestehende Konten mit `contact_id is null` legt die Migration je einen neuen Kontakt aus `users.name`/`users.email` an (neue UUID, `version 1`, Zeitstempel `now()`) und verknüpft ihn. Kein Abgleich per E-Mail mit vorhandenen Kontakten.
- **D-02:** `POST /api/auth/signup` legt Nutzer und eigenen Kontakt (Name, E-Mail, Telefon leer) in EINER Transaktion an, mit `join.by`/`change_log`, damit andere Clients den Kontakt per Feed sehen. Ein vorhandener Kontakt mit gleicher E-Mail wird nie übernommen oder verändert (es entstehen bewusst zwei Kontakte; das Zusammenführen bleibt eine manuelle Aufgabe des Teams).
- **D-03:** Avatar bleibt der bestehende Initialen-Avatar mit der deterministischen Farbe aus der Kontakt-ID (`src/ui`/`avatar`-Logik, keine neue Spalte). Der eigene Kontakt ist wie jeder Kontakt zuweisbar.
- **D-04:** Identität im Client: `GET /api/auth/me` (und Login/Signup-Antworten) liefern zusätzlich `contactId`. Im Server-Modus ermitteln Kontakte-Seite, Task-Dialog („Mir zuweisen“/Markierung „Du“) und Export den eigenen Kontakt über `account.contactId`, nie über das Board-weite `meta.selfContactId` (das im geteilten Board für alle gleich wäre). Gast/lokal bleibt bei `meta.selfContactId`. Umsetzung über eine kleine gemeinsame Funktion (z. B. `selfContactId(repo, account)`), die alle bisherigen Aufrufstellen ersetzt (`contacts/controller.js:82/:535`, `contacts/actions.js:6`, `task/dialog.js:81`).
- **D-05:** Verknüpfte Kontakte (beliebiges Konto) sind serverseitig nicht löschbar: `DELETE /api/contacts/:id` antwortet mit 409 und eindeutigem Code (z. B. `CONTACT_LINKED`); die Oberfläche blendet „Löschen“ für verknüpfte Kontakte aus und zeigt einen Hinweis („Gehört zum Konto von …; wird mit dem Konto gelöscht“). Bearbeiten bleibt für alle Teammitglieder erlaubt. Ändert ein Nutzer seinen Namen über `PATCH /api/auth/me`, wird der Name des eigenen Kontakts im selben Tx (mit Versionserhöhung) mitgezogen; E-Mail-Änderungen am Konto gibt es weiterhin nicht.

#### Export und Import im Server-Board (ACC-02, ACC-03)
- **D-06:** Export bleibt clientseitig und nutzt das bestehende `buildExport` aus `src/data/export.js` (eine Quelle für das Format): `HttpRepository.exportSnapshot()` wird implementiert über `GET /api/snapshot` plus Laden der Anhangs-Bytes über `GET /api/attachments/:id/content` (begrenzte Parallelität). `meta.selfContactId` im Export = `contactId` des exportierenden Kontos, damit ein Re-Import in den lokalen Modus den eigenen Kontakt richtig erkennt. Dateiname und `lastExport`-Erinnerung wie im lokalen Modus (pro Konto).
- **D-07:** Import: neue Route `POST /api/import` mit eigenem Body-Limit (Dateigrenze `EXPORT_LIMITS.fileBytes`, nicht das Entity-Limit 256 KB), hinter Session/CSRF, rate-limitiert. Server validiert erneut mit `parseExport`/`validateGraph` aus `src/data/export.js` (Schema-Whitelist, Limits, Magic Bytes, kein SVG) und schreibt ALLES in einer Transaktion (Advisory-Lock, `change_log` mit `join.by`); bei jedem Fehler Rollback, nichts bleibt halb importiert.
- **D-08:** Merge-Regeln (rein, DOM-frei, geteilt von Vorschau und Server, z. B. `src/data/import-merge.js`, per `node:test` getestet):
  - Alle importierten Tasks, Kontakte, Anhänge, Labels und Spalten bekommen NEUE UUIDs; alle Referenzen (Spalte, Labels, Zuweisungen, Anhänge, Unteraufgaben) werden umgeschrieben. Client-IDs treffen nie vorhandene Datensätze.
  - Spalten: Zuordnung per Titel (getrimmt, Groß-/Kleinschreibung egal, `Intl.Collator` mit `sensitivity: 'base'`) zu vorhandenen Spalten; nicht gefundene werden rechts angehängt (Positionen per `fractional-index`). WIP-Limits und Erledigt-Spalte des Boards bleiben unverändert.
  - Labels: Zuordnung per Name (gleiche Normalisierung); Farbe des vorhandenen Labels bleibt; neue Labels werden angelegt.
  - Tasks: werden in ihrer (zugeordneten) Spalte ans Ende gestellt, Reihenfolge untereinander bleibt.
  - Kontakte: immer neu angelegt (nur Hinzufügen), mit EINER Ausnahme: der Kontakt `meta.selfContactId` der Datei (z. B. „Gast“ oder das frühere lokale Konto) wird auf den eigenen Kontakt des importierenden Kontos abgebildet, seine Zuweisungen gehen an den Importierenden; er wird nicht dupliziert und der eigene Kontakt nicht verändert.
  - `meta` der Datei wird sonst ignoriert (kein `seeded`, `demoSeeded`, `labelsSeeded` ins Team-Board).
- **D-09:** Vorschau und Bestätigung im bestehenden Import-Dialog: Der Client parst die Datei wie bisher, berechnet die Vorschau mit `import-merge` gegen den aktuellen Snapshot und zeigt: Anzahl Aufgaben, Kontakte, Labels, Anhänge; Spalten „zugeordnet“ gegen „neu“ (mit Namen), Labels zugeordnet gegen neu; Hinweis „Es wird nur hinzugefügt, nichts überschrieben oder gelöscht. Andere im Team sehen die importierten Daten sofort.“ Bestätigen-Button erst nach gültiger Datei aktiv; Busy-Guard aus Phase 12 gegen Doppel-Submit, zusätzlich ein Import-Token (`importId`, clientseitige UUID; der Server lehnt eine bereits angewendete `importId` mit 409 ab).
- **D-10:** Ergebnis als Statusmeldung (`role="status"`, eine Ansage): „Import abgeschlossen: 12 Aufgaben, 3 Kontakte, 2 neue Spalten hinzugefügt.“ (Plural per `Intl.PluralRules`). Fehler im Dialog (`role="alert"`) mit Ursache (Format, Version, Größe, Server). Die Server-Antwort liefert die tatsächlichen Zahlen; die Vorschau ist nur eine Schätzung, falls sich das Board zwischenzeitlich geändert hat.
- **D-11:** Gast-Daten werden nie automatisch hochgeladen. Kein Angebot beim Login, keine Migration lokaler IndexedDBs. Die Hilfe erklärt den Weg: im Gast-Modus exportieren, dann im Konto importieren. Die lokale IndexedDB `join-<accountId>`, die über die Phase-10-Brücke für ein Server-Konto entstanden sein kann, bleibt bis zur Kontolöschung unangetastet (siehe D-15).

#### Löschen und Ersetzen im Server-Modus (ACC-05)
- **D-12:** Im Server-Modus gibt es weder „Alle Daten löschen“ noch „Ersetzen“-Import, weder in der Oberfläche noch als Endpunkt: Der Abschnitt „Daten“ in `/settings` wird für Server-Konten wieder eingeblendet (löst die Phase-11-Entscheidung „ganzer Abschnitt ausgeblendet“ ab) und enthält dort nur Export, Import („Hinzufügen“, ohne Moduswahl) und Konto löschen. `HttpRepository.replaceAll()`/`clearAll()` bleiben `unsupported`. Tests sichern ab: keine Route für Massenlöschen/Ersetzen (z. B. `DELETE /api/snapshot`, `POST /api/import?mode=replace` → 404/422), die Buttons fehlen im DOM des Server-Modus. Einzelnes Löschen von Aufgaben, Spalten usw. bleibt wie gehabt (mit Undo).
- **D-13:** Texte im Daten-Abschnitt erklären den Unterschied: „Das Team-Board gehört allen. Du kannst es exportieren und Daten hinzufügen, aber nicht für alle löschen.“ Die Links `/settings#daten` aus Hilfe und Datenschutz funktionieren damit auch für Server-Konten wieder.

#### Konto löschen (ACC-04)
- **D-14:** Route `POST /api/auth/delete-account` mit `{ password }` (kein `DELETE` mit Body), Rate-Limit wie Login, Passwortprüfung mit demselben Hasher, falsches Passwort → 401-ähnliche Feldmeldung ohne Abmelden (Code z. B. `INVALID_PASSWORD`, nicht der globale 401-Ablaufpfad). Ablauf in EINER Transaktion: (1) eigenen Kontakt aus allen `tasks.assignee_ids` entfernen (Versionserhöhung, `change_log`, damit andere es per Feed sehen); (2) eigenen Kontakt löschen (FK auf `users.contact_id` ist ohnehin `set null`); (3) `undo_log`/`undo_blobs`-Einträge entfernen, die den eigenen Kontakt als Datensatz enthalten (sonst bliebe er per „Rückgängig“ wiederherstellbar); (4) Nutzer löschen, Sitzungen per `on delete cascade`. Danach Cookie löschen, 204.
- **D-15:** Gemeinsame Tasks bleiben erhalten. Es gibt keine Urheber-Spalte (`created_by` existiert nicht, wird in dieser Phase bewusst NICHT eingeführt – Datensparsamkeit, keine Anzeige nutzt sie); „ohne Urheber“ ist damit erfüllt und wird im Dialog so erklärt. Der Client räumt nach Erfolg lokal auf: `sessionStorage`-Entwürfe, `join.lastExport.<id>`/`join.exportReminder.<id>`, die lokale IndexedDB `join-<accountId>` (falls vorhanden) und den Eintrag im lokalen Kontoverzeichnis; dann Weiterleitung auf `/login` mit Flash „Dein Konto wurde gelöscht.“
- **D-16:** Dialog (bestehender `#delete-dialog`, Server-Variante): erklärt vorher in einer kurzen Liste, was passiert (Anmeldungen auf allen Geräten enden; Konto und dein Kontakt werden gelöscht; deine Zuweisungen werden entfernt; Aufgaben, Kontakte und Anhänge im Team-Board bleiben für das Team erhalten; nicht rückgängig zu machen), bietet „Vorher exportieren“ als sekundäre Aktion, verlangt das aktuelle Passwort (`autocomplete="current-password"`), Bestätigen-Button „Konto endgültig löschen“ (Gefahr-Stil wie bisher), Busy-Guard, Fehler im Dialog.

#### Datenschutz und Hilfe (ACC-06) – verträglich mit dem statischen Release
- **D-17:** KEINE neuen Platzhalter (`[...]`, `[JURISTISCH PRÜFEN]` o. Ä.) in Rechtstexten oder Hilfe: `npm run build` bzw. `scripts/build-release.mjs` und `test/unit/release.test.mjs` („keine Platzhalter im Release“) sowie `tools/check-placeholders.mjs --release` müssen grün bleiben. Die ROADMAP-Formulierung „mit Platzhaltern für Betreiberdaten“ wird so umgesetzt: Betreiberdaten stehen ausschließlich im verlinkten Impressum (`https://enver-shala.de/legalnotice`, bestehende Erlaubnisliste in `tools/check-deps.mjs`), der Text verweist darauf; keine persönlichen Daten ins Repo, keine neuen externen Links (sonst Erlaubnisliste und Tests anpassen – vermeiden).
- **D-18:** Dieselben Seiten werden für den statischen Release (lokal, ohne Server, join.enver-shala.de) und für eine Server-Installation ausgeliefert. Darum gliedert sich `privacy.de.html`/`privacy.en.html` in „Lokale Version“ (bisheriger Text, bleibt gültig; der Satz „Eine Server-Version gibt es aktuell nicht“ wird zu „Diese Installation … / Join kann auch mit einem Team-Server betrieben werden; dann gilt zusätzlich der Abschnitt ‚Team-Version mit Server‘“) und einen neuen Abschnitt „Team-Version mit Server“ mit: gespeicherte Daten (Konto: Name, E-Mail, Passwort-Hash; Team-Board-Inhalte inkl. Anhänge; eigener Kontakt), Sichtbarkeit für alle Konten des Teams, Registrierungsmodus (offen, mit Team-Code oder geschlossen) und was das für die Sichtbarkeit bedeutet, Sitzungs-Cookie (Name, Zweck, HttpOnly/SameSite/Secure, Laufzeit „Angemeldet bleiben“, technisch notwendig, § 25 Abs. 2 TDDDG), Server-Logs ohne IP-Adresse und ohne Inhalte, Löschung (Konto löschen in den Einstellungen, was bleibt, Undo-Fenster 24 h, Sicherungen des Betreibers rotieren nach dessen Vorgaben), Export (Art. 20), Rechtsgrundlagen (Art. 6 Abs. 1 lit. b für Konto/Board, lit. f für Logs). Stand-Datum aktualisieren. Wörtlich dieselbe Struktur in EN.
- **D-19:** Hilfe (`help.de.html`/`help.en.html`): neue Abschnitte „Team-Board und Konto“ (eigener Kontakt, Zuweisen), „Daten übernehmen“ (Gast-Export → Konto-Import, nur Hinzufügen, Spalten/Labels per Name), „Exportieren“ und „Konto löschen“, jeweils mit Link auf `/settings#daten`. Bestehende Tests (`legal-pages.test.mjs`, `html-rules.test.mjs`, `check-deps`, `release.test.mjs`, CSP ohne Inline-Styles) bleiben grün; neue Anker in der Inhaltsübersicht.
- **D-20:** Juristische Unsicherheiten (Art der Rechtsgrundlage, Backup-Rotation, Log-Frist bei einem künftigen Server-Hoster, AV-Vertrag) werden NICHT als Platzhalter im Text markiert, sondern in MORNING-CHECKS unter „juristisch prüfen“ gesammelt.

#### Überträge aus Phase 12
- **D-21 (a, WCAG 2.4.11):** Sticky-Hinweis nur auf großen Viewports: Die Medienabfrage für `position: static` wird auf `(max-height: 700px), (max-width: 640px)` erweitert (statt `max-height: 500px`); dort steht der Hinweis im Fluss, und `scrollIntoView({ block: 'nearest' })` bleibt. Der Dialogfuß wird mobil kompakter (Buttons in einer Zeile bzw. kleinere Abstände, Ziel ≤ 72 px Höhe bei 320 px Breite, Zielgröße ≥ 24 px bleibt). `scroll-padding-block-end` des scrollenden Dialogkörpers wird an die echte Fußhöhe gebunden (`--dialog-foot-h`, per `ResizeObserver` gesetzt), `scroll-padding-block-start` an die echte Hinweishöhe. Neuer E2E-Test: fokussiertes Titel- und Beschreibungsfeld ist bei 320×568 und 375×667 mit eingeblendetem Konflikt-Hinweis `toBeInViewport()` und nicht vom Fuß überdeckt (Elementprüfung per `elementFromPoint`). Die Schwelle in 12-UI-SPEC wird über 13-UI-SPEC korrigiert. Gilt für alle Dialoge mit `notify` (Task, Kontakt, Labels, Spalten, Import, Konto löschen).
- **D-22 (b, Layout-Sprung):** Erscheint ein Hinweis oberhalb des fokussierten Feldes, gleicht `notify.js` die Verschiebung über `scrollTop += Höhendifferenz` des Dialogkörpers aus (gemessen vor/nach dem Einfügen), sodass das Feld beim Tippen an derselben Bildschirmposition bleibt. `--notice-h` wird per `ResizeObserver` aktuell gehalten (auch nach Textänderung/Zeilenumbruch). Der Zusatzsatz zum Verwerfen wird sofort mit ausgegeben statt nachgereicht (Spec 7b in 13-UI-SPEC angepasst). Ansage weiter genau einmal. Unit-Test (DOM-freie Rechenfunktion) plus E2E: Feldposition ändert sich beim Erscheinen um ≤ 4 px.
- **D-23 (c, Kontakt-Löschen mit Version, SYNC-02):** `deleteContact` sendet die beim Öffnen bekannte `version` (`DELETE /api/contacts/:id?version=N`, Server unterstützt das bereits). Bei 409 (inzwischen geändert) erscheint im Bestätigungsdialog der gemeinsame Konflikt-Hinweis mit „Aktuellen Stand laden“ (Dialog schließt, Liste/Detail zeigen den neuen Stand, Fokus auf den Kontakt) und „Trotzdem löschen“ (Löschen mit `currentVersion`). Fremd gelöscht → bestehende `server.gone.*`-Meldung, Liste lädt neu. Verknüpfter Kontakt (D-05) → eigene klare Meldung statt Konflikt. Undo bleibt wie gehabt. E2E in `conflict.spec.js` ergänzt.

### Claude's Discretion

- Dateischnitt (`server/routes/account.mjs` oder Erweiterung von `auth.mjs`, `server/routes/import.mjs`, `src/data/import-merge.js`, `src/app/self-contact.js`), exakte Codes und Texte der neuen Fehler (`CONTACT_LINKED`, `INVALID_PASSWORD`, `IMPORT_DUPLICATE`), Parallelität beim Laden der Anhänge für den Export, ob die Import-Vorschau Kontakte mit bereits vorhandener E-Mail als Hinweis zählt („3 Kontakte mit vorhandener E-Mail werden zusätzlich angelegt“ – empfohlen, rein informativ), genaue Fußhöhe/Breakpoints nach Messung, Wellen-Schnitt (Empfehlung: (1) Migration/Server-Konto + Merge-Logik + CSS/notify-Fixes parallel, (2) Import-/Export-/Konto-Routen und Client-Identität, (3) Settings-UI und Kontakt-Löschen mit Version, (4) Rechtstexte/Hilfe/i18n, (5) E2E/axe/Budgets und volle Suite). Pro Welle höchstens ein Playwright-lastiger Plan; JS/CSS-Budgets nur mit Messwert anheben.

### Deferred Ideas (OUT OF SCOPE)

- `created_by`/`updated_by` und Anzeige „von Anna geändert“ — eigene Phase/Backlog (bewusst nicht eingeführt, D-15).
- „Überall abmelden“ als eigene Aktion — Backlog (Konto löschen beendet alle Sitzungen ohnehin).
- Moduskennzeichnung im Seitenkopf („Team-Board“ / „Gast, lokale Demo“) — Phase 14 oder Backlog.
- Kontakte zusammenführen (Duplikate nach E-Mail) — Backlog.
- Retention-Jobs für `change_log`/`undo_log`, Log-Audit — Phase 14.
- Release aus dem esbuild-Bundle (`dist/`) — optional, später (quick-261229-ku2).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| ACC-01 | Eigener, verknüpfter Kontakt bei Registrierung; keine Übernahme per E-Mail | Muster 1, 2, 3; Pitfalls 1, 2, 3 |
| ACC-02 | Import von `join-export` v1 ins Server-Board: Vorschau, Bestätigung, nur Hinzufügen, neue IDs, alles oder nichts, Statusmeldung | Muster 5, 6; Pitfalls 4, 5, 9 |
| ACC-03 | Server-Board als `join-export` v1 herunterladen | Muster 7 |
| ACC-04 | Konto löschen nach Passwortbestätigung | Muster 4; Pitfall 6 |
| ACC-05 | Kein Massenlöschen/Ersetzen im Server-Modus | Muster 5 (unbekannte Query ablehnen), Muster 8 |
| ACC-06 | Datenschutz und Hilfe DE/EN | Abschnitt „Rechtstexte und Hilfe“; Pitfall 7 |
| Übertrag a | WCAG 2.4.11 mobile Dialoge | Muster 9 |
| Übertrag b | Layout-Sprung `notify.js` | Muster 10 |
| Übertrag c | Kontakt-Löschen mit `version` und Konflikt | Muster 11 |
</phase_requirements>

## Summary

Die Phase braucht keine neue Abhängigkeit. Fast alles ist Verdrahtung vorhandener Bausteine: `PgEngine` mit `inTx`-Hook (liefert Advisory-Lock, `join.by`, `change_log`), `Repository`, `parseExport`/`buildExport`, `keysBetween`, der Rate-Limiter und `notify`/`guard`. [VERIFIED: Codebase]

Vier Dinge sind nicht offensichtlich und gehören in die Pläne:

1. Der neue Fremdschlüssel `users.contact_id -> contacts.id` bricht `truncate ... contacts` in `server/test/helpers/pg-repo.mjs:15` (und damit auch `/__e2e/reset` der Contract-Instanz). Am Test-Postgres nachgestellt: „cannot truncate a table referenced in a foreign key constraint“. [VERIFIED: docker exec psql]
2. Die JS-Budgets sind fast ausgereizt: `board.html` 394 B, `contacts.html` 830 B, `settings.html` 1247 B Reserve. [VERIFIED: BUDGET_DUMP]
3. Der Signup legt künftig einen Kontakt samt `change_log`-Zeile an. Server-Tests, die nach `loginAs` eine leere Kontaktliste erwarten, müssen angepasst werden. [VERIFIED: Codebase]
4. `test/unit/legal-pages.test.mjs` verbietet in Datenschutz und Impressum `\bTel`. Das Wort „Telefon“ bzw. „Telephone“ im neuen Abschnitt lässt den Test scheitern. [VERIFIED: Codebase]

**Primary recommendation:** Alle schreibenden Serverpfade (Signup, Namensänderung, Import, Konto löschen) über `PgEngine`/`Repository` mit `inTx` bauen, neue Client-Logik per `import()` nachladen und Budgets nur mit Messwert anheben.

## Project Constraints (from CLAUDE.md)

- Vanilla HTML/CSS/JS (ES-Module), keine Laufzeit-Abhängigkeiten im Frontend, kein Build nötig.
- Server nur `hono`, `@hono/node-server`, `postgres` (SRV-03, `tools/check-deps.mjs`).
- Performance: minimales JS/CSS, INP < 200 ms.
- WCAG 2.2 AA / BITV 2.0: Kontraste, Fokus sichtbar und nicht verdeckt, Tastatur, Zielgrößen ≥ 24 px, Screenreader-Ansagen, `prefers-reduced-motion`.
- DSGVO: keine Drittanbieter-Requests, keine unnötigen Cookies, Datensparsamkeit, EU/DE-Hosting.
- i18n DE (Standard) und EN, ohne Bibliothek.
- `// @ts-check` und JSDoc; nur `textContent`; keine Inline-Styles (CSP).
- Änderungen nur innerhalb eines GSD-Workflows.
- Nutzer-Memory: Ausgaben an den Nutzer auf Deutsch; im autonomen Lauf nicht fragen, offene Prüfungen in `.planning/MORNING-CHECKS.md`; pro Welle höchstens ein Playwright-lastiger Plan.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Eigener Kontakt, Verknüpfung, Löschschutz | Database/Storage | API | FK und eindeutiger Index; Route erzwingt 409 |
| Identität „(Du)“ | Browser | API (`contactId`) | Anzeige im Client, Quelle ist die Sitzung |
| Merge-Regeln | Gemeinsames Modul `src/data/` | API, Browser | Rein, dieselbe Funktion für Vorschau und Server |
| Import (Schreiben, Validierung, Idempotenz) | API | Database | Client ist nicht vertrauenswürdig |
| Export (Zusammenbau) | Browser | API (Snapshot, Bytes) | D-06, ein Format-Code |
| Konto löschen | API | Browser (lokales Aufräumen) | Eine Transaktion |
| Dialog-Layout, Hinweis-Versatz | Browser | n/a | CSS plus `ResizeObserver` |
| Rechtstexte | CDN/Static | n/a | Dieselben Seiten in beiden Betriebsarten |

## Standard Stack

### Core (alles vorhanden, nichts installieren)
| Baustein | Ort | Zweck |
|---|---|---|
| `PgEngine` (`inTx`) | `server/db/pg-engine.mjs:227-286` | Tx, Advisory-Lock `WRITE_LOCK`, `set_config('join.by')`, Timeouts |
| `Repository` | `src/data/repository.js` | Validierung, Versionen, Kaskaden |
| `parseExport`, `buildExport`, `EXPORT_LIMITS`, `magicMatches` | `src/data/export.js` | Format und Prüfung, in Node 24+ lauffähig |
| `keysBetween` | `src/data/fractional-index.js` | Positionen anhängen |
| Rate-Limiter `reserve`/`acquire` | `server/middleware/rate-limit.mjs` | Login-Limits, Import-Limit |
| `bodyLimit` | `hono/body-limit`, `server/app.mjs:79-86` | Limit je Pfad |
| `notify`, `guard`, `toast`, `openDialog` | `src/ui/*` | UI-Muster aus Phase 12 |

Test-Stack: `node:test`, `@playwright/test` 1.66.1, `@axe-core/playwright` 4.14.1 (`package.json`). [VERIFIED: package.json]

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|---|---|---|
| Engine-`put` je Datensatz beim Import | Mehrzeilige Inserts | Schneller, umgeht aber `findIllFormedField`, die Blob-Größenbindung und `toRow`. Erst bei gemessenem Bedarf. |
| Tabelle `imports` | Schlüssel in `meta` | `meta` ist über Engine und Snapshot sichtbar und wird von `clear()` geleert. |

**Installation:** keine.

## Package Legitimacy Audit

Entfällt: Die Phase installiert keine Pakete. slopcheck wurde nicht ausgeführt. Entfernte oder verdächtige Pakete: keine.

## Architecture Patterns

### System Architecture Diagram

```
Signup/Migration 0009 --> [Tx: Lock, join.by] --> contacts + users.contact_id --> change_log --> Feed (andere Clients)

Datei --> Browser: parseExport --> planImport(Datei, /api/snapshot) --> Vorschau --> Bestätigen
                                                                              |
                          POST /api/import?importId=U (Rohtext der Datei)     v
Session/CSRF --> bodyLimit 50 MiB --> parseExport + Serverlimits --> [Tx: Lock]
     --> imports(U) neu? --nein--> 409 IMPORT_DUPLICATE
     --> planImport(Datei, aktueller Stand in der Tx) --> put je Datensatz --> Commit --> Zahlen

Export: GET /api/snapshot --> GET /api/attachments/:id/content (4 parallel) --> buildExport --> Download

Konto löschen: Passwort prüfen (außerhalb der Tx) --> [Tx: Lock]
     repo.contacts.delete(eigener) (Zuweisungen weg) --> undo_log bereinigen --> users löschen
     --> Cookie weg, 204 --> Browser räumt lokal auf --> /login
```

### Recommended Project Structure
```
server/migrations/0009_account_contact.sql   # FK, Unique-Index, Backfill, Tabelle imports
server/routes/auth.mjs                       # Signup-Tx, contactId, PATCH me, delete-account
server/routes/import.mjs                     # POST /api/import
src/data/import-merge.js                     # planImport (rein)
src/app/self-contact.js                      # selfContactId(repo, account)
src/app/data-settings-server.js              # lazy: Daten-Abschnitt im Server-Modus
src/app/export-download.js                   # aus data-settings.js herausgezogen, beide Modi
src/app/contacts/delete-conflict.js          # lazy: Konflikt-Dialog
src/ui/dialog-metrics.js                     # --dialog-foot-h, --notice-h
```

`auth.mjs` um das Konto-Löschen zu erweitern (statt `account.mjs`) ist sinnvoll, weil `withSlot`, `limited` und `failed` dort lokal definiert sind (`server/routes/auth.mjs:18-37`).

### Muster 1: Migration 0009

Der Runner wendet jede Datei einmal in einer Tx an und prüft die Checksumme (`server/db/migrate.mjs:462-504`); Idempotenz im SQL ist nicht nötig. Versionen müssen lückenlos sein. [VERIFIED: Codebase]

```sql
-- Verwaiste Werte entschärfen (heute schreibt niemand contact_id, Defense-in-Depth)
update users set contact_id = null
 where contact_id is not null and contact_id not in (select id from contacts);

-- Nachtrag: je Konto ein neuer Kontakt. Die CTE wird zweimal referenziert, also materialisiert.
with missing as (
  select id as user_id, gen_random_uuid() as contact_id, name, email from users where contact_id is null
), ins as (
  insert into contacts (id, name, email, phone, version, created_at, updated_at)
  select contact_id, name, email, '', 1,
         date_trunc('milliseconds', now()), date_trunc('milliseconds', now()) from missing
)
update users u set contact_id = m.contact_id from missing m where u.id = m.user_id;

alter table users add constraint users_contact_fk
  foreign key (contact_id) references contacts (id) on delete set null;
create unique index users_contact_id_key on users (contact_id);

create table imports (
  id uuid primary key,
  user_id uuid not null references users (id) on delete cascade,
  created_at timestamptz not null default now()
);
```

Die Trigger schreiben beim Backfill `change_log`-Zeilen mit `by = null`; das ist richtig so. Die Migration läuft vor `listen` (`server/main.mjs:93`), braucht also keinen `WRITE_LOCK`. `imports` im Purge-Lauf (`server/main.mjs:97-101`) nach 24 h leeren.

Backfill-Test: `createTestDb({ migrate: false })`, Dateien 0001 bis 0008 in ein Temp-Verzeichnis kopieren, `runMigrations(sql, dir)`, Nutzer einfügen, dann mit `MIGRATIONS_DIR` weiter migrieren.

### Muster 2: Signup in einer Tx

Heute: `insert into users` ohne Tx (`server/routes/auth.mjs:74-80`). Neu über das Repository, damit Validierung, Lock und `change_log` gratis sind:

```js
let user;
const inTx = async (tx, contact, mode) => {
  if (mode !== 'readwrite') return;
  [user] = await tx`insert into users (name, email, email_norm, password_hash, contact_id)
    values (${name.trim()}, ${email.trim()}, ${norm}, ${hash}, ${contact.id})
    returning id, name, email, contact_id`;
};
const { repo } = makeRequestRepo(c, deps, { inTx });   // server/routes/entities.mjs:45
try {
  await repo.contacts.create({ name: name.trim(), email: email.trim() });
} catch (err) {
  // PgEngine bildet 23505 auf ConflictError ab, das Original steht in cause (pg-errors.mjs)
  if (err?.cause?.code === '23505' && err.cause.constraint_name === 'users_email_norm_key') return apiError(c, 409, 'EMAIL_TAKEN');
  throw err;
}
```

Passwort vor der Tx hashen (ist schon so). `store.rotate` bleibt danach.

`contactId` muss an vier Stellen ankommen: Signup, Login (`select` in Z. 111 um `contact_id` erweitern), `sessions.lookup` (`server/auth/sessions.mjs:270-276`, liefert `c.get('user')` für `GET /me`), `PATCH /me`. `toUser` (Z. 13) liefert `{ id, name, email, contactId }`. Client: `toAccount` in `src/app/auth/http-gateway.js:60`.

**Anzupassende Tests:** `server/test/auth/signup.db.test.mjs:27` (Schlüsselliste), `server/test/auth/sessions.db.test.mjs:30` (`deepEqual` auf `user`), `test/unit/http-gateway.test.mjs`.

### Muster 3: PATCH me, Löschschutz, Verknüpft-Liste

- `PATCH /api/auth/me` (Z. 143): `repo.contacts.update` mit der aktuellen Version und `users`-Update im `inTx`. **Nur schreiben, wenn der Name abweicht.** Sonst erhöht `controller.js:340-342` (erst Kontakt speichern, dann `renameCurrent`) die Version ein zweites Mal, und weil das Gateway kein `x-join-instance` sendet, erschiene die eigene Änderung im Feed als fremd.
- Löschschutz: Vorprüfung in der Route `select 1 from users where contact_id = ${id}` vor `deleteWithUndo` (nur `contacts`). Das ist ohne Race, weil ein Kontakt nur zusammen mit seiner Anlage verknüpft wird (Signup-Tx, Migration). Eine Prüfung in `inTx` wäre wirkungslos, weil dann `on delete set null` schon gegriffen hat.
- Antwort: `apiError(c, 409, 'CONTACT_LINKED')`. In `src/data/wire.js` `CONTACT_LINKED` auf `ConflictError(reason: 'linked')` abbilden und `linked` in `REASONS` (Z. 37) aufnehmen. Ohne das macht `wireToError` daraus still einen Versionskonflikt (Fallback nach Status, Z. 100-126).
- Verknüpft-Angabe: **nicht** als Feld am Kontakt (Schema lehnt unbekannte Felder ab, Export wäre verunreinigt). Stattdessen `GET /api/contacts/linked` -> `{ ids: [...] }`, registriert **vor** `/api/contacts/:id` (Kommentar „Feste Pfade“, `entities.mjs:131`), plus `HttpRepository.linkedContactIds()`. `controller.js` lädt es in `load()` und `applyRemote()`.

### Muster 4: Konto löschen

Route `POST /api/auth/delete-account { password }`, nicht in `PUBLIC_ROUTES`, das 16-KB-Limit `/api/auth/*` gilt automatisch.

- Limits wie Passwortwechsel (`auth.mjs:151-177`): `withSlot`, `login:ip`, `login:email`.
- Falsches Passwort: **403** `INVALID_PASSWORD` (nicht 401, sonst greift der Ablaufpfad in `http-gateway.js:110`). Code in `AUTH_CODES` (`src/app/auth/gateway.js:4`) aufnehmen, sonst wird er zu `SERVER`.
- Ablauf: Passwort prüfen (außerhalb der Tx), `contact_id` lesen, dann `repo.contacts.delete(contactId)` mit `inTx`. Nicht `deleteWithUndo` verwenden (das würde den Kontakt für Undo sichern). Ist `contact_id` null, reicht eine einfache Tx mit Lock.

Im `inTx`:

```sql
delete from undo_log where entity = 'contacts' and record_id = $cid;   -- undo_blobs kaskadieren
-- Fremde Task-Snapshots: sonst scheitert deren "Rückgängig" an checkTaskRefs (NOT_FOUND)
update undo_log set snapshot = jsonb_set(snapshot, '{record,assigneeIds}',
         (snapshot #> '{record,assigneeIds}') - $cid::text)
 where entity = 'tasks' and (snapshot #> '{record,assigneeIds}') ? $cid::text;
delete from users where id = $uid;                                     -- sessions, eigene undo_log, imports kaskadieren
```

`jsonb - text` entfernt String-Elemente aus Arrays. [VERIFIED: Test-Postgres] Snapshots der Entitäten `labels`/`columns` enthalten zwar `tasks[].assigneeIds`, `restoreDeleted` schreibt diese aber nicht zurück (`repository.js:600-617`).

Danach `cookie.clear(c)`, `clear-site-data: "cache"` wie beim Logout, 204.

**Client** (neue Methode im `ServerAuthGateway`, z. B. `deleteServerAccount(password)`; `deleteAccount()` bleibt für Gast und lokal, `http-gateway.js:197`): nach 204 `clearSession`, `clearDraft()` (`session-expiry.js:73`), `clearBackupPrefs(localStorage, id)`, `deleteDatabaseWait(dbName(id))` mit Zeitgrenze, Registry-Eintrag `remove(id)`. Die Registry nur öffnen, wenn `indexedDB.databases()` `join-accounts` enthält, sonst legt das Aufräumen eine neue DB an (`test/e2e-server/mode.spec.js:15` prüft DB-Namen). Fehler beim Aufräumen blockieren die Weiterleitung nicht. Flash: `sessionStorage[FLASH_KEY] = 'auth.accountDeleted'`, `location.replace('/login')`; `boot-page.js` zeigt den Toast bereits.

### Muster 5: Import-Route

- `app.use('/api/import', bodyLimit({ maxSize: EXPORT_LIMITS.fileBytes + 1024, ... 'QUOTA' }))`. Sitzung und CSRF laufen davor (`app.mjs:73-76`), Unangemeldete puffern nichts.
- **Body = Rohtext der Datei** (`application/json`), `importId` als Query. Keine CSRF-Ausnahme nötig, kein Umhüllen, die Dateigrenze bleibt exakt. Server: `await c.req.text()` -> `parseExport(text)`.
- Jede andere Query-Angabe (z. B. `mode=replace`) -> 422. `DELETE /api/snapshot` -> 404 (D-12).
- `ImportError` abbilden: `too-large` -> `QuotaError`, sonst `ValidationError([{ field: path ?? '_', code }])`.
- **Serverkonfiguration zusätzlich prüfen:** `uploadLimit(config)` und `config.uploadMaxPerTask` können kleiner sein als `EXPORT_LIMITS` (`attachments.mjs:25`, `:59-63`). `deps.verifyImage` je Anhang anwenden.
- Limits: neuer Eintrag in `AUTH_LIMITS` (z. B. `importUser: 10 / 15 min`) plus `limiter.acquire('import', 1)` (50 MiB geparst belegen ein Mehrfaches an RAM). Den Eintrag auch in `tools/e2e-server.mjs:21` und `server/test/helpers/api.mjs:18` hochsetzen.
- Schreiben mit `new PgEngine(sql, { by, inTx }).tx(['tasks','columns','labels','contacts','attachments'], 'readwrite', ...)`: aktuellen Stand **in der Tx** lesen, `planImport`, `put`. `inTx`: `insert into imports ... on conflict do nothing`; `count === 0` -> werfen, alles rollt zurück. Wire-Code `IMPORT_DUPLICATE` (409) auch in `wire.js` abbilden.
- Antwort `{ data: { tasks, contacts, columns, labels, attachments }, events: [] }`. Mehr als 500 Änderungen lösen beim Feed ohnehin `reset` aus (`changes.mjs:827`).

**Client:** `HttpRepository.importMerge(text, importId)` über `raw`/`contentType`. Fehlerklassen: `err.status === 429` (rate), 413 -> `QUOTA`, 422 -> `VALIDATION`, Netz/5xx -> `STORAGE_UNAVAILABLE`. `uploadTimeoutMs` 60 s ist für 50 MiB knapp; `http-client.js` um ein optionales `timeoutMs` je Request erweitern (z. B. 300 s).

### Muster 6: `planImport` (`src/data/import-merge.js`)

```js
/**
 * @param {any} file      parseExport(...).data
 * @param {any} current   { columns, labels, contacts, tasks }
 * @param {{ ownContactId: string | null, uuid?: () => string, now?: () => string }} opts
 * @returns {{ columns, labels, contacts, tasks, attachments, counts,
 *   matched: { columns: string[], labels: string[] }, selfMapped: boolean, sameEmail: number }}
 */
```

- Namensschlüssel: `name.trim().normalize('NFC')`, Vergleich mit festem `new Intl.Collator('de', { sensitivity: 'base' })`, damit Vorschau und Server gleich entscheiden.
- Mehrere Board-Spalten mit gleichem Titel: erste nach `order`. Mehrere Datei-Spalten/Labels mit gleichem Namen: ein Ziel. Danach `labelIds` und `assigneeIds` deduplizieren.
- Neue Spalten: `keysBetween(letzteOrder, null, n)`, `isDone: false` (sonst verletzt `columns_one_done`), `wipLimit` aus der Datei.
- Tasks je Zielspalte: nach Datei-`order` mit `<` sortieren (**kein** `localeCompare`, Byte-Ordnung), anhängen nach dem letzten Schlüssel aller Tasks der Spalte, auch archivierter.
- IDs: neu für Spalten, Labels, Kontakte, Tasks, Anhänge und Unteraufgaben. `version: 1`, `createdAt`/`updatedAt` aus der Datei.
- Self-Mapping nur, wenn `meta.selfContactId` und `ownContactId` gesetzt sind. Hinweis: Der Gast-Seed setzt **kein** `selfContactId` (`src/app/demo/seed.js`); die Abbildung greift praktisch nur bei lokalen Konten und Server-Exporten. [VERIFIED: grep]

### Muster 7: Export im Server-Modus

`HttpRepository.snapshot()` (nur `GET /api/snapshot`, für die Vorschau, **ohne** Bytes) und `exportSnapshot()` (Snapshot plus Bytes, maximal 4 parallel). Anders als `attachments.list()` (`http-repository.js`, `#attachmentApi`) darf hier ein 404 **nicht** übersprungen werden: alles oder nichts. `selfContactId` setzt der Aufrufer: `snapshot.meta.selfContactId = account.contactId` (`buildExport` übernimmt nur `META_KEYS`). Dateiname, `writeLastExport` wie lokal (`data-settings.js:74-93`). `test/unit/http-repository.test.mjs:254` erwartet `exportSnapshot` als `unsupported` und muss geändert werden.

### Muster 8: Client-Identität und Einstellungen

```js
export async function selfContactId(repo, account) {
  if (account?.mode === 'server') return account.contactId ?? null;
  return (await repo.meta.get('selfContactId').catch(() => null)) ?? null;
}
```

Aufrufstellen: `contacts/controller.js:82` und `:535`, `contacts/actions.js:6` (`isSelf`, damit auch `deleteContact`/`updateContact`), `task/dialog.js:81`. `account` muss durchgereicht werden: `src/pages/contacts.js` -> `initContacts`, `src/pages/board.js:33` -> `initTaskDialog` (heute ohne `account`).

`src/pages/settings.js:77` überspringt Server-Konten. Neu: `if (account.mode === 'server') (await import('../app/data-settings-server.js')).init(...)`. `mode-call-sites.test.mjs` verlangt weiter `openPageRepository(account)` in `settings.js`. Die Variante entfernt `#clear-dialog`, die Lösch-Zeile, `data.backup.hint` und lokale Dialogtexte **vor** dem Einblenden. Neue Knoten mit `data-i18n` versehen und `applyI18n(node)` (`src/app/i18n.js:89`) aufrufen; `localechange` bleibt dann wirksam. `test/unit/html-rules.test.mjs:91` verlangt, dass `#account-delete-row` im HTML `hidden` bleibt. `initPasswordToggles` aus `src/pages/password-toggle.js` wiederverwenden.

### Muster 9: Dialoge klein (Übertrag a)

CSS exakt nach 13-UI-SPEC §6. Zusätzlich beachten:

- Fuß-Buttons mit `.dialog-footer > .btn` selektieren. Ein Nachfahren-Selektor träfe auch die Toast-Buttons, die in `.dialog-footer .toast-region` liegen (`styles/components/toast.css`).
- Betroffene Füße: `contacts.html:90`, `settings.html`, `task/form.js:158`, `task/dialog.js:166`, `board/columns.js:77`, `board/labels-dialog.js:258`, `app/shortcuts.js:57`.
- `.task-dialog { scroll-padding-block-end }` (`task-dialog.css:163`) durch `.dialog { scroll-padding-block-end: var(--dialog-foot-h, 0px) }` ersetzen.
- `--dialog-foot-h` ist 0, wenn `getComputedStyle(footer).position !== 'sticky'`. Beobachter nach dem Muster `installDialogToastRegions` (`toast.js:130`, Aufruf `boot-page.js:82`) installieren und nach `replaceChildren` neu verbinden; `typeof ResizeObserver` prüfen.
- `.btn[data-tone="danger"]` von `settings.css:32` nach `button.css` verschieben.

### Muster 10: Hinweis ohne Sprung (Übertrag b)

In `src/ui/notify.js` ändert sich das Layout **zweimal**: `insertNotice` setzt sofort einen leeren Kasten mit Padding und Rahmen ein, `fillNotice` folgt 50 ms später (Z. 93-108). Daher die Position des fokussierten Elements **vor** `clearDialogNotice`/`insertNotice` messen und nach Einfügen **und** nach Füllen ausgleichen. Rechnung als reine Funktion exportieren (`{ before, after, scrollTop, maxScroll, noticeBottom } -> { scrollTop, shift }`). `clearDialogNotice` entfernt auch `--notice-shift` beim Schließen. `appendNoticeText` samt `watchFirstInput` (`task/dialog.js:725-740`) und `awaitingHint` (`controller.js:92-94, 590-627`) entfallen.

### Muster 11: Kontakt-Löschen mit Version (Übertrag c)

`deleteContact(repo, id, { version, account })` -> `repo.contacts.delete(id, { version })`. Version beim Rendern des Details festhalten (`controller.js:167`: `remove(c.id, c.version)`). In `runRemove` (Z. 467): `CONFLICT` mit `reason === 'linked'` -> Toast und Neuladen; `reason === 'version'` -> lazy `delete-conflict.js` (Dialog öffnen, dann `notify`, das den obersten modalen Dialog wählt); `NOT_FOUND` bleibt. `notify`-Aktionen um `tone` erweitern. Nach dem Schließen den Fokus selbst setzen, weil der Auslöser neu gerendert wurde.

### Anti-Patterns to Avoid
- Direktes SQL auf Entitäten ohne `WRITE_LOCK` und `join.by`: Der Feed-Cursor verliert Änderungen.
- `meta.selfContactId` im Server-Board: wäre für alle gleich.
- Import-Vorschau über `exportSnapshot()`: lädt alle Anhangs-Bytes.
- Neue Logik statisch in `boot-page`/`controller` importieren: sprengt Budgets.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---|---|---|---|
| Import-Validierung | eigenes Schema | `parseExport` | Whitelist, Limits, Magic Bytes, Graph-Prüfung |
| Export-Format | Server-Export | `buildExport` | Eine Quelle (D-06) |
| Zuweisungen lösen | eigenes `array_remove` | `repo.contacts.delete` | Versionen, `change_log` |
| Positionen | Zähler | `keysBetween` | DB-CHECK und Sortierung |
| Doppel-Submit | `disabled`-Flags | `guard` plus `busyDialogs`-Muster | Fokus bleibt |
| Passwortprüfung | Vergleich | `hasher.verifyPassword` mit `withSlot` | Timing, Lastgrenze |

## Runtime State Inventory

Teilweise Migrationsphase (Schema und Nachtrag), keine Umbenennung.

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | `users` ohne `contact_id` in bestehenden DBs (Dev-DB `join-db-1`); lokale IndexedDBs `join-<uuid>` aus der Phase-10-Brücke | Datenmigration 0009; lokale DB erst bei Kontolöschung entfernen |
| Live service config | Keine (kein externer Dienst, kein Hosting) | keine |
| OS-registered state | Keine | keine |
| Secrets/env vars | Keine neuen Variablen nötig | keine |
| Build artifacts | `release/` wird von `npm run release` neu gebaut; neue Texte erst nach erneutem Upload live | Hinweis in MORNING-CHECKS |

## Rechtstexte und Hilfe (MEDIUM, juristisch prüfen)

Struktur und Ids stehen in 13-UI-SPEC §9. Fakten aus dem Code:

| Thema | Fakt | Quelle |
|---|---|---|
| Cookie-Name | `__Host-join_session` bei `COOKIE_SECURE=true`, sonst `join_session` | `server/auth/cookie.mjs:8-17` |
| Attribute | HttpOnly, SameSite=Lax, Path=/, Secure in Produktion | ebd. |
| Laufzeit ohne „Angemeldet bleiben“ | Sitzungscookie; serverseitig 12 h gleitend (Standard, konfigurierbar) | `config.mjs:326-337`, `sessions.mjs:283-291` |
| Mit „Angemeldet bleiben“ | 30 Tage (Standard, konfigurierbar) | ebd. |
| Gespeichert | Name, E-Mail, Passwort-Hash (Argon2id, Fallback scrypt), Hash des Sitzungstokens | `0005_auth.sql` |
| Logs | Die App schreibt nur Start- und Fehlermeldungen ohne IP, E-Mail, Inhalte | `server/main.mjs` |
| IP-Adresse | Wird **flüchtig im Arbeitsspeicher** zur Drosselung verwendet (bis 1 h), nie gespeichert | `rate-limit.mjs:5-15, 186-204` |
| Änderungsprotokoll | `change_log`: Art, ID, Zeit, zufällige Instanz-Kennung; keine Inhalte, noch ohne Löschfrist (Phase 14) | `0002_entities.sql` |
| Undo | 24 h, stündlich bereinigt | `undo-store.mjs`, `main.mjs` |
| Registrierung | `open`, `code` (Standard), `closed` | `config.mjs` |
| Browser-Speicher im Servermodus | `join.session`, `join.draft`, `join.autoRefresh`, `join.lastExport.<id>` u. a. | `src/` |

Der Text muss die flüchtige IP-Verarbeitung nennen; „Logs ohne IP“ allein wäre unvollständig. Zugriffslogs eines Reverse-Proxys oder Hosters liegen beim Betreiber und sind gesondert zu erwähnen. Der Export enthält Board-Daten inklusive des eigenen Kontakts, nicht den Passwort-Hash. Formulierungen zu Art. 6 Abs. 1 lit. b/f und § 25 Abs. 2 TDDDG sind [ASSUMED] und nach D-20 in MORNING-CHECKS zu sammeln.

**Test-Zwänge:**
- Keine Klammer-Platzhalter `[A-ZÄÖÜ...]` (`tools/check-placeholders.mjs:6`); Release-Bau bricht sonst ab.
- `privacy.*`: kein `\bTel` und kein `+<Ziffer>`; „Rufnummer“ / „phone number“ verwenden.
- Nur die drei erlaubten externen URLs; `<p class="legal-date">` enthält laut Test `2026-12-29`. Bei Ausführung an einem späteren Tag mit neuem Datum muss der Test mitgeändert werden.
- DE und EN: gleiche Anzahl `h2`, identische Id-Reihenfolge; „IndexedDB“, „localStorage“, „sessionStorage“, `href="/settings#daten"`, „ALL-INKL.COM“, „Art. 77“ bleiben.
- `test/unit/legal-pages.test.mjs`, Test „help: neun Themen“: auf 13 Ids in der Reihenfolge aufgaben, verschieben, spalten-labels, filtern, kuerzel, kontakte, team-konto, datensicherung, daten-uebernehmen, exportieren, konto-loeschen, barrierefreiheit, datenschutz.

## Common Pitfalls

### Pitfall 1: `truncate` scheitert am neuen FK
**What goes wrong:** `resetDb` (`server/test/helpers/pg-repo.mjs:14-17`) bricht; Contract-Tests in Node und Browser fallen komplett aus.
**How to avoid:** `contacts` aus der Truncate-Liste nehmen und davor `delete from contacts` ausführen (setzt `users.contact_id` auf null, danach `truncate change_log`). **Nicht** `cascade`: das löschte Nutzer und Sitzungen der Contract-Instanz. Im selben Plan wie Migration 0009.

### Pitfall 2: Signup verändert Testvoraussetzungen
**What goes wrong:** `loginAs` erzeugt jetzt einen Kontakt und eine `change_log`-Zeile.
**How to avoid:** Volle Suite (`npm run db:test:up && npm run test:server:full`) im Signup-Plan; betroffen sind vor allem `entities.db.test.mjs`, `changes.db.test.mjs`, `undo.db.test.mjs`, `attachments.db.test.mjs`. In der Server-E2E existieren zusätzliche Kontakte der Testnutzer im geteilten Board.

### Pitfall 3: Neue Konflikt-Codes werden zu Versionskonflikten
Siehe Muster 3 und 5. Unit-Test in `test/unit/wire.test.mjs` je Code.

### Pitfall 4: Import hält den Schreib-Lock lange
**What goes wrong:** Andere Schreiber bekommen nach 5 s (`WRITE_TIMEOUTS.lockMs`) 503.
**How to avoid:** Dekodieren und Prüfen vor der Tx; Server-Test mit z. B. 2000 Tasks und Zeitmessung. Erst bei Überschreitung auf Sammel-Inserts wechseln.

### Pitfall 5: Export größer als Importgrenze
Base64 bläht Anhänge um ein Drittel auf; ab etwa sieben 5-MiB-Bildern übersteigt ein Export `EXPORT_LIMITS.fileBytes` (50 MiB) und lässt sich nicht wieder importieren. Das gilt heute auch lokal. Nicht in dieser Phase ändern, in MORNING-CHECKS notieren.

### Pitfall 6: Ausgang der Kontolöschung unklar
Nach Netzfehler liefert der zweite Versuch 401, wenn das Konto schon weg ist; der Ablaufpfad führt zum Login, ohne lokales Aufräumen. Akzeptieren und dokumentieren.

### Pitfall 7: Rechtstext-Test `\bTel`
Siehe oben.

### Pitfall 8: Budgets
Reserven: board 394 B, contacts 830 B, settings 1247 B, signup 1690 B, login 1043 B (gzip). `dialog-metrics.js`, `notify.js`-Ausgleich und `self-contact.js` sprengen board und contacts. Dynamische `import()` und die Sprachdateien zählen nicht (`budget.test.mjs:52`). Budget erst nach Messung anheben, Messwert in den Testkommentar.

### Pitfall 9: Spaltentitel DE/EN
Ein Gast-Export auf Englisch („Done“) legt in einem deutschen Team-Board neue Spalten an; die Erledigt-Markierung wandert nicht mit. Gewollt laut D-08; die Vorschau nennt die neuen Spalten, die Hilfe sollte es erwähnen.

### Pitfall 10: Bestehende Tests mit alter Erwartung
`test/e2e-server/auth-server.spec.js:236-245` („Konto löschen ist im Servermodus ausgeblendet“) muss ersetzt werden.

## Code Examples

Siehe Muster 1, 2, 4, 6, 8. Alle stammen aus bzw. folgen dem Repo-Code; das SQL der Migration ist noch nicht gegen die DB ausgeführt und wird durch den Backfill-Test abgesichert.

## State of the Art

| Old Approach | Current Approach | Impact |
|---|---|---|
| Phase 11: Abschnitt „Daten“ im Server-Modus ausgeblendet | Export, Import „Hinzufügen“, Konto löschen | Links `/settings#daten` funktionieren |
| 12-UI-SPEC: statisch ab `max-height: 500px` | `(max-height: 700px), (max-width: 640px)` | 2.4.11 behoben |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Art. 6 Abs. 1 lit. b (Konto/Board), lit. f (Logs, Drosselung); Cookie ohne Einwilligung nach § 25 Abs. 2 TDDDG | Rechtstexte | Textkorrektur vor Veröffentlichung |
| A2 | Aussage zu Backup-Rotation und Log-Fristen bleibt beim Betreiber | Rechtstexte | Ergänzung nötig |
| A3 | Import mit Einzel-`put` bleibt für Teamgrößen unter der Lock-Grenze | Muster 5 | Umstellung auf Sammel-Inserts |
| A4 | `translate` plus `scrollTop` hält die Feldposition in Edge auf ≤ 4 px | Muster 10 | Nacharbeit nach E2E-Messung |

## Open Questions (RESOLVED)

1. **Code für verknüpfte Kontakte?** RESOLVED: Wire-Code `CONTACT_LINKED` (409), clientseitig `ConflictError` mit `reason: 'linked'`.
2. **Woher die Angabe „verknüpft“?** RESOLVED: `GET /api/contacts/linked`, nicht im Kontakt-Datensatz und nicht im Export.
3. **Wie wird der Import übertragen?** RESOLVED: Rohtext der Datei als Body, `?importId=`.
4. **Idempotenz-Speicher?** RESOLVED: Tabelle `imports` in 0009, Purge nach 24 h.
5. **Zeitstempel und Version importierter Datensätze?** RESOLVED: Zeitstempel aus der Datei, `version 1`.
6. **WIP-Limit neuer Spalten?** RESOLVED: aus der Datei; vorhandene Spalten bleiben unverändert.
7. **Undo-Snapshots anderer Nutzer mit dem gelöschten Kontakt?** RESOLVED: ID aus `record.assigneeIds` entfernen, damit deren Undo funktioniert.
8. **Rate-Limit Import?** RESOLVED: 10 je 15 min und Nutzer, höchstens ein Import gleichzeitig.
9. **Datei für das Konto-Löschen?** RESOLVED: Erweiterung von `server/routes/auth.mjs`.
10. **E-Mail-Hinweis in der Vorschau?** RESOLVED: ja, rein informativ (UI-SPEC).
11. **Hilfe zu DE/EN-Spaltentiteln?** RESOLVED: ein Satz im Abschnitt „Daten übernehmen“.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | alles | ja | 26.1.0 | n/a |
| Docker | Test-DB | ja | 29.6.1 | ohne DB werden Server-Tests übersprungen (nicht akzeptabel für die Abnahme) |
| Postgres-Test-Container | Server-Tests, Server-E2E | ja, healthy (`join-db-test-1`) | Compose | `npm run db:test:up` |
| `server/node_modules` | Server | ja | n/a | `npm --prefix server ci` |
| Edge (Playwright `channel: msedge`) | E2E | angenommen (Phase 12 lief damit) | nicht geprüft | n/a |

Keine blockierenden Lücken. Arbeitsspeicher: Playwright-Läufe nie parallel; Worker-Standard 2.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test`, Playwright 1.66.1, `@axe-core/playwright` 4.14.1 |
| Config file | `playwright.config.js`, `playwright.server.config.js`, `tools/run-server-tests.mjs` |
| Quick run command | `node --test "test/unit/**/*.test.mjs"` bzw. eine Datei |
| Full suite command | `npm run db:test:up && npm run test:server:full && npm test && npm run test:e2e:server && npm run release` |

Einzelne Server-Datei: PowerShell `$env:REQUIRE_DB='1'; node --test server/test/<datei>`. Ein Skip gilt nicht als bestanden.

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| ACC-01 | Migration verknüpft Bestandskonten, keine E-Mail-Übernahme | server DB | `node --test server/test/migrate-account-contact.db.test.mjs` | Wave 0 |
| ACC-01 | Signup-Tx, `contactId`, `change_log`, Rollback bei EMAIL_TAKEN, PATCH me, 409 `CONTACT_LINKED` | server DB | `node --test server/test/account-contact.db.test.mjs` | Wave 0 |
| ACC-01 | `selfContactId(repo, account)`, Wire-Codes | unit | `node --test test/unit/self-contact.test.mjs test/unit/wire.test.mjs` | teils Wave 0 |
| ACC-01 | „(Du)“ je Nutzer verschieden, kein „Löschen“ bei verknüpften | E2E Server | `npm run test:e2e:server -- account.spec.js` | Wave 0 |
| ACC-02 | Merge-Regeln (Remap, Namen, Positionen, Self, Dedupe) | unit | `node --test test/unit/import-merge.test.mjs` | Wave 0 |
| ACC-02 | Transaktion, Rollback, Duplikat, Limits, SVG, Body-Limit, CSRF, 401, 2000 Tasks | server DB | `node --test server/test/import.db.test.mjs` | Wave 0 |
| ACC-02 | Vorschau, Bestätigen, Statusmeldung, zweiter Nutzer sieht Daten | E2E Server | `npm run test:e2e:server -- data-server.spec.js` | Wave 0 |
| ACC-03 | `exportSnapshot` mit Bytes, Alles-oder-nichts | unit | `node --test test/unit/http-repository.test.mjs` | vorhanden, ändern |
| ACC-03 | Roundtrip Export -> `parseExport` -> Import (neue IDs, gleiche Inhalte) | server DB | `node --test server/test/import.db.test.mjs` | Wave 0 |
| ACC-03 | Download im Browser | E2E Server | `npm run test:e2e:server -- data-server.spec.js` | Wave 0 |
| ACC-04 | Passwort, Kaskade, Zuweisungen, Undo-Bereinigung, Sitzungen, Limit | server DB | `node --test server/test/account-delete.db.test.mjs` | Wave 0 |
| ACC-04 | Dialog, Feldfehler ohne Abmelden, lokales Aufräumen, Flash | E2E Server | `npm run test:e2e:server -- account.spec.js` | Wave 0 |
| ACC-05 | `DELETE /api/snapshot` 404, `?mode=replace` 422 | server DB | `node --test server/test/import.db.test.mjs` | Wave 0 |
| ACC-05 | Keine Lösch-/Ersetzen-Elemente im DOM | E2E Server | `npm run test:e2e:server -- data-server.spec.js auth-server.spec.js` | ändern |
| ACC-05 | Lokaler Modus unverändert | E2E | `npx playwright test --project=edge settings-daten.spec.js data.spec.js` | vorhanden |
| ACC-06 | Struktur, Ids, keine Platzhalter, Release | unit | `node --test test/unit/legal-pages.test.mjs test/unit/release.test.mjs test/unit/placeholders.test.mjs test/unit/html-rules.test.mjs` | vorhanden, ändern |
| ACC-06 | Links und Darstellung | E2E | `npx playwright test --project=edge legal.spec.js` | vorhanden |
| ACC-07 (Anteil) | DE/EN-Schlüssel, axe in beiden Themes und Sprachen (Liste UI-SPEC §10) | unit + E2E Server | `node --test test/unit/i18n.test.mjs` und `npm run test:e2e:server -- data-a11y.spec.js` | Wave 0 |
| Übertrag a | 320×568 und 375×667: Titel/Beschreibung `toBeInViewport()` und `elementFromPoint` trifft das Feld; Fuß ≤ 72 px | E2E Server | `npm run test:e2e:server -- dialog-small.spec.js` | Wave 0 |
| Übertrag b | Rechenfunktion; Feldversatz ≤ 4 px; genau eine Ansage | unit + E2E Server | `node --test test/unit/notify.test.mjs` und `npm run test:e2e:server -- conflict.spec.js` | ändern |
| Übertrag c | 409 -> Dialog, „Stand laden“, „Trotzdem löschen“, fremd gelöscht, verknüpft | E2E Server | `npm run test:e2e:server -- conflict.spec.js` | ergänzen |
| SYNC-02 (Nachholung) | `version` wird gesendet | unit | `node --test test/unit/contacts-undo.test.mjs` | ergänzen |

### Sampling Rate
- **Per task commit:** betroffene Unit-Datei, `npm run lint`; bei Serveränderung die betroffene DB-Datei mit `REQUIRE_DB=1`; bei statischen Importen zusätzlich `node --test test/unit/budget.test.mjs`.
- **Per wave merge:** `npm run test:fast` und `npm run test:server:full`; eine Playwright-Datei bzw. -Suite je Welle, nie parallel.
- **Phase gate:** volle Suite (oben) inklusive `npm run release` vor `/gsd:verify-work`.

### Wave 0 Gaps
- [ ] `test/unit/import-merge.test.mjs`, `test/unit/self-contact.test.mjs`
- [ ] `server/test/migrate-account-contact.db.test.mjs`, `account-contact.db.test.mjs`, `account-delete.db.test.mjs`, `import.db.test.mjs`
- [ ] `test/e2e-server/account.spec.js`, `data-server.spec.js`, `data-a11y.spec.js`, `dialog-small.spec.js`
- [ ] `resetDb` anpassen (Pitfall 1)
- Framework-Installation: keine.

### Manuell (nicht automatisierbar)
NVDA/VoiceOver, Bildschirmtastatur auf echtem Gerät, Forced Colors, 200 % Zoom, juristische Prüfung.

## Security Domain

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | ja | Passwort-Re-Authentifizierung beim Löschen, `withSlot`, Login-Limits |
| V3 Session Management | ja | Kaskade der Sitzungen, Cookie löschen |
| V4 Access Control | ja | Default-deny; Löschziel nur aus der Sitzung, nie aus dem Body |
| V5 Input Validation | ja | `parseExport`, `isUuid` für `importId`, Query-Allowlist |
| V6 Cryptography | unverändert | vorhandener Hasher |
| V12 Files | ja | Magic Bytes, kein SVG, Größen- und Anzahllimits |
| V13 API | ja | CSRF, Body-Limit je Pfad |

### Known Threat Patterns
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Mass Assignment/IDOR beim Import | Tampering | Whitelist, neue IDs |
| DoS durch große Datei | DoS | Body-Limit nach Sitzung, ein Import gleichzeitig, `perEntity` |
| `__proto__` im JSON | Tampering | `safeValue`, Schema-Whitelist |
| Passwort raten über Löschroute | Spoofing | gemeinsame Login-Limits |
| Übernahme fremder Kontakte per E-Mail | Spoofing | kein E-Mail-Abgleich (D-02) |
| Personenbezug bleibt in Undo | Information Disclosure | Bereinigung in der Lösch-Tx |

## Sources

### Primary (HIGH confidence)
- Repo-Code (Stand `c870094`): `server/**`, `src/**`, `styles/**`, `tools/**`, `scripts/**`, `test/**`, Rechtstexte.
- Test-Postgres (`docker exec`, zurückgerollt): `truncate` mit FK, `jsonb - text`.
- `BUDGET_DUMP=1 node --test test/unit/budget.test.mjs`.

### Secondary
- `.planning/research/PITFALLS.md` (K1, K2, M6, M9), 13-CONTEXT, 13-UI-SPEC.

### Tertiary (LOW)
- Juristische Einordnung aus Trainingswissen. Keine Web-Recherche nötig gewesen.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, nichts Neues.
- Architecture: HIGH, am Code belegt; Lock-Dauer beim Import und Versatz-Ausgleich MEDIUM.
- Pitfalls: HIGH.
- Rechtstexte: MEDIUM.

**Research date:** 2026-12-29
**Valid until:** 30 Tage bzw. bis zur nächsten Änderung an `server/` oder den Budgets.
