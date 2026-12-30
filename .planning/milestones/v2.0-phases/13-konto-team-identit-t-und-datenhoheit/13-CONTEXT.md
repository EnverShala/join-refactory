# Phase 13: Konto, Team-Identität und Datenhoheit - Context

**Gathered:** 2026-12-29
**Status:** Ready for planning
**Mode:** Autonom (Lauf Phasen 9–14). Smart-Discuss-Empfehlungen ohne Rückfrage übernommen („Accept all“ für alle Grauzonen). Grundlage: ROADMAP Phase 13, REQUIREMENTS ACC-01..06, `research/SUMMARY.md` (Abschnitt „Phase 6: Konto, Team-Identität und Datenübernahme“, Konflikt „Import: IDs behalten oder neu vergeben“, Gap „Schema-Lücke Urheberschaft“), `research/PITFALLS.md` (K1, K2, M6, M9), 12-CONTEXT.md, 12-VERIFICATION.md (W-01), 12-UI-REVIEW.md, MORNING-CHECKS.md (Abschnitte Phase 11, Phase 12, quick-261229-ku2). Alle Entscheidungen stehen zusätzlich in `.planning/MORNING-CHECKS.md` (Abschnitt „Phase 13“, „Entscheidung bestätigen“).

<domain>
## Phase Boundary

Server: Migration für die Verknüpfung `users.contact_id` → `contacts.id` (FK, `ON DELETE SET NULL`) inklusive Nachtrag eigener Kontakte für bestehende Konten; eigener Kontakt bei der Registrierung im selben Tx; Schutz verknüpfter Kontakte vor Löschung; `POST /api/import` (Merge-Import, eine Transaktion, Remap auf neue UUIDs, Spalten/Labels per Name zusammenführen, eigenes Body-Limit); Export des Server-Boards im Format `join-export` v1; Kontolöschung mit Passwortbestätigung (Sitzungen, Konto, eigener Kontakt, Zuweisungen, Undo-Einträge mit personenbezogenen Daten). Frontend: Abschnitt „Daten“ in `/settings` für Server-Konten wieder sichtbar mit Export, Import (nur „Hinzufügen“) und Konto löschen; „Alle Daten löschen“ und „Ersetzen“ gibt es im Server-Modus nicht; eigener Kontakt im Server-Modus aus dem Konto statt aus `meta.selfContactId`. Texte: Datenschutzerklärung und Hilfe DE/EN für Server-Verarbeitung, Sitzungs-Cookie, Logs ohne IP, Löschung, Registrierungsmodus, verträglich mit dem statischen Release.

Pflichtumfang aus Phase 12 (Überträge):
- (a) BLOCKER WCAG 2.4.11: Auf Mobilgeräten verdecken der sticky Konflikt-Hinweis und der Dialogfuß die Formularfelder (`styles/components/dialog.css` Z. 61–75, `styles/components/task-dialog.css`; Schwelle `max-height: 500px` zu niedrig).
- (b) Layout-Sprung 124–152 px (plus 32–56 px für den nachgereichten Satz) beim Tippen, wenn der Hinweis auf eine fremde Änderung erscheint; `--notice-h` danach veraltet (`src/ui/notify.js`).
- (c) Kontakt-Löschen ohne `version` (W-01, `src/app/contacts/actions.js`): mit Version und Konfliktdialog absichern.

Requirements: ACC-01, ACC-02, ACC-03, ACC-04, ACC-05, ACC-06 (plus Anteil ACC-07 für alle neuen Oberflächen: DE/EN, beide Themes, axe-frei) und Nachholen von SYNC-02 für Kontakt-Löschen.

Nicht in dieser Phase: Rollen, Einladungen, E-Mail-Verifikation, Passwort-Reset per Mail; „Überall abmelden“ als eigene Funktion; `created_by`/`updated_by`-Spalten und Anzeige „von Anna geändert“; Moduskennzeichnung im Seitenkopf („Team-Board“ gegen „Gast“); Retention-Jobs (`change_log`, `undo_log`), Log-Audit, Mehrbrowser- und Kontrast-Gesamtabnahme (Phase 14); Release-Bundle aus `dist/`.

</domain>

<decisions>
## Implementation Decisions

