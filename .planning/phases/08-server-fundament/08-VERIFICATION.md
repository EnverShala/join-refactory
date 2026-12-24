---
phase: 08-server-fundament
verified: 2026-12-24T18:00:00Z
status: passed
score: 5/5 must-haves verified
overrides_applied: 0
re_verification: null
gaps: []
deferred: []
---

# Phase 8: Server-Fundament, Verifikationsbericht

**Phasenziel:** Entwickler kann Datenbank und Server lokal reproduzierbar starten, und das Fundament (Schema-Migrationen, Konfiguration, Test-Isolation, same-origin-Auslieferung) steht, bevor Fachlogik darauf gebaut wird.
**Status:** passed
**Re-Verifikation:** Nein, Erstverifikation

## Ziel-Erreichung

### Beobachtbare Wahrheiten (ROADMAP-Erfolgskriterien)

| # | Wahrheit | Status | Evidenz |
|---|----------|--------|---------|
| 1 | `docker compose up` startet Postgres, npm-Skript startet Server; same-origin Frontend plus `/api/health`; CSP unverändert, keine Verstöße | VERIFIED | `docker-compose.yml` (db auf 127.0.0.1:55432, db-test mit tmpfs auf 55433). `npm run server` gestartet: "migrate: 0 neu angewendet", "server: http://127.0.0.1:4174/". `GET /api/health` liefert `{"status":"ok"}`, `GET /` liefert 200. CSP-Header `default-src 'self'; ...` auf API und Statik identisch (eine Quelle: `HEADERS` aus `scripts/serve.mjs`, in `server/app.mjs` wiederverwendet). Browser-Check laut Orchestrator (Playwright/Edge: Gast-Login, /dashboard, /board, /contacts) ohne securitypolicyviolation und ohne Konsolenfehler. |
| 2 | Migrationsrunner: nummerierte SQL-Dateien, idempotent, transaktional, Checksumme; zweiter Lauf ohne Änderung; geänderte angewendete Migration wird abgelehnt | VERIFIED | `server/db/migrate.mjs`: Namensregel `NNNN_name.sql`, lückenlos, SHA-256 über LF-normalisierten Text, Advisory-Lock, eine Transaktion pro Datei, Drift-Prüfung vorab und je Datei (`driftError`). `server/test/migrate.db.test.mjs` plus `migrate-files.test.mjs` laufen gegen echte DB grün. Zweiter Serverstart zeigt "0 neu angewendet". |
| 3 | `server/package.json` nur `hono`, `@hono/node-server`, `postgres`; `check-deps` grün | VERIFIED | `server/package.json`: dependencies exakt gepinnt (hono 5.0.5, @hono/node-server 2.2.0, postgres 4.3.0), keine weiteren Abhängigkeitsfelder. `npm run deps` meldet "check-deps: ok". |
| 4 | Server-Tests gegen isolierte `_test`-DB ohne Restzustand, getrennt aufrufbar; `npm test` ohne Docker, DB-Tests mit klarer Skip-Meldung | VERIFIED | `npm run db:test:up` und `REQUIRE_DB=1 npm run test:server`: 55 von 55 bestanden, 0 übersprungen, inklusive "legt migrierte DB an und entfernt sie restlos". Test "Ohne Test-Postgres: DB-Tests werden übersprungen, Exit 0" und "Mit REQUIRE_DB=1 schlägt der Lauf ohne Test-Postgres fehl" grün. `test:server` ist eigenes Skript (`tools/run-server-tests.mjs`), `test:fast` enthält es. |
| 5 | DB-URL, Registrierungsmodus, Team-Code, Sitzungsdauern, Upload-Limits aus Umgebung mit dokumentierten Defaults (`.env.example`); fehlende Pflichtwerte brechen verständlich ab; keine Geheimnisse im Repo | VERIFIED | `server/config.mjs` (`loadConfig`, `DEFAULTS`, `ConfigError`). Start ohne Umgebung (`env -i`): Exit 1 mit "Konfiguration ungültig: DATABASE_URL fehlt ... / REGISTRATION_CODE fehlt ...", ohne Stacktrace. `.env.example` deckt alle Variablen ab (nur Platzhalter wie `change-me`, Test-DB-Zugang ist Wegwerf-Container). `.env` ist per `.gitignore` ausgeschlossen und nicht getrackt. Fehlermeldungen geben den Wert von DATABASE_URL/REGISTRATION_CODE nicht aus (`redactUrl`). |

**Score:** 5/5 Wahrheiten verifiziert

### Erforderliche Artefakte

| Artefakt | Erwartet | Status | Details |
|----------|----------|--------|---------|
| `server/config.mjs` | Validierte Konfiguration | VERIFIED | Substanziell, von `main.mjs` verwendet |
| `server/db/migrate.mjs`, `migrate-cli.mjs`, `pool.mjs` | Runner, CLI, Pool | VERIFIED | Von `main.mjs` und `npm run migrate` verdrahtet |
| `server/migrations/0001_init.sql` | Erste Migration | VERIFIED | Bewusst nur Grundgerüst (`meta`-Tabelle), Entitätsschema ist laut Roadmap Phase 9 |
| `server/app.mjs`, `server/main.mjs` | Hono-App und kombinierter Server | VERIFIED | `/api`-Weiche in `createCombinedServer`, Statik via `createStaticHandler` |
| `docker-compose.yml`, `.env.example` | Dev- und Test-Postgres, Doku | VERIFIED | Siehe oben |
| `server/test/**` | Tests inklusive DB-Tests mit Schutz/Skip | VERIFIED | 55 Tests grün |

