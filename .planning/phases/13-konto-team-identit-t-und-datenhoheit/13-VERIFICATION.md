---
phase: 13-konto-team-identit-t-und-datenhoheit
verified: 2026-12-29T23:30:00Z
status: human_needed
score: 6/6 Erfolgskriterien verifiziert (plus ACC-07-Anteil der Phase 13)
overrides_applied: 0
deferred:
  - truth: "ACC-07 vollständig: alle neuen Oberflächen (auch Registrierungs-Code, Konto, Konfliktmeldungen aus Phase 10–12) DE/EN, kontrastgeprüft, axe-frei über alle Browser"
    addressed_in: "Phase 14"
    evidence: "REQUIREMENTS.md Traceability: ACC-07 → Phase 14; Phase-14-Ziel: „neue Oberflächen sind zweisprachig, kontrastgeprüft, axe-frei und über mehrere Browser und beide Themes belastbar“"
human_verification:
  - test: "NVDA + Firefox und VoiceOver + Safari: Import-Vorschau-Status, Importergebnis, Passwortfehler beim Konto löschen, Kontakt-Konflikt"
    expected: "Jede Meldung wird genau einmal angesagt, keine Doppelansage durch role=alert plus Fokus"
    why_human: "Screenreader-Ausgabe lässt sich nicht automatisiert prüfen"
  - test: "Echtes iOS- und Android-Gerät mit Bildschirmtastatur: Task- und Kontakt-Dialog mit Konflikt-Hinweis, Import- und Konto-löschen-Dialog"
    expected: "Fokussiertes Feld bleibt sichtbar, Dialogfuß deckend (Safe-Area), kein Sprung beim Hinweis"
    why_human: "Bildschirmtastatur und Safe-Area nur auf echten Geräten"
  - test: "Sichtprüfung hell/dunkel, Forced Colors, 320 px, 200 % Zoom: Folgenliste Konto löschen, Import-Vorschau, alle Dialogfüße"
    expected: "Lesbar, kein Abschneiden, Fokus sichtbar und nicht verdeckt"
    why_human: "Visuelle Abnahme; axe und Kontrasttest decken Forced Colors und Zoom nicht ab"
  - test: "Juristische Prüfung der Datenschutzerklärung „Team-Version mit Server“ (DE/EN), siehe MORNING-CHECKS „Juristisch prüfen (Phase 13)“"
    expected: "Rechtsgrundlagen (insbesondere lit. b vs. lit. f für Kontaktdaten Dritter), § 25 Abs. 2 Nr. 2 TDDDG, Backup-Rotation, Log-Fristen, AV-Vertrag und Verantwortlichen-Angabe für fremde Betreiber bestätigt"
    why_human: "Rechtliche Bewertung, nicht maschinell prüfbar"
  - test: "Zwei Nutzer im selben Team-Board: Nutzer A importiert, Nutzer B sieht die Daten; A löscht sein Konto, B sieht Tasks ohne A-Zuweisung und A-Kontakt verschwunden"
    expected: "Verhalten wie in Hilfe und Datenschutz beschrieben"
    why_human: "Abgleich Text gegen Verhalten in einem echten Durchlauf (E2E belegt die Mechanik, nicht die Verständlichkeit der Texte)"
---

# Phase 13: Konto, Team-Identität und Datenhoheit – Verifikationsbericht

**Phasenziel:** Nutzer haben im Team eine eigene Identität und behalten Hoheit über ihre Daten: Übernahme lokaler Daten, Export, Kontolöschung, ohne dass ein Einzelner das Team-Board zerstören kann
**Verifiziert:** 2026-12-29 (Stand Commit c614e6e)
**Status:** human_needed
**Re-Verifikation:** Nein, Erstprüfung

## Zielerreichung

### Beobachtbare Wahrheiten (Roadmap-Erfolgskriterien)