### Eigener Kontakt und Team-Identität (ACC-01)
- **D-01:** Neue Migration `0009_account_contact.sql`: FK `users.contact_id references contacts(id) on delete set null`, eindeutiger Index auf `users.contact_id` (ein Kontakt gehört höchstens einem Konto). Nachtrag: Für bestehende Konten mit `contact_id is null` legt die Migration je einen neuen Kontakt aus `users.name`/`users.email` an (neue UUID, `version 1`, Zeitstempel `now()`) und verknüpft ihn. Kein Abgleich per E-Mail mit vorhandenen Kontakten.
- **D-02:** `POST /api/auth/signup` legt Nutzer und eigenen Kontakt (Name, E-Mail, Telefon leer) in EINER Transaktion an, mit `join.by`/`change_log`, damit andere Clients den Kontakt per Feed sehen. Ein vorhandener Kontakt mit gleicher E-Mail wird nie übernommen oder verändert (es entstehen bewusst zwei Kontakte; das Zusammenführen bleibt eine manuelle Aufgabe des Teams).
- **D-03:** Avatar bleibt der bestehende Initialen-Avatar mit der deterministischen Farbe aus der Kontakt-ID (`src/ui`/`avatar`-Logik, keine neue Spalte). Der eigene Kontakt ist wie jeder Kontakt zuweisbar.
- **D-04:** Identität im Client: `GET /api/auth/me` (und Login/Signup-Antworten) liefern zusätzlich `contactId`. Im Server-Modus ermitteln Kontakte-Seite, Task-Dialog („Mir zuweisen“/Markierung „Du“) und Export den eigenen Kontakt über `account.contactId`, nie über das Board-weite `meta.selfContactId` (das im geteilten Board für alle gleich wäre). Gast/lokal bleibt bei `meta.selfContactId`. Umsetzung über eine kleine gemeinsame Funktion (z. B. `selfContactId(repo, account)`), die alle bisherigen Aufrufstellen ersetzt (`contacts/controller.js:82/:535`, `contacts/actions.js:6`, `task/dialog.js:81`).
- **D-05:** Verknüpfte Kontakte (beliebiges Konto) sind serverseitig nicht löschbar: `DELETE /api/contacts/:id` antwortet mit 409 und eindeutigem Code (z. B. `CONTACT_LINKED`); die Oberfläche blendet „Löschen“ für verknüpfte Kontakte aus und zeigt einen Hinweis („Gehört zum Konto von …; wird mit dem Konto gelöscht“). Bearbeiten bleibt für alle Teammitglieder erlaubt. Ändert ein Nutzer seinen Namen über `PATCH /api/auth/me`, wird der Name des eigenen Kontakts im selben Tx (mit Versionserhöhung) mitgezogen; E-Mail-Änderungen am Konto gibt es weiterhin nicht.

### Export und Import im Server-Board (ACC-02, ACC-03)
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

### Löschen und Ersetzen im Server-Modus (ACC-05)
- **D-12:** Im Server-Modus gibt es weder „Alle Daten löschen“ noch „Ersetzen“-Import, weder in der Oberfläche noch als Endpunkt: Der Abschnitt „Daten“ in `/settings` wird für Server-Konten wieder eingeblendet (löst die Phase-11-Entscheidung „ganzer Abschnitt ausgeblendet“ ab) und enthält dort nur Export, Import („Hinzufügen“, ohne Moduswahl) und Konto löschen. `HttpRepository.replaceAll()`/`clearAll()` bleiben `unsupported`. Tests sichern ab: keine Route für Massenlöschen/Ersetzen (z. B. `DELETE /api/snapshot`, `POST /api/import?mode=replace` → 404/422), die Buttons fehlen im DOM des Server-Modus. Einzelnes Löschen von Aufgaben, Spalten usw. bleibt wie gehabt (mit Undo).
- **D-13:** Texte im Daten-Abschnitt erklären den Unterschied: „Das Team-Board gehört allen. Du kannst es exportieren und Daten hinzufügen, aber nicht für alle löschen.“ Die Links `/settings#daten` aus Hilfe und Datenschutz funktionieren damit auch für Server-Konten wieder.

