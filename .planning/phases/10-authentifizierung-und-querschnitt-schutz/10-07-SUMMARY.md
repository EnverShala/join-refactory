---
phase: 10-authentifizierung-und-querschnitt-schutz
plan: 07
subsystem: auth
tags: [rate-limit, ipv6, dos-schutz, node-test]

requires:
  - phase: 10-authentifizierung-und-querschnitt-schutz
    provides: In-Memory-Rate-Limiter und Auth-Routen aus den Plänen 10-01 bis 10-06
provides:
  - "reserve/release: atomares Zählen vor der teuren Ableitung, einmalig rücknehmbar"
  - "getrennte Buckets je Limit-Art; ein voller Bucket verdrängt nur den schwächsten Eintrag"
  - "acquire als In-flight-Grenze je Schlüssel, AUTH_LIMITS.inflightIp = 4"
  - "normalizeIp (IPv6 auf /64, IPv4-mapped auf IPv4), von getClientIp genutzt"
affects: [10-08]

tech-stack:
  added: []
  patterns:
    - "Schlüsselpräfix bis zum zweiten Doppelpunkt bestimmt den Bucket; Präfixe nur aus Code-Konstanten"
    - "Freigabefunktionen (release) sind synchron und idempotent"

key-files:
  created: []
  modified:
    - server/middleware/rate-limit.mjs
    - server/test/auth/rate-limit.test.mjs

key-decisions:
  - "Grenzfall: reserve erlaubt genau limit Versuche und lehnt limit+1 ab; check/hit behalten ihre Semantik"
  - "maxKeys gilt je Bucket; abgelehnt wird nur, wenn alle Einträge eines vollen Buckets am Limit sind"
  - "inflightIp = 4 statt 1, damit Teams hinter gemeinsamem NAT sich gleichzeitig anmelden können"

patterns-established:
  - "reserve vor der Ableitung, release nur bei Erfolg"

requirements-completed: [AUTH-11]

duration: 3min
completed: 2026-12-26
---

# Phase 10 Plan 07: Limiter-Kern (Gap Closure) Zusammenfassung

**Der Rate-Limiter kann Versuche jetzt atomar reservieren, trennt die Zähler je Limit-Art, begrenzt gleichzeitige Vorgänge je Schlüssel und behandelt IPv6 auf /64-Ebene.**

Wichtig: Die Auth-Routen nutzen diese Bausteine noch nicht. CR-01 und WR-05 sind erst mit Plan 10-08 geschlossen. `AUTH-11` steht oben nur, weil es im Frontmatter des Plans steht, und sollte erst nach 10-08 als erfüllt gelten.

## Performance

- **Dauer:** ca. 3 Minuten
- **Beginn:** 2026-12-26T22:50:31Z
- **Ende:** 2026-12-26T22:53:18Z
- **Tasks:** 2 von 2
- **Geänderte Dateien:** 2

## Ergebnisse

- `reserve(key, rule)` liefert `{ limited, retryAfter, release }`. Abgelehnte Versuche werden nicht gezählt.
- Volle Buckets räumen erst Abgelaufenes ab, verdrängen dann den Eintrag mit den wenigsten Treffern (bei Gleichstand den mit dem ältesten jüngsten Treffer) und lehnen erst ab, wenn alle Einträge am Limit sind.
- `acquire(key, max)` liefert `{ ok, release }`; `inflightSize` dient den Tests.
- `getClientIp` leitet beide Rückgabepfade durch `normalizeIp`.

## Task-Commits

1. **Task 1: reserve/release, Buckets, Verdrängung** - `cd52373` (test, RED), `ccfab4c` (feat, GREEN)
2. **Task 2: acquire und /64-Normalisierung** - `bee5560` (test, RED), `76ebd48` (feat, GREEN)

Ein Refactor-Commit war nicht nötig.

## Verifikation

- `node --test server/test/auth/rate-limit.test.mjs`: 20 von 20 grün
- `npm run test:server`: 245 von 245 grün, 0 übersprungen
- `npm run lint`: ohne Fehler
- Die grep-Kriterien beider Tasks sind erfüllt. Die bisherigen Testfälle bleiben gültig; der Test `getClientIp` wurde planmäßig um Fälle ergänzt.

## Abweichungen vom Plan

### Automatisch behoben

**1. [Rule 1 - Bug] release() darf nach reset oder Verdrängung keine fremden Treffer entfernen**
- **Gefunden bei:** Task 1
- **Problem:** Ein reines `indexOf`/`splice` auf dem aktuellen Array hätte nach `reset(key)` innerhalb derselben Millisekunde einen neuen Treffer mit gleichem Zeitstempel entfernen können.
- **Lösung:** Die Arrays werden in-place gekürzt, und `release` wirkt nur, wenn der Schlüssel noch dasselbe Array trägt. Dazu ein zusätzlicher Test.
- **Dateien:** `server/middleware/rate-limit.mjs`, `server/test/auth/rate-limit.test.mjs`
- **Commit:** `ccfab4c`

**2. [Rule 3 - Blocker] Abhängigkeiten im Worktree fehlten**
- **Gefunden bei:** Start (Testbasis schlug fehl)
- **Lösung:** `npm ci` im Wurzelverzeichnis und in `server/`, ausschließlich aus den vorhandenen Lockfiles. Keine neuen Pakete, keine versionierten Änderungen.

**Gesamt:** 2 (1 Bug, 1 Blocker), ohne Ausweitung des Umfangs.

## Hinweise für Plan 10-08

- `limits.inflightIp` ist eine Zahl (kein `{ limit, windowMs }`): `limiter.acquire(key, limits.inflightIp)`.
- `release` von `acquire` gehört in einen `finally`-Block; `release` von `reserve` nur auf den Erfolgspfad.
- Randfall: `normalizeIp` erwartet IPv4-mapped-Adressen in Punktschreibweise (so liefert sie Node). Die Hex-Form (`::ffff:a00:1`), die höchstens über einen Proxy-Header käme, fiele in ein gemeinsames /64.

## Bekannte Stubs

Keine.

## Self-Check: PASSED

- Beide geänderten Dateien vorhanden.
- Commits `cd52373`, `ccfab4c`, `bee5560`, `76ebd48` im Verlauf vorhanden.
- `STATE.md` und `ROADMAP.md` nicht verändert.