| # | Wahrheit | Status | Beleg im Code |
|---|----------|--------|---------------|
| 1 | Nach der Registrierung existiert automatisch ein eigener, verknüpfter Kontakt (zuweisbar, Initialen-Avatar); ein vorhandener Kontakt mit gleicher E-Mail wird nicht übernommen | ✓ VERIFIED | `server/routes/auth.mjs` Signup (Z. 136–154): `repo.contacts.create` plus `insert into users (…, contact_id)` im `inTx`-Hook derselben Transaktion, immer neuer Kontakt, kein E-Mail-Abgleich. `server/migrations/0009_account_contact.sql`: Nachtrag für Bestandskonten ausdrücklich ohne E-Mail-Abgleich, FK `on delete set null`, Unique-Index. Client: `src/app/self-contact.js` (Server-Modus aus `account.contactId`), genutzt in `contacts/controller.js` („(Du)“, Verknüpft-Hinweis) und `task/dialog.js`. Löschschutz `409 CONTACT_LINKED` in `server/routes/entities.mjs` Z. 234–243. Tests: `account-contact.db.test.mjs`, `migrate-account-contact.db.test.mjs`, `contact-linked.db.test.mjs`, `self-contact.test.mjs` (lokal grün), `account.spec.js` |
| 2 | Import einer lokalen `join-export`-v1-Datei: Vorschau, ausdrückliche Bestätigung, nur Hinzufügen mit neuen IDs, alles oder nichts, Statusmeldung; Gast-Daten nie automatisch hochgeladen | ✓ VERIFIED | `server/routes/import.mjs`: `parseExport` (v1-Prüfung), `planImport` erzeugt neue UUIDs für alle Datensätze (`src/data/import-merge.js` Z. 60, 104, 130, 136, 145), alles in einer `PgEngine`-Transaktion mit `imports`-Idempotenz (409 bei Duplikat), Query außer `importId` wird abgelehnt (kein `mode=replace`). Client `src/app/data-settings-server.js`: Vorschau per `planImport` gegen `repo.snapshot()`, Bestätigen-Knopf erst nach Vorschau aktiv, `role="status"`-Zeile und Ergebnis-Toast. `importMerge` wird ausschließlich aus diesem Dialog aufgerufen (grep über `src/`), kein automatischer Upload beim Login. Tests: `import-merge.test.mjs` (grün), `import.db.test.mjs`, `data-server.spec.js` |
| 3 | Server-Board als `join-export` v1 herunterladen und im selben Format wieder importieren | ✓ VERIFIED | `HttpRepository.exportSnapshot()` (`src/data/http-repository.js` Z. 185 ff.) lädt alle Anhangs-Bytes, alles oder nichts; `src/app/export-download.js` nutzt dasselbe `buildExport`/`EXPORT_FORMAT = 'join-export'` wie lokal. Roundtrip in `import.db.test.mjs`, Rückweg Server-Export → lokaler Ersetzen-Import in `data-server.spec.js` |
| 4 | Konto löschen nach Passwortbestätigung; Sitzungen, Konto, eigener Kontakt weg, Zuweisungen gelöst, gemeinsame Tasks bleiben ohne Urheber; Dialog erklärt das vorher | ✓ VERIFIED | `POST /api/auth/delete-account` (`server/routes/auth.mjs` Z. 263 ff.): Ziel nur aus der Sitzung, Passwortprüfung (403 bei Fehler, Rate-Limit wie Login), `removeAccount` löscht Kontakt über das Repository (entfernt `assigneeIds` aus allen Tasks, `change_log`) und die `users`-Zeile in einer Transaktion; Sitzungen, `undo_log`, `imports` per Kaskade; Undo-Snapshots bereinigt. Tasks haben keine Urheberspalte (Migrationen ohne `created_by`), bleiben also unverändert erhalten. Dialog `src/app/account-delete-server.js` mit Folgenliste (`sessions`, `account`, `assignments`, `kept`, `final`), Passwortfeld, „Vorher exportieren“. Test `account-delete.db.test.mjs` „Zuweisungen werden entfernt, gemeinsame Daten bleiben“ prüft genau das; E2E `account-delete.spec.js` |
| 5 | Im Server-Modus können „Alle Daten löschen“ und „Ersetzen“-Import das gemeinsame Board nicht für alle löschen | ✓ VERIFIED | Drei Ebenen: (a) Server hat weder Ersetzen- noch Massenlösch-Route (Routenliste geprüft: nur Einzel-DELETE mit Undo, `/api/import` nur additiv). (b) `HttpRepository.replaceAll()`/`clearAll()` werfen `unsupported`. (c) `src/pages/settings.js` lädt im Server-Modus `data-settings-server.js`, das Zeile „Alle Daten löschen“ und `#clear-dialog` aus dem DOM entfernt und den Import auf „Hinzufügen“ umbaut. Tests: `import.db.test.mjs`, `data-server.spec.js`, lokale `settings-daten.spec.js`/`data.spec.js` |
| 6 | Datenschutzerklärung und Hilfe (DE/EN) beschreiben Server-Speicherung, Sitzungs-Cookie, Logs ohne IP, Löschung, Registrierungsmodus, mit Platzhaltern für Betreiberdaten | ✓ VERIFIED (mit Auslegung D-17) | `privacy.de.html`/`privacy.en.html` Abschnitt `#team-server` mit `team-cookie`, `team-logs`, `team-loeschung`, `team-export`, `team-rechtsgrundlagen`, Registrierungsmodus (Z. 113). Aussagen stimmen mit dem Code: Cookie-Namen `join_session`/`__Host-` (`server/auth/cookie.mjs`), 12 h / 30 Tage (`server/config.mjs`), Server loggt nur Start/Fehler ohne IP (`console.*` nur in `main.mjs`/`migrate-cli.mjs`, Fehler-Middleware ohne Logging). Hilfe DE/EN: `team-konto`, `daten-uebernehmen`, `exportieren`, `konto-loeschen`. „Platzhalter für Betreiberdaten“ ist laut CONTEXT D-17 bewusst als Verweis auf das Impressum umgesetzt, weil Release und `check-placeholders` keine Klammer-Platzhalter zulassen; Betreiber-Vorgaben werden als „nach den Vorgaben des Betreibers“ formuliert. Tests `legal-pages`, `placeholders`, `i18n` lokal grün |