### Konto löschen (ACC-04)
- **D-14:** Route `POST /api/auth/delete-account` mit `{ password }` (kein `DELETE` mit Body), Rate-Limit wie Login, Passwortprüfung mit demselben Hasher, falsches Passwort → 401-ähnliche Feldmeldung ohne Abmelden (Code z. B. `INVALID_PASSWORD`, nicht der globale 401-Ablaufpfad). Ablauf in EINER Transaktion: (1) eigenen Kontakt aus allen `tasks.assignee_ids` entfernen (Versionserhöhung, `change_log`, damit andere es per Feed sehen); (2) eigenen Kontakt löschen (FK auf `users.contact_id` ist ohnehin `set null`); (3) `undo_log`/`undo_blobs`-Einträge entfernen, die den eigenen Kontakt als Datensatz enthalten (sonst bliebe er per „Rückgängig“ wiederherstellbar); (4) Nutzer löschen, Sitzungen per `on delete cascade`. Danach Cookie löschen, 204.
- **D-15:** Gemeinsame Tasks bleiben erhalten. Es gibt keine Urheber-Spalte (`created_by` existiert nicht, wird in dieser Phase bewusst NICHT eingeführt – Datensparsamkeit, keine Anzeige nutzt sie); „ohne Urheber“ ist damit erfüllt und wird im Dialog so erklärt. Der Client räumt nach Erfolg lokal auf: `sessionStorage`-Entwürfe, `join.lastExport.<id>`/`join.exportReminder.<id>`, die lokale IndexedDB `join-<accountId>` (falls vorhanden) und den Eintrag im lokalen Kontoverzeichnis; dann Weiterleitung auf `/login` mit Flash „Dein Konto wurde gelöscht.“
- **D-16:** Dialog (bestehender `#delete-dialog`, Server-Variante): erklärt vorher in einer kurzen Liste, was passiert (Anmeldungen auf allen Geräten enden; Konto und dein Kontakt werden gelöscht; deine Zuweisungen werden entfernt; Aufgaben, Kontakte und Anhänge im Team-Board bleiben für das Team erhalten; nicht rückgängig zu machen), bietet „Vorher exportieren“ als sekundäre Aktion, verlangt das aktuelle Passwort (`autocomplete="current-password"`), Bestätigen-Button „Konto endgültig löschen“ (Gefahr-Stil wie bisher), Busy-Guard, Fehler im Dialog.

### Datenschutz und Hilfe (ACC-06) – verträglich mit dem statischen Release
- **D-17:** KEINE neuen Platzhalter (`[...]`, `[JURISTISCH PRÜFEN]` o. Ä.) in Rechtstexten oder Hilfe: `npm run build` bzw. `scripts/build-release.mjs` und `test/unit/release.test.mjs` („keine Platzhalter im Release“) sowie `tools/check-placeholders.mjs --release` müssen grün bleiben. Die ROADMAP-Formulierung „mit Platzhaltern für Betreiberdaten“ wird so umgesetzt: Betreiberdaten stehen ausschließlich im verlinkten Impressum (`https://enver-shala.de/legalnotice`, bestehende Erlaubnisliste in `tools/check-deps.mjs`), der Text verweist darauf; keine persönlichen Daten ins Repo, keine neuen externen Links (sonst Erlaubnisliste und Tests anpassen – vermeiden).
- **D-18:** Dieselben Seiten werden für den statischen Release (lokal, ohne Server, join.enver-shala.de) und für eine Server-Installation ausgeliefert. Darum gliedert sich `privacy.de.html`/`privacy.en.html` in „Lokale Version“ (bisheriger Text, bleibt gültig; der Satz „Eine Server-Version gibt es aktuell nicht“ wird zu „Diese Installation … / Join kann auch mit einem Team-Server betrieben werden; dann gilt zusätzlich der Abschnitt ‚Team-Version mit Server‘“) und einen neuen Abschnitt „Team-Version mit Server“ mit: gespeicherte Daten (Konto: Name, E-Mail, Passwort-Hash; Team-Board-Inhalte inkl. Anhänge; eigener Kontakt), Sichtbarkeit für alle Konten des Teams, Registrierungsmodus (offen, mit Team-Code oder geschlossen) und was das für die Sichtbarkeit bedeutet, Sitzungs-Cookie (Name, Zweck, HttpOnly/SameSite/Secure, Laufzeit „Angemeldet bleiben“, technisch notwendig, § 25 Abs. 2 TDDDG), Server-Logs ohne IP-Adresse und ohne Inhalte, Löschung (Konto löschen in den Einstellungen, was bleibt, Undo-Fenster 24 h, Sicherungen des Betreibers rotieren nach dessen Vorgaben), Export (Art. 20), Rechtsgrundlagen (Art. 6 Abs. 1 lit. b für Konto/Board, lit. f für Logs). Stand-Datum aktualisieren. Wörtlich dieselbe Struktur in EN.
- **D-19:** Hilfe (`help.de.html`/`help.en.html`): neue Abschnitte „Team-Board und Konto“ (eigener Kontakt, Zuweisen), „Daten übernehmen“ (Gast-Export → Konto-Import, nur Hinzufügen, Spalten/Labels per Name), „Exportieren“ und „Konto löschen“, jeweils mit Link auf `/settings#daten`. Bestehende Tests (`legal-pages.test.mjs`, `html-rules.test.mjs`, `check-deps`, `release.test.mjs`, CSP ohne Inline-Styles) bleiben grün; neue Anker in der Inhaltsübersicht.
- **D-20:** Juristische Unsicherheiten (Art der Rechtsgrundlage, Backup-Rotation, Log-Frist bei einem künftigen Server-Hoster, AV-Vertrag) werden NICHT als Platzhalter im Text markiert, sondern in MORNING-CHECKS unter „juristisch prüfen“ gesammelt.

