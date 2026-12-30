---
phase: 08-server-fundament
fixed_at: 2026-12-24T00:00:00Z
review_path: .planning/phases/08-server-fundament/08-REVIEW.md
iteration: 1
findings_in_scope: 7
fixed: 7
skipped: 0
status: all_fixed
---

# Phase 08: Bericht zur Behebung der Review-Befunde

**Behoben am:** 2026-12-24
**Quelle:** .planning/phases/08-server-fundament/08-REVIEW.md
**Iteration:** 1

**Zusammenfassung:**
- Befunde im Umfang (critical_warning): 7
- Behoben: 7
- Übersprungen: 0

**Abschlussprüfung (Haupt-Repo, nach Fast-Forward):**
- `npm run test:fast`: Exit 0, Unit 516/516 grün, check-deps ok, Lint ok
- `REQUIRE_DB=1 npm run test:server`: 67/67 grün, 0 übersprungen (vorher 55)
- Port 4174 nach dem Lauf frei (der Startfehler-Test nutzt einen ephemeren Port)
- Server-Imports bleiben bei hono, @hono/node-server, postgres und node:-Builtins (`npm run deps` ok)

## Behobene Befunde

### WR-01: Pool bleibt bei Migrations- oder Listen-Fehler offen, Meldung ist nichtssagend

**Geänderte Dateien:** `server/main.mjs`, `server/test/serve-combined.test.mjs`
**Commit:** 922e288
**Umsetzung:** In `start()` liegen jetzt Probe, Migration, App-Aufbau und `listen` in einem einzigen `try`. Im `catch` wird der Pool immer mit `sql.end({ timeout: 1 })` geschlossen. Die Probe steckt in `probeDb()`, der Listen-Schritt in `listen()`. `listen()` übersetzt `EADDRINUSE`, `EACCES` und `EADDRNOTAVAIL` in einen `StartError` mit Port und Host. `reportError` gibt bei unerwarteten Fehlern zusätzlich `err.code` aus, nie die Meldung. Ein DB-Test belegt einen Port, startet `main.mjs` dagegen und erwartet "Port N auf 127.0.0.1 ist belegt", Exit 1 und weniger als 15 s Laufzeit. Gegenprobe: Mit dem alten `main.mjs` schlägt der Test fehl.

### WR-02: DB-Probe meldet jeden Fehler als "nicht erreichbar"

**Geänderte Dateien:** `server/main.mjs`, `server/test/serve-combined.test.mjs`
**Commit:** 7f1a8fb
**Umsetzung:** Neue exportierte Funktion `probeErrorMessage(err, databaseUrl)`. Sie wertet nur `err.code` aus und nie `err.message`:
- `28P01`/`28000`: "Anmeldung abgelehnt"
- `3D000`: "existiert nicht"
- Netzwerk- und Zeitfehler (`ECONNREFUSED`, `ETIMEDOUT`, `CONNECT_TIMEOUT` von postgres.js, eigener `PROBE_TIMEOUT` und weitere): "nicht erreichbar"
- alles andere: "Verbindungsprobe fehlgeschlagen (code)"

Getestet wird die Funktion als Unit, außerdem gegen die Test-Postgres mit falschem Passwort und mit fehlender Datenbank. Die Ausgabe enthält dabei kein Passwort und keinen Stacktrace.

### WR-03: Erster Migrationsschritt hüllt DB-Fehler nicht in `MigrationError`

**Geänderte Dateien:** `server/db/migrate.mjs`, `server/db/migrate-cli.mjs`, `server/test/migrate-files.test.mjs`
**Commit:** b19efd2
**Umsetzung:** Der Prüfblock (Lock, `schema_migrations`, Drift-Abgleich) läuft jetzt in `try/catch`. Rohe DB-Fehler werden zu `MigrationError("Migrationsstatus konnte nicht gelesen werden: …", { cause })`. `migrate-cli.mjs` hat mit `reportMigrateError` eine eigene Ausgabe ("migrate fehlgeschlagen …") und importiert `main.mjs` nicht mehr. Nebeneffekt: Die CLI lädt `@hono/node-server` und `scripts/serve.mjs` nicht mehr mit, was IN-05 teilweise erledigt. Tests: eine Unit mit einem Fake-`sql`, dessen `begin` ECONNREFUSED wirft, und ein CLI-Lauf gegen eine tote DB. Erwartet werden Exit 1, "migrate fehlgeschlagen", kein "Start", kein Passwort und kein Stack.

### WR-04: `/api/health` hat kein Zeitlimit

**Geänderte Dateien:** `server/app.mjs`, `server/test/app.test.mjs`
**Commit:** ef420bf
**Umsetzung:** `withTimeout()` mit `Promise.race`; der Timer wird per `finally` immer gelöscht. Der Standard ist `HEALTH_TIMEOUT_MS = 2000`, für Tests lässt sich `createApp({ healthTimeoutMs })` setzen. Eine hängende Abfrage liefert nach Ablauf 503 `db_unavailable` mit allen Sicherheitsheadern. Getestet wird das mit einer Abfrage, die nie zurückkommt, und 50 ms Zeitlimit.