**Punktzahl:** 6/6 Wahrheiten verifiziert

### Zurückgestellte Punkte

| # | Punkt | Zuständig | Beleg |
|---|-------|-----------|-------|
| 1 | ACC-07 als Gesamtanforderung (alle neuen Oberflächen aus v2.0, mehrere Browser) | Phase 14 | REQUIREMENTS.md ordnet ACC-07 Phase 14 zu; Phase-14-Ziel nennt Zweisprachigkeit, Kontrast, axe, Browser, beide Themes |

### Erforderliche Artefakte

| Artefakt | Zweck | Status | Details |
|----------|-------|--------|---------|
| `server/migrations/0009_account_contact.sql` | Konto↔Kontakt, Nachtrag, `imports` | ✓ VERIFIED | FK, Unique-Index, Nachtrag ohne E-Mail-Abgleich |
| `server/routes/auth.mjs` | Signup mit Kontakt, PATCH me, delete-account | ✓ VERIFIED | Substanziell, registriert, in Tests aufgerufen |
| `server/routes/import.mjs` | Merge-Import | ✓ VERIFIED | Tx, Idempotenz, Limits, Lese-Frist, Slot |
| `server/routes/entities.mjs` | `CONTACT_LINKED`, `/api/contacts/linked` | ✓ VERIFIED | Vorprüfung vor DELETE |
| `src/data/import-merge.js` | `planImport` (Client und Server gemeinsam) | ✓ VERIFIED | Von Server-Route und Vorschau importiert |
| `src/data/http-repository.js` | `exportSnapshot`, `importMerge`, `linkedContactIds`, gesperrtes `replaceAll`/`clearAll` | ✓ VERIFIED | Alle Methoden verdrahtet |
| `src/app/data-settings-server.js` | Daten-Abschnitt Server | ✓ VERIFIED | Dynamisch aus `settings.js` geladen |
| `src/app/account-delete-server.js` | Konto-löschen-Dialog | ✓ VERIFIED | Aus `data-settings-server.js` geladen, ruft `gateway.deleteServerAccount` |
| `src/app/self-contact.js` | Eigene Kontakt-ID | ✓ VERIFIED | In Kontakten, Kontakt-Aktionen und Task-Dialog genutzt |
| `privacy.*.html`, `help.*.html` | Rechtstexte und Hilfe | ✓ VERIFIED | DE und EN mit gleicher Struktur |

### Key-Link-Prüfung

| Von | Nach | Über | Status |
|-----|------|------|--------|
| `settings.js` | `data-settings-server.js` | `import()` bei `account.mode === 'server'` | ✓ WIRED |
| `data-settings-server.js` | `/api/import` | `repo.importMerge(raw, importId)` → `POST /api/import?importId=` | ✓ WIRED |
| `data-settings-server.js` | Export | `runExport` → `repo.exportSnapshot()` → `buildExport` | ✓ WIRED |
| `account-delete-server.js` | `/api/auth/delete-account` | `gateway.deleteServerAccount` (`http-gateway.js` Z. 154) | ✓ WIRED |
| Signup-Route | `contacts` + `users` | `makeRequestRepo(..., { inTx })` in einer Transaktion | ✓ WIRED |
| `contacts/controller.js` | `/api/contacts/linked` | `repo.linkedContactIds()` | ✓ WIRED |
| Import-Route | `planImport` | gemeinsames Modul, gegen in der Tx gelesenen Stand | ✓ WIRED |