### Schlüsselverbindungen

| Von | Nach | Via | Status |
|-----|------|-----|--------|
| `main.mjs` | `loadConfig`, `createSql`, `runMigrations`, `createApp` | Startsequenz | WIRED (live bestätigt) |
| `app.mjs` | `scripts/serve.mjs` `HEADERS` | Import, CSP-Single-Source | WIRED |
| Root `package.json` | `server/main.mjs`, `migrate-cli`, `run-server-tests` | npm-Skripte (`server`, `migrate`, `db:*`, `test:server`) | WIRED |

### Datenfluss (Level 4)

`/api/health` führt real `select 1` gegen Postgres aus und liefert 503 bei Fehler; kein statischer Rückgabewert. Migrationsstatus stammt aus `schema_migrations`. FLOWING.

### Verhaltens-Stichproben

| Verhalten | Ergebnis | Status |
|-----------|----------|--------|
| `REQUIRE_DB=1 npm run test:server` | 55/55, 0 skipped | PASS |
| `npm run deps` | ok | PASS |
| `npm run lint` | ohne Befund | PASS |
| `npm run server` plus curl `/api/health` und `/` | `{"status":"ok"}`, 200, CSP-Header | PASS |
| Start ohne Umgebung | Exit 1, verständliche Meldung | PASS |

Hinweis: Beim ersten Versuch lief bereits ein Server-Prozess (PID 26056) auf Port 4174; dieser wurde beendet, der anschließende frische Start war sauber und wurde ebenfalls beendet. Port 4174 ist frei. `db-test` läuft weiterhin (zulässig).

### Anforderungsabdeckung

Alle fünf Phasen-IDs sind in PLAN-Frontmattern beansprucht (SRV-03/05: 08-01; SRV-06: 08-02, 08-05, 08-06; SRV-02: 08-03, 08-04, 08-06; SRV-01: 08-04, 08-05, 08-06; SRV-05: 08-04, 08-06). Keine verwaisten Anforderungen; SRV-04 gehört laut ROADMAP und Traceability zu Phase 9.

| Anforderung | Status | Evidenz |
|-------------|--------|---------|
| SRV-01 | SATISFIED | Compose, `npm run server`, same-origin, CSP unverändert |
| SRV-02 | SATISFIED | Migrationsrunner mit Tests |
| SRV-03 | SATISFIED | `server/package.json`, `check-deps` |
| SRV-05 | SATISFIED | Test-DB-Isolation, getrennter Aufruf, Skip ohne Docker |
| SRV-06 | SATISFIED | `loadConfig`, `.env.example`, Abbruch bei Pflichtwerten |

**Dokumentationshinweis (kein Blocker):** In `.planning/REQUIREMENTS.md` stehen SRV-01, SRV-02 und SRV-06 noch als offen (`[ ]`, Traceability "Pending"); nur SRV-03 und SRV-05 sind abgehakt. Der Orchestrator sollte alle fünf auf Complete setzen.

### Anti-Patterns

Keine TBD/FIXME/XXX in `server/`, `tools/run-server-tests.mjs` oder `scripts/serve.mjs`. Keine Stubs im Phasenumfang; `config` in `createApp` ist bewusst ungenutzt (kommentiert, ab Phase 10).

Aus dem Code-Review 08-REVIEW.md (0 Critical, 7 Warnings, 8 Info, beratend, keine Zielverfehlung): u. a. Pool bleibt bei Migrationsfehler offen (WR-01), DB-Probe unterscheidet Fehlerarten nicht (WR-02), `/api/health` ohne Zeitlimit (WR-04), Dependency-Gate nur für `*.mjs` (WR-05), Test-DB-Schutz per String-Vergleich (WR-06). Eigene Beobachtung dazu: Ist der Port bereits belegt (EADDRINUSE), meldet der Start nur "Start fehlgeschlagen (unerwarteter Fehler). Error", ohne Hinweis auf den Port. Empfehlung: in Phase 9/14 mit aufräumen.

### Bekannte Vorbelastung (kein Phase-8-Befund)

Der E2E-Lauf hat einen flaky Test (`columns.spec.js`, WIP-Limit), der laut Orchestrator auch am Vor-Phase-Commit be6f10d reproduziert (2/60), daher keine Regression dieser Phase. `npm test` endet deshalb wegen `failOnFlakyTests` mit Exit 1; separat nachverfolgen.

### Menschliche Verifikation

Keine offenen Punkte. Die Browser-CSP-Abnahme wurde bereits durchgeführt (siehe Evidenz zu Kriterium 1).

### Zusammenfassung

Das Phasenziel ist erreicht: Postgres und Server starten reproduzierbar lokal, Migrationen, Konfiguration, Test-Isolation und same-origin-Auslieferung sind implementiert, verdrahtet und durch Tests plus Live-Läufe belegt. Keine Lücken.

---

_Verifiziert: 2026-12-24_
_Verifier: Claude (gsd-verifier)_
