---
phase: 13-konto-team-identitaet-und-datenhoheit
fixed_at: 2026-12-29T20:56:04Z
review_path: .planning/phases/13-konto-team-identit-t-und-datenhoheit/13-REVIEW.md
iteration: 2
findings_in_scope: 2
fixed: 2
skipped: 0
status: all_fixed
---

# Phase 13: Bericht zur Behebung der Review-Befunde (Iteration 2)

**Behoben am:** 2026-12-29T20:56:04Z
**Quelle:** .planning/phases/13-konto-team-identit-t-und-datenhoheit/13-REVIEW.md
**Iteration:** 2

**Zusammenfassung:**
- Befunde im Umfang (Critical und Warning): 2
- Behoben: 2
- Übersprungen: 0

**Rückblick Iteration 1:** Alle 7 Befunde (CR-01, WR-01 bis WR-06) wurden behoben, Commits 3be50d0 bis 9926b4d. Das Re-Review bestätigt alle sieben Fixes. Aus zweien sind die beiden neuen Warnungen dieser Iteration entstanden: WR-01 folgt aus WR-02/WR-03, WR-02 aus WR-06.

Die Info-Befunde IN-01 bis IN-10 liegen außerhalb des Umfangs `critical_warning` und sind unverändert offen.

**Prüfung nach allen Fixes:** `npm run test:unit` 763/763 bestanden. `npm run test:server:full` 463/463 bestanden (Test-Postgres auf 55433, nichts übersprungen, 3 Tests neu). `npm run lint` ohne Befund. Gezielt mit Playwright (edge): Server-Specs `account.spec.js` 6/6 (1 neu) und `data-server.spec.js` 7/7, lokal `contacts.spec.js` 11/11.

**JS-Budgets:** Es wurde nichts angehoben. Gemessen nach allen Fixes (B gzip, CRLF-Checkout): contacts 77710 (Budget 77824, vorher 77670, also +40 B, Reserve noch 114 B), settings 61288 (unverändert), board 140205 (unverändert), dashboard 63711 (unverändert). WR-02 ist reiner Server-Code.

## Behobene Befunde

### WR-01: „Name deines Kontos konnte nicht angepasst werden“ ist im Server-Modus meist falsch

**Geänderte Dateien:** `src/app/contacts/controller.js`, `test/e2e-server/account.spec.js`
**Commits:** 71aa3fd (Fix), 05a6d92 (Test)
**Umsetzung:** `gateway.renameCurrent(saved.name)` läuft nach dem Speichern des eigenen Kontakts nur noch, wenn `account?.mode !== 'server'`. Im Server-Modus spiegelt `PATCH /api/contacts/:id` den Namen schon in derselben Transaktion in `users.name` (`syncLinkedAccount`). Der zweite Aufruf entfällt damit, und sein Scheitern kann nicht mehr `toast.contactSavedAccountStale` auslösen. Im lokalen bzw. Gast-Modus bleiben Abgleich und Stale-Meldung wie bisher.
**Entscheidung:** Die vorgeschlagene Variante ohne zusätzliches Neuladen von `/api/auth/me`. Der Kontoname in Kopfzeile und Benutzermenü stammt beim nächsten Seitenaufruf ohnehin vom Server, und der Aufruf hätte das Budget von contacts belastet.
**Test:** Neue Server-E2E-Prüfung: Wird der eigene Kontakt im Dialog umbenannt, erscheint „Kontakt gespeichert.“. Es geht kein `PATCH /api/auth/me` raus, und `GET /api/auth/me` liefert den neuen Namen. Mit dem alten Code schlägt die Prüfung auf „kein zweiter Aufruf“ fehl.

### WR-02: Body vor dem Slot lesen erlaubt unbegrenzt viele parallele 50-MiB-Puffer

**Geänderte Dateien:** `server/routes/import.mjs`, `server/app.mjs`, `server/middleware/rate-limit.mjs`, `server/test/import.db.test.mjs`
**Commit:** 0e782d0
**Umsetzung:** Das neue Gate `createImportGate(deps)` ist in `createApp` vor dem `bodyLimit` von `/api/import` registriert. Es greift nur bei POST und arbeitet so:
1. `importId` und das Rate-Limit je Konto (`importUser`, 429) werden geprüft, bevor ein Byte gelesen wird. Diese Prüfungen lagen vorher in der Route.
2. Lese-Slots: höchstens ein Upload je Konto (`import:read:<userId>`) und serverweit höchstens `importReads = 2` (`import:read`). Ist ein Slot belegt, kommt sofort 503 `BUSY` mit `Retry-After: 1`, und die Rate-Reservierung wird zurückgegeben. Das entspricht dem bestehenden Verhalten des Verarbeitungs-Slots.
3. Lese-Zeitlimit `importReadMs = 120 s`: Der Request-Body wird durch einen Stream mit Frist geleitet. Läuft die Frist ab, scheitert das Lesen mit 503 `BUSY`, und die Quelle wird per `cancel()` abgebrochen. So hält ein Slow-Upload weder Slot noch Puffer länger.