### Datenfluss (Level 4)

| Artefakt | Variable | Quelle | Echte Daten | Status |
|----------|----------|--------|-------------|--------|
| Import-Vorschau | `plan` | `repo.snapshot()` (GET `/api/snapshot`, DB) + gewählte Datei | Ja | ✓ FLOWING |
| Kontaktliste „(Du)“ | `selfId`, `linked` | `account.contactId` aus `/api/auth/me` (DB `users.contact_id`), `/api/contacts/linked` (DB) | Ja | ✓ FLOWING |
| Importergebnis | `result` | Antwort `POST /api/import` mit gezählten Datensätzen aus der Tx | Ja | ✓ FLOWING |

### Verhaltens-Stichproben

| Verhalten | Befehl | Ergebnis | Status |
|-----------|--------|----------|--------|
| Merge-Regeln, eigener Kontakt, Rechtstexte, i18n, Platzhalter | `node --test test/unit/import-merge.test.mjs test/unit/self-contact.test.mjs test/unit/legal-pages.test.mjs test/unit/i18n.test.mjs test/unit/placeholders.test.mjs` | 67/67 bestanden | ✓ PASS |
| Volle Suiten (vom Orchestrator auf c614e6e) | `test:fast`, `test:perf`, `test:e2e`, `test:e2e:server`, `release` | Unit 765/765, Server 463/463, Perf 1/1, statisch 593/593, Server-E2E 218/219 (1 bekannt flakiger Test, einzeln 20/20 bzw. 10/10), Release ok | ✓ PASS (siehe Warnung) |

### Probe-Ausführung

Keine Probe-Skripte für diese Phase deklariert (`scripts/*/tests/probe-*.sh` nicht vorhanden); übersprungen.

### Anforderungsabdeckung

| Anforderung | Pläne | Beschreibung | Status | Beleg |
|-------------|-------|--------------|--------|-------|
| ACC-01 | 13-01, 06, 07, 09, 12, 13, 15, 16 | Eigener, verknüpfter Kontakt bei Registrierung | ✓ SATISFIED | Wahrheit 1 |
| ACC-02 | 13-02, 04, 07, 08, 11, 16 | Import lokaler Daten mit Vorschau, nur Hinzufügen | ✓ SATISFIED | Wahrheit 2 |
| ACC-03 | 13-04, 08, 11, 16 | Server-Board als `join-export` v1, Roundtrip | ✓ SATISFIED | Wahrheit 3 |
| ACC-04 | 13-07, 09, 14, 16 | Kontolöschung mit Passwort | ✓ SATISFIED | Wahrheit 4 |
| ACC-05 | 13-02, 04, 08, 11, 16 | Kein Löschen des Team-Boards durch Einzelne | ✓ SATISFIED | Wahrheit 5 |
| ACC-06 | 13-05, 16 | Datenschutz und Hilfe DE/EN | ✓ SATISFIED (juristische Prüfung offen) | Wahrheit 6 |
| ACC-07 | 13-03, 05, 10, 16 | Neue Oberflächen DE/EN, kontrastgeprüft, axe-frei | Anteil Phase 13 ✓ SATISFIED; Gesamtanforderung Phase 14 | `i18n.test.mjs` (identische Schlüssel), `data-a11y.spec.js` (axe in hell/dunkel × DE/EN für Daten-Abschnitt; Dialoge, verknüpfter Kontakt und Kontakt-Konflikt in hell/DE und dunkel/EN), Kontrasttest in 13-10 |

Keine verwaisten Anforderungen: REQUIREMENTS.md ordnet Phase 13 genau ACC-01 bis ACC-06 zu, alle von Plänen beansprucht. Hinweis: Die Checkboxen und die Traceability-Spalte in REQUIREMENTS.md stehen noch auf „Pending“; das Nachziehen ist Sache des Orchestrators. ACC-07 ist in der Traceability Phase 14 zugeordnet, Plan 13-16 beansprucht es mit. Phase 13 liefert nur den eigenen Anteil; ACC-07 sollte daher erst nach Phase 14 als erledigt markiert werden.