### Überträge aus Phase 12
- **D-21 (a, WCAG 2.4.11):** Sticky-Hinweis nur auf großen Viewports: Die Medienabfrage für `position: static` wird auf `(max-height: 700px), (max-width: 640px)` erweitert (statt `max-height: 500px`); dort steht der Hinweis im Fluss, und `scrollIntoView({ block: 'nearest' })` bleibt. Der Dialogfuß wird mobil kompakter (Buttons in einer Zeile bzw. kleinere Abstände, Ziel ≤ 72 px Höhe bei 320 px Breite, Zielgröße ≥ 24 px bleibt). `scroll-padding-block-end` des scrollenden Dialogkörpers wird an die echte Fußhöhe gebunden (`--dialog-foot-h`, per `ResizeObserver` gesetzt), `scroll-padding-block-start` an die echte Hinweishöhe. Neuer E2E-Test: fokussiertes Titel- und Beschreibungsfeld ist bei 320×568 und 375×667 mit eingeblendetem Konflikt-Hinweis `toBeInViewport()` und nicht vom Fuß überdeckt (Elementprüfung per `elementFromPoint`). Die Schwelle in 12-UI-SPEC wird über 13-UI-SPEC korrigiert. Gilt für alle Dialoge mit `notify` (Task, Kontakt, Labels, Spalten, Import, Konto löschen).
- **D-22 (b, Layout-Sprung):** Erscheint ein Hinweis oberhalb des fokussierten Feldes, gleicht `notify.js` die Verschiebung über `scrollTop += Höhendifferenz` des Dialogkörpers aus (gemessen vor/nach dem Einfügen), sodass das Feld beim Tippen an derselben Bildschirmposition bleibt. `--notice-h` wird per `ResizeObserver` aktuell gehalten (auch nach Textänderung/Zeilenumbruch). Der Zusatzsatz zum Verwerfen wird sofort mit ausgegeben statt nachgereicht (Spec 7b in 13-UI-SPEC angepasst). Ansage weiter genau einmal. Unit-Test (DOM-freie Rechenfunktion) plus E2E: Feldposition ändert sich beim Erscheinen um ≤ 4 px.
- **D-23 (c, Kontakt-Löschen mit Version, SYNC-02):** `deleteContact` sendet die beim Öffnen bekannte `version` (`DELETE /api/contacts/:id?version=N`, Server unterstützt das bereits). Bei 409 (inzwischen geändert) erscheint im Bestätigungsdialog der gemeinsame Konflikt-Hinweis mit „Aktuellen Stand laden“ (Dialog schließt, Liste/Detail zeigen den neuen Stand, Fokus auf den Kontakt) und „Trotzdem löschen“ (Löschen mit `currentVersion`). Fremd gelöscht → bestehende `server.gone.*`-Meldung, Liste lädt neu. Verknüpfter Kontakt (D-05) → eigene klare Meldung statt Konflikt. Undo bleibt wie gehabt. E2E in `conflict.spec.js` ergänzt.