### WR-05: Dependency-Gate prüft nur `server/**/*.mjs`, nicht `.js` oder `.cjs`

**Geänderte Dateien:** `tools/check-deps.mjs`, `test/unit/check-deps.test.mjs`
**Commit:** 5c4fb8b
**Umsetzung:**
- `walk()` nimmt jetzt eine Liste von Endungen. Im Server gelten `.mjs`, `.js` und `.cjs` als Laufzeitcode (`SERVER_FILE_RE`).
- Für Serverdateien werden zusätzlich `require()`-Aufrufe geprüft, sonst würde `.cjs` die Allowlist umgehen.
- Optionaler Teil des Fixes ist umgesetzt: Relative Imports aus dem Server-Laufzeitcode werden transitiv verfolgt, ohne `server/test/`. Module außerhalb von `server/`, die so erreicht werden (heute `scripts/serve.mjs` und `tools/csp.mjs`), lädt `loadFiles` nach und prüft sie gegen die Server-Allowlist.

Die vier neuen Tests decken `.js`/`.cjs`, die transitive Kette, die Abgrenzung von `server/test/` und das Laden von der Platte ab.

### WR-06: Test-DB-Schutz per String-Vergleich von Host und Port leicht umgehbar

**Geänderte Dateien:** `server/test/helpers/test-db.mjs`, `server/test/test-db.test.mjs`
**Commit:** 1fd5c02
**Umsetzung:**
- `localhost`, `127.0.0.1`, `::1` und `[::1]` werden vor dem Abgleich auf einen Wert normalisiert.
- Der Dev-Port 55432 (`DEV_PORT`, laut `docker-compose.yml`) ist als Testziel immer verboten, auch ohne `DATABASE_URL`.
- `test:server` lädt keine `.env`. Deshalb liest `createTestDb` `DATABASE_URL` ersatzweise mit `readDotEnvDatabaseUrl()` aus der Repo-`.env`. Die Funktion wirft nie.

Getestet sind alle Kombinationen der Loopback-Aliase, der Dev-Port und das Parsen der `.env` (CRLF, Anführungszeichen, fehlende Datei).

### WR-07: Test-Gates werden still grün ohne Postgres bzw. ohne `server/node_modules`

**Geänderte Dateien:** `package.json`, `tools/run-server-tests.mjs`, `test/unit/run-server-tests.test.mjs` (neu)
**Commit:** 21cc613
**Umsetzung und Begründung:** Dass `npm test` ohne Docker grün durchläuft, ist laut Erfolgskriterium 4 gewollt und bleibt so. Den Befund habe ich deshalb so behoben, wie er selbst vorschlägt:
- Neues Skript `npm run test:server:full` (`node tools/run-server-tests.mjs --full`). Es setzt `REQUIRE_SERVER=1` und `REQUIRE_DB=1` im Kindprozess, plattformneutral und ohne neue Abhängigkeit. Ohne `server/node_modules` oder Test-Postgres schlägt es fehl: Gegenprobe mit toter `TEST_DATABASE_URL` ergab Exit 1, mit laufender DB 67/67 grün.
- `test:server` schreibt neben der Spec-Ausgabe ein TAP-Protokoll in eine Temp-Datei. Am Ende zählt `countSkipped()` die übersprungenen Tests und Suiten über die SKIP-Direktiven, denn `# skipped` zählt übersprungene `describe`-Blöcke nicht mit. Bei mehr als 0 erscheint ein Kasten mit der Zahl, dem Hinweis "deckt Migrationsrunner und Test-DB NICHT ab" und dem Befehl für den vollen Lauf. Fehlt `server/node_modules`, erscheint die Meldung ebenfalls als Kasten.

Empfehlung: In der Abnahme und in CI künftig `npm run db:test:up && npm run test:server:full` verbindlich verwenden.

## Hinweise

- Alle Fixes liefen in einem isolierten Worktree und wurden per Fast-Forward nach `main` übernommen. Es wurde nichts gepusht.
- Im Worktree (Pfad mit Leerzeichen) schlug `test/unit/assets.test.mjs` ("public/ enthält nur WOFF2-Schriften") fehl, weil der Test einen URL-Pfadnamen mit `%20` an `readdirSync` übergibt. Das ist ein vorbestehender Fehler, der nichts mit diesen Fixes zu tun hat. Im Haupt-Repo (Pfad ohne Leerzeichen) ist er grün. Behebung bei Gelegenheit: `fileURLToPath` statt `URL.pathname`.
- Die Info-Befunde IN-01 bis IN-08 liegen außerhalb des Umfangs (`critical_warning`) und sind unverändert offen. IN-05 ist durch WR-03 teilweise erledigt.

---

_Behoben: 2026-12-24_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