Die Route gibt die Lese-Slots direkt nach `c.req.text()` frei, das Gate im `finally` noch einmal (idempotent). Erst danach wird wie bisher der Verarbeitungs-Slot `import` (1) belegt.
**Begründung:**
- *Warum vor `bodyLimit`:* Ohne Content-Length (chunked) puffert `bodyLimit` den Body selbst, also bevor die Route läuft. Eine Grenze erst in der Route hätte diesen Weg nicht abgedeckt.
- *Speicherbedarf:* Gleichzeitig liegen höchstens 2 Bodys im Einlesen und 1 in der Verarbeitung, also 3 × (50 MiB plus String). Vorher war die Zahl unbegrenzt. Mehrere Konten multiplizieren das nicht mehr.
- *Warum 2 statt 3:* Das Review nennt 3 nur als Beispiel. Auf einem kleinen VPS ist 2 sicherer, und mehr als ein gleichzeitiger Import ist bei kleinen Teams selten. Zusätzliche Anfragen bekommen 503 mit `Retry-After`, wie bisher am Verarbeitungs-Slot.
- *Warum 120 s:* 50 MiB brauchen bei 4 Mbit/s Upstream rund 105 s. Eine knappere Frist würde legitime große Importe über langsame Leitungen abbrechen. Je Konto kann ein Angreifer höchstens einen der zwei Plätze halten, je Versuch höchstens 120 s und höchstens 10 Versuche je 15 min (`importUser`).
- *Warum 503 BUSY statt 408:* Damit bleibt das Verhalten gleich wie beim Verarbeitungs-Slot, der Client führt keinen neuen Fehlerpfad ein, und es gibt kein automatisches Wiederholen von 408 durch Browser. Es wurde nichts geschrieben. Ein erneuter Versuch mit derselben `importId` ist also sicher.

Die Werte stehen in `AUTH_LIMITS` und lassen sich wie die übrigen Limits über `createApp({ limits })` überschreiben.
**Tests (3 neu):**
- Je Konto ist nur ein Body gleichzeitig im Einlesen, jeweils mit und ohne Content-Length. Ein abgelehnter Versuch zählt nicht gegen das Rate-Limit.
- Serverweit gilt `importReads`: Bei `importReads: 1` bekommt ein zweites Konto 503, solange der erste Upload hängt.
- Ein hängender Upload scheitert nach `importReadMs` mit 503 `BUSY`, mit und ohne Content-Length. Danach sind alle Slots frei, keine Tabelle hat sich geändert, und der nächste Import gelingt.

Der Server-E2E-Lauf `data-server.spec.js` bestätigt den Pfad mit dem echten `@hono/node-server`.

## Weitere Änderungen

### Server-E2E-Import an CR-01 (Iteration 1) angepasst

**Geänderte Datei:** `test/e2e-server/data-server.spec.js`
**Commit:** 47fd57e
Seit CR-01 wird der eigene Kontakt einer Datei nur zusammengeführt, wenn seine E-Mail zur Konto-E-Mail passt. Die Testdatei nutzte die fremde Adresse `selbst@example.test`, deshalb zählte die Vorschau 2 statt 1 Kontakt, und die Spec schlug fehl. Das war kein Fehler von WR-02, es stand schon vor dieser Iteration so. Der eigene Kontakt der Testdatei trägt jetzt die E-Mail von Konto A.

## Beobachtung (nicht behoben, außerhalb des Umfangs)

Beim Schreiben des WR-01-Tests aufgefallen: Ein Konto, dessen E-Mail zusätzlich bei einem älteren Kontakt steht (ausdrücklich erlaubt nach D-01/D-02, siehe den ersten Test in `account.spec.js`), kann seinen eigenen Kontakt nicht mehr speichern. `runSave` in `src/app/contacts/controller.js` meldet `contacts.error.emailTaken` („Diese E-Mail-Adresse ist schon bei … gespeichert.“), obwohl das E-Mail-Feld schreibgeschützt ist. Ein möglicher Fix: Die `emailTaken`-Prüfung entfällt, wenn `lock` gilt und die E-Mail unverändert ist. Das sollte mit dem nächsten Review oder als Quick-Fix kommen, inklusive Budgetmessung für contacts (aktuell 114 B Reserve).

---

_Behoben: 2026-12-29T20:56:04Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 2_
