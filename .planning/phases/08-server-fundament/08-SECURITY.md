---
phase: 8
slug: server-fundament
status: verified
threats_open: 0
asvs_level: 1
created: 2026-12-24
---

# Phase 8 — Security

> Sicherheitsvertrag der Phase: Bedrohungsregister, akzeptierte Risiken, Audit-Spur.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Browser zu /api | Same-origin Hono-API unter dem kombinierten Server | JSON, nur GET /api/health, keine Nutzdaten |
| Server zu Postgres | postgres.js-Pool, Loopback | DATABASE_URL-Zugangsdaten, SQL |
| Repo zu Lieferkette | npm-Pakete hono, @hono/node-server, postgres | Fremdcode (Laufzeit) |
| Statik-Auslieferung | scripts/serve.mjs mit ALLOW-Liste | Nur öffentliche Webdateien |
| Lokale Entwicklungsumgebung | .env, docker-compose | Dev-Passwörter, nicht versioniert |

---

## Threat Register

| Threat ID | Category | Component | Disposition | Mitigation (Evidenz) | Status |
|-----------|----------|-----------|-------------|----------------------|--------|
| T-08-SC | Tampering | npm-Pakete | mitigate | server/package.json exakte Pins (2.2.0, 5.0.5, 4.3.0); server/.npmrc `save-exact=true`, `ignore-scripts=true`; server/package-lock.json versioniert (3 resolved/integrity, kein hasInstallScript); tools/check-deps.mjs SERVER_ALLOW + checkServerPkg | closed |
| T-08-01 | Info Disclosure | .env | mitigate | .gitignore Z. 8-10 (`.env`, `.env.*`, `!.env.example`); `git check-ignore` trifft .env und .env.local; `git ls-files` listet nur .env.example | closed |
| T-08-02 | EoP | Root-package.json | mitigate | tools/check-deps.mjs checkPkg (alle RUNTIME_KEYS leer, devDeps Allowlist und Pin); Root-package.json hat nur devDependencies | closed |
| T-08-03 | Tampering | Imports in server/** | mitigate | check-deps.mjs checkFile: SERVER_FILE_RE `.mjs/.js/.cjs`, IMPORT_RE und REQUIRE_RE, serverImportOk (relativ, node:, drei Pakete), transitive Module via serverReachable; Test test/unit/check-deps.test.mjs | closed |
| T-08-04 | Info Disclosure | ConfigError, redactUrl | mitigate | server/config.mjs: Fehlertexte enthalten nur Schlüsselnamen; redactUrl ohne Userinfo; Test config.test.mjs:141 | closed |
| T-08-05 | Info Disclosure | .env.example | mitigate | Nur Platzhalter `change-me`; Test config.test.mjs:178 | closed |
| T-08-06 | EoP | REGISTRATION-Default | mitigate | config.mjs DEFAULTS.REGISTRATION='code'; fehlender oder kurzer Code (<12) wirft ConfigError | closed |
| T-08-07 | DoS | Upload-/Pool-Limits | mitigate | config.mjs int(): UPLOAD_MAX_BYTES 1..52428800, DB_POOL_MAX 1..100, UPLOAD_MAX_PER_TASK 1..100; nur `^\d+$` | closed |
| T-08-08 | Tampering | sql.unsafe | mitigate | migrate.mjs: `unsafe` nur für CREATE_TABLE-Konstante und file.text aus MIGRATIONS_DIR (Dateinamen per NAME_RE geprüft); übrige Queries Tagged Templates | closed |
| T-08-09 | Tampering | geänderte Migration | mitigate | migrate.mjs checksum (SHA-256), driftError mit Dateiname und 12-stelligen Hash-Präfixen, Prüfung vorab und in der Tx | closed |
| T-08-10 | Tampering | parallele Läufe | mitigate | migrate.mjs lockAndEnsure: `pg_advisory_xact_lock` als erstes Statement jeder Tx, Re-Check `existing` in Tx | closed |
| T-08-11 | Info Disclosure | MigrationError-Texte | accept | siehe Accepted Risks Log (AR-08-01) | closed |
| T-08-12 | Tampering | createTestDb/drop | mitigate | test-db.mjs assertSafeTestTarget vor `create database`: Loopback, Namens-Regex `^join_[0-9a-f]{8}_test$`, Dev-Port 55432 gesperrt, Abgleich gegen DATABASE_URL (inkl. Alias-Normalisierung, .env-Fallback); Tests test-db.test.mjs:37 | closed |
| T-08-13 | EoP | docker-compose Ports | mitigate | docker-compose.yml: `127.0.0.1:55432:5432` und `127.0.0.1:55433:5432`; Strukturtest compose.test.mjs | closed |
| T-08-14 | Info Disclosure | Dev-DB-Passwort | mitigate | compose: `${POSTGRES_PASSWORD:-}`, kein Default, kein POSTGRES_HOST_AUTH_METHOD; compose.test.mjs:15-22 | closed |
| T-08-15 | Info Disclosure | db-test-Zugangsdaten | accept | siehe AR-08-02 | closed |
| T-08-16 | Repudiation | stilles Überspringen | mitigate | test-db.mjs dbSkipReason wirft bei REQUIRE_DB=1; run-server-tests.mjs `--full` setzt REQUIRE_SERVER/REQUIRE_DB, Skip-Banner; Kindprozess-Test test-db.test.mjs:100-107 | closed |
| T-08-17 | Info Disclosure | Statik von server/, .env.example, compose | mitigate | scripts/serve.mjs ALLOW-Liste (Z. 23-28) enthält diese Pfade nicht, Prüfung Z. 111; 404-Tests serve-combined.test.mjs:51-66 | closed |
| T-08-18 | Tampering | API-Header | mitigate | server/app.mjs globale Middleware plus notFound/onError mit HEADERS aus serve.mjs; Tests CSP === tools/csp.mjs (app.test.mjs:12, serve-combined.test.mjs) | closed |
| T-08-19 | Info Disclosure | onError/health | mitigate | app.mjs: generische JSON-Fehler `db_unavailable`/`internal`, kein err.message, kein Logging; Test app.test.mjs:59-64 | closed |
| T-08-20 | Info Disclosure | Startmeldungen | mitigate | main.mjs probeErrorMessage nutzt nur err.code und redactUrl; reportError ohne message/Stack; Test serve-combined.test.mjs:76,107-118 | closed |
| T-08-21 | Spoofing | Cross-Origin auf /api | accept | siehe AR-08-03 | closed |
| T-08-22 | EoP | Bind-Adresse | mitigate | config.mjs DEFAULTS.HOST='127.0.0.1', main.mjs listen(config.port, config.host) | closed |
| T-08-23 | Info Disclosure | erzeugte .env | mitigate | .env ignoriert (git check-ignore), nicht im Index (`git ls-files`), keine Historie (`git log --all -- .env` leer); Inhalt nicht gelesen | closed |
| T-08-24 | Tampering | db:down | mitigate | package.json `db:down` = `docker compose --profile test down` ohne `-v`; MORNING-CHECKS A2: Daten überleben down/up | closed |

*Status: open · closed*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale (Prüfung 2026-12-24) | Accepted By | Date |
|---------|------------|--------------------------------|-------------|------|
| AR-08-01 | T-08-11 | MigrationError enthält nur Dateinamen, Versionen, Hash-Präfixe und Postgres-Fehlertext, keine Zugangsdaten (migrate.mjs). Erscheint nur im lokalen Start-/CLI-Log, nicht in HTTP-Antworten. Begründung gilt weiter. | Plan 08 (Projektinhaber) | 2026-12-24 |
| AR-08-02 | T-08-15 | db-test: feste Zugangsdaten, nur 127.0.0.1:55433, tmpfs, Profil `test`, keine Nutzdaten (docker-compose.yml). Gilt weiter. | Plan 08 (Projektinhaber) | 2026-12-24 |
| AR-08-03 | T-08-21 | Kein CORS-Header gesetzt (app.mjs), einzige Route ist lesendes GET /api/health ohne Nutzdaten. Gilt weiter. Wiedervorlage Phase 10: CSRF-Schutz und Auth sind vor der ersten schreibenden Route Pflicht. | Plan 08 (Projektinhaber) | 2026-12-24 |

---

## Hinweise (keine Blocker)

- Unregistrierte Flags: keine.
- Beobachtung zu T-08-11: `runMigrations` reicht `err.message` (Postgres-Fehlertext) in MigrationError. Das ist im akzeptierten Risiko abgedeckt, darf aber nie in eine HTTP-Antwort gelangen (Phase 9+ beachten).
- Beobachtung: Das Dependency-Gate prüft Importe per Regex. Dynamische Importe mit Template-Ausdrücken werden bewusst ignoriert (relativeTargets), das ist ein bekanntes Restrisiko des Gates.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-24 | 25 | 25 | 0 | gsd-security-auditor |

---

## Sign-Off

- [x] Alle Bedrohungen haben eine Disposition (mitigate / accept / transfer)
- [x] Akzeptierte Risiken im Accepted Risks Log dokumentiert
- [x] `threats_open: 0` bestätigt
- [x] `status: verified` im Frontmatter gesetzt

**Approval:** verified 2026-12-24