### Claude's Discretion
- Dateischnitt (`server/routes/account.mjs` oder Erweiterung von `auth.mjs`, `server/routes/import.mjs`, `src/data/import-merge.js`, `src/app/self-contact.js`), exakte Codes und Texte der neuen Fehler (`CONTACT_LINKED`, `INVALID_PASSWORD`, `IMPORT_DUPLICATE`), Parallelität beim Laden der Anhänge für den Export, ob die Import-Vorschau Kontakte mit bereits vorhandener E-Mail als Hinweis zählt („3 Kontakte mit vorhandener E-Mail werden zusätzlich angelegt“ – empfohlen, rein informativ), genaue Fußhöhe/Breakpoints nach Messung, Wellen-Schnitt (Empfehlung: (1) Migration/Server-Konto + Merge-Logik + CSS/notify-Fixes parallel, (2) Import-/Export-/Konto-Routen und Client-Identität, (3) Settings-UI und Kontakt-Löschen mit Version, (4) Rechtstexte/Hilfe/i18n, (5) E2E/axe/Budgets und volle Suite). Pro Welle höchstens ein Playwright-lastiger Plan; JS/CSS-Budgets nur mit Messwert anheben.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Planung und Anforderungen
- `.planning/ROADMAP.md` §„Phase 13: Konto, Team-Identität und Datenhoheit“ — Ziel und 6 Erfolgskriterien
- `.planning/REQUIREMENTS.md` — ACC-01..ACC-07, SYNC-02
- `.planning/research/SUMMARY.md` — Abschnitt „Phase 6: Konto, Team-Identität und Datenübernahme“, Konflikttabelle (Import-Remap), Gap „Schema-Lücke Urheberschaft“
- `.planning/research/PITFALLS.md` — K1 (Gast/Server vermischen), K2 (Import-Remap), M6 (Anhänge), M9 (Logs ohne IP/E-Mail)
- `.planning/research/ARCHITECTURE.md` — Routen- und Repository-Schnitt, `change_log`-Invariante (Advisory-Lock)
- `.planning/MORNING-CHECKS.md` — Abschnitte Phase 11 (Modusentscheidungen Z. 164–176), Phase 12 (W-01 Z. 326, UI-Review Z. 329–336), quick-261229-ku2 (Z. 9–18)

### Phase-12-Überträge
- `.planning/phases/12-sync-konflikte-und-fehler-ux/12-CONTEXT.md` — Konflikt-Hinweis, Busy-Guard, Toast-im-Dialog
- `.planning/phases/12-sync-konflikte-und-fehler-ux/12-UI-SPEC.md` — Hinweis-Komponente, Spec 7b, Schwelle `max-height: 500px` (zu korrigieren)
- `.planning/phases/12-sync-konflikte-und-fehler-ux/12-UI-REVIEW.md` — BLOCKER 2.4.11 und Warnung Layout-Sprung mit Messwerten
- `.planning/phases/12-sync-konflikte-und-fehler-ux/12-VERIFICATION.md` — W-01 Kontakt-Löschen ohne Version