### Gefundene Anti-Patterns

| Datei | Zeile | Muster | Schwere | Auswirkung |
|-------|-------|--------|---------|------------|
| (61 in Phase 13 geänderte Dateien unter `src`, `server`, `scripts`, `tools`, `*.html`) | – | TBD/FIXME/XXX | – | Keine Treffer |
| `src/i18n/en.js` | 213 | „coming soon“ (`placeholder.board`) | ℹ️ Info | Älterer Schlüssel, nicht aus dieser Phase, kein Bezug zum Phasenziel |
| `test/e2e-server/auth-server.spec.js` | 210 | Flakiger Test unter Volllast | ⚠️ Warnung | Bekannt seit Welle 3, einzeln 20/20 und 10/10 mit `--repeat-each`; kein Funktionsmangel, aber für Phase 14 stabilisieren |
| Code-Review | – | IN-01 bis IN-13 offen | ℹ️ Info | Keine Critical/Warning offen. Erwähnenswert: IN-02 (PATCH me bei parallel gelöschtem Konto), IN-08 (verknüpfte Kontakte > 60 Zeichen nicht bearbeitbar), IN-12 (Insider kann Import-Einlesen blockieren). Keines davon hebelt ein Erfolgskriterium aus |

### Erforderliche Handprüfungen

1. **Screenreader-Ansagen.** NVDA + Firefox und VoiceOver + Safari: Import-Vorschau-Status, Importergebnis, Passwortfehler beim Konto löschen, Kontakt-Konflikt. Erwartet: jede Meldung genau einmal. Warum Hand: Screenreader-Ausgabe ist nicht automatisierbar.
2. **Mobilgerät mit Bildschirmtastatur.** iOS und Android, Dialoge mit Konflikt-Hinweis, Import und Konto löschen. Erwartet: fokussiertes Feld sichtbar, Fuß deckend, kein Sprung. Warum Hand: nur auf echten Geräten.
3. **Sichtprüfung.** Hell/dunkel, Forced Colors, 320 px, 200 % Zoom für Folgenliste, Import-Vorschau und alle Dialogfüße. Warum Hand: visuelle Abnahme.
4. **Juristische Prüfung der Rechtstexte.** Insbesondere Rechtsgrundlage für Kontaktdaten Dritter (lit. b vs. lit. f), TDDDG-Ausnahme für das Sitzungs-Cookie, Backup- und Log-Fristen, AV-Vertrag, und ob der Verweis auf das Impressum als „Platzhalter für Betreiberdaten“ für fremde Betreiber genügt (der Verantwortliche ist derzeit fest auf die eigene Seite verlinkt). Warum Hand: rechtliche Bewertung.
5. **Zwei-Nutzer-Durchlauf.** Import durch A, Sicht durch B, Kontolöschung durch A. Erwartet: Verhalten wie in Hilfe und Datenschutz beschrieben. Warum Hand: Abgleich von Text und Verhalten (MORNING-CHECKS „Info (13-05)“ verlangt das ausdrücklich vor der Veröffentlichung).

### Zusammenfassung

Das Phasenziel ist im Code erreicht. Alle sechs Roadmap-Kriterien sind substanziell umgesetzt, verdrahtet und mit DB-, Unit- und E2E-Tests belegt. Der Schutz des Team-Boards gegen Einzelne steckt auf drei Ebenen: Der Server hat keine Ersetzen- oder Massenlösch-Route, das HttpRepository sperrt `replaceAll`/`clearAll`, und die Oberfläche entfernt die Elemente aus dem DOM. Die Kontolöschung räumt Zuweisungen und Undo-Daten in einer Transaktion auf, gemeinsame Daten bleiben. Der Import ist additiv, idempotent und atomar. Die einzige inhaltliche Auslegung betrifft die „Platzhalter für Betreiberdaten“: Sie sind bewusst als Verweis auf das Impressum umgesetzt (D-17), weil die Release-Prüfung Klammer-Platzhalter verbietet. Offen sind nur Handprüfungen (Screenreader, Mobilgerät, Sicht, Recht) und ein bekannt flakiger Server-E2E-Test. Daraus ergibt sich der Status `human_needed`.

---

_Verifiziert: 2026-12-29_
_Verifizierer: Claude (gsd-verifier)_