### Statischer Release und Rechtstexte
- `scripts/build-release.mjs`, `scripts/htaccess.template` — Release-Bau, CSP-Hashes, Platzhalter-Abbruch
- `test/unit/release.test.mjs` — „keine Platzhalter im Release“, lokale Referenzen, verbotene Dateien
- `tools/check-placeholders.mjs`, `tools/check-deps.mjs` (`EXTERNAL_LINKS`, genau drei erlaubte externe Adressen), `test/unit/html-rules.test.mjs`, `test/unit/legal-pages.test.mjs`
- `docs/deploy-allinkl.md` — statische Version ohne Server, Moduserkennung über 404 von `/api/auth/config`
- `privacy.de.html`, `privacy.en.html`, `help.de.html`, `help.en.html`, `imprint.*.html` (Impressum bleibt Verweis auf `https://enver-shala.de/legalnotice`)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/data/export.js`: `buildExport`, `parseExport`, `validateGraph`, `EXPORT_LIMITS`, `magicMatches`, `dataUrlToBlob`, `META_KEYS` (inkl. `selfContactId`) — Format `join-export` v1, für Export, Vorschau und Server-Validierung wiederverwenden.
- `src/data/fractional-index.js` — Positionen angehängter Spalten/Tasks.
- `src/app/data-settings.js` — Export-, Import-, Lösch- und Konto-löschen-Dialoge des lokalen Modus (Busy-Set, Fehlercodes-Map, Flash nach Löschen); Server-Varianten hier andocken.
- `src/ui/notify.js` (Hinweis mit Aktionen, `--notice-h`), Busy-Guard aus Phase 12, `src/ui/dialog.js`, `src/ui/toast.js`.
- `server/routes/auth.mjs` (Signup/Login/`me`/Passwort ändern, Rate-Limit `AUTH_LIMITS`), `server/auth/password.mjs`, `server/auth/sessions.mjs`, `server/auth/cookie.mjs`.
- `server/routes/entities.mjs` (`GET /api/snapshot` mit `cursor`, Delete mit `?version=`), `server/routes/attachments.mjs` (`/content`), `server/routes/changes.mjs`.
- `src/data/repository.js` (`replaceAll` mit `selfContact`-Logik des lokalen Modus als Vorbild für das Self-Mapping).

### Established Patterns
- Schreibende Server-Tx halten den globalen Advisory-Lock und setzen `join.by` (Instanz-ID) → `change_log` per Trigger; neue Schreiber (Import, Konto löschen) müssen dasselbe tun.
- Envelope `{ data, events }` für Schreibantworten, Fehler über `src/data/wire.js` (404/409/422/413/401/503); `/api` mit `no-store`.
- Body-Limits pro Pfad in `server/app.mjs` (`/api/auth/*` 16 KB, Entities 256 KB) — Import braucht einen eigenen Eintrag.
- Ein Modus pro Seitenstart, kein Fallback auf IndexedDB (`src/data/open-for-account.js`, `src/app/page-repo.js`); `account.mode === 'server'` bzw. `serverMode.server` in `src/pages/settings.js`.
- i18n: `src/i18n/de.js`/`en.js` mit Schlüsselgleichheitstest; nur `textContent`, nie `innerHTML`; keine Inline-Styles (CSP, Release-Prüfung).
- JS-Budgets pro Seite (`test/unit/budget.test.mjs`) – Export/Import-Code bleibt per `import()` lazy.

### Integration Points
- `server/migrations/0009_*.sql` (neu), `server/routes/auth.mjs` (Signup-Tx, `me` mit `contactId`, Namensänderung, Konto löschen), `server/app.mjs` (Import-Route + Body-Limit), `server/routes/entities.mjs` (Löschschutz verknüpfter Kontakte).
- `src/data/http-repository.js` (`exportSnapshot`, neuer `importMerge`), `src/app/auth/*` (Account mit `contactId`, Konto löschen im Server-Gateway), `src/pages/settings.js` + `settings.html` (Daten-Abschnitt im Server-Modus), `src/app/contacts/actions.js` + `controller.js`, `src/task/dialog.js`.
- `styles/components/dialog.css`, `styles/components/task-dialog.css`, `src/ui/notify.js` (Überträge a/b).

</code_context>

<specifics>
## Specific Ideas

- Messwerte aus 12-UI-REVIEW als Abnahmekriterien: 320×568 (Hinweis 335 px + Fuß 197 px → nur ca. 11 px Inhalt) und 375×667 (fokussierte Beschreibung verdeckt) müssen nach der Phase das fokussierte Feld sichtbar zeigen; Feldversatz beim Erscheinen des Hinweises ≤ 4 px statt 124–152 px.
- Roundtrip-Nachweis: Server-Export → Import in ein leeres lokales Gast-Board (Ersetzen) und → Import in das Server-Board (Hinzufügen) ergibt dieselben Inhalte mit neuen IDs.
- Das Impressum bleibt ein reiner Verweis auf `https://enver-shala.de/legalnotice`; keine Namen, Adressen oder Telefonnummern im Repo.

</specifics>

<deferred>
## Deferred Ideas

- `created_by`/`updated_by` und Anzeige „von Anna geändert“ — eigene Phase/Backlog (bewusst nicht eingeführt, D-15).
- „Überall abmelden“ als eigene Aktion — Backlog (Konto löschen beendet alle Sitzungen ohnehin).
- Moduskennzeichnung im Seitenkopf („Team-Board“ / „Gast, lokale Demo“) — Phase 14 oder Backlog.
- Kontakte zusammenführen (Duplikate nach E-Mail) — Backlog.
- Retention-Jobs für `change_log`/`undo_log`, Log-Audit — Phase 14.
- Release aus dem esbuild-Bundle (`dist/`) — optional, später (quick-261229-ku2).

</deferred>

---

*Phase: 13-konto-team-identitaet-und-datenhoheit*
*Context gathered: 2026-12-29*
